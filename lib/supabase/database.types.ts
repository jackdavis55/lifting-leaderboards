
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "account_deletion_requests": {
                  Row: {
                    "id": string,"requested_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"requested_at"?: string,"user_id": string
                  }
                  Update: {
                    "id"?: string,"requested_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"benchmark_datasets": {
                  Row: {
                    "active": boolean,"created_at": string,"effective_date": string,"exercise_mapping": NonNullable<Json>,"id": string,"license_metadata": NonNullable<Json>,"methodology": string,"population": string,"provider": string,"source_url": string,"units": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"effective_date": string,"exercise_mapping": NonNullable<Json>,"id"?: string,"license_metadata": NonNullable<Json>,"methodology": string,"population": string,"provider": string,"source_url": string,"units": string,"version": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"effective_date"?: string,"exercise_mapping"?: NonNullable<Json>,"id"?: string,"license_metadata"?: NonNullable<Json>,"methodology"?: string,"population"?: string,"provider"?: string,"source_url"?: string,"units"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"benchmark_results": {
                  Row: {
                    "attempt_id": string,"comparison_type": string,"computed_at": string,"dataset_id": string,"id": string,"level": string | null,"percentile_high": number | null,"percentile_low": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt_id": string,"comparison_type": string,"computed_at"?: string,"dataset_id": string,"id"?: string,"level"?: string | null,"percentile_high"?: number | null,"percentile_low"?: number | null
                  }
                  Update: {
                    "attempt_id"?: string,"comparison_type"?: string,"computed_at"?: string,"dataset_id"?: string,"id"?: string,"level"?: string | null,"percentile_high"?: number | null,"percentile_low"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "benchmark_results_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "lift_attempts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "benchmark_results_dataset_id_fkey"
      columns: ["dataset_id"]
isOneToOne: false
      referencedRelation: "benchmark_datasets"
      referencedColumns: ["id"]
    }
                  ]
                },"benchmark_thresholds": {
                  Row: {
                    "age_range": unknown,"bodyweight_range": unknown,"dataset_id": string,"exercise_id": string,"id": string,"load_kg": number,"percentile": number,"sex_category": Database["public"]['Enums']["sex_category"]
                  }
                  ComputedFields: never
                  Insert: {
                    "age_range"?: unknown,"bodyweight_range"?: unknown,"dataset_id": string,"exercise_id": string,"id"?: string,"load_kg": number,"percentile": number,"sex_category": Database["public"]['Enums']["sex_category"]
                  }
                  Update: {
                    "age_range"?: unknown,"bodyweight_range"?: unknown,"dataset_id"?: string,"exercise_id"?: string,"id"?: string,"load_kg"?: number,"percentile"?: number,"sex_category"?: Database["public"]['Enums']["sex_category"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "benchmark_thresholds_dataset_id_fkey"
      columns: ["dataset_id"]
isOneToOne: false
      referencedRelation: "benchmark_datasets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "benchmark_thresholds_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    }
                  ]
                },"exercises": {
                  Row: {
                    "active": boolean,"allows_zero": boolean,"id": string,"maximum_kg": number,"measurement_convention": string,"name": string,"review_above_kg": number,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"allows_zero"?: boolean,"id"?: string,"maximum_kg": number,"measurement_convention": string,"name": string,"review_above_kg": number,"slug": string,"sort_order": number
                  }
                  Update: {
                    "active"?: boolean,"allows_zero"?: boolean,"id"?: string,"maximum_kg"?: number,"measurement_convention"?: string,"name"?: string,"review_above_kg"?: number,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"lift_attempts": {
                  Row: {
                    "age_category_snapshot": Database["public"]['Enums']["age_category"],"age_years_snapshot": number | null,"bodyweight_kg": number,"created_at": string,"exercise_id": string,"id": string,"load_kg": number,"needs_review": boolean,"notes": string | null,"performed_on": string,"request_id": string,"sex_snapshot": Database["public"]['Enums']["sex_category"],"status": Database["public"]['Enums']["attempt_status"],"supersedes_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "age_category_snapshot": Database["public"]['Enums']["age_category"],"age_years_snapshot"?: number | null,"bodyweight_kg": number,"created_at"?: string,"exercise_id": string,"id"?: string,"load_kg": number,"needs_review"?: boolean,"notes"?: string | null,"performed_on": string,"request_id": string,"sex_snapshot": Database["public"]['Enums']["sex_category"],"status"?: Database["public"]['Enums']["attempt_status"],"supersedes_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "age_category_snapshot"?: Database["public"]['Enums']["age_category"],"age_years_snapshot"?: number | null,"bodyweight_kg"?: number,"created_at"?: string,"exercise_id"?: string,"id"?: string,"load_kg"?: number,"needs_review"?: boolean,"notes"?: string | null,"performed_on"?: string,"request_id"?: string,"sex_snapshot"?: Database["public"]['Enums']["sex_category"],"status"?: Database["public"]['Enums']["attempt_status"],"supersedes_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lift_attempts_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lift_attempts_supersedes_id_fkey"
      columns: ["supersedes_id"]
isOneToOne: true
      referencedRelation: "lift_attempts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lift_attempts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"moderation_events": {
                  Row: {
                    "action": Database["public"]['Enums']["attempt_status"],"actor_id": string | null,"attempt_id": string,"created_at": string,"id": string,"reason": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": Database["public"]['Enums']["attempt_status"],"actor_id"?: string | null,"attempt_id": string,"created_at"?: string,"id"?: string,"reason": string
                  }
                  Update: {
                    "action"?: Database["public"]['Enums']["attempt_status"],"actor_id"?: string | null,"attempt_id"?: string,"created_at"?: string,"id"?: string,"reason"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "moderation_events_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "lift_attempts"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "age_category": Database["public"]['Enums']["age_category"],"age_years": number | null,"bodyweight_consent_at": string | null,"bodyweight_kg": number,"consent_at": string | null,"consent_version": string | null,"created_at": string,"display_name": string,"id": string,"public_id": string,"public_opt_in": boolean,"sex_category": Database["public"]['Enums']["sex_category"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "age_category": Database["public"]['Enums']["age_category"],"age_years"?: number | null,"bodyweight_consent_at"?: string | null,"bodyweight_kg": number,"consent_at"?: string | null,"consent_version"?: string | null,"created_at"?: string,"display_name": string,"id": string,"public_id"?: string,"public_opt_in"?: boolean,"sex_category": Database["public"]['Enums']["sex_category"],"updated_at"?: string
                  }
                  Update: {
                    "age_category"?: Database["public"]['Enums']["age_category"],"age_years"?: number | null,"bodyweight_consent_at"?: string | null,"bodyweight_kg"?: number,"consent_at"?: string | null,"consent_version"?: string | null,"created_at"?: string,"display_name"?: string,"id"?: string,"public_id"?: string,"public_opt_in"?: boolean,"sex_category"?: Database["public"]['Enums']["sex_category"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_roles": {
                  Row: {
                    "role": Database["public"]['Enums']["user_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "role"?: Database["public"]['Enums']["user_role"],"user_id": string
                  }
                  Update: {
                    "role"?: Database["public"]['Enums']["user_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_deletion_requests":
{ Args: Record<PropertyKey, never>; Returns: {
              "request_id": string,"requested_at": string
            }[]
                           },
"admin_moderation_queue":
{ Args: { "p_offset"?: number,"p_status"?: string }; Returns: {
              "alias": string,"attempt_id": string,"exercise_name": string,"load_kg": number,"needs_review": boolean,"performed_on": string,"status": Database["public"]['Enums']["attempt_status"]
            }[]
                           },
"export_my_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_leaderboard":
{ Args: { "age_filter"?: Database["public"]['Enums']["age_category"],"exercise_slug"?: string,"mode"?: string,"offset"?: number,"page_size"?: number,"sex_filter"?: Database["public"]['Enums']["sex_category"],"verified_only"?: boolean }; Returns: {
              "age_category": Database["public"]['Enums']["age_category"],"alias": string,"bodyweight_kg": number,"completion": number,"lifts": Json,"public_id": string,"rank": number,"score": number,"sex_category": Database["public"]['Enums']["sex_category"],"verified": boolean
            }[]
                           },
"get_my_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"moderate_attempt":
{ Args: { "p_attempt": string,"p_reason": string,"p_status": Database["public"]['Enums']["attempt_status"] }; Returns: undefined
                           },
"request_account_deletion":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"submit_attempt":
{ Args: { "p_date": string,"p_exercise": string,"p_load": number,"p_notes"?: string,"p_request": string,"p_supersedes"?: string,"p_weight"?: number }; Returns: string
                           },
"update_profile":
{ Args: { "p_age": number,"p_age_band": Database["public"]['Enums']["age_category"],"p_alias": string,"p_public": boolean,"p_sex": Database["public"]['Enums']["sex_category"],"p_share_bodyweight"?: boolean,"p_weight": number }; Returns: undefined
                           },
"withdraw_attempt":
{ Args: { "p_attempt": string }; Returns: undefined
                           }
          }
          Enums: {
            "age_category": "18-29"|"30-39"|"40-49"|"50-59"|"60-69"|"70+","attempt_status": "submitted"|"verified"|"rejected"|"withdrawn"|"superseded","sex_category": "male"|"female"|"prefer_not_to_say","user_role": "member"|"admin"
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
            "age_category": ["18-29", "30-39", "40-49", "50-59", "60-69", "70+"],"attempt_status": ["submitted", "verified", "rejected", "withdrawn", "superseded"],"sex_category": ["male", "female", "prefer_not_to_say"],"user_role": ["member", "admin"]
          }
        }
} as const
