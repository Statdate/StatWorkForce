import { requireAgencyAdmin } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { AgencyShell } from "../agency-shell";
import { Intro,card,input,button,RoleFields,Times,ShiftInfo } from "../../portal-ui";
import { publishOpening, closeOpening } from "./actions";
export default async function Page({searchParams}:{searchParams:Promise<{notice?:string}>}){
  const user=await requireAgencyAdmin();
  const [clients,openings]=await Promise.all([
    prisma.agencyHospital.findMany({where:{isDemo:false,archivedAt:null,status:{in:["APPROVED","ACTIVE_CLIENT"]}},select:{id:true,facilityName:true},orderBy:{facilityName:"asc"}}),
    prisma.agencyRequest.findMany({where:{agencyListing:true,closedAt:null,startsAt:{gt:new Date()},client:{isDemo:false,archivedAt:null}},include:{client:{select:{facilityName:true}}},orderBy:{startsAt:"asc"}})
  ]);
  return <AgencyShell name={user.firstName} current="/admin/openings">
    <Intro title="Publish employee openings" subtitle="Hospital shifts and travel assignments already appear for matching staff. Use this page for additional openings." notice={(await searchParams).notice}/>
    <div className="grid gap-4 lg:grid-cols-2"><form action={publishOpening} className={card+" grid grid-cols-2 gap-4 text-sm font-semibold"}>
      <label className="col-span-2">Approved facility<select required name="client" className={input}><option value="">Select facility</option>{clients.map(c=><option key={c.id} value={c.id}>{c.facilityName}</option>)}</select></label>
      <label>Type<select name="kind" className={input}><option value="registry">Registry shift</option><option value="travel">Travel contract</option></select></label>
      <label>Open positions<input type="number" min="1" max="100" defaultValue="1" name="quantity" className={input} required/></label>
      <RoleFields/><label className="col-span-2">Unit<input required name="unit" className={input} maxLength={100}/></label>
      <Times/><label>Weeks (travel only)<input type="number" min="1" max="52" name="weeks" className={input}/></label>
      <label>Hours/week (travel only)<input type="number" min="1" max="168" name="weeklyHours" className={input}/></label>
      <label className="col-span-2 flex items-center gap-2"><input type="checkbox" required/>I confirm this opening is authorized to share with employees.</label>
      <button className={button+" col-span-2"} disabled={!clients.length}>Publish opening</button>
    </form><section className={card+" space-y-4"}><h2 className="text-xl font-bold">Published openings</h2>
    {!openings.length&&<p>No openings published.</p>}{openings.map(j=><div key={j.id} className="space-y-2 border-t border-slate-200 pt-3"><b>{j.client.facilityName}</b><ShiftInfo item={j}/><form action={closeOpening}><button className="text-sm font-semibold text-red-800" name="id" value={j.id}>Close opening</button></form></div>)}</section></div>
  </AgencyShell>;
}
