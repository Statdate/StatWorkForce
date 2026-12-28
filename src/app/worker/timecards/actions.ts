"use server";
import {staffUser} from "@/lib/agency";
import {requireAgencyAdmin} from "@/lib/dal";
import {submitLateFor,reviewLateFor} from "@/lib/data/late-punch";

export async function submitLate(requestId:string,form:FormData){
  return submitLateFor((await staffUser()).id,requestId,form);
}
export async function reviewLate(id:string,approve:boolean,form:FormData){
  return reviewLateFor(await requireAgencyAdmin(),id,approve,form.get("verified")==="yes");
}
