// Hospital registry shifts are staff-only. Keep agencyListing reserved for
// agency-published jobs, including the public travel search.
export function hospitalShifts(worker:{nurseType:string;specialties:string[]}) {
  return {agencyListing:false,weeks:null,nurseType:worker.nurseType,specialty:{in:worker.specialties},
    client:{portalHospitalId:{not:null}}};
}
