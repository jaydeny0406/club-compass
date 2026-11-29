export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      academic_years: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          is_current: boolean
          label: string
          school_id: string
          starts_on: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          is_current?: boolean
          label: string
          school_id: string
          starts_on: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          is_current?: boolean
          label?: string
          school_id?: string
          starts_on?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_years_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      activities: {
        Row: {
          activity_type_id: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          official_name: string
          school_id: string
          short_name: string | null
          slug: string
          updated_at: string
        }
        Insert: {
          activity_type_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          official_name: string
          school_id: string
          short_name?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          activity_type_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          official_name?: string
          school_id?: string
          short_name?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_school_id_activity_type_id_fkey"
            columns: ["school_id", "activity_type_id"]
            isOneToOne: false
            referencedRelation: "activity_types"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "activities_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_categories: {
        Row: {
          activity_profile_id: string
          category_id: string
          is_primary: boolean
          school_id: string
        }
        Insert: {
          activity_profile_id: string
          category_id: string
          is_primary?: boolean
          school_id: string
        }
        Update: {
          activity_profile_id?: string
          category_id?: string
          is_primary?: boolean
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_categories_school_id_activity_profile_id_fkey"
            columns: ["school_id", "activity_profile_id"]
            isOneToOne: false
            referencedRelation: "activity_profiles"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "activity_categories_school_id_category_id_fkey"
            columns: ["school_id", "category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["school_id", "id"]
          },
        ]
      }
      activity_drafts: {
        Row: {
          activity_id: string
          activity_profile_id: string
          body: Json
          review_status: Database["public"]["Enums"]["profile_status"]
          revision_note: string | null
          school_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          activity_id: string
          activity_profile_id: string
          body: Json
          review_status?: Database["public"]["Enums"]["profile_status"]
          revision_note?: string | null
          school_id: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          activity_id?: string
          activity_profile_id?: string
          body?: Json
          review_status?: Database["public"]["Enums"]["profile_status"]
          revision_note?: string | null
          school_id?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "activity_drafts_school_id_activity_id_fkey"
            columns: ["school_id", "activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "activity_drafts_school_id_activity_profile_id_fkey"
            columns: ["school_id", "activity_profile_id"]
            isOneToOne: false
            referencedRelation: "activity_profiles"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "activity_drafts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_profiles: {
        Row: {
          academic_year_id: string
          activity_id: string
          additional_cost_amount: number | null
          beginner_friendly: string | null
          busy_period_notes: string | null
          capacity: number | null
          commitment_precision: string | null
          contact_method: string | null
          cost_notes: string | null
          cost_precision: string | null
          course_prerequisites: string | null
          created_at: string
          currency: string | null
          current_count: number | null
          dues_amount: number | null
          equipment: string | null
          evening: string | null
          experience_recommended: string | null
          experience_required: string | null
          full_description: string | null
          fundraising_expectations: string | null
          goals: string | null
          grade_levels: string[] | null
          id: string
          image_url: string | null
          join_method: string | null
          joining_instructions: string | null
          last_verified_at: string | null
          late_join_allowed: string | null
          major_events_per_year: number | null
          next_meeting_instructions: string | null
          october_join_allowed: string | null
          official_contact_email: string | null
          official_contact_name: string | null
          orientations: string[] | null
          other_notes: string | null
          outside_work: string | null
          overnight: string | null
          prerequisites: string | null
          published_at: string | null
          questions_instructions: string | null
          rolling_join: string | null
          schedule_notes: string | null
          schedule_precision: string | null
          school_id: string
          seasonal_changes: string | null
          short_description: string | null
          signup_url: string | null
          social_links: string[] | null
          status: Database["public"]["Enums"]["profile_status"]
          student_actions: string | null
          student_fit: string | null
          student_leaders: string | null
          tags: string[] | null
          transport_expectations: string | null
          travel: string | null
          typical_session: string | null
          updated_at: string
          updated_by: string | null
          version: number
          website_url: string | null
          weekend: string | null
          weekly_hours_max: number | null
          weekly_hours_min: number | null
          weekly_hours_typical: number | null
        }
        Insert: {
          academic_year_id: string
          activity_id: string
          additional_cost_amount?: number | null
          beginner_friendly?: string | null
          busy_period_notes?: string | null
          capacity?: number | null
          commitment_precision?: string | null
          contact_method?: string | null
          cost_notes?: string | null
          cost_precision?: string | null
          course_prerequisites?: string | null
          created_at?: string
          currency?: string | null
          current_count?: number | null
          dues_amount?: number | null
          equipment?: string | null
          evening?: string | null
          experience_recommended?: string | null
          experience_required?: string | null
          full_description?: string | null
          fundraising_expectations?: string | null
          goals?: string | null
          grade_levels?: string[] | null
          id?: string
          image_url?: string | null
          join_method?: string | null
          joining_instructions?: string | null
          last_verified_at?: string | null
          late_join_allowed?: string | null
          major_events_per_year?: number | null
          next_meeting_instructions?: string | null
          october_join_allowed?: string | null
          official_contact_email?: string | null
          official_contact_name?: string | null
          orientations?: string[] | null
          other_notes?: string | null
          outside_work?: string | null
          overnight?: string | null
          prerequisites?: string | null
          published_at?: string | null
          questions_instructions?: string | null
          rolling_join?: string | null
          schedule_notes?: string | null
          schedule_precision?: string | null
          school_id: string
          seasonal_changes?: string | null
          short_description?: string | null
          signup_url?: string | null
          social_links?: string[] | null
          status?: Database["public"]["Enums"]["profile_status"]
          student_actions?: string | null
          student_fit?: string | null
          student_leaders?: string | null
          tags?: string[] | null
          transport_expectations?: string | null
          travel?: string | null
          typical_session?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
          website_url?: string | null
          weekend?: string | null
          weekly_hours_max?: number | null
          weekly_hours_min?: number | null
          weekly_hours_typical?: number | null
        }
        Update: {
          academic_year_id?: string
          activity_id?: string
          additional_cost_amount?: number | null
          beginner_friendly?: string | null
          busy_period_notes?: string | null
          capacity?: number | null
          commitment_precision?: string | null
          contact_method?: string | null
          cost_notes?: string | null
          cost_precision?: string | null
          course_prerequisites?: string | null
          created_at?: string
          currency?: string | null
          current_count?: number | null
          dues_amount?: number | null
          equipment?: string | null
          evening?: string | null
          experience_recommended?: string | null
          experience_required?: string | null
          full_description?: string | null
          fundraising_expectations?: string | null
          goals?: string | null
          grade_levels?: string[] | null
          id?: string
          image_url?: string | null
          join_method?: string | null
          joining_instructions?: string | null
          last_verified_at?: string | null
          late_join_allowed?: string | null
          major_events_per_year?: number | null
          next_meeting_instructions?: string | null
          october_join_allowed?: string | null
          official_contact_email?: string | null
          official_contact_name?: string | null
          orientations?: string[] | null
          other_notes?: string | null
          outside_work?: string | null
          overnight?: string | null
          prerequisites?: string | null
          published_at?: string | null
          questions_instructions?: string | null
          rolling_join?: string | null
          schedule_notes?: string | null
          schedule_precision?: string | null
          school_id?: string
          seasonal_changes?: string | null
          short_description?: string | null
          signup_url?: string | null
          social_links?: string[] | null
          status?: Database["public"]["Enums"]["profile_status"]
          student_actions?: string | null
          student_fit?: string | null
          student_leaders?: string | null
          tags?: string[] | null
          transport_expectations?: string | null
          travel?: string | null
          typical_session?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
          website_url?: string | null
          weekend?: string | null
          weekly_hours_max?: number | null
          weekly_hours_min?: number | null
          weekly_hours_typical?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_profiles_school_id_academic_year_id_fkey"
            columns: ["school_id", "academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "activity_profiles_school_id_activity_id_fkey"
            columns: ["school_id", "activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "activity_profiles_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_staff: {
        Row: {
          activity_id: string
          created_at: string
          is_primary: boolean
          school_id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          activity_id: string
          created_at?: string
          is_primary?: boolean
          school_id: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          is_primary?: boolean
          school_id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_staff_school_id_activity_id_fkey"
            columns: ["school_id", "activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["school_id", "id"]
          },
          {
            foreignKeyName: "activity_staff_school_id_user_id_fkey"
            columns: ["school_id", "user_id"]
            isOneToOne: false
            referencedRelation: "school_memberships"
            referencedColumns: ["school_id", "user_id"]
          },
        ]
      }
      activity_types: {
        Row: {
          code: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          school_id: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          school_id: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_types_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          color_key: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          school_id: string
          slug: string
          updated_at: string
        }
        Insert: {
          color_key?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          school_id: string
          slug: string
          updated_at?: string
        }
        Update: {
          color_key?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          school_id?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_memberships: {
        Row: {
          created_at: string
          id: string
          joined_at: string | null
          role: Database["public"]["Enums"]["app_role"]
          school_id: string
          status: Database["public"]["Enums"]["membership_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          joined_at?: string | null
          role: Database["public"]["Enums"]["app_role"]
          school_id: string
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          joined_at?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          school_id?: string
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_memberships_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          slug: string
          staff_can_create: boolean
          staff_can_publish: boolean
          timezone: string
          updated_at: string
          website_url: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          staff_can_create?: boolean
          staff_can_publish?: boolean
          timezone: string
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          staff_can_create?: boolean
          staff_can_publish?: boolean
          timezone?: string
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_activity: {
        Args: {
          activity_name: string
          target_school: string
          target_year: string
          type_id: string
        }
        Returns: string
      }
      review_activity: {
        Args: {
          decision: string
          expected_version: number
          note?: string
          profile_id: string
        }
        Returns: Json
      }
      save_activity_draft: {
        Args: { body: Json; expected_version: number; profile_id: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "STUDENT" | "STAFF" | "ADMIN"
      membership_status: "INVITED" | "ACTIVE" | "SUSPENDED" | "REMOVED"
      profile_status:
        | "SETUP"
        | "STAFF_ASSIGNED"
        | "INVITED"
        | "DRAFT"
        | "SUBMITTED"
        | "NEEDS_REVISION"
        | "APPROVED"
        | "PUBLISHED"
        | "INACTIVE"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["STUDENT", "STAFF", "ADMIN"],
      membership_status: ["INVITED", "ACTIVE", "SUSPENDED", "REMOVED"],
      profile_status: [
        "SETUP",
        "STAFF_ASSIGNED",
        "INVITED",
        "DRAFT",
        "SUBMITTED",
        "NEEDS_REVISION",
        "APPROVED",
        "PUBLISHED",
        "INACTIVE",
      ],
    },
  },
} as const

