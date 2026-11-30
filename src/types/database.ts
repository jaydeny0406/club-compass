
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "academic_years": {
                  Row: {
                    "created_at": string,"end_date": string,"id": string,"is_current": boolean,"label": string,"school_id": string,"start_date": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"end_date": string,"id"?: string,"is_current"?: boolean,"label": string,"school_id": string,"start_date": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"end_date"?: string,"id"?: string,"is_current"?: boolean,"label"?: string,"school_id"?: string,"start_date"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "academic_years_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"activities": {
                  Row: {
                    "activity_type_id": string,"created_at": string,"created_by": string | null,"id": string,"is_retired": boolean,"name": string,"school_id": string,"short_name": string | null,"slug": string,"tags": (string)[],"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_type_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_retired"?: boolean,"name": string,"school_id": string,"short_name"?: string | null,"slug": string,"tags"?: (string)[],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "activity_type_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_retired"?: boolean,"name"?: string,"school_id"?: string,"short_name"?: string | null,"slug"?: string,"tags"?: (string)[],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activities_activity_type_id_school_id_fkey"
      columns: ["activity_type_id","school_id"]
isOneToOne: false
      referencedRelation: "activity_types"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "activities_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_categories": {
                  Row: {
                    "activity_id": string,"category_id": string,"created_at": string,"is_primary": boolean,"school_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"category_id": string,"created_at"?: string,"is_primary"?: boolean,"school_id": string
                  }
                  Update: {
                    "activity_id"?: string,"category_id"?: string,"created_at"?: string,"is_primary"?: boolean,"school_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_categories_activity_id_school_id_fkey"
      columns: ["activity_id","school_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "activity_categories_category_id_school_id_fkey"
      columns: ["category_id","school_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id","school_id"]
    }
                  ]
                },"activity_events": {
                  Row: {
                    "activity_id": string,"all_day": boolean,"attendance_requirement": Database["public"]['Enums']["attendance_requirement"],"created_at": string,"created_by": string | null,"description": string | null,"ends_at": string | null,"event_status": Database["public"]['Enums']["event_status"],"event_type": Database["public"]['Enums']["event_type"],"external_url": string | null,"id": string,"location": string | null,"profile_id": string,"school_id": string,"show_on_calendar": boolean,"starts_at": string,"title": string,"travel_note": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"all_day"?: boolean,"attendance_requirement"?: Database["public"]['Enums']["attendance_requirement"],"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"ends_at"?: string | null,"event_status"?: Database["public"]['Enums']["event_status"],"event_type": Database["public"]['Enums']["event_type"],"external_url"?: string | null,"id"?: string,"location"?: string | null,"profile_id": string,"school_id": string,"show_on_calendar"?: boolean,"starts_at": string,"title": string,"travel_note"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "activity_id"?: string,"all_day"?: boolean,"attendance_requirement"?: Database["public"]['Enums']["attendance_requirement"],"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"ends_at"?: string | null,"event_status"?: Database["public"]['Enums']["event_status"],"event_type"?: Database["public"]['Enums']["event_type"],"external_url"?: string | null,"id"?: string,"location"?: string | null,"profile_id"?: string,"school_id"?: string,"show_on_calendar"?: boolean,"starts_at"?: string,"title"?: string,"travel_note"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_events_profile_id_activity_id_school_id_fkey"
      columns: ["profile_id","activity_id","school_id"]
isOneToOne: false
      referencedRelation: "activity_profiles"
      referencedColumns: ["id","activity_id","school_id"]
    },{
      foreignKeyName: "activity_events_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_profiles": {
                  Row: {
                    "academic_year_id": string,"activity_id": string,"approx_participants": number | null,"contact_email": string | null,"course_prerequisites": string | null,"created_at": string,"created_by": string | null,"description": string | null,"evening_commitment": Database["public"]['Enums']["answer"] | null,"experience_level": Database["public"]['Enums']["experience_level"] | null,"experience_notes": string | null,"grade_levels": (number)[],"id": string,"join_after_start": Database["public"]['Enums']["answer"] | null,"join_any_time": Database["public"]['Enums']["answer"] | null,"join_steps": string | null,"join_type": Database["public"]['Enums']["join_type"] | null,"join_type_other": string | null,"join_window_end": string | null,"join_window_note": string | null,"join_window_start": string | null,"last_verified_at": string | null,"major_events_per_year": number | null,"max_participants": number | null,"natures": (Database["public"]['Enums']["activity_nature"])[],"next_meeting_info": string | null,"outside_work": Database["public"]['Enums']["answer"] | null,"prerequisites": string | null,"published_at": string | null,"question_instructions": string | null,"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"schedule_notes": string | null,"school_id": string,"seasons": (Database["public"]['Enums']["season"])[],"signup_url": string | null,"social_links": (string)[],"sponsor_names": string | null,"status": Database["public"]['Enums']["profile_status"],"student_leaders": string | null,"submitted_at": string | null,"summary": string | null,"team_format": Database["public"]['Enums']["team_format"] | null,"typical_session": string | null,"updated_at": string,"updated_by": string | null,"website_url": string | null,"weekend_commitment": Database["public"]['Enums']["answer"] | null,"weekly_hours_max": number | null,"weekly_hours_min": number | null,"weekly_hours_typical": number | null,"what_students_do": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"activity_id": string,"approx_participants"?: number | null,"contact_email"?: string | null,"course_prerequisites"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"evening_commitment"?: Database["public"]['Enums']["answer"] | null,"experience_level"?: Database["public"]['Enums']["experience_level"] | null,"experience_notes"?: string | null,"grade_levels"?: (number)[],"id"?: string,"join_after_start"?: Database["public"]['Enums']["answer"] | null,"join_any_time"?: Database["public"]['Enums']["answer"] | null,"join_steps"?: string | null,"join_type"?: Database["public"]['Enums']["join_type"] | null,"join_type_other"?: string | null,"join_window_end"?: string | null,"join_window_note"?: string | null,"join_window_start"?: string | null,"last_verified_at"?: string | null,"major_events_per_year"?: number | null,"max_participants"?: number | null,"natures"?: (Database["public"]['Enums']["activity_nature"])[],"next_meeting_info"?: string | null,"outside_work"?: Database["public"]['Enums']["answer"] | null,"prerequisites"?: string | null,"published_at"?: string | null,"question_instructions"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"schedule_notes"?: string | null,"school_id": string,"seasons"?: (Database["public"]['Enums']["season"])[],"signup_url"?: string | null,"social_links"?: (string)[],"sponsor_names"?: string | null,"status"?: Database["public"]['Enums']["profile_status"],"student_leaders"?: string | null,"submitted_at"?: string | null,"summary"?: string | null,"team_format"?: Database["public"]['Enums']["team_format"] | null,"typical_session"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"website_url"?: string | null,"weekend_commitment"?: Database["public"]['Enums']["answer"] | null,"weekly_hours_max"?: number | null,"weekly_hours_min"?: number | null,"weekly_hours_typical"?: number | null,"what_students_do"?: string | null
                  }
                  Update: {
                    "academic_year_id"?: string,"activity_id"?: string,"approx_participants"?: number | null,"contact_email"?: string | null,"course_prerequisites"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"evening_commitment"?: Database["public"]['Enums']["answer"] | null,"experience_level"?: Database["public"]['Enums']["experience_level"] | null,"experience_notes"?: string | null,"grade_levels"?: (number)[],"id"?: string,"join_after_start"?: Database["public"]['Enums']["answer"] | null,"join_any_time"?: Database["public"]['Enums']["answer"] | null,"join_steps"?: string | null,"join_type"?: Database["public"]['Enums']["join_type"] | null,"join_type_other"?: string | null,"join_window_end"?: string | null,"join_window_note"?: string | null,"join_window_start"?: string | null,"last_verified_at"?: string | null,"major_events_per_year"?: number | null,"max_participants"?: number | null,"natures"?: (Database["public"]['Enums']["activity_nature"])[],"next_meeting_info"?: string | null,"outside_work"?: Database["public"]['Enums']["answer"] | null,"prerequisites"?: string | null,"published_at"?: string | null,"question_instructions"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"schedule_notes"?: string | null,"school_id"?: string,"seasons"?: (Database["public"]['Enums']["season"])[],"signup_url"?: string | null,"social_links"?: (string)[],"sponsor_names"?: string | null,"status"?: Database["public"]['Enums']["profile_status"],"student_leaders"?: string | null,"submitted_at"?: string | null,"summary"?: string | null,"team_format"?: Database["public"]['Enums']["team_format"] | null,"typical_session"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"website_url"?: string | null,"weekend_commitment"?: Database["public"]['Enums']["answer"] | null,"weekly_hours_max"?: number | null,"weekly_hours_min"?: number | null,"weekly_hours_typical"?: number | null,"what_students_do"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_profiles_academic_year_id_school_id_fkey"
      columns: ["academic_year_id","school_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "activity_profiles_activity_id_school_id_fkey"
      columns: ["activity_id","school_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "activity_profiles_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_profiles_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_profiles_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_staff": {
                  Row: {
                    "activity_id": string,"created_at": string,"created_by": string | null,"school_id": string,"title": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"created_at"?: string,"created_by"?: string | null,"school_id": string,"title"?: string | null,"user_id": string
                  }
                  Update: {
                    "activity_id"?: string,"created_at"?: string,"created_by"?: string | null,"school_id"?: string,"title"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_staff_activity_id_school_id_fkey"
      columns: ["activity_id","school_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "activity_staff_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_staff_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_types": {
                  Row: {
                    "code": string,"created_at": string,"id": string,"is_active": boolean,"name": string,"school_id": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"school_id": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"school_id"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_types_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "code": string,"color_key": string,"created_at": string,"id": string,"is_active": boolean,"name": string,"school_id": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"color_key": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"school_id": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"color_key"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"school_id"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"recurring_meetings": {
                  Row: {
                    "activity_id": string,"attendance_requirement": Database["public"]['Enums']["attendance_requirement"],"created_at": string,"created_by": string | null,"end_date": string | null,"end_time": string | null,"id": string,"location": string | null,"notes": string | null,"profile_id": string,"recurrence_type": Database["public"]['Enums']["recurrence_type"],"schedule_precision": Database["public"]['Enums']["schedule_precision"],"school_id": string,"season": Database["public"]['Enums']["season"] | null,"sort_order": number,"start_date": string | null,"start_time": string | null,"title": string | null,"updated_at": string,"updated_by": string | null,"weekdays": (number)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"attendance_requirement"?: Database["public"]['Enums']["attendance_requirement"],"created_at"?: string,"created_by"?: string | null,"end_date"?: string | null,"end_time"?: string | null,"id"?: string,"location"?: string | null,"notes"?: string | null,"profile_id": string,"recurrence_type"?: Database["public"]['Enums']["recurrence_type"],"schedule_precision"?: Database["public"]['Enums']["schedule_precision"],"school_id": string,"season"?: Database["public"]['Enums']["season"] | null,"sort_order"?: number,"start_date"?: string | null,"start_time"?: string | null,"title"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"weekdays"?: (number)[]
                  }
                  Update: {
                    "activity_id"?: string,"attendance_requirement"?: Database["public"]['Enums']["attendance_requirement"],"created_at"?: string,"created_by"?: string | null,"end_date"?: string | null,"end_time"?: string | null,"id"?: string,"location"?: string | null,"notes"?: string | null,"profile_id"?: string,"recurrence_type"?: Database["public"]['Enums']["recurrence_type"],"schedule_precision"?: Database["public"]['Enums']["schedule_precision"],"school_id"?: string,"season"?: Database["public"]['Enums']["season"] | null,"sort_order"?: number,"start_date"?: string | null,"start_time"?: string | null,"title"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"weekdays"?: (number)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_meetings_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_meetings_profile_id_activity_id_school_id_fkey"
      columns: ["profile_id","activity_id","school_id"]
isOneToOne: false
      referencedRelation: "activity_profiles"
      referencedColumns: ["id","activity_id","school_id"]
    },{
      foreignKeyName: "recurring_meetings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"school_memberships": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"role": Database["public"]['Enums']["app_role"],"school_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"role": Database["public"]['Enums']["app_role"],"school_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"role"?: Database["public"]['Enums']["app_role"],"school_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "school_memberships_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "school_memberships_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"schools": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"require_review": boolean,"slug": string,"staff_can_create_activities": boolean,"staff_email_domains": (string)[],"student_email_domains": (string)[],"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"require_review"?: boolean,"slug": string,"staff_can_create_activities"?: boolean,"staff_email_domains"?: (string)[],"student_email_domains"?: (string)[],"timezone": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"require_review"?: boolean,"slug"?: string,"staff_can_create_activities"?: boolean,"staff_email_domains"?: (string)[],"student_email_domains"?: (string)[],"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"student_plan_activities": {
                  Row: {
                    "activity_id": string,"added_at": string,"plan_id": string,"school_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"added_at"?: string,"plan_id": string,"school_id": string,"user_id": string
                  }
                  Update: {
                    "activity_id"?: string,"added_at"?: string,"plan_id"?: string,"school_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_plan_activities_activity_id_school_id_fkey"
      columns: ["activity_id","school_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "student_plan_activities_plan_id_school_id_user_id_fkey"
      columns: ["plan_id","school_id","user_id"]
isOneToOne: false
      referencedRelation: "student_plans"
      referencedColumns: ["id","school_id","user_id"]
    }
                  ]
                },"student_plans": {
                  Row: {
                    "created_at": string,"id": string,"is_default": boolean,"name": string,"school_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_default"?: boolean,"name"?: string,"school_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_default"?: boolean,"name"?: string,"school_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_plans_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_plans_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_profiles": {
                  Row: {
                    "created_at": string,"display_name": string | null,"email": string,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string | null,"email": string,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string | null,"email"?: string,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "claim_school_memberships":
{ Args: Record<PropertyKey, never>; Returns: {
              "is_active": boolean,"role": Database["public"]['Enums']["app_role"],"school_name": string,"school_slug": string
            }[]
                           },
"create_activity_draft":
{ Args: { "p_activity_type_id": string,"p_name": string,"p_primary_category_id": string,"p_school_id": string,"p_short_name"?: string }; Returns: string
                           },
"set_activity_categories":
{ Args: { "p_activity_id": string,"p_additional_category_ids"?: (string)[],"p_primary_category_id": string }; Returns: undefined
                           },
"set_activity_saved":
{ Args: { "p_activity_id": string,"p_saved": boolean }; Returns: boolean
                           }
          }
          Enums: {
            "activity_nature": "COMPETITIVE"|"RECREATIONAL"|"SERVICE"|"CREATIVE"|"ACADEMIC"|"MIXED","answer": "YES"|"NO"|"VARIES"|"NOT_APPLICABLE","app_role": "STUDENT"|"STAFF"|"ADMIN","attendance_requirement": "REQUIRED"|"OPTIONAL"|"VARIES","event_status": "CONFIRMED"|"TENTATIVE"|"CANCELLED","event_type": "GAME"|"MEET"|"COMPETITION"|"TOURNAMENT"|"PERFORMANCE"|"CONCERT"|"VOLUNTEER_EVENT"|"TRYOUT"|"AUDITION"|"APPLICATION_DEADLINE"|"SPECIAL_MEETING"|"CONFERENCE"|"OTHER","experience_level": "NONE"|"BEGINNER_FRIENDLY"|"SOME_HELPFUL"|"ADVANCED","join_type": "OPEN"|"APPLICATION"|"TRYOUT"|"AUDITION"|"INVITATION"|"COURSE_BASED"|"OTHER","profile_status": "SETUP"|"STAFF_ASSIGNED"|"INVITED"|"DRAFT"|"SUBMITTED"|"NEEDS_REVISION"|"APPROVED"|"PUBLISHED"|"INACTIVE","recurrence_type": "WEEKLY"|"BIWEEKLY"|"VARIES","schedule_precision": "EXACT"|"APPROXIMATE"|"TENTATIVE","season": "FALL"|"WINTER"|"SPRING"|"SUMMER"|"YEAR_ROUND","team_format": "INDIVIDUAL"|"TEAM"|"BOTH"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "activity_nature": ["COMPETITIVE", "RECREATIONAL", "SERVICE", "CREATIVE", "ACADEMIC", "MIXED"],"answer": ["YES", "NO", "VARIES", "NOT_APPLICABLE"],"app_role": ["STUDENT", "STAFF", "ADMIN"],"attendance_requirement": ["REQUIRED", "OPTIONAL", "VARIES"],"event_status": ["CONFIRMED", "TENTATIVE", "CANCELLED"],"event_type": ["GAME", "MEET", "COMPETITION", "TOURNAMENT", "PERFORMANCE", "CONCERT", "VOLUNTEER_EVENT", "TRYOUT", "AUDITION", "APPLICATION_DEADLINE", "SPECIAL_MEETING", "CONFERENCE", "OTHER"],"experience_level": ["NONE", "BEGINNER_FRIENDLY", "SOME_HELPFUL", "ADVANCED"],"join_type": ["OPEN", "APPLICATION", "TRYOUT", "AUDITION", "INVITATION", "COURSE_BASED", "OTHER"],"profile_status": ["SETUP", "STAFF_ASSIGNED", "INVITED", "DRAFT", "SUBMITTED", "NEEDS_REVISION", "APPROVED", "PUBLISHED", "INACTIVE"],"recurrence_type": ["WEEKLY", "BIWEEKLY", "VARIES"],"schedule_precision": ["EXACT", "APPROXIMATE", "TENTATIVE"],"season": ["FALL", "WINTER", "SPRING", "SUMMER", "YEAR_ROUND"],"team_format": ["INDIVIDUAL", "TEAM", "BOTH"]
          }
        }
} as const
