import Link from "next/link";
import {requireSchool} from "@/lib/auth/session";
import {readable} from "@/features/activities/fields";
export default async function ReviewQueue({params}:{params:Promise<{schoolSlug:string}>}) {
 const {schoolSlug}=await params;
 const {supabase,membership}=await requireSchool(schoolSlug,["ADMIN"]);
 const {data,error}=await supabase.from("activity_drafts").select("activity_profile_id,body,review_status,updated_at").eq("school_id",membership.schoolId).order("updated_at",{ascending:false});
 if(error)throw new Error("Review queue could not be loaded.");
 return <main id="main-content" className="shell section"><p className="eyebrow">School administration</p><h1>Review activities</h1><p className="lede">Preview the saved information, publish complete activities, or explain what needs revision.</p><div className="card-grid">{data.map(d=><article className="activity-card" key={d.activity_profile_id}><span className="badge">{readable(d.review_status)}</span><h2>{String((d.body as Record<string,unknown>).official_name||"Activity draft")}</h2><Link href={"/s/"+schoolSlug+"/staff/activities/"+d.activity_profile_id}>Review saved draft</Link></article>)}</div>{!data.length?<p className="empty">No activities to review yet.</p>:null}</main>;
}
