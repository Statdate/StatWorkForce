"use server";
import {requireAgencyAdmin} from "@/lib/dal";
import {setDeadlinesFor} from "@/lib/data/deadlines";
export async function setDeadlines(workerId:string,items:{id:string;due:string}[],due:string|null){
  return setDeadlinesFor(await requireAgencyAdmin(),workerId,items,due);
}
