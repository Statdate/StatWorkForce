import { catalog } from "./check-catalog";
import { localDate } from "./shift-time";

export const consent="I confirm this statement is accurate. I choose to sign electronically and intend my typed name to be my signature.";
export function formFor(key:string, facility:string|undefined, now:Date) {
  const flu=key==="FLU_DECLINATION";
  const date=localDate(now);
  const year=Number(date.slice(0,4))-(date.slice(5,7)<"07"?1:0);
  const disease=flu?"seasonal influenza":"COVID-19";
  const period=flu?year+"–"+(year+1)+" flu season":"Offer reviewed on "+date;
  const text=[
    "My work may expose me to "+disease+". Stat Workforce offered me vaccination against "+disease+" at no cost to me.",
    "I decline this offer at this time. I understand that I remain at risk of getting "+disease+" and that the illness can be serious.",
    "If I change my mind"+(flu?" during this season":"")+" while I continue to face workplace exposure, I can ask Stat Workforce for vaccination at no cost to me."
  ].join("\n\n");
  return {title:catalog[1][key],period,facility:facility||"Agency-wide",version:"SW-OH-1.0",statement:text+"\n\n"+consent};
}
