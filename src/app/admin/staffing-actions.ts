"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { canCover, facilities, parsePacificTime, specialties } from "./staffing-options";

const id = z.string().min(1).max(200);
const wallTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
const newNeed = z.object({
  facilityKey: z.string().refine((value) => Object.hasOwn(facilities, value)),
  specialty: z.enum(specialties),
  starts: wallTime,
  ends: wallTime,
  count: z.coerce.number().int().min(1).max(12),
});

function finish(result: string): never {
  redirect("/admin?result=" + result + "#coverage");
}

export async function addStaffingNeed(form: FormData) {
  const { hospitalId } = await requireRole("ADMIN");
  const fields = newNeed.safeParse(Object.fromEntries(form));
  if (!fields.success) finish("invalid");

  const { facilityKey, specialty, starts, ends, count } = fields.data;
  const startTime = parsePacificTime(starts);
  const endTime = parsePacificTime(ends);
  if (!startTime || !endTime || endTime <= startTime || +endTime - +startTime > 86_400_000) finish("invalid-time");

  await prisma.staffingNeed.create({
    data: {
      hospitalId, facilityKey, specialty, startTime, endTime,
      slots: { create: Array.from({ length: count }, (_, index) => ({ position: index + 1 })) },
    },
  });
  finish("need-added");
}

export async function fillStaffingSlot(form: FormData) {
  const { hospitalId } = await requireRole("ADMIN");
  const fields = z.object({ slotId: id, nurseKey: id }).safeParse(Object.fromEntries(form));
  if (!fields.success) finish("invalid");
  const { slotId, nurseKey } = fields.data;

  let result;
  try {
    result = await prisma.$transaction(async (tx) => {
      const slot = await tx.staffingSlot.findFirst({
        where: { id: slotId, nurseKey: null, need: { hospitalId } },
        select: { need: { select: { specialty: true, startTime: true, endTime: true } } },
      });
      if (!slot || !canCover(nurseKey, slot.need.specialty)) return "unavailable";

      const overlap = await tx.staffingSlot.findFirst({
        where: { nurseKey, need: {
          hospitalId,
          startTime: { lt: slot.need.endTime },
          endTime: { gt: slot.need.startTime },
        } },
        select: { id: true },
      });
      if (overlap) return "overlap";

      const { count } = await tx.staffingSlot.updateMany({
        where: { id: slotId, nurseKey: null, need: { hospitalId } },
        data: { nurseKey },
      });
      return count ? "filled" : "unavailable";
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) finish("unavailable");
    throw error;
  }
  finish(result);
}

export async function reopenStaffingSlot(form: FormData) {
  const { hospitalId } = await requireRole("ADMIN");
  const fields = z.object({ slotId: id, nurseKey: id }).safeParse(Object.fromEntries(form));
  if (!fields.success) finish("invalid");

  const { count } = await prisma.staffingSlot.updateMany({
    where: { id: fields.data.slotId, nurseKey: fields.data.nurseKey, need: { hospitalId } },
    data: { nurseKey: null },
  });
  finish(count ? "reopened" : "unavailable");
}
