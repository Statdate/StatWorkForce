import "server-only";

export const agencyHospitalId = "stat-workforce-agency";
export const ownerBadge = "SW-OWNER-001";

export function ownerEmail() {
  return process.env.AGENCY_ADMIN_EMAIL?.trim().toLowerCase() || null;
}

type Identity = {
  accountType: string;
  hospitalId: string;
  badgeNumber: string;
  email: string | null;
  isActive: boolean;
};

export function isOwner(user: Identity) {
  const email = ownerEmail();
  return Boolean(email && user.isActive && user.accountType === "ADMIN" &&
    user.hospitalId === agencyHospitalId && user.badgeNumber === ownerBadge &&
    user.email?.trim().toLowerCase() === email);
}
