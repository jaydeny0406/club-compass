import {loadEditor} from "@/features/activities/editor-queries";
import {ActivityEditor} from "@/features/activities/editor";
export default async function EditActivity({params}:{params:Promise<{schoolSlug:string;profileId:string}>}) {
 const {schoolSlug,profileId}=await params;
 const c=await loadEditor(schoolSlug,profileId);
 return <main id="main-content" className="shell section"><ActivityEditor schoolSlug={schoolSlug} schoolId={c.membership.schoolId} userId={c.user.id} profileId={profileId}
 initialBody={c.body} initialVersion={c.draft.version} reviewStatus={c.draft.review_status} revisionNote={c.draft.revision_note}
 published={c.draft.activity_profiles.status==="PUBLISHED"} canPublish={c.membership.role==="ADMIN"||c.settings.staff_can_publish} isAdmin={c.membership.role==="ADMIN"}
 types={c.types} categories={c.categories} yearLabel={c.years.find(y=>y.id===c.draft.activity_profiles.academic_year_id)?.label??"School year"} timezone={c.membership.timezone}/></main>;
}
