import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { getManagerUnits } from "@/lib/data/manager";

export default async function ManagerRootPage() {
  const user = await requireRole("MANAGER");
  if (await prisma.agencyHospital.findUnique({ where: { portalHospitalId: user.hospitalId }, select: { id: true } })) redirect("/hospital");
  const units = await getManagerUnits();

  if (units.length === 0) {
    redirect("/unauthorized");
  }

  redirect(`/manager/${units[0].id}`);
}
