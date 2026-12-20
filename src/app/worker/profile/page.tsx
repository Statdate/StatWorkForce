import {saveSpecialtiesFor} from "@/lib/data/specialties";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { staffUser } from "@/lib/agency";
import { employeeProfile } from "@/lib/data/employee";
import { button, card, Intro, small, StaffNav, StaffSpecialties, subtle } from "../../portal-ui";
import { SaveForm } from "../../save-form";

async function saveSpecialties(form: FormData) {
  "use server";
  const {id} = await staffUser();
  const result=await saveSpecialtiesFor(id,form);
  if(result)return result;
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
