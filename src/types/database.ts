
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
                    "activity_type_id": string,"created_at": string,"created_by": string | null,"id": string,"is_retired": boolean,"name": string,"school_id": string,"slug": string,"tags": (string)[],"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_type_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_retired"?: boolean,"name": string,"school_id": string,"slug": string,"tags"?: (string)[],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "activity_type_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_retired"?: boolean,"name"?: string,"school_id"?: string,"slug"?: string,"tags"?: (string)[],"updated_at"?: string,"updated_by"?: string | null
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
                },"activity_interests": {
                  Row: {
                    "academic_year_id": string,"activity_id": string,"added_at": string | null,"created_at": string,"grade": number | null,"id": string,"interested_at": string,"is_new": boolean | null,"school_id": string,"student_email": string,"student_name": string,"student_number": string | null,"updated_at": string,"user_id": string,"withdrawn_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"activity_id": string,"added_at"?: string | null,"created_at"?: string,"grade"?: number | null,"id"?: string,"interested_at"?: string,"is_new"?: boolean | null,"school_id": string,"student_email": string,"student_name": string,"student_number"?: string | null,"updated_at"?: string,"user_id": string,"withdrawn_at"?: string | null
                  }
                  Update: {
                    "academic_year_id"?: string,"activity_id"?: string,"added_at"?: string | null,"created_at"?: string,"grade"?: number | null,"id"?: string,"interested_at"?: string,"is_new"?: boolean | null,"school_id"?: string,"student_email"?: string,"student_name"?: string,"student_number"?: string | null,"updated_at"?: string,"user_id"?: string,"withdrawn_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_interests_academic_year_id_school_id_fkey"
      columns: ["academic_year_id","school_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "activity_interests_activity_id_school_id_fkey"
      columns: ["activity_id","school_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "activity_interests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_log": {
                  Row: {
                    "about_user_id": string | null,"action": Database["public"]['Enums']["log_action"],"activity_id": string | null,"activity_name": string | null,"created_at": string,"detail": string | null,"id": number,"school_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "about_user_id"?: string | null,"action": Database["public"]['Enums']["log_action"],"activity_id"?: string | null,"activity_name"?: string | null,"created_at"?: string,"detail"?: string | null,"id"?: never,"school_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "about_user_id"?: string | null,"action"?: Database["public"]['Enums']["log_action"],"activity_id"?: string | null,"activity_name"?: string | null,"created_at"?: string,"detail"?: string | null,"id"?: never,"school_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_log_about_user_id_fkey"
      columns: ["about_user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_log_activity_id_fkey"
      columns: ["activity_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_log_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_log_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_pictures": {
                  Row: {
                    "activity_id": string,"confirmed_at": string,"confirmed_by": string | null,"created_at": string,"file_key": string,"school_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"confirmed_at"?: string,"confirmed_by"?: string | null,"created_at"?: string,"file_key": string,"school_id": string,"updated_at"?: string
                  }
                  Update: {
                    "activity_id"?: string,"confirmed_at"?: string,"confirmed_by"?: string | null,"created_at"?: string,"file_key"?: string,"school_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_pictures_activity_id_school_id_fkey"
      columns: ["activity_id","school_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "activity_pictures_confirmed_by_fkey"
      columns: ["confirmed_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_profiles": {
                  Row: {
                    "academic_year_id": string,"activity_id": string,"approx_participants": number | null,"carried_over_at": string | null,"created_at": string,"created_by": string | null,"id": string,"imported_at": string | null,"join_any_time": Database["public"]['Enums']["answer"] | null,"join_type": Database["public"]['Enums']["join_type"] | null,"join_type_other": string | null,"join_window_end": string | null,"join_window_note": string | null,"last_verified_at": string | null,"major_events_per_year": number | null,"natures": (Database["public"]['Enums']["activity_nature"])[],"published_at": string | null,"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"schedule_notes": string | null,"school_id": string,"seasons": (Database["public"]['Enums']["season"])[],"service_hours": Database["public"]['Enums']["answer"] | null,"signup_url": string | null,"social_links": (string)[],"sponsors": NonNullable<Json>,"status": Database["public"]['Enums']["profile_status"],"student_leaders": NonNullable<Json>,"submitted_at": string | null,"summary": string | null,"team_format": Database["public"]['Enums']["team_format"] | null,"typical_session": string | null,"updated_at": string,"updated_by": string | null,"website_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"activity_id": string,"approx_participants"?: number | null,"carried_over_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"imported_at"?: string | null,"join_any_time"?: Database["public"]['Enums']["answer"] | null,"join_type"?: Database["public"]['Enums']["join_type"] | null,"join_type_other"?: string | null,"join_window_end"?: string | null,"join_window_note"?: string | null,"last_verified_at"?: string | null,"major_events_per_year"?: number | null,"natures"?: (Database["public"]['Enums']["activity_nature"])[],"published_at"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"schedule_notes"?: string | null,"school_id": string,"seasons"?: (Database["public"]['Enums']["season"])[],"service_hours"?: Database["public"]['Enums']["answer"] | null,"signup_url"?: string | null,"social_links"?: (string)[],"sponsors"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["profile_status"],"student_leaders"?: NonNullable<Json>,"submitted_at"?: string | null,"summary"?: string | null,"team_format"?: Database["public"]['Enums']["team_format"] | null,"typical_session"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"website_url"?: string | null
                  }
                  Update: {
                    "academic_year_id"?: string,"activity_id"?: string,"approx_participants"?: number | null,"carried_over_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"imported_at"?: string | null,"join_any_time"?: Database["public"]['Enums']["answer"] | null,"join_type"?: Database["public"]['Enums']["join_type"] | null,"join_type_other"?: string | null,"join_window_end"?: string | null,"join_window_note"?: string | null,"last_verified_at"?: string | null,"major_events_per_year"?: number | null,"natures"?: (Database["public"]['Enums']["activity_nature"])[],"published_at"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"schedule_notes"?: string | null,"school_id"?: string,"seasons"?: (Database["public"]['Enums']["season"])[],"service_hours"?: Database["public"]['Enums']["answer"] | null,"signup_url"?: string | null,"social_links"?: (string)[],"sponsors"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["profile_status"],"student_leaders"?: NonNullable<Json>,"submitted_at"?: string | null,"summary"?: string | null,"team_format"?: Database["public"]['Enums']["team_format"] | null,"typical_session"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"website_url"?: string | null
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
                },"activity_staff_invites": {
                  Row: {
                    "activity_id": string,"created_at": string,"created_by": string | null,"email": string,"invited_at": string | null,"school_id": string,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"created_at"?: string,"created_by"?: string | null,"email": string,"invited_at"?: string | null,"school_id": string,"title"?: string | null
                  }
                  Update: {
                    "activity_id"?: string,"created_at"?: string,"created_by"?: string | null,"email"?: string,"invited_at"?: string | null,"school_id"?: string,"title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_staff_invites_activity_id_school_id_fkey"
      columns: ["activity_id","school_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "activity_staff_invites_created_by_fkey"
      columns: ["created_by"]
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
                },"calendar_settings": {
                  Row: {
                    "created_at": string,"hidden_activity_ids": (string)[],"school_id": string,"show_school": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"hidden_activity_ids"?: (string)[],"school_id": string,"show_school"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"hidden_activity_ids"?: (string)[],"school_id"?: string,"show_school"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "calendar_settings_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "calendar_settings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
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
                },"directory_import_items": {
                  Row: {
                    "activity_id": string | null,"answers": Json | null,"attempts": number,"claimed_at": string | null,"created_at": string,"finished_at": string | null,"id": string,"import_id": string,"line_ranges": NonNullable<Json>,"mode": Database["public"]['Enums']["import_item_mode"],"name": string,"notices": NonNullable<Json>,"position": number,"problem": string | null,"school_id": string,"status": Database["public"]['Enums']["import_item_status"],"teachers": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id"?: string | null,"answers"?: Json | null,"attempts"?: number,"claimed_at"?: string | null,"created_at"?: string,"finished_at"?: string | null,"id"?: string,"import_id": string,"line_ranges"?: NonNullable<Json>,"mode"?: Database["public"]['Enums']["import_item_mode"],"name": string,"notices"?: NonNullable<Json>,"position": number,"problem"?: string | null,"school_id": string,"status"?: Database["public"]['Enums']["import_item_status"],"teachers"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "activity_id"?: string | null,"answers"?: Json | null,"attempts"?: number,"claimed_at"?: string | null,"created_at"?: string,"finished_at"?: string | null,"id"?: string,"import_id"?: string,"line_ranges"?: NonNullable<Json>,"mode"?: Database["public"]['Enums']["import_item_mode"],"name"?: string,"notices"?: NonNullable<Json>,"position"?: number,"problem"?: string | null,"school_id"?: string,"status"?: Database["public"]['Enums']["import_item_status"],"teachers"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "directory_import_items_activity_id_school_id_fkey"
      columns: ["activity_id","school_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "directory_import_items_import_id_school_id_fkey"
      columns: ["import_id","school_id"]
isOneToOne: false
      referencedRelation: "directory_imports"
      referencedColumns: ["id","school_id"]
    }
                  ]
                },"directory_imports": {
                  Row: {
                    "ai_allowed_at": string | null,"created_at": string,"created_by": string | null,"file_kind": string,"file_name": string,"id": string,"left_out": NonNullable<Json>,"reader": string,"school_id": string,"source_text": string | null,"status": Database["public"]['Enums']["import_status"],"updated_at": string,"updated_by": string | null,"usage": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_allowed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"file_kind": string,"file_name": string,"id"?: string,"left_out"?: NonNullable<Json>,"reader"?: string,"school_id": string,"source_text"?: string | null,"status"?: Database["public"]['Enums']["import_status"],"updated_at"?: string,"updated_by"?: string | null,"usage"?: NonNullable<Json>
                  }
                  Update: {
                    "ai_allowed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"file_kind"?: string,"file_name"?: string,"id"?: string,"left_out"?: NonNullable<Json>,"reader"?: string,"school_id"?: string,"source_text"?: string | null,"status"?: Database["public"]['Enums']["import_status"],"updated_at"?: string,"updated_by"?: string | null,"usage"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "directory_imports_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "directory_imports_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "directory_imports_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"personal_events": {
                  Row: {
                    "created_at": string,"end_date": string | null,"end_time": string,"id": string,"kind": Database["public"]['Enums']["personal_event_kind"],"location": string | null,"school_id": string,"skipped_dates": (string)[],"start_date": string,"start_time": string,"title": string,"updated_at": string,"user_id": string,"weekdays": (number)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"end_date"?: string | null,"end_time": string,"id"?: string,"kind": Database["public"]['Enums']["personal_event_kind"],"location"?: string | null,"school_id": string,"skipped_dates"?: (string)[],"start_date": string,"start_time": string,"title": string,"updated_at"?: string,"user_id": string,"weekdays"?: (number)[]
                  }
                  Update: {
                    "created_at"?: string,"end_date"?: string | null,"end_time"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["personal_event_kind"],"location"?: string | null,"school_id"?: string,"skipped_dates"?: (string)[],"start_date"?: string,"start_time"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string,"weekdays"?: (number)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "personal_events_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "personal_events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"recurring_meetings": {
                  Row: {
                    "activity_id": string,"attendance_requirement": Database["public"]['Enums']["attendance_requirement"],"created_at": string,"created_by": string | null,"end_date": string | null,"end_time": string | null,"id": string,"location": string | null,"month_weeks": (number)[],"notes": string | null,"profile_id": string,"recurrence_type": Database["public"]['Enums']["recurrence_type"],"schedule_precision": Database["public"]['Enums']["schedule_precision"],"school_id": string,"season": Database["public"]['Enums']["season"] | null,"sort_order": number,"start_date": string | null,"start_time": string | null,"title": string | null,"updated_at": string,"updated_by": string | null,"weekdays": (number)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"attendance_requirement"?: Database["public"]['Enums']["attendance_requirement"],"created_at"?: string,"created_by"?: string | null,"end_date"?: string | null,"end_time"?: string | null,"id"?: string,"location"?: string | null,"month_weeks"?: (number)[],"notes"?: string | null,"profile_id": string,"recurrence_type"?: Database["public"]['Enums']["recurrence_type"],"schedule_precision"?: Database["public"]['Enums']["schedule_precision"],"school_id": string,"season"?: Database["public"]['Enums']["season"] | null,"sort_order"?: number,"start_date"?: string | null,"start_time"?: string | null,"title"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"weekdays"?: (number)[]
                  }
                  Update: {
                    "activity_id"?: string,"attendance_requirement"?: Database["public"]['Enums']["attendance_requirement"],"created_at"?: string,"created_by"?: string | null,"end_date"?: string | null,"end_time"?: string | null,"id"?: string,"location"?: string | null,"month_weeks"?: (number)[],"notes"?: string | null,"profile_id"?: string,"recurrence_type"?: Database["public"]['Enums']["recurrence_type"],"schedule_precision"?: Database["public"]['Enums']["schedule_precision"],"school_id"?: string,"season"?: Database["public"]['Enums']["season"] | null,"sort_order"?: number,"start_date"?: string | null,"start_time"?: string | null,"title"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"weekdays"?: (number)[]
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
                },"school_days_off": {
                  Row: {
                    "created_at": string,"first_date": string,"id": string,"last_date": string,"name": string,"school_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"first_date": string,"id"?: string,"last_date": string,"name": string,"school_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"first_date"?: string,"id"?: string,"last_date"?: string,"name"?: string,"school_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "school_days_off_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"school_hours": {
                  Row: {
                    "created_at": string,"end_time": string,"school_id": string,"start_time": string,"updated_at": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"end_time": string,"school_id": string,"start_time": string,"updated_at"?: string,"weekday": number
                  }
                  Update: {
                    "created_at"?: string,"end_time"?: string,"school_id"?: string,"start_time"?: string,"updated_at"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "school_hours_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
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
                },"staff_invitations": {
                  Row: {
                    "created_at": string,"created_by": string | null,"email": string,"expires_at": string,"id": string,"school_id": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"email": string,"expires_at"?: string,"id"?: string,"school_id": string,"token_hash": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string,"expires_at"?: string,"id"?: string,"school_id"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_invitations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "user_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_invitations_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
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
            "assign_activity_editor":
{ Args: { "p_activity_id": string,"p_email": string,"p_title"?: string }; Returns: string
                           },
"change_event_day":
{ Args: { "p_date": string,"p_day": string,"p_end_time": string,"p_event_id": string,"p_kind": Database["public"]['Enums']["personal_event_kind"],"p_location": string,"p_start_time": string,"p_title": string }; Returns: string
                           },
"change_school_year":
{ Args: { "p_first_day": string,"p_last_day": string,"p_school_id": string }; Returns: string
                           },
"check_delete_activity":
{ Args: { "p_activity_id": string }; Returns: string
                           },
"check_staff_invitation":
{ Args: { "p_school_id": string,"p_token": string }; Returns: string
                           },
"claim_import_items":
{ Args: { "p_import_id": string,"p_limit": number }; Returns: {
              "activity_id": string | null,
"answers": Json | null,
"attempts": number,
"claimed_at": string | null,
"created_at": string,
"finished_at": string | null,
"id": string,
"import_id": string,
"line_ranges": NonNullable<Json>,
"mode": Database["public"]['Enums']["import_item_mode"],
"name": string,
"notices": NonNullable<Json>,
"position": number,
"problem": string | null,
"school_id": string,
"status": Database["public"]['Enums']["import_item_status"],
"teachers": NonNullable<Json>,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "directory_import_items"
        isOneToOne: false
        isSetofReturn: true
      } },
"claim_school_memberships":
{ Args: Record<PropertyKey, never>; Returns: {
              "is_active": boolean,"role": Database["public"]['Enums']["app_role"],"school_name": string,"school_slug": string
            }[]
                           },
"create_activity_draft":
{ Args: { "p_activity_type_id": string,"p_name": string,"p_primary_category_id": string,"p_school_id": string }; Returns: string
                           },
"create_staff_invitation":
{ Args: { "p_email": string,"p_school_id": string,"p_token_hash": string }; Returns: string
                           },
"delete_activity":
{ Args: { "p_activity_id": string }; Returns: undefined
                           },
"finish_import_items":
{ Args: { "p_import_id": string,"p_item_ids": (string)[],"p_publish": boolean }; Returns: {
              "error_code": string,"error_message": string,"item_id": string,"ok": boolean
            }[]
                           },
"fix_teacher_email":
{ Args: { "p_new_email": string,"p_old_email": string,"p_school_id": string }; Returns: string
                           },
"remove_directory_import":
{ Args: { "p_import_id": string }; Returns: number
                           },
"retire_activity_type":
{ Args: { "p_move_to"?: string,"p_type_id": string }; Returns: number
                           },
"retire_category":
{ Args: { "p_category_id": string,"p_move_to"?: string }; Returns: number
                           },
"send_interest":
{ Args: { "p_activity_id": string,"p_grade": number,"p_is_new": boolean,"p_name": string,"p_student_number": string }; Returns: undefined
                           },
"set_activity_categories":
{ Args: { "p_activity_id": string,"p_additional_category_ids"?: (string)[],"p_primary_category_id": string }; Returns: undefined
                           },
"set_activity_saved":
{ Args: { "p_activity_id": string,"p_saved": boolean }; Returns: boolean
                           },
"set_import_item_target":
{ Args: { "p_activity_id"?: string,"p_item_id": string,"p_replace"?: boolean }; Returns: string
                           },
"skip_event_day":
{ Args: { "p_day": string,"p_event_id": string }; Returns: undefined
                           },
"skip_import_items":
{ Args: { "p_import_id": string,"p_item_ids": (string)[],"p_skip": boolean }; Returns: undefined
                           },
"start_school_year":
{ Args: { "p_first_day": string,"p_last_day": string,"p_school_id": string }; Returns: number
                           },
"withdraw_interest":
{ Args: { "p_activity_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "activity_nature": "COMPETITIVE"|"RECREATIONAL"|"SERVICE"|"CREATIVE"|"ACADEMIC","answer": "YES"|"NO"|"VARIES"|"NOT_APPLICABLE","app_role": "STUDENT"|"STAFF"|"ADMIN","attendance_requirement": "REQUIRED"|"OPTIONAL"|"VARIES","event_status": "CONFIRMED"|"TENTATIVE"|"CANCELLED","event_type": "GAME"|"MEET"|"COMPETITION"|"TOURNAMENT"|"PERFORMANCE"|"CONCERT"|"VOLUNTEER_EVENT"|"TRYOUT"|"AUDITION"|"APPLICATION_DEADLINE"|"SPECIAL_MEETING"|"CONFERENCE"|"OTHER","import_item_mode": "NEW"|"FILL"|"REPLACE","import_item_status": "WAITING"|"READING"|"READY"|"FAILED"|"SKIPPED"|"PUBLISHED"|"HANDED_OVER","import_status": "FINDING"|"READING"|"CHECKING"|"DONE","join_type": "OPEN"|"APPLICATION"|"TRYOUT"|"AUDITION"|"INVITATION"|"COURSE_BASED"|"OTHER","log_action": "CLUB_ADDED"|"CLUB_EDITED"|"CLUB_DELETED"|"STATUS"|"CHECKED"|"PICTURE_ADDED"|"PICTURE_REMOVED"|"TEACHER_ADDED"|"TEACHER_REMOVED"|"ROLE"|"ACCESS_OFF"|"ACCESS_ON"|"SCHOOL_YEAR","personal_event_kind": "CLUB"|"SPORT"|"RECREATION"|"WORK"|"VOLUNTEERING"|"FAMILY"|"OTHER","profile_status": "SETUP"|"STAFF_ASSIGNED"|"INVITED"|"DRAFT"|"SUBMITTED"|"NEEDS_REVISION"|"APPROVED"|"PUBLISHED"|"INACTIVE","recurrence_type": "WEEKLY"|"BIWEEKLY"|"MONTHLY"|"VARIES","schedule_precision": "EXACT"|"APPROXIMATE"|"TENTATIVE","season": "FALL"|"WINTER"|"SPRING"|"SUMMER"|"YEAR_ROUND","team_format": "INDIVIDUAL"|"TEAM"|"BOTH"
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
            "activity_nature": ["COMPETITIVE", "RECREATIONAL", "SERVICE", "CREATIVE", "ACADEMIC"],"answer": ["YES", "NO", "VARIES", "NOT_APPLICABLE"],"app_role": ["STUDENT", "STAFF", "ADMIN"],"attendance_requirement": ["REQUIRED", "OPTIONAL", "VARIES"],"event_status": ["CONFIRMED", "TENTATIVE", "CANCELLED"],"event_type": ["GAME", "MEET", "COMPETITION", "TOURNAMENT", "PERFORMANCE", "CONCERT", "VOLUNTEER_EVENT", "TRYOUT", "AUDITION", "APPLICATION_DEADLINE", "SPECIAL_MEETING", "CONFERENCE", "OTHER"],"import_item_mode": ["NEW", "FILL", "REPLACE"],"import_item_status": ["WAITING", "READING", "READY", "FAILED", "SKIPPED", "PUBLISHED", "HANDED_OVER"],"import_status": ["FINDING", "READING", "CHECKING", "DONE"],"join_type": ["OPEN", "APPLICATION", "TRYOUT", "AUDITION", "INVITATION", "COURSE_BASED", "OTHER"],"log_action": ["CLUB_ADDED", "CLUB_EDITED", "CLUB_DELETED", "STATUS", "CHECKED", "PICTURE_ADDED", "PICTURE_REMOVED", "TEACHER_ADDED", "TEACHER_REMOVED", "ROLE", "ACCESS_OFF", "ACCESS_ON", "SCHOOL_YEAR"],"personal_event_kind": ["CLUB", "SPORT", "RECREATION", "WORK", "VOLUNTEERING", "FAMILY", "OTHER"],"profile_status": ["SETUP", "STAFF_ASSIGNED", "INVITED", "DRAFT", "SUBMITTED", "NEEDS_REVISION", "APPROVED", "PUBLISHED", "INACTIVE"],"recurrence_type": ["WEEKLY", "BIWEEKLY", "MONTHLY", "VARIES"],"schedule_precision": ["EXACT", "APPROXIMATE", "TENTATIVE"],"season": ["FALL", "WINTER", "SPRING", "SUMMER", "YEAR_ROUND"],"team_format": ["INDIVIDUAL", "TEAM", "BOTH"]
          }
        }
} as const
