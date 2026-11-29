import Link from "next/link";
import {loadEditor} from "@/features/activities/editor-queries";
import {ProfileView} from "@/features/activities/profile-view";
export default async function Preview({params}:{params:Promise<{schoolSlug:string;profileId:string}>}) {
 const {schoolSlug,profileId}=await params;
 const c=await loadEditor(schoolSlug,profileId);
 return <main id="main-content" className="shell section"><p className="message">Private preview of the last saved draft. Students see only published information.</p><Link href={"/s/"+schoolSlug+"/staff/activities/"+profileId}>Return to editor</Link>
 <ProfileView body={c.body} types={c.types} categories={c.categories} yearLabel={c.years.find(y=>y.id===c.draft.activity_profiles.academic_year_id)?.label??"School year"} timezone={c.membership.timezone}/></main>;
}
