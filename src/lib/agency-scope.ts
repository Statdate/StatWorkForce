export const staffId = "sw-agency-staff";
export const demoId = "sw-demo-staff";
export const isStaff = (id: string) => id === staffId;
// Fail closed on old form submissions that still request the retired workspace.
export const team = (demo: boolean) => ({
  hospitalId: staffId, ...(demo ? {OR:[]} : {}), accountType: "WORKER" as const, isActive: true,
});
