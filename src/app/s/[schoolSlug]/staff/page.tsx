import Link from "next/link";
import {editorOptions} from "@/features/activities/editor-queries";
import {readable} from "@/features/activities/fields";
export default async function StaffPage({params}:{params:Promise<{schoolSlug:string}>}) {
 const {schoolSlug}=await params;
 const c=await editorOptions(schoolSlug);
 const {data,error}=await c.supabase.from("activity_drafts").select("activity_profile_id,body,review_status,updated_at,activity_profiles!inner(academic_year_id)")
 .eq("school_id",c.membership.schoolId).order("updated_at",{ascending:false});
 if(error)throw new Error("Activities could not be loaded.");
 return <main id="main-content" className="shell section"><p className="eyebrow">Staff workspace</p><div className="editor-heading"><div><h1>My activities</h1><p className="lede">Create, complete and maintain your school activities.</p></div>{c.membership.role==="ADMIN"||c.settings.staff_can_create?<Link className="button primary" href={"/s/"+schoolSlug+"/staff/activities/new"}>Create activity</Link>:null}</div>
 <div className="card-grid">{data.map(d=>{const b=d.body as Record<string,unknown>;return <article className="activity-card" key={d.activity_profile_id}><p className="eyebrow">{readable(d.review_status)}</p><h2>{String(b.official_name||"Activity draft")}</h2><p>{String(b.short_description||"Add a summary to help students understand this activity.")}</p><p className="meta">{c.years.find(y=>y.id===d.activity_profiles.academic_year_id)?.label}</p><Link className="button secondary" href={"/s/"+schoolSlug+"/staff/activities/"+d.activity_profile_id}>Edit activity</Link></article>;})}</div>
 {!data.length?<p className="empty">No activities are assigned to you yet.</p>:null}</main>;
}
