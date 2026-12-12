"use server";

import { randomBytes, randomUUID, createHmac } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAgencyAdmin } from "@/lib/dal";
import { hashPassword, verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { day, demoId, localDate, nurseTypes, services, staffId, value } from "@/lib/agency";
import { parsePacificTime } from "./staffing-options";

const facilities = [
  ["Henry Mayo Newhall Hospital", "Valencia"],
  ["Providence Holy Cross Medical Center", "Mission Hills"],
  ["Providence Saint Joseph Medical Center", "Burbank"],
];
type Result = { message: string; logins?: { name: string; badge: string; password: string }[] } | undefined;

// Only synthetic fixtures have repeatable initial passwords.
function examplePassword(id: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw Error("Session configuration missing");
  return createHmac("sha256", secret).update("sw:demo-account:v1:" + id).digest("base64url").slice(0,24);
}

async function makeExamples() {
  const users = await Promise.all(["DEMO-RN-01", "DEMO-HOSP-01","DEMO-HOSP-02","DEMO-HOSP-03"].map(async badgeNumber => {
    const id = randomUUID();
    return { id, badgeNumber, passwordHash: await hashPassword(examplePassword(id)) };
  }));
  const future = (days: number, hours: string) => parsePacificTime(localDate(new Date(Date.now() + day * days)) + "T" + hours)!;
  const shift = { startsAt: future(3,"07:00"), endsAt: future(3,"19:00") };
  await prisma.$transaction(async tx => {
    if (await tx.hospital.findUnique({ where: { id: demoId } })) return;
    if (await tx.user.count({ where: { badgeNumber: { in: users.map(u => u.badgeNumber) } } })) throw Error("Example badges already used");
    await tx.hospital.create({ data: { id: demoId, name: "Stat Workforce · Demo staff" } });
    await tx.user.create({ data: {
      ...users[0], hospitalId: demoId, accountType: "WORKER", firstName: "Maya", lastName: "Chen",
      phone: "(661) 555-0104", specialties: ["PACU","PreOp","Perioperative"], serviceUnits: ["Phase I", "Phase II", "PreOp"],
      availability: { create: shift },
      credentials: { create: [{ type: "RN_LICENSE", expirationDate: future(280,"12:00") }, { type: "ACLS", expirationDate: future(20,"12:00") }] },
      agencyTasks: { create: { title: "Upload a sample BLS card", dueAt: future(6,"12:00") } },
    } });
    for (const [i, [facilityName, city]] of facilities.entries()) {
      const portal = await tx.hospital.create({ data: { name: "Demo · " + facilityName, users: { create: {
        ...users[i+1], accountType: "MANAGER", firstName: "Demo", lastName: "Coordinator",
      } } } });
      const client = await tx.agencyHospital.create({ data: { facilityName, city, isDemo: true, portalHospitalId: portal.id } });
      if (i < 2) await tx.agencyRequest.create({ data: {
        clientId: client.id, nurseType: "RN", specialty: i ? "PreOp" : "PACU", unit: i ? "PreOp" : "Phase I recovery", quantity: 1,
        ...(i ? { startsAt: future(14,"06:00"), endsAt: future(14,"16:00"), weeks: 13, weeklyHours: 40 } : shift),
      } });
    }
  }, { isolationLevel: "Serializable", timeout: 15000 });
}

export async function issueAccess(_state: Result, form: FormData): Promise<Result> {
  await requireAgencyAdmin();
  const kind = value(form,"kind");
  if (kind === "demo") {
    if (!await prisma.hospital.findUnique({ where: { id: demoId } })) await makeExamples();
    const accounts = await prisma.user.findMany({
      where: { isActive: true, OR: [
        { hospitalId: demoId, accountType: "WORKER" },
        { hospital: { agencyClient: { isDemo: true } }, accountType: "MANAGER" },
      ] },
      select: { id: true, badgeNumber: true, firstName: true, lastName: true, hospital: { select: { name: true } }, passwordHash: true, accountType: true },
      orderBy: { badgeNumber: "desc" },
    });
    const logins = await Promise.all(accounts.map(async a => {
      const password = examplePassword(a.id);
      return { name: a.accountType === "WORKER" ? "Staff · " + a.firstName + " " + a.lastName : "Hospitals · " + a.hospital.name.replace("Demo · ",""),
        badge: a.badgeNumber, password: await verifyPassword(password,a.passwordHash) ? password : "Password changed" };
    }));
    revalidatePath("/admin","layout");
    return { message: "Use a private window to keep your owner dashboard open.", logins };
  }

  const password = randomBytes(18).toString("base64url"), passwordHash = await hashPassword(password);
  const badgeNumber = (kind === "staff" ? "SW-S-" : "SW-H-") + randomBytes(5).toString("hex").toUpperCase();
  let name: string;
  if (kind === "staff") {
    const firstName = value(form,"firstName"), lastName = value(form,"lastName"), specialty = value(form,"specialty"), nurseType = value(form,"nurseType");
    if (!firstName || !lastName || firstName.length > 60 || lastName.length > 60 || !services.includes(specialty) || !nurseTypes.includes(nurseType)) return { message: "Check name, role and specialty." };
    await prisma.user.create({ data: {
      firstName, lastName, nurseType, specialties: [specialty], badgeNumber, passwordHash, accountType: "WORKER",
      hospital: { connectOrCreate: { where: { id: staffId }, create: { id: staffId, name: "Stat Workforce staff" } } },
    } });
    name = firstName + " " + lastName;
  } else if (kind === "hospital") {
    const client = await prisma.agencyHospital.findFirst({ where: { id: value(form,"client"), archivedAt: null, isDemo: false, portalHospitalId: null, status: { not: "INACTIVE" } } });
    if (!client) return { message: "Check the hospital status and existing account." };
    name = client.facilityName;
    await prisma.agencyHospital.update({
      where: { id: client.id, AND: [{ portalHospitalId: null }], archivedAt: null, isDemo: false, status: { not: "INACTIVE" } },
      data: { portalHospital: { create: { name, users: { create: { firstName: "Staffing", lastName: "Coordinator", accountType: "MANAGER", badgeNumber, passwordHash } } } } },
    });
  } else return { message: "Select a valid portal." };
  return { message: "Save this password now. It appears only once. Ask the recipient to change it at sign-in. Reload to see the new record.", logins: [{ badge: badgeNumber, name, password }] };
}
