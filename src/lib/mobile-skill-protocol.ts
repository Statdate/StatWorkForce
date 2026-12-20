import {z} from "zod";
import {MAX_SKILL_RATINGS} from "./skills";

// Old app requests stay valid. Canonical requests MUST specify the exact
// questionnaire revision; never reinterpret an old-client rating as canonical.
export const mobileSkillSubmissionSchema=z.object({
  action:z.literal("skills"),
  id:z.string().min(1).max(100),
  version:z.iso.datetime(),
  ratings:z.array(z.number().int().min(-1).max(4)).max(MAX_SKILL_RATINGS),
  attest:z.boolean(),
  ratingProtocol:z.literal("canonical").optional(),
  questionnaireRevision:z.number().int().positive().optional(),
  pacuDetails:z.record(z.string().max(100),z.string().max(160)).optional(),
}).superRefine((body,ctx)=>{
  if(body.ratingProtocol==="canonical"?body.questionnaireRevision===undefined:
     body.questionnaireRevision!==undefined||body.pacuDetails!==undefined){
    ctx.addIssue({code:"custom",message:"Specify the questionnaire revision with canonical responses.",path:["questionnaireRevision"]});
  }
});
