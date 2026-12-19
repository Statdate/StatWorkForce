import "server-only";
import { z } from "zod";
import { CredentialType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import type { CurrentUser } from "@/lib/dal";

const fields = z.object({
  type: z.enum(CredentialType),
  customName: z.string().trim().max(100).optional(),
  issuingBody: z.string().trim().max(150),
  credentialNumber: z.string().trim().max(100),
  expirationDate: z.iso.date(),
});
const resetReview={reviewStatus:"pending",reviewedAt:null,reviewedBy:null};
const max = 10 * 1024 * 1024;
function detectFile(bytes: Uint8Array) {
  const head = Buffer.from(bytes.subarray(0,32));
  if (head.toString("ascii",0,5) === "%PDF-") return "application/pdf";
  if (head.toString("hex",0,8) === "89504e470d0a1a0a") return "image/png";
  if (head.toString("hex",0,3) === "ffd8ff") return "image/jpeg";
  if (head.toString("ascii",0,4) === "RIFF" && head.toString("ascii",8,12) === "WEBP") return "image/webp";
  if (/^ftyp(heic|heix|hevc|hevx|heim|heis|hevm|hevs|mif1|msf1)/.test(head.toString("ascii",4,12))) return "image/heic";
  return null;
}

export async function changeCredentialForUser(user: CurrentUser, form: FormData) {
  if (user.accountType !== "WORKER") return "Sign in with your staff account.";
  const userId = user.id;
  const id = String(form.get("id") ?? "");
  const op = String(form.get("op"));
  const version = String(form.get("version") ?? "");
  const conflict = "This record changed. Reload your credentials before trying again.";
  if (op !== "create" && (!id || !z.iso.datetime().safeParse(version).success)) return conflict;
  const where = { userId, id, updatedAt: new Date(version), deletedAt: null };
  if (op === "delete" || op === "restore" || op === "detach") {
    const result = await prisma.credential.updateMany({
      where: { ...where, deletedAt: op === "restore" ? { not: null } : null },
      data: op === "detach" ? { ...resetReview, fileName: null, fileMimeType: null, fileData: null, fileUploadedAt: null }
        : { ...resetReview, deletedAt: op === "delete" ? new Date() : null },
    });
    return result.count ? null : conflict;
  }
  if (op !== "create" && op !== "edit") return "Select an action.";
  const parsed = fields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "Check your credential type, dates and field lengths.";
  const { type, customName, issuingBody, credentialNumber, expirationDate } = parsed.data;
  if (type === "OTHER" && !customName) return "Enter the name of this credential.";
  const file = form.get("file");
  let attachment = {};
  if (file instanceof File && file.name) {
    if (!file.size || file.size > max) return "Choose a nonempty document up to 10 MB.";
    const fileData = new Uint8Array(await file.arrayBuffer());
    const fileMimeType = detectFile(fileData);
    if (!fileMimeType) return "That file could not be recognized. Choose a PDF, JPEG, PNG, WebP or HEIC image.";
    attachment = { fileName: file.name.replace(/[\r\n]/g," ").slice(0,240), fileMimeType, fileData, fileUploadedAt: new Date() };
  }
  const data = { type, customName: type === "OTHER" ? customName : null, issuingBody: issuingBody || null,
    credentialNumber: credentialNumber || null, expirationDate: new Date(expirationDate), ...attachment };
  if (op === "create") {
    return prisma.$transaction(async tx => {
      const duplicate = await tx.credential.findFirst({ where: { userId, deletedAt: null, type,
        customName: data.customName, credentialNumber: data.credentialNumber, expirationDate: data.expirationDate }, select: { id: true } });
      if (duplicate) return "This credential is already listed. Use Edit or Replace file on the existing entry.";
      await tx.credential.create({ data: { ...data, userId }, select: { id: true } });
      return null;
    }, { isolationLevel: "Serializable" });
  }
  const previous = await prisma.credential.findFirst({ where, select: { expirationDate: true, type: true } });
  if (!previous) return conflict;
  const renewed = previous.type !== type || previous.expirationDate.getTime() !== data.expirationDate.getTime();
  const result = await prisma.credential.updateMany({ where, data: { ...data, ...resetReview,
    ...(renewed ? { workerReminderSentAt: null, managerReminderSentAt: null } : {}) } });
  return result.count ? null : conflict;
}
