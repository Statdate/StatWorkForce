export const staffId = "sw-agency-staff";
export const demoId = "sw-demo-staff";
export const isStaff = (id: string) => id === staffId || id === demoId;
export const team = (demo: boolean) => ({
  hospitalId: demo ? demoId : staffId, accountType: "WORKER" as const, isActive: true,
});
