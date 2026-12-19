export const groups=[
  ["Facility",[
    ["facilityName","Facility name",160],["healthSystem","Health system",160],
    ["address","Street address and ZIP",240],["city","City",100],["state","State (two letters)",2],["website","Website",240,"url"]
  ]],
  ["Your contact information",[
    ["primaryContactName","Full name",120],["primaryContactTitle","Job title",120],
    ["primaryContactEmail","Work email",254,"email"],["primaryContactPhone","Work phone",40,"tel"]
  ]],
  ["Staffing needs",[
    ["needs","Units, specialties, travel or per diem, shift times and start dates",1500,"textarea"],
    ["staffingContactName","Staffing coordinator",120],["staffingContactEmail","Staffing email",254,"email"],["staffingContactPhone","Staffing phone",40,"tel"]
  ]],
  ["Vendor onboarding",[
    ["procurementContactName","Procurement contact",120],["procurementContactEmail","Procurement email",254,"email"],
    ["hrContactName","HR contact",120],["hrContactEmail","HR email",254,"email"],
    ["vendorManagementSystem","Vendor management system",160],
    ["vendorRequirements","Onboarding, clearance and orientation requirements",3000,"textarea"],
    ["insuranceRequirements","Insurance requirements",2000,"textarea"],
    ["paymentTerms","Invoicing contact and payment terms",1000,"textarea"]
  ]]
] as const;
export const required=new Set(["facilityName","city","state","primaryContactName","primaryContactEmail"]);
