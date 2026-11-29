import {editorOptions} from "@/features/activities/editor-queries";
import {CreateActivityForm} from "@/features/activities/create-form";
export default async function NewActivity({params}:{params:Promise<{schoolSlug:string}>}) {
 const {schoolSlug}=await params;
 const context=await editorOptions(schoolSlug);
 return <main id="main-content" className="shell section narrow"><p className="eyebrow">Staff workspace</p><h1>Create an activity</h1><p>Start with a name, type and school year. You can complete the other details over several visits.</p>
 {context.membership.role==="ADMIN"||context.settings.staff_can_create?<CreateActivityForm schoolSlug={schoolSlug} types={context.types} years={context.years}/>:<p className="empty">Your school administrator needs to enable staff creation or assign an existing activity to you.</p>}</main>;
}
