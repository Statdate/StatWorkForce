// Hospital openings are staff-only. Keep agencyListing reserved for
// agency-published jobs, including the public travel search.
export function hospitalShifts(worker:{nurseType:string;specialties:string[]}) {
  return {contractId:null,agencyListing:false,nurseType:worker.nurseType,specialty:{in:worker.specialties},
    client:{portalHospitalId:{not:null}}};
}

// Only hospital registry requests can collect volunteers after the planned start.
export function responseWindow(now:Date) {
  return {OR:[
    {startsAt:{gt:now}},
    {contractId:null,agencyListing:false,weeks:null,endsAt:{gt:now},client:{portalHospitalId:{not:null}}}
  ]};
}
