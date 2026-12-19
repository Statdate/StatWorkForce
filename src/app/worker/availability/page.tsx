import { StaffingRefresh } from "@/app/staffing-refresh";
import { DashboardShell } from "@/components/dashboard-shell";
import { staffUser } from "@/lib/agency";
import { prisma } from "@/lib/prisma";
import { Intro, StaffNav } from "../../portal-ui";
import { AvailabilityPlanner } from "./planner";

export const metadata={title:"My availability | Stat Workforce"};

export default async function AvailabilityPage(){
  const user=await staffUser();
  const now=new Date();
  const saved=await prisma.agencyAvailability.findMany({
    where:{workerId:user.id,endsAt:{gt:now}},
    orderBy:{startsAt:"asc"},select:{id:true,startsAt:true,endsAt:true},
  });
  return <DashboardShell userName={user.firstName} roleLabel="Agency staff" nav={<StaffNav active="availability" />}>
    <StaffingRefresh/>
    <Intro title="My availability" subtitle="Share your hours so Stat Workforce can match you to shifts." />
    <AvailabilityPlanner saved={saved} now={now}/>
  </DashboardShell>;
}
