import {notFound} from "next/navigation";
import {requireSchool} from "@/lib/auth/session";
import {ProfileView} from "@/features/activities/profile-view";
export default async function ActivityPage({params}:{params:Promise<{schoolSlug:string;activitySlug:string}>}) {
 const {schoolSlug,activitySlug}=await params;
 const {supabase,membership}=await requireSchool(schoolSlug);
 const {data,error}=await supabase.from("activity_profiles").select("*,activities!inner(official_name,short_name,slug,is_active,activity_type_id,activity_types(id,name)),academic_years!inner(label,is_current),activity_categories(category_id,is_primary,categories(id,name))")
 .eq("school_id",membership.schoolId).eq("activities.slug",activitySlug).eq("activities.is_active",true).eq("status","PUBLISHED").eq("academic_years.is_current",true).maybeSingle();
 if(error)throw new Error("Activity information could not be loaded.");
 if(!data)notFound();
 const body={...data,...data.activities,primary_category_id:data.activity_categories.find(c=>c.is_primary)?.category_id,category_ids:data.activity_categories.filter(c=>!c.is_primary).map(c=>c.category_id)};
 return <main id="main-content" className="shell section"><ProfileView body={body} types={data.activities.activity_types?[data.activities.activity_types]:[]} categories={data.activity_categories.flatMap(c=>c.categories?[c.categories]:[])} yearLabel={data.academic_years.label} timezone={membership.timezone}/></main>;
}
