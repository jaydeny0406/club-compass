"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSchool } from "@/lib/auth/session";
import { draftSchema } from "@/lib/validation/activity";
import type { Json } from "@/types/database";

export type SaveResult = { ok: boolean; message: string; version?: number; live?: boolean; issues?: string[]; conflict?: boolean; status?: string };
export async function createActivity(schoolSlug: string, _previous: {message:string}, form:FormData) {
  const {supabase,membership}=await requireSchool(schoolSlug,["STAFF","ADMIN"]);
  const parsed=z.object({name:z.string().trim().min(2).max(160),type:z.uuid(),year:z.uuid()}).safeParse({
    name:form.get("name"),type:form.get("type"),year:form.get("year"),
  });
  if(!parsed.success) return {message:"Enter an activity name, type and school year."};
  const {data,error}=await supabase.rpc("create_activity",{
    target_school:membership.schoolId,target_year:parsed.data.year,activity_name:parsed.data.name,type_id:parsed.data.type,
  });
  if(error) return {message:error.code==="42501"?"Your school has not enabled activity creation for this account.":"The activity could not be created. Check the selected type and school year."};
  revalidatePath("/s/"+schoolSlug+"/staff");
  redirect("/s/"+schoolSlug+"/staff/activities/"+data);
}
export async function saveDraft(schoolSlug:string,profileId:string,version:number,body:unknown):Promise<SaveResult> {
  const {supabase}=await requireSchool(schoolSlug,["STAFF","ADMIN"]);
  const parsed=draftSchema.safeParse(body);
  if(!z.uuid().safeParse(profileId).success || !Number.isInteger(version) || !parsed.success) {
    return {ok:false,message:parsed.success?"This activity link is invalid.":parsed.error.issues.map(i=>i.path.join(".")+": "+i.message).slice(0,3).join("; ")};
  }
  const {data,error}=await supabase.rpc("save_activity_draft",{profile_id:profileId,expected_version:version,body:parsed.data as Json});
  if(error) return {ok:false,conflict:error.code==="40001",message:error.code==="40001"?"Another tab or person saved a newer version. Your edits are preserved here. Reload to review the newer version.":error.code==="42501"?"Your account no longer has permission to edit this activity.":"The server could not save these answers. Check the fields and try again; your text remains here."};
  const result=data as {version:number;live:boolean;issues:string[]};
  return {ok:true,version:result.version,live:result.live,issues:result.issues,message:result.live?"Saved and live for students.":"Draft saved."};
}
export async function reviewActivity(schoolSlug:string,profileId:string,version:number,decision:"SUBMIT"|"PUBLISH"|"RETURN",note=""):Promise<SaveResult> {
  const {supabase}=await requireSchool(schoolSlug,["STAFF","ADMIN"]);
  if(!z.uuid().safeParse(profileId).success || !Number.isInteger(version)) return {ok:false,message:"This activity link is invalid."};
  const {data,error}=await supabase.rpc("review_activity",{profile_id:profileId,expected_version:version,decision,note});
  if(error) return {ok:false,conflict:error.code==="40001",message:error.code==="40001"?"This draft changed. Reload and review the latest version.":error.code==="42501"?"Your school requires an administrator for this action.":"Complete the required fields before submitting or publishing. When returning a draft, explain what needs revision."};
  revalidatePath("/s/"+schoolSlug,"layout");
  const result=data as {version:number;status:string};
  return {ok:true,version:result.version,status:result.status,message:decision==="SUBMIT"?"Submitted for review.":decision==="RETURN"?"Returned for revision.":"Published for students."};
}
