import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireSchool } from "@/lib/auth/session";
import { emptyDraft, type DraftBody } from "@/lib/validation/activity";
export async function editorOptions(schoolSlug:string) {
  const context=await requireSchool(schoolSlug,["STAFF","ADMIN"]);
  const {supabase,membership}=context;
  const [school,types,categories,years]=await Promise.all([
    supabase.from("schools").select("staff_can_create,staff_can_publish").eq("id",membership.schoolId).single(),
    supabase.from("activity_types").select("id,name").eq("school_id",membership.schoolId).eq("is_active",true).order("name"),
    supabase.from("categories").select("id,name,color_key").eq("school_id",membership.schoolId).eq("is_active",true).order("name"),
    supabase.from("academic_years").select("id,label,is_current").eq("school_id",membership.schoolId).order("starts_on",{ascending:false}),
  ]);
  if(school.error||types.error||categories.error||years.error) throw new Error("Activity settings could not be loaded.");
  return {...context,settings:school.data,types:types.data,categories:categories.data,years:years.data};
}
export async function loadEditor(schoolSlug:string,profileId:string) {
  const context=await editorOptions(schoolSlug);
  if(!z.uuid().safeParse(profileId).success) notFound();
  const {data,error}=await context.supabase.from("activity_drafts")
    .select("*,activity_profiles!inner(academic_year_id,status,activities!inner(slug))")
    .eq("school_id",context.membership.schoolId).eq("activity_profile_id",profileId).maybeSingle();
  if(error) throw new Error("The activity draft could not be loaded.");
  if(!data) notFound();
  return {...context,draft:data,body:{...emptyDraft(),...(data.body as DraftBody)}};
}
