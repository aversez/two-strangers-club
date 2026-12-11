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
      ai_recommendation_runs: {
        Row: {
          created_at: string
          id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          profile_id: string
        }
        Update: {
          created_at?: string
          id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_recommendation_runs_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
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
      comments: {
        Row: {
          author_profile_id: string
          body: string
          created_at: string
          id: string
          is_demo: boolean
          mentioned_profile_ids: string[]
          parent_id: string | null
          post_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          author_profile_id: string
          body: string
          created_at?: string
          id?: string
          is_demo?: boolean
          mentioned_profile_ids?: string[]
          parent_id?: string | null
          post_id: string
          status?: string
        }
        Update: {
          author_profile_id?: string
          body?: string
          created_at?: string
          id?: string
          is_demo?: boolean
          mentioned_profile_ids?: string[]
          parent_id?: string | null
          post_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_profile_id_fkey"
            columns: ["author_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      communities: {
        Row: {
          created_at: string
          description: string
          id: string
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      community_memberships: {
        Row: {
          community_id: string
          joined_at: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          community_id: string
          joined_at?: string
          profile_id: string
        }
        Update: {
          community_id?: string
          joined_at?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_memberships_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_memberships_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      concierge_requests: {
        Row: {
          created_at: string
          details: string
          handled_by: string | null
          id: string
          profile_id: string
          staff_reply: string | null
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details: string
          handled_by?: string | null
          id?: string
          profile_id: string
          staff_reply?: string | null
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: string
          handled_by?: string | null
          id?: string
          profile_id?: string
          staff_reply?: string | null
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "concierge_requests_profile_id_fkey"
            columns: ["profile_id"]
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
      consent_records: {
        Row: {
          action: string
          created_at: string
          document: string
          id: string
          profile_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          action?: string
          created_at?: string
          document: string
          id?: string
          profile_id: string
          version: string
        }
        Update: {
          action?: string
          created_at?: string
          document?: string
          id?: string
          profile_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "consent_records_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_participants: {
        Row: {
          conversation_id: string
          joined_at: string
          last_read_at: string | null
          profile_id: string
          typing_at: string | null
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          joined_at?: string
          last_read_at?: string | null
          profile_id: string
          typing_at?: string | null
        }
        Update: {
          conversation_id?: string
          joined_at?: string
          last_read_at?: string | null
          profile_id?: string
          typing_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_participants_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          last_message_at: string | null
          owner_profile_id: string | null
          request_status: string
          requested_by: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          last_message_at?: string | null
          owner_profile_id?: string | null
          request_status?: string
          requested_by?: string | null
          title?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          last_message_at?: string | null
          owner_profile_id?: string | null
          request_status?: string
          requested_by?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_owner_profile_id_fkey"
            columns: ["owner_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_requested_by_fkey"
            columns: ["requested_by"]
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
      event_bookings: {
        Row: {
          attendee_nickname: string | null
          attendee_visibility: string
          checked_in_at: string | null
          checked_in_by: string | null
          created_at: string
          decided_by: string | null
          event_id: string
          id: string
          note: string | null
          profile_id: string
          seats: number
          status: string
          ticket_code: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendee_nickname?: string | null
          attendee_visibility?: string
          checked_in_at?: string | null
          checked_in_by?: string | null
          created_at?: string
          decided_by?: string | null
          event_id: string
          id?: string
          note?: string | null
          profile_id: string
          seats: number
          status: string
          ticket_code?: string | null
          updated_at?: string
        }
        Update: {
          attendee_nickname?: string | null
          attendee_visibility?: string
          checked_in_at?: string | null
          checked_in_by?: string | null
          created_at?: string
          decided_by?: string | null
          event_id?: string
          id?: string
          note?: string | null
          profile_id?: string
          seats?: number
          status?: string
          ticket_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_bookings_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_bookings_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_private: {
        Row: {
          address: string | null
          arrival_notes: string | null
          checkin_code: string | null
          event_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          arrival_notes?: string | null
          checkin_code?: string | null
          event_id: string
        }
        Update: {
          address?: string | null
          arrival_notes?: string | null
          checkin_code?: string | null
          event_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_private_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          area: string | null
          audience: string
          booking_mode: string
          cancellation_policy: string | null
          capacity: number
          category: string
          city: string
          cover_image: string | null
          created_at: string
          created_by: string | null
          delayed_address: boolean
          description: string
          early_access_until: string | null
          ends_at: string | null
          host_profile_id: string | null
          hotel_stars: number | null
          id: string
          includes: string | null
          is_demo: boolean
          is_exclusive: boolean
          is_signature: boolean
          member_discount_percent: number
          member_hosted: boolean
          moderation_note: string | null
          moderation_state: string
          organizer_name: string
          price_cents: number
          registration_deadline: string | null
          requirements: string | null
          self_checkin_after_minutes: number
          self_checkin_before_minutes: number
          starts_at: string
          status: string
          summary: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          audience?: string
          booking_mode?: string
          cancellation_policy?: string | null
          capacity: number
          category: string
          city: string
          cover_image?: string | null
          created_at?: string
          created_by?: string | null
          delayed_address?: boolean
          description?: string
          early_access_until?: string | null
          ends_at?: string | null
          host_profile_id?: string | null
          hotel_stars?: number | null
          id?: string
          includes?: string | null
          is_demo?: boolean
          is_exclusive?: boolean
          is_signature?: boolean
          member_discount_percent?: number
          member_hosted?: boolean
          moderation_note?: string | null
          moderation_state?: string
          organizer_name?: string
          price_cents?: number
          registration_deadline?: string | null
          requirements?: string | null
          self_checkin_after_minutes?: number
          self_checkin_before_minutes?: number
          starts_at: string
          status?: string
          summary?: string
          title: string
          updated_at?: string
        }
        Update: {
          area?: string | null
          audience?: string
          booking_mode?: string
          cancellation_policy?: string | null
          capacity?: number
          category?: string
          city?: string
          cover_image?: string | null
          created_at?: string
          created_by?: string | null
          delayed_address?: boolean
          description?: string
          early_access_until?: string | null
          ends_at?: string | null
          host_profile_id?: string | null
          hotel_stars?: number | null
          id?: string
          includes?: string | null
          is_demo?: boolean
          is_exclusive?: boolean
          is_signature?: boolean
          member_discount_percent?: number
          member_hosted?: boolean
          moderation_note?: string | null
          moderation_state?: string
          organizer_name?: string
          price_cents?: number
          registration_deadline?: string | null
          requirements?: string | null
          self_checkin_after_minutes?: number
          self_checkin_before_minutes?: number
          starts_at?: string
          status?: string
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_host_profile_id_fkey"
            columns: ["host_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followed_profile_id: string
          follower_profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followed_profile_id: string
          follower_profile_id: string
        }
        Update: {
          created_at?: string
          followed_profile_id?: string
          follower_profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followed_profile_id_fkey"
            columns: ["followed_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_profile_id_fkey"
            columns: ["follower_profile_id"]
            isOneToOne: false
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
      membership_plans: {
        Row: {
          audience: Database["public"]["Enums"]["account_type"]
          benefits: NonNullable<Json>
          created_at: string
          entitlements: NonNullable<Json>
          id: string
          is_active: boolean
          limits: NonNullable<Json>
          monthly_points: number
          name: string
          price_monthly_cents: number
          price_yearly_cents: number
          slug: string
          tagline: NonNullable<Json>
          tier_rank: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience: Database["public"]["Enums"]["account_type"]
          benefits?: NonNullable<Json>
          created_at?: string
          entitlements?: NonNullable<Json>
          id?: string
          is_active?: boolean
          limits?: NonNullable<Json>
          monthly_points?: number
          name: string
          price_monthly_cents?: number
          price_yearly_cents?: number
          slug: string
          tagline?: NonNullable<Json>
          tier_rank: number
          updated_at?: string
        }
        Update: {
          audience?: Database["public"]["Enums"]["account_type"]
          benefits?: NonNullable<Json>
          created_at?: string
          entitlements?: NonNullable<Json>
          id?: string
          is_active?: boolean
          limits?: NonNullable<Json>
          monthly_points?: number
          name?: string
          price_monthly_cents?: number
          price_yearly_cents?: number
          slug?: string
          tagline?: NonNullable<Json>
          tier_rank?: number
          updated_at?: string
        }
        Relationships: []
      }
      message_reactions: {
        Row: {
          conversation_id: string
          kind: string | null
          message_id: string
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          kind?: string | null
          message_id: string
          profile_id: string
          updated_at?: string
        }
        Update: {
          conversation_id?: string
          kind?: string | null
          message_id?: string
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          audio_path: string | null
          audio_seconds: number | null
          body: string
          conversation_id: string
          created_at: string
          id: string
          image_path: string | null
          sender_profile_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          audio_path?: string | null
          audio_seconds?: number | null
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          image_path?: string | null
          sender_profile_id: string
          status?: string
        }
        Update: {
          audio_path?: string | null
          audio_seconds?: number | null
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          image_path?: string | null
          sender_profile_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_profile_id_fkey"
            columns: ["sender_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_actions: {
        Row: {
          action: string
          created_at: string
          id: string
          moderator_id: string
          reason: string | null
          report_id: string | null
          target_profile_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          moderator_id: string
          reason?: string | null
          report_id?: string | null
          target_profile_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          moderator_id?: string
          reason?: string | null
          report_id?: string | null
          target_profile_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "moderation_actions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_actions_target_profile_id_fkey"
            columns: ["target_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          enabled: boolean
          profile_id: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          profile_id: string
          type: string
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          profile_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_profile_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          preview: string | null
          profile_id: string
          pushed_at: string | null
          read_at: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          actor_profile_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          preview?: string | null
          profile_id: string
          pushed_at?: string | null
          read_at?: string | null
          type: string
        }
        Update: {
          actor_profile_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          preview?: string | null
          profile_id?: string
          pushed_at?: string | null
          read_at?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event_ref: string | null
          from_status: string | null
          id: string
          payment_id: string
          to_status: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_ref?: string | null
          from_status?: string | null
          id?: string
          payment_id: string
          to_status: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_ref?: string | null
          from_status?: string | null
          id?: string
          payment_id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_cents: number
          billing_interval: string | null
          booking_id: string | null
          created_at: string
          created_by: string | null
          currency: string
          description: string
          event_id: string | null
          id: string
          idempotency_key: string
          is_demo: boolean
          plan_id: string | null
          profile_id: string | null
          provider: string
          provider_ref: string | null
          purpose: string
          settled_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          billing_interval?: string | null
          booking_id?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          description: string
          event_id?: string | null
          id?: string
          idempotency_key: string
          is_demo?: boolean
          plan_id?: string | null
          profile_id?: string | null
          provider?: string
          provider_ref?: string | null
          purpose: string
          settled_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          billing_interval?: string | null
          booking_id?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string
          event_id?: string | null
          id?: string
          idempotency_key?: string
          is_demo?: boolean
          plan_id?: string | null
          profile_id?: string | null
          provider?: string
          provider_ref?: string | null
          purpose?: string
          settled_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "event_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "membership_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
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
      poll_votes: {
        Row: {
          created_at: string
          option_index: number
          post_id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          option_index: number
          post_id: string
          profile_id: string
        }
        Update: {
          created_at?: string
          option_index?: number
          post_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_votes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_votes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_reactions: {
        Row: {
          created_at: string
          kind: string
          post_id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          kind?: string
          post_id: string
          profile_id: string
        }
        Update: {
          created_at?: string
          kind?: string
          post_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_reactions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_profile_id: string
          body: string
          community_id: string | null
          created_at: string
          id: string
          image_path: string | null
          is_demo: boolean
          kind: string
          mentioned_profile_ids: string[]
          poll_options: string[]
          status: string
          video_path: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          author_profile_id: string
          body: string
          community_id?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          is_demo?: boolean
          kind?: string
          mentioned_profile_ids?: string[]
          poll_options?: string[]
          status?: string
          video_path?: string | null
          visibility?: string
        }
        Update: {
          author_profile_id?: string
          body?: string
          community_id?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          is_demo?: boolean
          kind?: string
          mentioned_profile_ids?: string[]
          poll_options?: string[]
          status?: string
          video_path?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_profile_id_fkey"
            columns: ["author_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      presence_checkins: {
        Row: {
          audience: string
          city: string
          created_at: string
          ended_at: string | null
          event_id: string | null
          expires_at: string
          id: string
          open_to_meet: boolean
          place_kind: string
          place_name: string
          profile_id: string
          show_place: boolean
        }
        ComputedFields: never
        Insert: {
          audience?: string
          city: string
          created_at?: string
          ended_at?: string | null
          event_id?: string | null
          expires_at: string
          id?: string
          open_to_meet?: boolean
          place_kind: string
          place_name: string
          profile_id: string
          show_place?: boolean
        }
        Update: {
          audience?: string
          city?: string
          created_at?: string
          ended_at?: string | null
          event_id?: string | null
          expires_at?: string
          id?: string
          open_to_meet?: boolean
          place_kind?: string
          place_name?: string
          profile_id?: string
          show_place?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "presence_checkins_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presence_checkins_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      presence_invites: {
        Row: {
          created_at: string
          from_profile_id: string
          id: string
          message: string | null
          presence_id: string
          responded_at: string | null
          status: string
          to_profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_profile_id: string
          id?: string
          message?: string | null
          presence_id: string
          responded_at?: string | null
          status?: string
          to_profile_id: string
        }
        Update: {
          created_at?: string
          from_profile_id?: string
          id?: string
          message?: string | null
          presence_id?: string
          responded_at?: string | null
          status?: string
          to_profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "presence_invites_from_profile_id_fkey"
            columns: ["from_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presence_invites_presence_id_fkey"
            columns: ["presence_id"]
            isOneToOne: false
            referencedRelation: "presence_checkins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presence_invites_to_profile_id_fkey"
            columns: ["to_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
          allow_message_requests: boolean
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
          allow_message_requests?: boolean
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
          allow_message_requests?: boolean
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
      push_tokens: {
        Row: {
          created_at: string
          id: string
          last_seen_at: string
          profile_id: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_seen_at?: string
          profile_id: string
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_seen_at?: string
          profile_id?: string
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendation_briefs: {
        Row: {
          activities: string[]
          ai_consent_at: string | null
          destinations: string
          event_categories: string[]
          field_visibility: NonNullable<Json>
          interests_text: string
          open_to_local_invites: boolean
          period_from: string | null
          period_to: string | null
          plans_text: string
          profile_id: string
          result: Json | null
          result_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activities?: string[]
          ai_consent_at?: string | null
          destinations?: string
          event_categories?: string[]
          field_visibility?: NonNullable<Json>
          interests_text?: string
          open_to_local_invites?: boolean
          period_from?: string | null
          period_to?: string | null
          plans_text?: string
          profile_id: string
          result?: Json | null
          result_at?: string | null
          updated_at?: string
        }
        Update: {
          activities?: string[]
          ai_consent_at?: string | null
          destinations?: string
          event_categories?: string[]
          field_visibility?: NonNullable<Json>
          interests_text?: string
          open_to_local_invites?: boolean
          period_from?: string | null
          period_to?: string | null
          plans_text?: string
          profile_id?: string
          result?: Json | null
          result_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recommendation_briefs_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendation_dismissals: {
        Row: {
          category: string | null
          created_at: string
          profile_id: string
          reason: string
          target_id: string
          target_kind: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          profile_id: string
          reason: string
          target_id: string
          target_kind: string
        }
        Update: {
          category?: string | null
          created_at?: string
          profile_id?: string
          reason?: string
          target_id?: string
          target_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "recommendation_dismissals_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          comment_id: string | null
          content_snapshot: string | null
          created_at: string
          details: string | null
          event_id: string | null
          id: string
          message_id: string | null
          post_id: string | null
          reason: string
          reporter_profile_id: string
          resolved_by: string | null
          status: string
          target_profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment_id?: string | null
          content_snapshot?: string | null
          created_at?: string
          details?: string | null
          event_id?: string | null
          id?: string
          message_id?: string | null
          post_id?: string | null
          reason: string
          reporter_profile_id: string
          resolved_by?: string | null
          status?: string
          target_profile_id: string
          updated_at?: string
        }
        Update: {
          comment_id?: string | null
          content_snapshot?: string | null
          created_at?: string
          details?: string | null
          event_id?: string | null
          id?: string
          message_id?: string | null
          post_id?: string | null
          reason?: string
          reporter_profile_id?: string
          resolved_by?: string | null
          status?: string
          target_profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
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
      saved_posts: {
        Row: {
          created_at: string
          post_id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          profile_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_posts_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_posts_profile_id_fkey"
            columns: ["profile_id"]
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
      subscriptions: {
        Row: {
          billing_interval: string
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          ended_at: string | null
          granted_by: string | null
          id: string
          note: string | null
          payment_id: string | null
          plan_id: string
          profile_id: string
          source: string
          started_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_interval: string
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          ended_at?: string | null
          granted_by?: string | null
          id?: string
          note?: string | null
          payment_id?: string | null
          plan_id: string
          profile_id: string
          source?: string
          started_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          billing_interval?: string
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          ended_at?: string | null
          granted_by?: string | null
          id?: string
          note?: string | null
          payment_id?: string | null
          plan_id?: string
          profile_id?: string
          source?: string
          started_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "membership_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
      accept_documents: { Args: { _documents: string[] }; Returns: number }
      add_group_members: {
        Args: { _conversation_id: string; _members: string[] }
        Returns: undefined
      }
      admin_answer_concierge: {
        Args: { _id: string; _reply: string; _status: string }
        Returns: undefined
      }
      admin_check_in: {
        Args: { _event_id: string; _ticket_code: string; _undo?: boolean }
        Returns: {
          already: boolean
          name: string
          seats: number
        }[]
      }
      admin_concierge_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          details: string
          id: string
          member_name: string
          profile_id: string
          staff_reply: string
          status: string
          subject: string
          updated_at: string
        }[]
      }
      admin_decide_booking: {
        Args: { _action: string; _booking_id: string }
        Returns: string
      }
      admin_event_bookings: {
        Args: { _event_id: string }
        Returns: {
          account_type: Database["public"]["Enums"]["account_type"]
          avatar: string
          checked_in_at: string
          created_at: string
          id: string
          is_demo: boolean
          name: string
          note: string
          profile_id: string
          seats: number
          status: string
          ticket_code: string
        }[]
      }
      admin_events: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string
          applied_count: number
          area: string
          arrival_notes: string
          audience: string
          booking_mode: string
          cancellation_policy: string
          capacity: number
          category: string
          checked_in_count: number
          checkin_code: string
          city: string
          cover_image: string
          description: string
          early_access_until: string
          ends_at: string
          id: string
          includes: string
          is_demo: boolean
          is_exclusive: boolean
          is_signature: boolean
          member_discount_percent: number
          organizer_name: string
          price_cents: number
          registration_deadline: string
          requirements: string
          seats_taken: number
          self_checkin_after_minutes: number
          self_checkin_before_minutes: number
          starts_at: string
          status: string
          summary: string
          title: string
          waitlist_count: number
        }[]
      }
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
      admin_member_events: {
        Args: Record<PropertyKey, never>
        Returns: {
          cancellation_policy: string
          capacity: number
          city: string
          created_at: string
          host_has_right: boolean
          host_name: string
          host_profile_id: string
          id: string
          moderation_note: string
          moderation_state: string
          open_reports: number
          price_cents: number
          seats_taken: number
          starts_at: string
          status: string
          title: string
        }[]
      }
      admin_memberships: {
        Args: Record<PropertyKey, never>
        Returns: {
          billing_interval: string
          cancel_at_period_end: boolean
          current_period_end: string
          plan_id: string
          plan_name: string
          profile_id: string
          source: string
        }[]
      }
      admin_moderate_event: {
        Args: { _action: string; _event_id: string; _reason?: string }
        Returns: undefined
      }
      admin_new_checkin_code: { Args: { _event_id: string }; Returns: string }
      admin_payments: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_cents: number
          billing_interval: string
          created_at: string
          description: string
          id: string
          is_demo: boolean
          member_name: string
          profile_id: string
          provider: string
          purpose: string
          settled_at: string
          status: string
        }[]
      }
      admin_save_event: { Args: { _data: Json; _id: string }; Returns: string }
      admin_save_plan: { Args: { _data: Json; _id: string }; Returns: string }
      admin_set_member_event_commission: {
        Args: { _bps: number }
        Returns: undefined
      }
      admin_set_member_status: {
        Args: {
          _note?: string
          _profile_id: string
          _status: Database["public"]["Enums"]["membership_status"]
        }
        Returns: undefined
      }
      admin_set_membership: {
        Args: {
          _note: string
          _plan_id: string
          _profile_id: string
          _until: string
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
      admin_settle_payment: {
        Args: { _action: string; _payment_id: string }
        Returns: string
      }
      admin_start_plan_payment: {
        Args: {
          _idempotency_key: string
          _interval: string
          _plan_id: string
          _profile_id: string
        }
        Returns: string
      }
      are_connected: { Args: { _a: string; _b: string }; Returns: boolean }
      block_member: { Args: { _target: string }; Returns: undefined }
      book_event: {
        Args: { _event_id: string; _note?: string }
        Returns: string
      }
      booking_unit_price: {
        Args: { _entity: string; _event_id: string }
        Returns: number
      }
      can_access_chat_media: { Args: { _name: string }; Returns: boolean }
      can_view_post: { Args: { _post_id: string }; Returns: boolean }
      cancel_booking: { Args: { _booking_id: string }; Returns: undefined }
      cancel_event_bookings: {
        Args: { _event_id: string; _title: string }
        Returns: undefined
      }
      cancel_my_membership: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      card_avatar: { Args: { _profile_id: string }; Returns: string }
      claim_ai_recommendation: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      club_admin_infrastructure: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      club_admin_schedule_locations: {
        Args: { _active: boolean; _minutes: number }
        Returns: undefined
      }
      club_event_options: { Args: { _event_id: string }; Returns: Json }
      club_event_stars: {
        Args: { _id: string; _stars: number }
        Returns: undefined
      }
      club_event_visibility: {
        Args: { _id: string; _mode: string; _nickname: string }
        Returns: undefined
      }
      club_hotel_offers: {
        Args: Record<PropertyKey, never>
        Returns: {
          event_id: string
          stars: number
        }[]
      }
      club_notify_event_locations: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      complete_onboarding: {
        Args: {
          _accept_guidelines: boolean
          _accept_privacy: boolean
          _accept_terms: boolean
          _date_of_birth: string
        }
        Returns: Database["public"]["Enums"]["membership_status"]
      }
      conversation_members: {
        Args: { _conversation_id: string }
        Returns: {
          avatar: string
          id: string
          is_demo: boolean
          is_owner: boolean
          name: string
        }[]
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
      create_group_conversation: {
        Args: { _members: string[]; _title: string }
        Returns: string
      }
      demo_visible: { Args: Record<PropertyKey, never>; Returns: boolean }
      discovery_pref_allows: {
        Args: { _target: string; _viewer: string }
        Returns: boolean
      }
      entity_has_entitlement: {
        Args: { _entity: string; _key: string }
        Returns: boolean
      }
      entity_name: { Args: { _profile_id: string }; Returns: string }
      entity_plan_id: { Args: { _entity: string }; Returns: string }
      event_detail: {
        Args: { _event_id: string }
        Returns: {
          address: string
          area: string
          arrival_notes: string
          audience: string
          booking_mode: string
          cancellation_policy: string
          capacity: number
          category: string
          checked_in_at: string
          checkin_closes_at: string
          checkin_opens_at: string
          city: string
          cover_image: string
          description: string
          early_access_until: string
          ends_at: string
          id: string
          includes: string
          is_demo: boolean
          is_exclusive: boolean
          is_mine: boolean
          is_signature: boolean
          member_discount_percent: number
          member_hosted: boolean
          my_booking_id: string
          my_price_cents: number
          my_seats: number
          my_status: string
          organizer_name: string
          plan_lock: string
          price_cents: number
          registration_deadline: string
          requirements: string
          seats_taken: number
          starts_at: string
          status: string
          summary: string
          ticket_code: string
          title: string
        }[]
      }
      event_seats_taken: { Args: { _event_id: string }; Returns: number }
      events_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          area: string
          audience: string
          booking_mode: string
          capacity: number
          category: string
          city: string
          cover_image: string
          early_access_until: string
          ends_at: string
          id: string
          is_demo: boolean
          is_exclusive: boolean
          is_mine: boolean
          is_signature: boolean
          member_discount_percent: number
          member_hosted: boolean
          my_booking_id: string
          my_price_cents: number
          my_status: string
          plan_lock: string
          price_cents: number
          registration_deadline: string
          seats_taken: number
          starts_at: string
          status: string
          summary: string
          title: string
        }[]
      }
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json }
      feed_posts: {
        Args: {
          _community?: string
          _following?: boolean
          _limit?: number
          _saved?: boolean
        }
        Returns: {
          author_avatar: string
          author_id: string
          author_is_demo: boolean
          author_name: string
          body: string
          comment_count: number
          community_id: string
          community_name: string
          created_at: string
          id: string
          image_path: string
          is_mine: boolean
          kind: string
          mentions: Json
          my_reaction: string
          my_vote: number
          poll_counts: number[]
          poll_options: string[]
          reaction_count: number
          saved: boolean
          video_path: string
          visibility: string
        }[]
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
      has_entitlement: { Args: { _key: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      host_cancel_event: { Args: { _event_id: string }; Returns: undefined }
      host_save_event: { Args: { _data: Json; _id: string }; Returns: string }
      host_terms: { Args: Record<PropertyKey, never>; Returns: Json }
      is_approved: { Args: { _profile_id: string }; Returns: boolean }
      is_blocked_between: { Args: { _a: string; _b: string }; Returns: boolean }
      is_demo_profile: { Args: { _profile_id: string }; Returns: boolean }
      is_event_manager: { Args: { _user_id: string }; Returns: boolean }
      is_moderator: { Args: { _user_id: string }; Returns: boolean }
      is_my_partner: { Args: { _profile_id: string }; Returns: boolean }
      is_participant: { Args: { _conversation_id: string }; Returns: boolean }
      is_preview_host: { Args: { _host: string }; Returns: boolean }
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
      leave_conversation: {
        Args: { _conversation_id: string }
        Returns: undefined
      }
      legal_version: { Args: { _document: string }; Returns: string }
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
      member_event_listed: { Args: { _event_id: string }; Returns: boolean }
      member_plans: {
        Args: { _ids: string[] }
        Returns: {
          activities: string[]
          destinations: string
          event_categories: string[]
          period_from: string
          period_to: string
          profile_id: string
        }[]
      }
      moderate_member_event: {
        Args: { _event_id: string; _note: string; _remove: boolean }
        Returns: string
      }
      moderate_report: {
        Args: { _action: string; _reason?: string; _report_id: string }
        Returns: undefined
      }
      moderation_reports: {
        Args: Record<PropertyKey, never>
        Returns: {
          content_kind: string
          content_snapshot: string
          content_status: string
          created_at: string
          details: string
          id: string
          reason: string
          reporter_name: string
          status: string
          target_id: string
          target_name: string
        }[]
      }
      my_ai_recommendation_allowance: {
        Args: Record<PropertyKey, never>
        Returns: {
          daily_limit: number
          used: number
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
      my_bookings: {
        Args: Record<PropertyKey, never>
        Returns: {
          booking_id: string
          checked_in_at: string
          city: string
          cover_image: string
          created_at: string
          event_id: string
          event_status: string
          is_demo: boolean
          price_cents: number
          seats: number
          starts_at: string
          status: string
          ticket_code: string
          title: string
        }[]
      }
      my_conversations: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          id: string
          is_owner: boolean
          kind: string
          last_has_audio: boolean
          last_has_photo: boolean
          last_message: string
          last_message_at: string
          last_sender_id: string
          last_sender_name: string
          member_count: number
          other_avatar: string
          other_id: string
          other_is_demo: boolean
          other_last_read_at: string
          other_name: string
          other_typing_at: string
          request_status: string
          requested_by_me: boolean
          title: string
          unread_count: number
        }[]
      }
      my_entitlements: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_entity_id: { Args: Record<PropertyKey, never>; Returns: string }
      my_hosted_events: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string
          area: string
          arrival_notes: string
          audience: string
          cancellation_policy: string
          capacity: number
          category: string
          city: string
          description: string
          ends_at: string
          id: string
          includes: string
          moderation_state: string
          organizer_name: string
          price_cents: number
          registration_deadline: string
          requirements: string
          seats_taken: number
          starts_at: string
          status: string
          summary: string
          title: string
          waitlist_count: number
        }[]
      }
      my_membership: {
        Args: Record<PropertyKey, never>
        Returns: {
          audience: Database["public"]["Enums"]["account_type"]
          billing_interval: string
          cancel_at_period_end: boolean
          current_period_end: string
          name: string
          plan_id: string
          slug: string
          source: string
          tier_rank: number
        }[]
      }
      my_payments: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_cents: number
          billing_interval: string
          created_at: string
          description: string
          id: string
          is_demo: boolean
          purpose: string
          settled_at: string
          status: string
        }[]
      }
      my_presence_invites: {
        Args: Record<PropertyKey, never>
        Returns: {
          city: string
          created_at: string
          direction: string
          id: string
          message: string
          other_profile_id: string
          place_name: string
          status: string
        }[]
      }
      nearby_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          city: string
          expires_at: string
          place_kind: string
          place_name: string
          profile_id: string
          same_event: boolean
        }[]
      }
      new_checkin_code: { Args: Record<PropertyKey, never>; Returns: string }
      new_ticket_code: { Args: Record<PropertyKey, never>; Returns: string }
      notifications_feed: {
        Args: { _limit?: number }
        Returns: {
          actor_avatar: string
          actor_id: string
          actor_name: string
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          preview: string
          read_at: string
          type: string
        }[]
      }
      notify: {
        Args: {
          _actor: string
          _entity_id: string
          _entity_type: string
          _pref: string
          _preview: string
          _to: string
          _type: string
        }
        Returns: undefined
      }
      payment_transition: {
        Args: { _event_ref?: string; _payment_id: string; _to: string }
        Returns: string
      }
      plan_limit: { Args: { _default: number; _key: string }; Returns: number }
      post_comments: {
        Args: { _post_id: string }
        Returns: {
          author_avatar: string
          author_id: string
          author_is_demo: boolean
          author_name: string
          body: string
          created_at: string
          id: string
          is_mine: boolean
          mentions: Json
          parent_id: string
        }[]
      }
      prepare_account_deletion: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      presence_peers: {
        Args: { _me: string }
        Returns: {
          my_presence_id: string
          presence_id: string
          profile_id: string
        }[]
      }
      promote_waitlist: { Args: { _event_id: string }; Returns: undefined }
      register_push_token: { Args: { _token: string }; Returns: undefined }
      remove_connection: { Args: { _other: string }; Returns: undefined }
      remove_push_token: { Args: { _token: string }; Returns: undefined }
      report_content: {
        Args: {
          _content_id: string
          _details?: string
          _kind: string
          _reason: string
        }
        Returns: string
      }
      report_event: {
        Args: { _details?: string; _event_id: string; _reason: string }
        Returns: string
      }
      request_is_preview: { Args: Record<PropertyKey, never>; Returns: boolean }
      respond_connection_request: {
        Args: { _action: string; _message?: string; _request_id: string }
        Returns: Database["public"]["Enums"]["connection_request_status"]
      }
      respond_message_request: {
        Args: { _accept: boolean; _conversation_id: string }
        Returns: undefined
      }
      respond_presence_invite: {
        Args: { _accept: boolean; _invite_id: string }
        Returns: undefined
      }
      resume_my_membership: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      self_check_in: {
        Args: { _code: string; _event_id: string }
        Returns: string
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
      send_presence_invite: {
        Args: { _message?: string; _to: string }
        Returns: string
      }
      set_follow: {
        Args: { _follow: boolean; _target: string }
        Returns: undefined
      }
      set_presence_sharing: {
        Args: { _audience: string; _open: boolean; _show_place: boolean }
        Returns: undefined
      }
      setting_bool: {
        Args: { _default: boolean; _key: string }
        Returns: boolean
      }
      setting_int: { Args: { _default: number; _key: string }; Returns: number }
      start_conversation: { Args: { _other: string }; Returns: string }
      start_presence: {
        Args: {
          _audience?: string
          _city: string
          _event_id?: string
          _open?: boolean
          _place_kind: string
          _place_name: string
          _show_place?: boolean
        }
        Returns: string
      }
      stop_presence: { Args: Record<PropertyKey, never>; Returns: undefined }
      submit_concierge_request: {
        Args: { _details: string; _subject: string }
        Returns: string
      }
      suggestion_member_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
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
