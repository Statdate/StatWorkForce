import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { services, staffUser, team } from "@/lib/agency";
import { activationSkills } from "@/lib/activation-skills";
import { employeeProfile } from "@/lib/data/employee";
import { prisma } from "@/lib/prisma";
import { skills, latestRevision } from "@/lib/skills";
import { button, card, Intro, small, StaffNav, StaffSpecialties, subtle } from "../../portal-ui";
import { SaveForm } from "../../save-form";

async function saveSpecialties(form: FormData) {
  "use server";
  const {id} = await staffUser();
  const values = form.getAll("specialty");
  const specialties = services.filter(s => values.includes(s));
  if (!specialties.length || values.length !== specialties.length) {
    return {error:"Select at least one valid specialty."};
  }
  const saved = await prisma.$transaction(async tx => {
    const current = await tx.user.findUniqueOrThrow({
      where:{id,...team(false)}, select:{specialties:true,nurseType:true}
    });
    if (JSON.stringify(current.specialties) !== form.get("original")) return false;
    const result = await tx.user.updateMany({
      where:{id,...team(false),specialties:{equals:current.specialties},nurseType:current.nurseType},
      data:{specialties}
    });
    if (!result.count) return false;
    const added = specialties.filter(s => !current.specialties.includes(s));
    const codes = activationSkills(current.nurseType,added,["AUTO"]).filter(code => code !== "RN");
    if (codes.length) await tx.skillAssessment.createMany({
      skipDuplicates:true,
      data:codes.map(code=>({
        workerId:id, specialty:code, currentKey:id+":"+code,
        assignedBy:"staff-profile", revision:latestRevision(code), ratings:skills(code,latestRevision(code)).map(()=>-1)
      }))
    });
    return true;
  });
  if (!saved) return {error:"Your profile changed. Refresh this page before saving again."};
  for (const path of ["/worker","/worker/profile","/worker/skills","/worker/credentials","/admin","/admin/staff","/admin/staff/"+id,"/admin/staff/"+id+"/skills"]) revalidatePath(path);
  redirect("/worker/profile?saved=1");
}

export default async function Profile({searchParams}:{searchParams:Promise<{saved?:string}>}) {
  const user = await staffUser();
  const profile = await employeeProfile(user.id);
  const original = JSON.stringify(profile.specialties);
  return <DashboardShell userName={profile.firstName} roleLabel="Agency staff" nav={<StaffNav active="profile"/>}>
    <div className="mx-auto max-w-3xl">
      <Intro title="My profile" subtitle={profile.firstName+" "+profile.lastName+" · "+profile.nurseType}
        notice={(await searchParams).saved==="1"?"Specialties saved. Review Skills for any new checklists.":undefined}/>
      <section className={card+" space-y-5"}>
        <dl className="grid gap-4 border-b border-slate-200 pb-4 sm:grid-cols-2">
          <div><dt className={small}>Email</dt><dd className="break-all font-semibold">{profile.email||"Not provided"}</dd></div>
          <div><dt className={small}>Phone</dt><dd className="font-semibold">{profile.phone||"Not provided"}</dd></div>
        </dl>
        <SaveForm key={original} action={saveSpecialties} className="space-y-4">
          <input type="hidden" name="original" value={original}/>
          <StaffSpecialties selected={profile.specialties}/>
          <p className={small}>Choose at least one specialty. This updates your job matches. Your confirmed shifts stay in place. Stat Workforce reviews credentials separately.</p>
          <div className="flex flex-wrap items-center gap-5">
            <button className={button}>Save specialties</button>
            <Link className={subtle} href="/worker/skills">Review skills checklists</Link>
          </div>
        </SaveForm>
      </section>
    </div>
  </DashboardShell>;
}
