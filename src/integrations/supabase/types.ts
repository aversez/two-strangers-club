export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity: string
          entity_id: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity: string
          entity_id?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity?: string
          entity_id?: string | null
          id?: string
        }
        Relationships: []
      }
      blocks: {
        Row: {
          blocked_profile_id: string
          blocker_profile_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          blocked_profile_id: string
          blocker_profile_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_profile_id?: string
          blocker_profile_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_profile_id_fkey"
            columns: ["blocked_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_profile_id_fkey"
            columns: ["blocker_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      connection_requests: {
        Row: {
          created_at: string
          from_profile_id: string
          id: string
          in_common: string | null
          is_demo: boolean
          looking_for: string | null
          responded_at: string | null
          response_message: string | null
          sender_reply: string | null
          status: Database["public"]["Enums"]["connection_request_status"]
          to_profile_id: string
          why: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_profile_id: string
          id?: string
          in_common?: string | null
          is_demo?: boolean
          looking_for?: string | null
          responded_at?: string | null
          response_message?: string | null
          sender_reply?: string | null
          status?: Database["public"]["Enums"]["connection_request_status"]
          to_profile_id: string
          why: string
        }
        Update: {
          created_at?: string
          from_profile_id?: string
          id?: string
          in_common?: string | null
          is_demo?: boolean
          looking_for?: string | null
          responded_at?: string | null
          response_message?: string | null
          sender_reply?: string | null
          status?: Database["public"]["Enums"]["connection_request_status"]
          to_profile_id?: string
          why?: string
        }
        Relationships: [
          {
            foreignKeyName: "connection_requests_from_profile_id_fkey"
            columns: ["from_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connection_requests_to_profile_id_fkey"
            columns: ["to_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      connections: {
        Row: {
          created_at: string
          id: string
          profile_a: string
          profile_b: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          profile_a: string
          profile_b: string
        }
        Update: {
          created_at?: string
          id?: string
          profile_a?: string
          profile_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "connections_profile_a_fkey"
            columns: ["profile_a"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connections_profile_b_fkey"
            columns: ["profile_b"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      couples: {
        Row: {
          bio: string | null
          created_at: string
          display_name: string
          id: string
          invite_code: string
          is_demo: boolean
          partner_profile_id: string | null
          primary_profile_id: string
          status: Database["public"]["Enums"]["couple_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          display_name: string
          id?: string
          invite_code: string
          is_demo?: boolean
          partner_profile_id?: string | null
          primary_profile_id: string
          status?: Database["public"]["Enums"]["couple_status"]
          updated_at?: string
        }
        Update: {
          bio?: string | null
          created_at?: string
          display_name?: string
          id?: string
          invite_code?: string
          is_demo?: boolean
          partner_profile_id?: string | null
          primary_profile_id?: string
          status?: Database["public"]["Enums"]["couple_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "couples_partner_profile_id_fkey"
            columns: ["partner_profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "couples_primary_profile_id_fkey"
            columns: ["primary_profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      discovery_preferences: {
        Row: {
          account_types: Database["public"]["Enums"]["account_type"][]
          max_age: number
          min_age: number
          profile_id: string
          same_country_only: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_types?: Database["public"]["Enums"]["account_type"][]
          max_age?: number
          min_age?: number
          profile_id: string
          same_country_only?: boolean
          updated_at?: string
        }
        Update: {
          account_types?: Database["public"]["Enums"]["account_type"][]
          max_age?: number
          min_age?: number
          profile_id?: string
          same_country_only?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discovery_preferences_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_status: {
        Row: {
          onboarding_completed_at: string | null
          profile_id: string
          review_note: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["membership_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          onboarding_completed_at?: string | null
          profile_id: string
          review_note?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
        }
        Update: {
          onboarding_completed_at?: string | null
          profile_id?: string
          review_note?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_status_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      profile_interactions: {
        Row: {
          actor_profile_id: string
          created_at: string
          id: string
          kind: string
          target_profile_id: string
        }
        ComputedFields: never
        Insert: {
          actor_profile_id: string
          created_at?: string
          id?: string
          kind: string
          target_profile_id: string
        }
        Update: {
          actor_profile_id?: string
          created_at?: string
          id?: string
          kind?: string
          target_profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_interactions_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_interactions_target_profile_id_fkey"
            columns: ["target_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_private: {
        Row: {
          date_of_birth: string | null
          guidelines_accepted_at: string | null
          phone: string | null
          privacy_accepted_at: string | null
          profile_id: string
          terms_accepted_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          date_of_birth?: string | null
          guidelines_accepted_at?: string | null
          phone?: string | null
          privacy_accepted_at?: string | null
          profile_id: string
          terms_accepted_at?: string | null
          updated_at?: string
        }
        Update: {
          date_of_birth?: string | null
          guidelines_accepted_at?: string | null
          phone?: string | null
          privacy_accepted_at?: string | null
          profile_id?: string
          terms_accepted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_private_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"]
          avatar_url: string | null
          bio: string | null
          city: string | null
          country: string | null
          created_at: string
          display_name: string
          field_visibility: NonNullable<Json>
          gender: string | null
          id: string
          intentions: string[]
          interests: string[]
          is_demo: boolean
          languages: string[]
          lifestyle: string[]
          personal_values: string[]
          personality: string[]
          photos: string[]
          preferred_locale: string
          profession: string | null
          relationship_status: string | null
          travel_styles: string[]
          updated_at: string
          user_id: string | null
          visibility: Database["public"]["Enums"]["visibility_level"]
        }
        ComputedFields: never
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"]
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          display_name?: string
          field_visibility?: NonNullable<Json>
          gender?: string | null
          id?: string
          intentions?: string[]
          interests?: string[]
          is_demo?: boolean
          languages?: string[]
          lifestyle?: string[]
          personal_values?: string[]
          personality?: string[]
          photos?: string[]
          preferred_locale?: string
          profession?: string | null
          relationship_status?: string | null
          travel_styles?: string[]
          updated_at?: string
          user_id?: string | null
          visibility?: Database["public"]["Enums"]["visibility_level"]
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"]
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          display_name?: string
          field_visibility?: NonNullable<Json>
          gender?: string | null
          id?: string
          intentions?: string[]
          interests?: string[]
          is_demo?: boolean
          languages?: string[]
          lifestyle?: string[]
          personal_values?: string[]
          personality?: string[]
          photos?: string[]
          preferred_locale?: string
          profession?: string | null
          relationship_status?: string | null
          travel_styles?: string[]
          updated_at?: string
          user_id?: string | null
          visibility?: Database["public"]["Enums"]["visibility_level"]
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_profile_id: string
          resolved_by: string | null
          status: string
          target_profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_profile_id: string
          resolved_by?: string | null
          status?: string
          target_profile_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_profile_id?: string
          resolved_by?: string | null
          status?: string
          target_profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_profile_id_fkey"
            columns: ["reporter_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_target_profile_id_fkey"
            columns: ["target_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_invites: {
        Row: {
          created_at: string
          email: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          email?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verification_requests: {
        Row: {
          created_at: string
          id: string
          kind: string
          note: string | null
          profile_id: string
          reviewed_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          note?: string | null
          profile_id: string
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          profile_id?: string
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_requests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_list_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_type: Database["public"]["Enums"]["account_type"]
          age: number
          city: string
          country: string
          created_at: string
          display_name: string
          email: string
          id: string
          is_demo: boolean
          onboarding_completed_at: string
          roles: string[]
          status: Database["public"]["Enums"]["membership_status"]
        }[]
      }
      admin_set_member_status: {
        Args: {
          _note?: string
          _profile_id: string
          _status: Database["public"]["Enums"]["membership_status"]
        }
        Returns: undefined
      }
      admin_set_role: {
        Args: {
          _grant: boolean
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
      block_member: { Args: { _target: string }; Returns: undefined }
      complete_onboarding: {
        Args: {
          _accept_guidelines: boolean
          _accept_privacy: boolean
          _accept_terms: boolean
          _date_of_birth: string
        }
        Returns: Database["public"]["Enums"]["membership_status"]
      }
      create_couple: {
        Args: { _display_name: string }
        Returns: {
          bio: string | null
          created_at: string
          display_name: string
          id: string
          invite_code: string
          is_demo: boolean
          partner_profile_id: string | null
          primary_profile_id: string
          status: Database["public"]["Enums"]["couple_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "couples"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fv_ok: {
        Args: {
          _compatible: boolean
          _connected: boolean
          _field: string
          _fv: Json
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_approved: { Args: { _profile_id: string }; Returns: boolean }
      is_my_partner: { Args: { _profile_id: string }; Returns: boolean }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      join_couple: {
        Args: { _invite_code: string }
        Returns: {
          bio: string | null
          created_at: string
          display_name: string
          id: string
          invite_code: string
          is_demo: boolean
          partner_profile_id: string | null
          primary_profile_id: string
          status: Database["public"]["Enums"]["couple_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "couples"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      member_cards: {
        Args: { _ids?: string[] }
        Returns: {
          account_type: Database["public"]["Enums"]["account_type"]
          age: number
          avatar_url: string
          bio: string
          city: string
          connection_state: string
          country: string
          display_name: string
          gender: string
          id: string
          intentions: string[]
          interests: string[]
          is_demo: boolean
          languages: string[]
          lifestyle: string[]
          liked: boolean
          partner_age: number
          partner_name: string
          personal_values: string[]
          personality: string[]
          photos: string[]
          profession: string
          relationship_status: string
          request_id: string
          saved: boolean
          travel_styles: string[]
        }[]
      }
      my_blocked_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          blocked_at: string
          display_name: string
          id: string
        }[]
      }
      my_entity_id: { Args: Record<PropertyKey, never>; Returns: string }
      remove_connection: { Args: { _other: string }; Returns: undefined }
      respond_connection_request: {
        Args: { _action: string; _message?: string; _request_id: string }
        Returns: Database["public"]["Enums"]["connection_request_status"]
      }
      send_connection_request: {
        Args: {
          _in_common: string
          _looking_for: string
          _to: string
          _why: string
        }
        Returns: string
      }
      setting_bool: {
        Args: { _default: boolean; _key: string }
        Returns: boolean
      }
      setting_int: { Args: { _default: number; _key: string }; Returns: number }
    }
    Enums: {
      account_type: "individual" | "couple"
      app_role:
        | "super_admin"
        | "admin"
        | "moderator"
        | "event_manager"
        | "partner"
        | "support_agent"
        | "member"
      connection_request_status:
        | "pending"
        | "info_requested"
        | "accepted"
        | "declined"
        | "ignored"
        | "withdrawn"
      couple_status: "pending" | "active" | "dissolved"
      membership_status:
        | "application_submitted"
        | "verification_pending"
        | "under_review"
        | "approved"
        | "rejected"
        | "suspended"
      visibility_level: "members" | "compatible" | "connections" | "private"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      account_type: ["individual", "couple"],
      app_role: [
        "super_admin",
        "admin",
        "moderator",
        "event_manager",
        "partner",
        "support_agent",
        "member",
      ],
      connection_request_status: [
        "pending",
        "info_requested",
        "accepted",
        "declined",
        "ignored",
        "withdrawn",
      ],
      couple_status: ["pending", "active", "dissolved"],
      membership_status: [
        "application_submitted",
        "verification_pending",
        "under_review",
        "approved",
        "rejected",
        "suspended",
      ],
      visibility_level: ["members", "compatible", "connections", "private"],
    },
  },
} as const
