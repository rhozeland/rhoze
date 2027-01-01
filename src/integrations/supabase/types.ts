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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          body: string | null
          contact_id: string | null
          created_at: string
          deal_id: string | null
          id: string
          owner_id: string | null
          subject: string
          type: Database["public"]["Enums"]["activity_type"]
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          contact_id?: string | null
          created_at?: string
          deal_id?: string | null
          id?: string
          owner_id?: string | null
          subject: string
          type?: Database["public"]["Enums"]["activity_type"]
        }
        Update: {
          body?: string | null
          contact_id?: string | null
          created_at?: string
          deal_id?: string | null
          id?: string
          owner_id?: string | null
          subject?: string
          type?: Database["public"]["Enums"]["activity_type"]
        }
        Relationships: [
          {
            foreignKeyName: "activities_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
        ]
      }
      benefit_plans: {
        Row: {
          category: string
          created_at: string
          description: string | null
          employee_cost_cents: number
          employer_cost_cents: number
          id: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          employee_cost_cents?: number
          employer_cost_cents?: number
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          employee_cost_cents?: number
          employer_cost_cents?: number
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      bookings: {
        Row: {
          created_at: string
          email: string
          google_event_id: string | null
          id: string
          meet_url: string | null
          name: string
          notes: string | null
          paid_credits: number
          phone: string | null
          release_id: string | null
          slot_end: string
          slot_start: string
          status: string
          timezone: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          google_event_id?: string | null
          id?: string
          meet_url?: string | null
          name: string
          notes?: string | null
          paid_credits?: number
          phone?: string | null
          release_id?: string | null
          slot_end: string
          slot_start: string
          status?: string
          timezone?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          google_event_id?: string | null
          id?: string
          meet_url?: string | null
          name?: string
          notes?: string | null
          paid_credits?: number
          phone?: string | null
          release_id?: string | null
          slot_end?: string
          slot_start?: string
          status?: string
          timezone?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      brand_profiles: {
        Row: {
          bio: string | null
          category: string | null
          created_at: string
          logo_url: string | null
          name: string
          slug: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          category?: string | null
          created_at?: string
          logo_url?: string | null
          name: string
          slug: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          bio?: string | null
          category?: string | null
          created_at?: string
          logo_url?: string | null
          name?: string
          slug?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      campaign_state: {
        Row: {
          campaign_open: boolean
          dex_url: string | null
          graduated: boolean
          graduated_at: string | null
          headline: string | null
          id: number
          remaining_sol: number
          sol_price_usd: number
          square_checkout_url: string | null
          subhead: string | null
          total_target_sol: number
          updated_at: string
          updated_by: string | null
          window_ends_at: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_open?: boolean
          dex_url?: string | null
          graduated?: boolean
          graduated_at?: string | null
          headline?: string | null
          id?: number
          remaining_sol?: number
          sol_price_usd?: number
          square_checkout_url?: string | null
          subhead?: string | null
          total_target_sol?: number
          updated_at?: string
          updated_by?: string | null
          window_ends_at?: string | null
        }
        Update: {
          campaign_open?: boolean
          dex_url?: string | null
          graduated?: boolean
          graduated_at?: string | null
          headline?: string | null
          id?: number
          remaining_sol?: number
          sol_price_usd?: number
          square_checkout_url?: string | null
          subhead?: string | null
          total_target_sol?: number
          updated_at?: string
          updated_by?: string | null
          window_ends_at?: string | null
        }
        Relationships: []
      }
      community_challenges: {
        Row: {
          created_at: string
          description: string | null
          end_date: string
          id: string
          is_active: boolean
          multiplier: number
          start_date: string
          theme: string
          updated_at: string
          week_label: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          end_date: string
          id?: string
          is_active?: boolean
          multiplier?: number
          start_date: string
          theme: string
          updated_at?: string
          week_label: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_date?: string
          id?: string
          is_active?: boolean
          multiplier?: number
          start_date?: string
          theme?: string
          updated_at?: string
          week_label?: string
        }
        Relationships: []
      }
      community_leaderboard: {
        Row: {
          challenges_completed: number
          created_at: string
          edu_threads: number
          id: string
          last_updated: string
          memes: number
          points: number
          published_at: string | null
          raids: number
          sort_order: number
          updated_at: string
          username: string
          videos: number
          weekly_points: number
        }
        ComputedFields: never
        Insert: {
          challenges_completed?: number
          created_at?: string
          edu_threads?: number
          id?: string
          last_updated?: string
          memes?: number
          points?: number
          published_at?: string | null
          raids?: number
          sort_order?: number
          updated_at?: string
          username: string
          videos?: number
          weekly_points?: number
        }
        Update: {
          challenges_completed?: number
          created_at?: string
          edu_threads?: number
          id?: string
          last_updated?: string
          memes?: number
          points?: number
          published_at?: string | null
          raids?: number
          sort_order?: number
          updated_at?: string
          username?: string
          videos?: number
          weekly_points?: number
        }
        Relationships: []
      }
      community_points_rules: {
        Row: {
          activity: string
          base_points: number
          created_at: string
          id: string
          notes: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity: string
          base_points: number
          created_at?: string
          id?: string
          notes?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          activity?: string
          base_points?: number
          created_at?: string
          id?: string
          notes?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      community_submissions: {
        Row: {
          awarded_points: number
          category: Database["public"]["Enums"]["community_submission_category"]
          created_at: string
          handle: string
          id: string
          post_url: string
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          status: Database["public"]["Enums"]["community_submission_status"]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          awarded_points?: number
          category: Database["public"]["Enums"]["community_submission_category"]
          created_at?: string
          handle: string
          id?: string
          post_url: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: Database["public"]["Enums"]["community_submission_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          awarded_points?: number
          category?: Database["public"]["Enums"]["community_submission_category"]
          created_at?: string
          handle?: string
          id?: string
          post_url?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: Database["public"]["Enums"]["community_submission_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      contacts: {
        Row: {
          company: string | null
          created_at: string
          email: string | null
          first_visit: string | null
          id: string
          ig_handle: string | null
          last_visit: string | null
          lifetime_spend_cents: number
          name: string
          notes: string | null
          owner_id: string | null
          phone: string | null
          relationship_status: string | null
          source: string
          tags: string[]
          transaction_count: number
          type: Database["public"]["Enums"]["contact_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email?: string | null
          first_visit?: string | null
          id?: string
          ig_handle?: string | null
          last_visit?: string | null
          lifetime_spend_cents?: number
          name: string
          notes?: string | null
          owner_id?: string | null
          phone?: string | null
          relationship_status?: string | null
          source?: string
          tags?: string[]
          transaction_count?: number
          type?: Database["public"]["Enums"]["contact_type"]
          updated_at?: string
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string | null
          first_visit?: string | null
          id?: string
          ig_handle?: string | null
          last_visit?: string | null
          lifetime_spend_cents?: number
          name?: string
          notes?: string | null
          owner_id?: string | null
          phone?: string | null
          relationship_status?: string | null
          source?: string
          tags?: string[]
          transaction_count?: number
          type?: Database["public"]["Enums"]["contact_type"]
          updated_at?: string
        }
        Relationships: []
      }
      content_day_bookings: {
        Row: {
          breakdown: NonNullable<Json>
          client_email: string
          client_name: string
          created_at: string
          creator_id: string
          decline_note: string
          deposit_cents: number
          extra_choices: NonNullable<Json>
          extra_ids: string[]
          hours: number
          hst_cents: number
          id: string
          invoice_id: string | null
          location_address: string
          notes: string
          on_location: boolean
          package_id: string
          prep: NonNullable<Json>
          price_cents: number
          price_note: string
          reference_links: string[]
          release_id: string | null
          room_amount_cents: number
          room_hours: number
          slot_end: string
          slot_start: string
          spot_id: string | null
          status: string
          subtotal_cents: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          breakdown?: NonNullable<Json>
          client_email?: string
          client_name?: string
          created_at?: string
          creator_id: string
          decline_note?: string
          deposit_cents: number
          extra_choices?: NonNullable<Json>
          extra_ids?: string[]
          hours: number
          hst_cents?: number
          id?: string
          invoice_id?: string | null
          location_address?: string
          notes?: string
          on_location?: boolean
          package_id: string
          prep?: NonNullable<Json>
          price_cents: number
          price_note?: string
          reference_links?: string[]
          release_id?: string | null
          room_amount_cents?: number
          room_hours?: number
          slot_end: string
          slot_start: string
          spot_id?: string | null
          status?: string
          subtotal_cents?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          breakdown?: NonNullable<Json>
          client_email?: string
          client_name?: string
          created_at?: string
          creator_id?: string
          decline_note?: string
          deposit_cents?: number
          extra_choices?: NonNullable<Json>
          extra_ids?: string[]
          hours?: number
          hst_cents?: number
          id?: string
          invoice_id?: string | null
          location_address?: string
          notes?: string
          on_location?: boolean
          package_id?: string
          prep?: NonNullable<Json>
          price_cents?: number
          price_note?: string
          reference_links?: string[]
          release_id?: string | null
          room_amount_cents?: number
          room_hours?: number
          slot_end?: string
          slot_start?: string
          spot_id?: string | null
          status?: string
          subtotal_cents?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_day_bookings_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "content_day_creators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_day_bookings_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "content_day_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_day_bookings_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_day_bookings_spot_id_fkey"
            columns: ["spot_id"]
            isOneToOne: false
            referencedRelation: "content_day_spots"
            referencedColumns: ["id"]
          },
        ]
      }
      content_day_creators: {
        Row: {
          active: boolean
          bio: string
          created_at: string
          id: string
          instagram: string
          name: string
          photo_url: string | null
          rate_cents: number
          rate_placeholder: boolean
          role: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bio?: string
          created_at?: string
          id?: string
          instagram?: string
          name: string
          photo_url?: string | null
          rate_cents?: number
          rate_placeholder?: boolean
          role?: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          bio?: string
          created_at?: string
          id?: string
          instagram?: string
          name?: string
          photo_url?: string | null
          rate_cents?: number
          rate_placeholder?: boolean
          role?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      content_day_extras: {
        Row: {
          active: boolean
          adds_audio: boolean
          blurb: string
          created_at: string
          id: string
          later_price_cents: number | null
          min_qty: number
          name: string
          percent: number | null
          price_cents: number
          price_placeholder: boolean
          pricing: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          adds_audio?: boolean
          blurb?: string
          created_at?: string
          id?: string
          later_price_cents?: number | null
          min_qty?: number
          name: string
          percent?: number | null
          price_cents: number
          price_placeholder?: boolean
          pricing?: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          adds_audio?: boolean
          blurb?: string
          created_at?: string
          id?: string
          later_price_cents?: number | null
          min_qty?: number
          name?: string
          percent?: number | null
          price_cents?: number
          price_placeholder?: boolean
          pricing?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      content_day_hours: {
        Row: {
          end_time: string
          example: boolean
          id: string
          owner_id: string
          owner_kind: string
          start_time: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          end_time: string
          example?: boolean
          id?: string
          owner_id: string
          owner_kind: string
          start_time: string
          weekday: number
        }
        Update: {
          end_time?: string
          example?: boolean
          id?: string
          owner_id?: string
          owner_kind?: string
          start_time?: string
          weekday?: number
        }
        Relationships: []
      }
      content_day_packages: {
        Row: {
          active: boolean
          blurb: string
          created_at: string
          deliverables: string[]
          hours: number
          id: string
          name: string
          price_cents: number
          price_placeholder: boolean
          room_included: boolean
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          blurb?: string
          created_at?: string
          deliverables?: string[]
          hours: number
          id?: string
          name: string
          price_cents: number
          price_placeholder?: boolean
          room_included?: boolean
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          blurb?: string
          created_at?: string
          deliverables?: string[]
          hours?: number
          id?: string
          name?: string
          price_cents?: number
          price_placeholder?: boolean
          room_included?: boolean
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      content_day_settings: {
        Row: {
          deposit_note: string
          deposit_percent: number
          hst_percent: number
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          deposit_note?: string
          deposit_percent?: number
          hst_percent?: number
          id?: number
          updated_at?: string
        }
        Update: {
          deposit_note?: string
          deposit_percent?: number
          hst_percent?: number
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      content_day_space_requests: {
        Row: {
          address: string
          contact_email: string
          contact_name: string
          created_at: string
          description: string
          hours_note: string
          id: string
          neighbourhood: string
          photo_urls: string[]
          review_note: string
          space_name: string
          spot_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          contact_email: string
          contact_name: string
          created_at?: string
          description?: string
          hours_note?: string
          id?: string
          neighbourhood?: string
          photo_urls?: string[]
          review_note?: string
          space_name: string
          spot_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          address?: string
          contact_email?: string
          contact_name?: string
          created_at?: string
          description?: string
          hours_note?: string
          id?: string
          neighbourhood?: string
          photo_urls?: string[]
          review_note?: string
          space_name?: string
          spot_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_day_space_requests_spot_id_fkey"
            columns: ["spot_id"]
            isOneToOne: false
            referencedRelation: "content_day_spots"
            referencedColumns: ["id"]
          },
        ]
      }
      content_day_spots: {
        Row: {
          active: boolean
          address: string
          address_placeholder: boolean
          created_at: string
          hours_note: string
          id: string
          lat: number | null
          lng: number | null
          name: string
          neighbourhood: string
          photos: string[]
          photos_placeholder: boolean
          pin_approximate: boolean
          rate_placeholder: boolean
          room_rate_cents: number
          slug: string
          sort_order: number
          source_note: string
          updated_at: string
          vibe: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string
          address_placeholder?: boolean
          created_at?: string
          hours_note?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name: string
          neighbourhood?: string
          photos?: string[]
          photos_placeholder?: boolean
          pin_approximate?: boolean
          rate_placeholder?: boolean
          room_rate_cents?: number
          slug: string
          sort_order?: number
          source_note?: string
          updated_at?: string
          vibe?: string
        }
        Update: {
          active?: boolean
          address?: string
          address_placeholder?: boolean
          created_at?: string
          hours_note?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
          neighbourhood?: string
          photos?: string[]
          photos_placeholder?: boolean
          pin_approximate?: boolean
          rate_placeholder?: boolean
          room_rate_cents?: number
          slug?: string
          sort_order?: number
          source_note?: string
          updated_at?: string
          vibe?: string
        }
        Relationships: []
      }
      copilot_conversations: {
        Row: {
          brief_json: NonNullable<Json>
          created_at: string
          email_captured_at: string | null
          estimate_high_cents: number | null
          estimate_low_cents: number | null
          guest_token: string | null
          id: string
          recommended_pathway: string | null
          status: string
          submitted_intake_id: string | null
          timeline_weeks_high: number | null
          timeline_weeks_low: number | null
          turn_budget: number
          turns_used: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          brief_json?: NonNullable<Json>
          created_at?: string
          email_captured_at?: string | null
          estimate_high_cents?: number | null
          estimate_low_cents?: number | null
          guest_token?: string | null
          id?: string
          recommended_pathway?: string | null
          status?: string
          submitted_intake_id?: string | null
          timeline_weeks_high?: number | null
          timeline_weeks_low?: number | null
          turn_budget?: number
          turns_used?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          brief_json?: NonNullable<Json>
          created_at?: string
          email_captured_at?: string | null
          estimate_high_cents?: number | null
          estimate_low_cents?: number | null
          guest_token?: string | null
          id?: string
          recommended_pathway?: string | null
          status?: string
          submitted_intake_id?: string | null
          timeline_weeks_high?: number | null
          timeline_weeks_low?: number | null
          turn_budget?: number
          turns_used?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      copilot_messages: {
        Row: {
          attachments_json: NonNullable<Json>
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
          transcript_source: string | null
        }
        ComputedFields: never
        Insert: {
          attachments_json?: NonNullable<Json>
          content?: string
          conversation_id: string
          created_at?: string
          id?: string
          role: string
          transcript_source?: string | null
        }
        Update: {
          attachments_json?: NonNullable<Json>
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
          transcript_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "copilot_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "copilot_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_directory: {
        Row: {
          account_kind: string
          approved: boolean
          bio: string | null
          city: string | null
          completed_projects: number
          country: string | null
          created_at: string
          disciplines: string[]
          display_name: string
          hourly_rate_cents: number | null
          hourly_rate_max_cents: number | null
          id: string
          instagram_url: string | null
          is_public: boolean
          membership_tier: string
          photo_url: string | null
          portfolio_url: string | null
          rating: number | null
          slug: string | null
          trending: boolean
          updated_at: string
          user_id: string | null
          website_url: string | null
          work_samples: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          account_kind?: string
          approved?: boolean
          bio?: string | null
          city?: string | null
          completed_projects?: number
          country?: string | null
          created_at?: string
          disciplines?: string[]
          display_name: string
          hourly_rate_cents?: number | null
          hourly_rate_max_cents?: number | null
          id?: string
          instagram_url?: string | null
          is_public?: boolean
          membership_tier?: string
          photo_url?: string | null
          portfolio_url?: string | null
          rating?: number | null
          slug?: string | null
          trending?: boolean
          updated_at?: string
          user_id?: string | null
          website_url?: string | null
          work_samples?: NonNullable<Json>
        }
        Update: {
          account_kind?: string
          approved?: boolean
          bio?: string | null
          city?: string | null
          completed_projects?: number
          country?: string | null
          created_at?: string
          disciplines?: string[]
          display_name?: string
          hourly_rate_cents?: number | null
          hourly_rate_max_cents?: number | null
          id?: string
          instagram_url?: string | null
          is_public?: boolean
          membership_tier?: string
          photo_url?: string | null
          portfolio_url?: string | null
          rating?: number | null
          slug?: string | null
          trending?: boolean
          updated_at?: string
          user_id?: string | null
          website_url?: string | null
          work_samples?: NonNullable<Json>
        }
        Relationships: []
      }
      credit_requests: {
        Row: {
          client_decided_at: string | null
          client_notes: string | null
          completed_at: string | null
          created_at: string
          decided_by: string | null
          description: string | null
          estimated_credits: number | null
          final_credits: number | null
          id: string
          kind: string
          package_id: string | null
          project_id: string | null
          proposed_project_title: string | null
          requested_by: string
          requested_credits: number
          status: Database["public"]["Enums"]["credit_request_status"]
          team_decided_at: string | null
          team_notes: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_decided_at?: string | null
          client_notes?: string | null
          completed_at?: string | null
          created_at?: string
          decided_by?: string | null
          description?: string | null
          estimated_credits?: number | null
          final_credits?: number | null
          id?: string
          kind?: string
          package_id?: string | null
          project_id?: string | null
          proposed_project_title?: string | null
          requested_by: string
          requested_credits?: number
          status?: Database["public"]["Enums"]["credit_request_status"]
          team_decided_at?: string | null
          team_notes?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          client_decided_at?: string | null
          client_notes?: string | null
          completed_at?: string | null
          created_at?: string
          decided_by?: string | null
          description?: string | null
          estimated_credits?: number | null
          final_credits?: number | null
          id?: string
          kind?: string
          package_id?: string | null
          project_id?: string | null
          proposed_project_title?: string | null
          requested_by?: string
          requested_credits?: number
          status?: Database["public"]["Enums"]["credit_request_status"]
          team_decided_at?: string | null
          team_notes?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      deals: {
        Row: {
          contact_id: string | null
          created_at: string
          expected_close: string | null
          id: string
          notes: string | null
          owner_id: string | null
          stage: Database["public"]["Enums"]["deal_stage"]
          title: string
          updated_at: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          contact_id?: string | null
          created_at?: string
          expected_close?: string | null
          id?: string
          notes?: string | null
          owner_id?: string | null
          stage?: Database["public"]["Enums"]["deal_stage"]
          title: string
          updated_at?: string
          value?: number | null
        }
        Update: {
          contact_id?: string | null
          created_at?: string
          expected_close?: string | null
          id?: string
          notes?: string | null
          owner_id?: string | null
          stage?: Database["public"]["Enums"]["deal_stage"]
          title?: string
          updated_at?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "deals_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      distribution_handoffs: {
        Row: {
          created_at: string
          created_by: string
          goal_cad: number | null
          id: string
          open_for_backers: boolean
          pitch: string
          project_id: string
          status: string
          token_address: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          goal_cad?: number | null
          id?: string
          open_for_backers?: boolean
          pitch: string
          project_id: string
          status?: string
          token_address?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          goal_cad?: number | null
          id?: string
          open_for_backers?: boolean
          pitch?: string
          project_id?: string
          status?: string
          token_address?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "distribution_handoffs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          sender_id: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          sender_id: string
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          sender_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "dm_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_threads: {
        Row: {
          created_at: string
          id: string
          last_at: string
          owner_id: string | null
          personal_started: boolean
          profile_kind: string
          profile_name: string
          profile_slug: string
          starter_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_at?: string
          owner_id?: string | null
          personal_started?: boolean
          profile_kind: string
          profile_name?: string
          profile_slug: string
          starter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_at?: string
          owner_id?: string | null
          personal_started?: boolean
          profile_kind?: string
          profile_name?: string
          profile_slug?: string
          starter_id?: string
        }
        Relationships: []
      }
      doc_completions: {
        Row: {
          completed_at: string
          doc_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          doc_id: string
          id?: string
          user_id: string
        }
        Update: {
          completed_at?: string
          doc_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "doc_completions_doc_id_fkey"
            columns: ["doc_id"]
            isOneToOne: false
            referencedRelation: "docs"
            referencedColumns: ["id"]
          },
        ]
      }
      docs: {
        Row: {
          audience: string
          category: string
          content: string | null
          created_at: string
          created_by: string | null
          department: Database["public"]["Enums"]["department"] | null
          file_mime: string | null
          file_name: string | null
          file_path: string | null
          file_size_bytes: number | null
          file_url: string | null
          id: string
          is_required: boolean
          tag_department: Database["public"]["Enums"]["department"] | null
          target_user_id: string | null
          thumbnail_url: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          category?: string
          content?: string | null
          created_at?: string
          created_by?: string | null
          department?: Database["public"]["Enums"]["department"] | null
          file_mime?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size_bytes?: number | null
          file_url?: string | null
          id?: string
          is_required?: boolean
          tag_department?: Database["public"]["Enums"]["department"] | null
          target_user_id?: string | null
          thumbnail_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          audience?: string
          category?: string
          content?: string | null
          created_at?: string
          created_by?: string | null
          department?: Database["public"]["Enums"]["department"] | null
          file_mime?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size_bytes?: number | null
          file_url?: string | null
          id?: string
          is_required?: boolean
          tag_department?: Database["public"]["Enums"]["department"] | null
          target_user_id?: string | null
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_dry_run_log: {
        Row: {
          created_at: string
          id: string
          idempotency_key: string | null
          reason: string | null
          recipient: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          idempotency_key?: string | null
          reason?: string | null
          recipient: string
          subject?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          idempotency_key?: string | null
          reason?: string | null
          recipient?: string
          subject?: string | null
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      employee_benefits: {
        Row: {
          created_at: string
          ended_on: string | null
          enrolled_on: string
          id: string
          notes: string | null
          plan_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ended_on?: string | null
          enrolled_on?: string
          id?: string
          notes?: string | null
          plan_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          ended_on?: string | null
          enrolled_on?: string
          id?: string
          notes?: string | null
          plan_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_benefits_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "benefit_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_application_events: {
        Row: {
          actor: string | null
          application_id: string
          created_at: string
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          application_id: string
          created_at?: string
          id?: string
          status: string
        }
        Update: {
          actor?: string | null
          application_id?: string
          created_at?: string
          id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "featured_application_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "featured_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_application_notes: {
        Row: {
          application_id: string
          author: string
          body: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          author?: string
          body: string
          created_at?: string
          id?: string
        }
        Update: {
          application_id?: string
          author?: string
          body?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "featured_application_notes_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "featured_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_applications: {
        Row: {
          applicant_reply: string | null
          category: string
          consent_at: string
          consent_ownership: boolean
          consent_promotion: boolean
          created_at: string
          decision_message: string | null
          description: string
          details: NonNullable<Json>
          extra_links: string[]
          facebook_url: string | null
          id: string
          images: string[]
          info_request: string | null
          instagram: string
          instagram_url: string | null
          main_link: string
          name: string
          pitch: string
          primary_image: string
          published_at: string | null
          scheduled_for: string | null
          status: string
          updated_at: string
          user_id: string
          video_link: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_reply?: string | null
          category: string
          consent_at?: string
          consent_ownership: boolean
          consent_promotion: boolean
          created_at?: string
          decision_message?: string | null
          description: string
          details?: NonNullable<Json>
          extra_links?: string[]
          facebook_url?: string | null
          id?: string
          images?: string[]
          info_request?: string | null
          instagram: string
          instagram_url?: string | null
          main_link: string
          name: string
          pitch: string
          primary_image: string
          published_at?: string | null
          scheduled_for?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          video_link?: string | null
          website?: string | null
        }
        Update: {
          applicant_reply?: string | null
          category?: string
          consent_at?: string
          consent_ownership?: boolean
          consent_promotion?: boolean
          created_at?: string
          decision_message?: string | null
          description?: string
          details?: NonNullable<Json>
          extra_links?: string[]
          facebook_url?: string | null
          id?: string
          images?: string[]
          info_request?: string | null
          instagram?: string
          instagram_url?: string | null
          main_link?: string
          name?: string
          pitch?: string
          primary_image?: string
          published_at?: string | null
          scheduled_for?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          video_link?: string | null
          website?: string | null
        }
        Relationships: []
      }
      finance_access: {
        Row: {
          access_role: string
          created_at: string
          granted_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_role: string
          created_at?: string
          granted_by?: string | null
          user_id: string
        }
        Update: {
          access_role?: string
          created_at?: string
          granted_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      finance_bills: {
        Row: {
          active: boolean
          amount_cents: number
          cadence: string
          category: string | null
          created_at: string
          created_by: string | null
          id: string
          import_id: string | null
          name: string
          next_due_date: string | null
          source: string
          source_key: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount_cents: number
          cadence?: string
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          import_id?: string | null
          name: string
          next_due_date?: string | null
          source?: string
          source_key?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount_cents?: number
          cadence?: string
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          import_id?: string | null
          name?: string
          next_due_date?: string | null
          source?: string
          source_key?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      finance_books: {
        Row: {
          books_as_of: string | null
          cash_on_hand_as_of: string | null
          cash_on_hand_cents: number
          cra_corporate_as_of: string | null
          cra_corporate_balance_cents: number
          cra_hst_as_of: string | null
          cra_hst_balance_cents: number
          cra_payroll_as_of: string | null
          cra_payroll_balance_cents: number
          hst_set_aside_as_of: string | null
          hst_set_aside_cents: number
          id: boolean
          last_source: string
          last_updated_at: string
          last_updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          books_as_of?: string | null
          cash_on_hand_as_of?: string | null
          cash_on_hand_cents?: number
          cra_corporate_as_of?: string | null
          cra_corporate_balance_cents?: number
          cra_hst_as_of?: string | null
          cra_hst_balance_cents?: number
          cra_payroll_as_of?: string | null
          cra_payroll_balance_cents?: number
          hst_set_aside_as_of?: string | null
          hst_set_aside_cents?: number
          id?: boolean
          last_source?: string
          last_updated_at?: string
          last_updated_by?: string | null
        }
        Update: {
          books_as_of?: string | null
          cash_on_hand_as_of?: string | null
          cash_on_hand_cents?: number
          cra_corporate_as_of?: string | null
          cra_corporate_balance_cents?: number
          cra_hst_as_of?: string | null
          cra_hst_balance_cents?: number
          cra_payroll_as_of?: string | null
          cra_payroll_balance_cents?: number
          hst_set_aside_as_of?: string | null
          hst_set_aside_cents?: number
          id?: boolean
          last_source?: string
          last_updated_at?: string
          last_updated_by?: string | null
        }
        Relationships: []
      }
      finance_entries: {
        Row: {
          amount_cents: number
          category: string
          counterparty: string | null
          created_at: string
          created_by: string | null
          direction: string
          entry_date: string | null
          entry_kind: string
          id: string
          import_id: string | null
          memo: string | null
          period_month: string | null
          source: string
          source_key: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          category: string
          counterparty?: string | null
          created_at?: string
          created_by?: string | null
          direction: string
          entry_date?: string | null
          entry_kind: string
          id?: string
          import_id?: string | null
          memo?: string | null
          period_month?: string | null
          source?: string
          source_key?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          category?: string
          counterparty?: string | null
          created_at?: string
          created_by?: string | null
          direction?: string
          entry_date?: string | null
          entry_kind?: string
          id?: string
          import_id?: string | null
          memo?: string | null
          period_month?: string | null
          source?: string
          source_key?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      finance_imports: {
        Row: {
          as_of: string | null
          filename: string
          format: string
          id: string
          imported_at: string
          imported_by: string | null
          row_count: number
          source_label: string
        }
        ComputedFields: never
        Insert: {
          as_of?: string | null
          filename: string
          format: string
          id?: string
          imported_at?: string
          imported_by?: string | null
          row_count?: number
          source_label?: string
        }
        Update: {
          as_of?: string | null
          filename?: string
          format?: string
          id?: string
          imported_at?: string
          imported_by?: string | null
          row_count?: number
          source_label?: string
        }
        Relationships: []
      }
      finance_receivables: {
        Row: {
          amount_cents: number
          counterparty: string
          created_at: string
          created_by: string | null
          due_date: string | null
          id: string
          import_id: string | null
          label: string
          source: string
          source_key: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          counterparty: string
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          import_id?: string | null
          label: string
          source?: string
          source_key?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          counterparty?: string
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          import_id?: string | null
          label?: string
          source?: string
          source_key?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      huddle_groups: {
        Row: {
          created_at: string
          key: string
          label: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          label: string
        }
        Update: {
          created_at?: string
          key?: string
          label?: string
        }
        Relationships: []
      }
      huddle_items: {
        Row: {
          huddle_id: string
          id: string
          source_key: string | null
          task_id: string
        }
        ComputedFields: never
        Insert: {
          huddle_id: string
          id?: string
          source_key?: string | null
          task_id: string
        }
        Update: {
          huddle_id?: string
          id?: string
          source_key?: string | null
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "huddle_items_huddle_id_fkey"
            columns: ["huddle_id"]
            isOneToOne: false
            referencedRelation: "huddles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "huddle_items_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      huddle_objectives: {
        Row: {
          active: boolean
          detail: string | null
          group_key: string
          id: string
          is_leading: boolean
          key: string
          owner_id: string | null
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          detail?: string | null
          group_key?: string
          id?: string
          is_leading?: boolean
          key: string
          owner_id?: string | null
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          detail?: string | null
          group_key?: string
          id?: string
          is_leading?: boolean
          key?: string
          owner_id?: string | null
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      huddle_recap_sends: {
        Row: {
          error: string | null
          huddle_id: string
          id: string
          person_id: string | null
          recipient_email: string
          recipient_kind: string
          sent_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          huddle_id: string
          id?: string
          person_id?: string | null
          recipient_email: string
          recipient_kind?: string
          sent_at?: string
          status?: string
        }
        Update: {
          error?: string | null
          huddle_id?: string
          id?: string
          person_id?: string | null
          recipient_email?: string
          recipient_kind?: string
          sent_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "huddle_recap_sends_huddle_id_fkey"
            columns: ["huddle_id"]
            isOneToOne: false
            referencedRelation: "huddles"
            referencedColumns: ["id"]
          },
        ]
      }
      huddle_roster: {
        Row: {
          active: boolean
          added_by: string | null
          created_at: string
          group_key: string
          sort_order: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          added_by?: string | null
          created_at?: string
          group_key?: string
          sort_order?: number
          user_id: string
        }
        Update: {
          active?: boolean
          added_by?: string | null
          created_at?: string
          group_key?: string
          sort_order?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "huddle_roster_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      huddles: {
        Row: {
          analysis: NonNullable<Json>
          created_at: string
          created_by: string | null
          decision_items: NonNullable<Json>
          decisions: string | null
          group_key: string
          held_at: string
          id: string
          notes: string | null
          notes_url: string | null
          recap_requested_at: string | null
          recap_sent_at: string | null
          rqa_standard: number | null
          source_doc_id: string | null
          summary: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          analysis?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          decision_items?: NonNullable<Json>
          decisions?: string | null
          group_key?: string
          held_at?: string
          id?: string
          notes?: string | null
          notes_url?: string | null
          recap_requested_at?: string | null
          recap_sent_at?: string | null
          rqa_standard?: number | null
          source_doc_id?: string | null
          summary?: string | null
          title: string
        }
        Update: {
          analysis?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          decision_items?: NonNullable<Json>
          decisions?: string | null
          group_key?: string
          held_at?: string
          id?: string
          notes?: string | null
          notes_url?: string | null
          recap_requested_at?: string | null
          recap_sent_at?: string | null
          rqa_standard?: number | null
          source_doc_id?: string | null
          summary?: string | null
          title?: string
        }
        Relationships: []
      }
      ig_threads: {
        Row: {
          commenter: boolean
          contact_id: string | null
          created_at: string
          follows_us: boolean
          handle: string
          has_dm_history: boolean
          id: string
          is_follower: boolean
          key_topics: string | null
          last_message_date: string | null
          notes: string | null
          pending_request: boolean
          profile_link: string | null
          snippet: string | null
          status: string | null
          their_replies: number
          total_messages: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          commenter?: boolean
          contact_id?: string | null
          created_at?: string
          follows_us?: boolean
          handle: string
          has_dm_history?: boolean
          id?: string
          is_follower?: boolean
          key_topics?: string | null
          last_message_date?: string | null
          notes?: string | null
          pending_request?: boolean
          profile_link?: string | null
          snippet?: string | null
          status?: string | null
          their_replies?: number
          total_messages?: number
          updated_at?: string
        }
        Update: {
          commenter?: boolean
          contact_id?: string | null
          created_at?: string
          follows_us?: boolean
          handle?: string
          has_dm_history?: boolean
          id?: string
          is_follower?: boolean
          key_topics?: string | null
          last_message_date?: string | null
          notes?: string | null
          pending_request?: boolean
          profile_link?: string | null
          snippet?: string | null
          status?: string | null
          their_replies?: number
          total_messages?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ig_threads_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      intake_requests: {
        Row: {
          cart: NonNullable<Json>
          contact_email: string
          contact_name: string
          contact_phone: string | null
          contract_accepted: boolean
          contract_accepted_at: string | null
          created_at: string
          deposit_cents: number
          id: string
          message: string | null
          package_id: string | null
          paid_at: string | null
          project_id: string | null
          release_id: string | null
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          subscribe_monthly: boolean
          total_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cart?: NonNullable<Json>
          contact_email: string
          contact_name: string
          contact_phone?: string | null
          contract_accepted?: boolean
          contract_accepted_at?: string | null
          created_at?: string
          deposit_cents?: number
          id?: string
          message?: string | null
          package_id?: string | null
          paid_at?: string | null
          project_id?: string | null
          release_id?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          subscribe_monthly?: boolean
          total_cents?: number
          updated_at?: string
        }
        Update: {
          cart?: NonNullable<Json>
          contact_email?: string
          contact_name?: string
          contact_phone?: string | null
          contract_accepted?: boolean
          contract_accepted_at?: string | null
          created_at?: string
          deposit_cents?: number
          id?: string
          message?: string | null
          package_id?: string | null
          paid_at?: string | null
          project_id?: string | null
          release_id?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          subscribe_monthly?: boolean
          total_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "intake_requests_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "service_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_requests_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_requests_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      investor_pledges: {
        Row: {
          admin_notes: string | null
          amount_usd_cents: number
          awarded_project_id: string | null
          created_at: string
          credit_multiplier: number
          credits_awarded: number
          fulfilled_at: string | null
          id: string
          lock_months: number
          notes: string | null
          path: Database["public"]["Enums"]["pledge_path"]
          payment_method: Database["public"]["Enums"]["pledge_payment"]
          service_fee_cents: number
          settled_at: string | null
          solana_wallet: string | null
          status: Database["public"]["Enums"]["pledge_status"]
          tier: Database["public"]["Enums"]["pledge_tier"]
          tx_signature: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          amount_usd_cents: number
          awarded_project_id?: string | null
          created_at?: string
          credit_multiplier?: number
          credits_awarded?: number
          fulfilled_at?: string | null
          id?: string
          lock_months?: number
          notes?: string | null
          path?: Database["public"]["Enums"]["pledge_path"]
          payment_method?: Database["public"]["Enums"]["pledge_payment"]
          service_fee_cents?: number
          settled_at?: string | null
          solana_wallet?: string | null
          status?: Database["public"]["Enums"]["pledge_status"]
          tier: Database["public"]["Enums"]["pledge_tier"]
          tx_signature?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          amount_usd_cents?: number
          awarded_project_id?: string | null
          created_at?: string
          credit_multiplier?: number
          credits_awarded?: number
          fulfilled_at?: string | null
          id?: string
          lock_months?: number
          notes?: string | null
          path?: Database["public"]["Enums"]["pledge_path"]
          payment_method?: Database["public"]["Enums"]["pledge_payment"]
          service_fee_cents?: number
          settled_at?: string | null
          solana_wallet?: string | null
          status?: Database["public"]["Enums"]["pledge_status"]
          tier?: Database["public"]["Enums"]["pledge_tier"]
          tx_signature?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "investor_pledges_awarded_project_id_fkey"
            columns: ["awarded_project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      live_dashboard_content: {
        Row: {
          created_at: string
          id: string
          is_published: boolean
          payload: NonNullable<Json>
          section_key: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_published?: boolean
          payload?: NonNullable<Json>
          section_key: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_published?: boolean
          payload?: NonNullable<Json>
          section_key?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      message_channels: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          author_id: string | null
          body: string
          channel_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          channel_id: string
          created_at?: string
          id?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          channel_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "message_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      milestone_messages: {
        Row: {
          attachment_mime: string | null
          attachment_name: string | null
          attachment_path: string | null
          attachment_size: number | null
          author_id: string
          body: string | null
          caption_mime: string | null
          caption_name: string | null
          caption_path: string | null
          created_at: string
          edited_at: string | null
          embed_url: string | null
          id: string
          milestone_id: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_mime?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          author_id: string
          body?: string | null
          caption_mime?: string | null
          caption_name?: string | null
          caption_path?: string | null
          created_at?: string
          edited_at?: string | null
          embed_url?: string | null
          id?: string
          milestone_id: string
          project_id: string
        }
        Update: {
          attachment_mime?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          author_id?: string
          body?: string | null
          caption_mime?: string | null
          caption_name?: string | null
          caption_path?: string | null
          created_at?: string
          edited_at?: string | null
          embed_url?: string | null
          id?: string
          milestone_id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "milestone_messages_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "project_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "milestone_messages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      news_ticker_items: {
        Row: {
          created_at: string
          headline: string
          href: string | null
          id: string
          is_active: boolean
          label: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          headline: string
          href?: string | null
          id?: string
          is_active?: boolean
          label: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          headline?: string
          href?: string | null
          id?: string
          is_active?: boolean
          label?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      pay_periods: {
        Row: {
          created_at: string
          end_date: string
          id: string
          label: string
          pay_date: string
          start_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          label: string
          pay_date: string
          start_date: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          label?: string
          pay_date?: string
          start_date?: string
        }
        Relationships: []
      }
      pay_stubs: {
        Row: {
          breakdown: NonNullable<Json>
          cpp_cents: number
          cpp2_cents: number
          created_at: string
          deductions_cents: number
          ei_cents: number
          employer_cpp_cents: number
          employer_ei_cents: number
          expense_cents: number
          fed_tax_cents: number
          file_url: string | null
          flat_cents: number
          gross_amount: number
          gross_cents: number
          hourly_cents: number
          id: string
          net_amount: number
          net_cents: number
          notes: string | null
          paid_at: string | null
          paid_method: string | null
          paid_reference: string | null
          pay_frequency: number
          pay_period_id: string | null
          period_end: string | null
          period_start: string | null
          prov_tax_cents: number
          province: string
          revshare_cents: number
          source: string | null
          statement_pay_date: string | null
          timesheet_period_id: string | null
          user_id: string
          vacation_accrued_cents: number
          vacation_cents: number
          vacation_payout_cents: number
          worker_type: string
          ytd: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          breakdown?: NonNullable<Json>
          cpp_cents?: number
          cpp2_cents?: number
          created_at?: string
          deductions_cents?: number
          ei_cents?: number
          employer_cpp_cents?: number
          employer_ei_cents?: number
          expense_cents?: number
          fed_tax_cents?: number
          file_url?: string | null
          flat_cents?: number
          gross_amount?: number
          gross_cents?: number
          hourly_cents?: number
          id?: string
          net_amount?: number
          net_cents?: number
          notes?: string | null
          paid_at?: string | null
          paid_method?: string | null
          paid_reference?: string | null
          pay_frequency?: number
          pay_period_id?: string | null
          period_end?: string | null
          period_start?: string | null
          prov_tax_cents?: number
          province?: string
          revshare_cents?: number
          source?: string | null
          statement_pay_date?: string | null
          timesheet_period_id?: string | null
          user_id: string
          vacation_accrued_cents?: number
          vacation_cents?: number
          vacation_payout_cents?: number
          worker_type?: string
          ytd?: NonNullable<Json>
        }
        Update: {
          breakdown?: NonNullable<Json>
          cpp_cents?: number
          cpp2_cents?: number
          created_at?: string
          deductions_cents?: number
          ei_cents?: number
          employer_cpp_cents?: number
          employer_ei_cents?: number
          expense_cents?: number
          fed_tax_cents?: number
          file_url?: string | null
          flat_cents?: number
          gross_amount?: number
          gross_cents?: number
          hourly_cents?: number
          id?: string
          net_amount?: number
          net_cents?: number
          notes?: string | null
          paid_at?: string | null
          paid_method?: string | null
          paid_reference?: string | null
          pay_frequency?: number
          pay_period_id?: string | null
          period_end?: string | null
          period_start?: string | null
          prov_tax_cents?: number
          province?: string
          revshare_cents?: number
          source?: string | null
          statement_pay_date?: string | null
          timesheet_period_id?: string | null
          user_id?: string
          vacation_accrued_cents?: number
          vacation_cents?: number
          vacation_payout_cents?: number
          worker_type?: string
          ytd?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "pay_stubs_pay_period_id_fkey"
            columns: ["pay_period_id"]
            isOneToOne: false
            referencedRelation: "pay_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_profiles: {
        Row: {
          cpp_exempt: boolean
          created_at: string
          ei_exempt: boolean
          extra_tax_cents: number
          hourly_rate_cents: number
          notes: string | null
          opening_vacation_balance_cents: number
          pay_frequency: number
          payment_email: string | null
          payment_method: string | null
          province: string
          sin_last4: string | null
          sin_on_file: boolean
          td1_federal_cents: number
          td1_provincial_cents: number
          updated_at: string
          user_id: string
          vacation_pay_mode: string
          vacation_pay_pct: number
          wage: string | null
          worker_type: string
        }
        ComputedFields: never
        Insert: {
          cpp_exempt?: boolean
          created_at?: string
          ei_exempt?: boolean
          extra_tax_cents?: number
          hourly_rate_cents?: number
          notes?: string | null
          opening_vacation_balance_cents?: number
          pay_frequency?: number
          payment_email?: string | null
          payment_method?: string | null
          province?: string
          sin_last4?: string | null
          sin_on_file?: boolean
          td1_federal_cents?: number
          td1_provincial_cents?: number
          updated_at?: string
          user_id: string
          vacation_pay_mode?: string
          vacation_pay_pct?: number
          wage?: string | null
          worker_type?: string
        }
        Update: {
          cpp_exempt?: boolean
          created_at?: string
          ei_exempt?: boolean
          extra_tax_cents?: number
          hourly_rate_cents?: number
          notes?: string | null
          opening_vacation_balance_cents?: number
          pay_frequency?: number
          payment_email?: string | null
          payment_method?: string | null
          province?: string
          sin_last4?: string | null
          sin_on_file?: boolean
          td1_federal_cents?: number
          td1_provincial_cents?: number
          updated_at?: string
          user_id?: string
          vacation_pay_mode?: string
          vacation_pay_pct?: number
          wage?: string | null
          worker_type?: string
        }
        Relationships: []
      }
      payroll_remittances: {
        Row: {
          amount_cents: number
          confirmation_number: string | null
          created_at: string
          month: string
          note: string | null
          recorded_by: string | null
          remitted_on: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          confirmation_number?: string | null
          created_at?: string
          month: string
          note?: string | null
          recorded_by?: string | null
          remitted_on: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          confirmation_number?: string | null
          created_at?: string
          month?: string
          note?: string | null
          recorded_by?: string | null
          remitted_on?: string
          updated_at?: string
        }
        Relationships: []
      }
      payroll_settings: {
        Row: {
          address: string
          cra_payroll_account: string
          created_at: string
          id: boolean
          legal_name: string
          operating_name: string | null
          province: string
          remitter_type: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string
          cra_payroll_account?: string
          created_at?: string
          id?: boolean
          legal_name?: string
          operating_name?: string | null
          province?: string
          remitter_type?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          address?: string
          cra_payroll_account?: string
          created_at?: string
          id?: boolean
          legal_name?: string
          operating_name?: string | null
          province?: string
          remitter_type?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      payroll_tax_years: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          config: NonNullable<Json>
          created_at?: string
          updated_at?: string
          year: number
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      portfolio_details: {
        Row: {
          coin_mint: string
          coin_ticker: string
          cultural_context: string
          rhozeland_contribution: string
          slug: string
          story: string
        }
        ComputedFields: never
        Insert: {
          coin_mint?: string
          coin_ticker?: string
          cultural_context?: string
          rhozeland_contribution?: string
          slug: string
          story?: string
        }
        Update: {
          coin_mint?: string
          coin_ticker?: string
          cultural_context?: string
          rhozeland_contribution?: string
          slug?: string
          story?: string
        }
        Relationships: []
      }
      portfolio_project_likes: {
        Row: {
          created_at: string
          id: string
          liked: boolean
          slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          liked?: boolean
          slug: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          liked?: boolean
          slug?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_project_likes_slug_fkey"
            columns: ["slug"]
            isOneToOne: false
            referencedRelation: "portfolio_details"
            referencedColumns: ["slug"]
          },
        ]
      }
      profile_admin_notes: {
        Row: {
          internal_notes: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          internal_notes?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          internal_notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_admin_notes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_employment_history: {
        Row: {
          created_at: string
          created_by: string | null
          department: Database["public"]["Enums"]["department"] | null
          ended_at: string | null
          id: string
          job_title: string | null
          notes: string | null
          started_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          department?: Database["public"]["Enums"]["department"] | null
          ended_at?: string | null
          id?: string
          job_title?: string | null
          notes?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          department?: Database["public"]["Enums"]["department"] | null
          ended_at?: string | null
          id?: string
          job_title?: string | null
          notes?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profile_hr: {
        Row: {
          address: string | null
          date_of_birth: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          emergency_contact_relation: string | null
          employment_notes: string | null
          legal_name: string | null
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          date_of_birth?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relation?: string | null
          employment_notes?: string | null
          legal_name?: string | null
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          date_of_birth?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relation?: string | null
          employment_notes?: string | null
          legal_name?: string | null
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_hr_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          alias: string | null
          avatar_url: string | null
          bio: string | null
          community_username: string | null
          created_at: string
          department: Database["public"]["Enums"]["department"] | null
          display_name: string | null
          email: string | null
          employment_status: string
          ended_at: string | null
          id: string
          job_title: string | null
          portfolio_url: string | null
          program: string | null
          pronouns: string | null
          social_handle: string | null
          solana_wallet: string | null
          specialty: string | null
          started_at: string | null
          updated_at: string
          website: string | null
          work_type: string | null
        }
        ComputedFields: never
        Insert: {
          alias?: string | null
          avatar_url?: string | null
          bio?: string | null
          community_username?: string | null
          created_at?: string
          department?: Database["public"]["Enums"]["department"] | null
          display_name?: string | null
          email?: string | null
          employment_status?: string
          ended_at?: string | null
          id: string
          job_title?: string | null
          portfolio_url?: string | null
          program?: string | null
          pronouns?: string | null
          social_handle?: string | null
          solana_wallet?: string | null
          specialty?: string | null
          started_at?: string | null
          updated_at?: string
          website?: string | null
          work_type?: string | null
        }
        Update: {
          alias?: string | null
          avatar_url?: string | null
          bio?: string | null
          community_username?: string | null
          created_at?: string
          department?: Database["public"]["Enums"]["department"] | null
          display_name?: string | null
          email?: string | null
          employment_status?: string
          ended_at?: string | null
          id?: string
          job_title?: string | null
          portfolio_url?: string | null
          program?: string | null
          pronouns?: string | null
          social_handle?: string | null
          solana_wallet?: string | null
          specialty?: string | null
          started_at?: string | null
          updated_at?: string
          website?: string | null
          work_type?: string | null
        }
        Relationships: []
      }
      project_allocations: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          project_id: string
          role_label: string | null
          share_pct: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          project_id: string
          role_label?: string | null
          share_pct?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          project_id?: string
          role_label?: string | null
          share_pct?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      project_bookmarks: {
        Row: {
          created_at: string
          project_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          project_key: string
          user_id: string
        }
        Update: {
          created_at?: string
          project_key?: string
          user_id?: string
        }
        Relationships: []
      }
      project_clients: {
        Row: {
          created_at: string
          id: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          project_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_clients_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          release_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          release_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          release_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_comments_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      project_like_preferences: {
        Row: {
          is_public: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          is_public?: boolean
          user_id: string
        }
        Update: {
          is_public?: boolean
          user_id?: string
        }
        Relationships: []
      }
      project_likes: {
        Row: {
          created_at: string
          release_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          release_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          release_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_likes_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      project_line_items: {
        Row: {
          base_amount_cents: number
          booking_date: string | null
          created_at: string
          created_by: string | null
          credits_used: number
          debit_kind: string
          deliverable: string
          description: string | null
          discount_cents: number
          grand_total_cents: number
          id: string
          location: string | null
          payment_method: string | null
          project_id: string
          session_hours: number | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_amount_cents?: number
          booking_date?: string | null
          created_at?: string
          created_by?: string | null
          credits_used?: number
          debit_kind?: string
          deliverable: string
          description?: string | null
          discount_cents?: number
          grand_total_cents?: number
          id?: string
          location?: string | null
          payment_method?: string | null
          project_id: string
          session_hours?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          base_amount_cents?: number
          booking_date?: string | null
          created_at?: string
          created_by?: string | null
          credits_used?: number
          debit_kind?: string
          deliverable?: string
          description?: string | null
          discount_cents?: number
          grand_total_cents?: number
          id?: string
          location?: string | null
          payment_method?: string | null
          project_id?: string
          session_hours?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_line_items_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_milestones: {
        Row: {
          approved_at: string | null
          created_at: string
          created_by: string | null
          credit_cost: number
          description: string | null
          due_date: string | null
          id: string
          paid_at: string | null
          price_cents: number
          project_id: string
          sort_order: number
          status: Database["public"]["Enums"]["milestone_status"]
          submitted_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          created_at?: string
          created_by?: string | null
          credit_cost?: number
          description?: string | null
          due_date?: string | null
          id?: string
          paid_at?: string | null
          price_cents?: number
          project_id: string
          sort_order?: number
          status?: Database["public"]["Enums"]["milestone_status"]
          submitted_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          created_at?: string
          created_by?: string | null
          credit_cost?: number
          description?: string | null
          due_date?: string | null
          id?: string
          paid_at?: string | null
          price_cents?: number
          project_id?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["milestone_status"]
          submitted_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      project_payments: {
        Row: {
          amount_cents: number
          created_at: string
          due_date: string | null
          id: string
          kind: string
          label: string
          method: string | null
          milestone_id: string | null
          notes: string | null
          paid_date: string | null
          project_id: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          created_at?: string
          due_date?: string | null
          id?: string
          kind?: string
          label: string
          method?: string | null
          milestone_id?: string | null
          notes?: string | null
          paid_date?: string | null
          project_id: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          due_date?: string | null
          id?: string
          kind?: string
          label?: string
          method?: string | null
          milestone_id?: string | null
          notes?: string | null
          paid_date?: string | null
          project_id?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_payments_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "project_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_payments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          active_tier_slug: string | null
          archived_at: string | null
          client_email: string | null
          client_name: string
          client_phone: string | null
          created_at: string
          credit_balance: number
          dollar_balance_cents: number
          id: string
          intake_estimate_cents: number
          notes: string | null
          owner_id: string | null
          package_id: string | null
          paused_at: string | null
          pending_change_at: string | null
          pending_tier_slug: string | null
          project_code: string | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_tier_slug?: string | null
          archived_at?: string | null
          client_email?: string | null
          client_name: string
          client_phone?: string | null
          created_at?: string
          credit_balance?: number
          dollar_balance_cents?: number
          id?: string
          intake_estimate_cents?: number
          notes?: string | null
          owner_id?: string | null
          package_id?: string | null
          paused_at?: string | null
          pending_change_at?: string | null
          pending_tier_slug?: string | null
          project_code?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          active_tier_slug?: string | null
          archived_at?: string | null
          client_email?: string | null
          client_name?: string
          client_phone?: string | null
          created_at?: string
          credit_balance?: number
          dollar_balance_cents?: number
          id?: string
          intake_estimate_cents?: number
          notes?: string | null
          owner_id?: string | null
          package_id?: string | null
          paused_at?: string | null
          pending_change_at?: string | null
          pending_tier_slug?: string | null
          project_code?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "service_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          is_active: boolean
          max_uses: number
          note: string | null
          role: Database["public"]["Enums"]["app_role"]
          uses: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number
          note?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          uses?: number
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number
          note?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          uses?: number
        }
        Relationships: []
      }
      release_applications: {
        Row: {
          applicant_user_id: string | null
          availability: string
          created_at: string
          files: NonNullable<Json>
          id: string
          link: string
          name: string
          release_id: string
          role_index: number
          role_name: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_user_id?: string | null
          availability: string
          created_at?: string
          files?: NonNullable<Json>
          id?: string
          link: string
          name: string
          release_id: string
          role_index: number
          role_name: string
          status?: string
          updated_at?: string
        }
        Update: {
          applicant_user_id?: string | null
          availability?: string
          created_at?: string
          files?: NonNullable<Json>
          id?: string
          link?: string
          name?: string
          release_id?: string
          role_index?: number
          role_name?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "release_applications_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      release_board_items: {
        Row: {
          body: string | null
          color: string | null
          created_at: string
          holders_visible: boolean
          id: string
          kind: string
          release_id: string
          storage_path: string | null
          updated_at: string
          url: string | null
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          color?: string | null
          created_at?: string
          holders_visible?: boolean
          id?: string
          kind: string
          release_id: string
          storage_path?: string | null
          updated_at?: string
          url?: string | null
          x?: number
          y?: number
        }
        Update: {
          body?: string | null
          color?: string | null
          created_at?: string
          holders_visible?: boolean
          id?: string
          kind?: string
          release_id?: string
          storage_path?: string | null
          updated_at?: string
          url?: string | null
          x?: number
          y?: number
        }
        Relationships: []
      }
      release_milestones: {
        Row: {
          amount_cents: number
          approved_at: string | null
          assignees: NonNullable<Json>
          created_at: string
          due_date: string | null
          funded_at: string | null
          id: string
          position: number
          release_id: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          approved_at?: string | null
          assignees?: NonNullable<Json>
          created_at?: string
          due_date?: string | null
          funded_at?: string | null
          id?: string
          position: number
          release_id: string
          status?: string
          title?: string
        }
        Update: {
          amount_cents?: number
          approved_at?: string | null
          assignees?: NonNullable<Json>
          created_at?: string
          due_date?: string | null
          funded_at?: string | null
          id?: string
          position?: number
          release_id?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "release_milestones_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      release_payments: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          id: string
          kind: string
          milestone_id: string | null
          release_id: string
          stripe_session_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          milestone_id?: string | null
          release_id: string
          stripe_session_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          milestone_id?: string | null
          release_id?: string
          stripe_session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "release_payments_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "release_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "release_payments_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      release_payouts: {
        Row: {
          amount_cents: number
          created_at: string
          id: string
          milestone_id: string
          recipient_email: string | null
          recipient_name: string
          reference: string | null
          release_id: string
          sent_at: string | null
          status: string
          team_member_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          id?: string
          milestone_id: string
          recipient_email?: string | null
          recipient_name: string
          reference?: string | null
          release_id: string
          sent_at?: string | null
          status?: string
          team_member_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          id?: string
          milestone_id?: string
          recipient_email?: string | null
          recipient_name?: string
          reference?: string | null
          release_id?: string
          sent_at?: string | null
          status?: string
          team_member_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "release_payouts_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "release_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "release_payouts_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      release_posts: {
        Row: {
          body: string
          created_at: string
          id: string
          link_url: string | null
          media_kind: string | null
          media_path: string | null
          release_id: string
          user_id: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          link_url?: string | null
          media_kind?: string | null
          media_path?: string | null
          release_id: string
          user_id: string
          visibility?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          link_url?: string | null
          media_kind?: string | null
          media_path?: string | null
          release_id?: string
          user_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "release_posts_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      release_team_members: {
        Row: {
          created_at: string
          creator_id: string | null
          display_name: string
          email: string | null
          id: string
          release_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id?: string | null
          display_name?: string
          email?: string | null
          id?: string
          release_id: string
        }
        Update: {
          created_at?: string
          creator_id?: string | null
          display_name?: string
          email?: string | null
          id?: string
          release_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "release_team_members_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "creator_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "release_team_members_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      releases: {
        Row: {
          answers: NonNullable<Json>
          artist_pct: number
          assigned_to: string | null
          booking_id: string | null
          budget_cents: number
          cause_name: string | null
          cause_pct: number
          chain_signature: string | null
          client_status: string
          coin_image: string | null
          coin_mint: string | null
          coin_name: string | null
          coin_ticker: string | null
          cover_url: string | null
          created_at: string
          creator_email: string | null
          creator_name: string
          current_step: number
          drive_folder_id: string | null
          drive_folder_url: string | null
          email_notifications_enabled: boolean
          fee_pct: number
          fingerprint: string | null
          fingerprinted_at: string | null
          id: string
          kind: string
          milestones: NonNullable<Json>
          owner_note: string | null
          owner_token: string
          payout_wallet: string | null
          priority: string | null
          published_at: string | null
          slug: string | null
          square_customer_id: string | null
          status: string
          title: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          artist_pct?: number
          assigned_to?: string | null
          booking_id?: string | null
          budget_cents?: number
          cause_name?: string | null
          cause_pct?: number
          chain_signature?: string | null
          client_status?: string
          coin_image?: string | null
          coin_mint?: string | null
          coin_name?: string | null
          coin_ticker?: string | null
          cover_url?: string | null
          created_at?: string
          creator_email?: string | null
          creator_name?: string
          current_step?: number
          drive_folder_id?: string | null
          drive_folder_url?: string | null
          email_notifications_enabled?: boolean
          fee_pct?: number
          fingerprint?: string | null
          fingerprinted_at?: string | null
          id?: string
          kind?: string
          milestones?: NonNullable<Json>
          owner_note?: string | null
          owner_token: string
          payout_wallet?: string | null
          priority?: string | null
          published_at?: string | null
          slug?: string | null
          square_customer_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          answers?: NonNullable<Json>
          artist_pct?: number
          assigned_to?: string | null
          booking_id?: string | null
          budget_cents?: number
          cause_name?: string | null
          cause_pct?: number
          chain_signature?: string | null
          client_status?: string
          coin_image?: string | null
          coin_mint?: string | null
          coin_name?: string | null
          coin_ticker?: string | null
          cover_url?: string | null
          created_at?: string
          creator_email?: string | null
          creator_name?: string
          current_step?: number
          drive_folder_id?: string | null
          drive_folder_url?: string | null
          email_notifications_enabled?: boolean
          fee_pct?: number
          fingerprint?: string | null
          fingerprinted_at?: string | null
          id?: string
          kind?: string
          milestones?: NonNullable<Json>
          owner_note?: string | null
          owner_token?: string
          payout_wallet?: string | null
          priority?: string | null
          published_at?: string | null
          slug?: string | null
          square_customer_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      rhoze_airdrops: {
        Row: {
          amount: number
          created_by: string | null
          id: string
          notes: string | null
          project_id: string
          queued_at: string
          sent_at: string | null
          status: string
          tx_signature: string | null
          wallet: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_by?: string | null
          id?: string
          notes?: string | null
          project_id: string
          queued_at?: string
          sent_at?: string | null
          status?: string
          tx_signature?: string | null
          wallet: string
        }
        Update: {
          amount?: number
          created_by?: string | null
          id?: string
          notes?: string | null
          project_id?: string
          queued_at?: string
          sent_at?: string | null
          status?: string
          tx_signature?: string | null
          wallet?: string
        }
        Relationships: [
          {
            foreignKeyName: "rhoze_airdrops_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      rhoze_balances: {
        Row: {
          balance: number
          lifetime_earned: number
          lifetime_spent: number
          project_id: string
          solana_wallet: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          lifetime_earned?: number
          lifetime_spent?: number
          project_id: string
          solana_wallet?: string | null
          updated_at?: string
        }
        Update: {
          balance?: number
          lifetime_earned?: number
          lifetime_spent?: number
          project_id?: string
          solana_wallet?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rhoze_balances_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      rhoze_ledger: {
        Row: {
          created_at: string
          created_by: string | null
          delta: number
          id: string
          kind: Database["public"]["Enums"]["rhoze_kind"]
          project_id: string
          reason: string | null
          related_credits: number | null
          related_payment_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          delta: number
          id?: string
          kind: Database["public"]["Enums"]["rhoze_kind"]
          project_id: string
          reason?: string | null
          related_credits?: number | null
          related_payment_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          delta?: number
          id?: string
          kind?: Database["public"]["Enums"]["rhoze_kind"]
          project_id?: string
          reason?: string | null
          related_credits?: number | null
          related_payment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rhoze_ledger_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      rhoze_onchain_trades: {
        Row: {
          created_at: string
          price_usd: number
          side: string
          sig: string
          sol: number
          tokens: number
          trader: string
          ts: string
          value_usd: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          price_usd: number
          side: string
          sig: string
          sol: number
          tokens: number
          trader: string
          ts: string
          value_usd: number
        }
        Update: {
          created_at?: string
          price_usd?: number
          side?: string
          sig?: string
          sol?: number
          tokens?: number
          trader?: string
          ts?: string
          value_usd?: number
        }
        Relationships: []
      }
      rhoze_send_requests: {
        Row: {
          amount: number
          created_at: string
          decided_at: string | null
          id: string
          note: string | null
          status: string
          tx_signature: string | null
          user_id: string
          wallet: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          decided_at?: string | null
          id?: string
          note?: string | null
          status?: string
          tx_signature?: string | null
          user_id: string
          wallet: string
        }
        Update: {
          amount?: number
          created_at?: string
          decided_at?: string | null
          id?: string
          note?: string | null
          status?: string
          tx_signature?: string | null
          user_id?: string
          wallet?: string
        }
        Relationships: []
      }
      rhoze_settings: {
        Row: {
          bonus_first_project: number
          credit_cost_rhoze: number
          earn_per_dollar: number
          id: number
          max_discount_pct: number
          reward_event_attended: number
          reward_referral: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bonus_first_project?: number
          credit_cost_rhoze?: number
          earn_per_dollar?: number
          id?: number
          max_discount_pct?: number
          reward_event_attended?: number
          reward_referral?: number
          updated_at?: string
        }
        Update: {
          bonus_first_project?: number
          credit_cost_rhoze?: number
          earn_per_dollar?: number
          id?: number
          max_discount_pct?: number
          reward_event_attended?: number
          reward_referral?: number
          updated_at?: string
        }
        Relationships: []
      }
      rhozeos_links: {
        Row: {
          email: string | null
          linked_at: string | null
          rhozeland_user_id: string
          rhozeos_user_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          linked_at?: string | null
          rhozeland_user_id: string
          rhozeos_user_id?: string | null
          status?: string
        }
        Update: {
          email?: string | null
          linked_at?: string | null
          rhozeland_user_id?: string
          rhozeos_user_id?: string | null
          status?: string
        }
        Relationships: []
      }
      rhozeos_waitlist: {
        Row: {
          created_at: string
          email: string
          id: string
          link: string | null
          name: string
          role: string
          source: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          link?: string | null
          name: string
          role: string
          source?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          link?: string | null
          name?: string
          role?: string
          source?: string | null
        }
        Relationships: []
      }
      role_presets: {
        Row: {
          created_at: string
          id: string
          kind: string
          label: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          label: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          label?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      rz_approvals: {
        Row: {
          decided_at: string | null
          decision: string
          id: string
          note: string | null
          release_id: string
          subject: string
          subject_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          decided_at?: string | null
          decision: string
          id?: string
          note?: string | null
          release_id: string
          subject: string
          subject_id: string
          user_id: string
        }
        Update: {
          decided_at?: string | null
          decision?: string
          id?: string
          note?: string | null
          release_id?: string
          subject?: string
          subject_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_approvals_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_board_items: {
        Row: {
          board_id: string
          created_at: string | null
          id: string
          payload: NonNullable<Json>
          type: string
          x: number | null
          y: number | null
        }
        ComputedFields: never
        Insert: {
          board_id: string
          created_at?: string | null
          id?: string
          payload: NonNullable<Json>
          type: string
          x?: number | null
          y?: number | null
        }
        Update: {
          board_id?: string
          created_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          type?: string
          x?: number | null
          y?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rz_board_items_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "rz_boards"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_boards: {
        Row: {
          created_at: string | null
          id: string
          name: string
          release_id: string
          settings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id: string
          name?: string
          release_id: string
          settings?: NonNullable<Json>
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          release_id?: string
          settings?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "rz_boards_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: true
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_deliverable_versions: {
        Row: {
          created_at: string
          deliverable_id: string
          id: string
          note: string | null
          storage_path: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deliverable_id: string
          id?: string
          note?: string | null
          storage_path?: string | null
          version: number
        }
        Update: {
          created_at?: string
          deliverable_id?: string
          id?: string
          note?: string | null
          storage_path?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "rz_deliverable_versions_deliverable_id_fkey"
            columns: ["deliverable_id"]
            isOneToOne: false
            referencedRelation: "rz_deliverables"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_deliverables: {
        Row: {
          created_at: string
          id: string
          kind: string
          release_id: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          release_id: string
          status?: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          release_id?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_deliverables_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_drive_sync_state: {
        Row: {
          default_audience: string
          last_error: string | null
          last_synced_at: string | null
          release_id: string
          root_folder_id: string | null
          sync_status: string
        }
        ComputedFields: never
        Insert: {
          default_audience?: string
          last_error?: string | null
          last_synced_at?: string | null
          release_id: string
          root_folder_id?: string | null
          sync_status?: string
        }
        Update: {
          default_audience?: string
          last_error?: string | null
          last_synced_at?: string | null
          release_id?: string
          root_folder_id?: string | null
          sync_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_drive_sync_state_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: true
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_estimates: {
        Row: {
          accepted_at: string | null
          currency: string
          id: string
          release_id: string
          scope_summary: string | null
          sent_at: string | null
          square_estimate_ref: string | null
          status: string
          total_cents: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          currency?: string
          id?: string
          release_id: string
          scope_summary?: string | null
          sent_at?: string | null
          square_estimate_ref?: string | null
          status?: string
          total_cents: number
        }
        Update: {
          accepted_at?: string | null
          currency?: string
          id?: string
          release_id?: string
          scope_summary?: string | null
          sent_at?: string | null
          square_estimate_ref?: string | null
          status?: string
          total_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "rz_estimates_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_files: {
        Row: {
          audience: string
          created_at: string | null
          deleted_at: string | null
          drive_file_id: string | null
          drive_parent_id: string | null
          id: string
          is_folder: boolean
          kind: string
          milestone_id: string | null
          mime_type: string | null
          modified_at: string | null
          name: string | null
          relative_path: string | null
          release_id: string
          size_bytes: number | null
          storage_path: string
          thumbnail_url: string | null
          uploaded_by: string | null
          web_view_link: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: string
          created_at?: string | null
          deleted_at?: string | null
          drive_file_id?: string | null
          drive_parent_id?: string | null
          id?: string
          is_folder?: boolean
          kind: string
          milestone_id?: string | null
          mime_type?: string | null
          modified_at?: string | null
          name?: string | null
          relative_path?: string | null
          release_id: string
          size_bytes?: number | null
          storage_path: string
          thumbnail_url?: string | null
          uploaded_by?: string | null
          web_view_link?: string | null
        }
        Update: {
          audience?: string
          created_at?: string | null
          deleted_at?: string | null
          drive_file_id?: string | null
          drive_parent_id?: string | null
          id?: string
          is_folder?: boolean
          kind?: string
          milestone_id?: string | null
          mime_type?: string | null
          modified_at?: string | null
          name?: string | null
          relative_path?: string | null
          release_id?: string
          size_bytes?: number | null
          storage_path?: string
          thumbnail_url?: string | null
          uploaded_by?: string | null
          web_view_link?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rz_files_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "rz_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rz_files_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "rz_milestones_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rz_files_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_handoffs: {
        Row: {
          created_at: string | null
          expires_at: string
          id: string
          pitch_id: string | null
          release_id: string
          rhozeos_project_id: string | null
          rhozeos_url: string | null
          selected: NonNullable<Json>
          snapshot: NonNullable<Json>
          snapshot_hash: string
          status: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          expires_at: string
          id?: string
          pitch_id?: string | null
          release_id: string
          rhozeos_project_id?: string | null
          rhozeos_url?: string | null
          selected?: NonNullable<Json>
          snapshot: NonNullable<Json>
          snapshot_hash: string
          status?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          expires_at?: string
          id?: string
          pitch_id?: string | null
          release_id?: string
          rhozeos_project_id?: string | null
          rhozeos_url?: string | null
          selected?: NonNullable<Json>
          snapshot?: NonNullable<Json>
          snapshot_hash?: string
          status?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_handoffs_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_invoices: {
        Row: {
          amount_cents: number
          created_at: string | null
          currency: string
          discount_cents: number
          due_on: string | null
          estimate_id: string | null
          id: string
          kind: string
          milestone_id: string | null
          paid_at: string | null
          pay_lock_at: string | null
          proposal_id: string | null
          public_url: string | null
          receipt_url: string | null
          release_id: string
          square_invoice_id: string | null
          square_invoice_version: number | null
          square_order_id: string | null
          square_payment_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string | null
          currency?: string
          discount_cents?: number
          due_on?: string | null
          estimate_id?: string | null
          id?: string
          kind: string
          milestone_id?: string | null
          paid_at?: string | null
          pay_lock_at?: string | null
          proposal_id?: string | null
          public_url?: string | null
          receipt_url?: string | null
          release_id: string
          square_invoice_id?: string | null
          square_invoice_version?: number | null
          square_order_id?: string | null
          square_payment_id?: string | null
          status?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string | null
          currency?: string
          discount_cents?: number
          due_on?: string | null
          estimate_id?: string | null
          id?: string
          kind?: string
          milestone_id?: string | null
          paid_at?: string | null
          pay_lock_at?: string | null
          proposal_id?: string | null
          public_url?: string | null
          receipt_url?: string | null
          release_id?: string
          square_invoice_id?: string | null
          square_invoice_version?: number | null
          square_order_id?: string | null
          square_payment_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_invoices_estimate_id_fkey"
            columns: ["estimate_id"]
            isOneToOne: false
            referencedRelation: "rz_estimates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rz_invoices_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "rz_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rz_invoices_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "rz_milestones_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rz_invoices_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "rz_proposals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rz_invoices_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_mail_keys: {
        Row: {
          created_at: string
          idempotency_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          idempotency_key: string
        }
        Update: {
          created_at?: string
          idempotency_key?: string
        }
        Relationships: []
      }
      rz_messages: {
        Row: {
          attachment_path: string | null
          author_id: string
          body: string
          created_at: string
          id: string
          read_at: string | null
          release_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_path?: string | null
          author_id: string
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          release_id: string
        }
        Update: {
          attachment_path?: string | null
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          release_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_messages_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_milestones: {
        Row: {
          amount_cents: number
          approval_required: boolean
          approved_at: string | null
          approved_by: string | null
          completed_on: string | null
          deliverable: string | null
          due_on: string | null
          id: string
          invoice_id: string | null
          phase_id: string | null
          position: number
          release_id: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          approval_required?: boolean
          approved_at?: string | null
          approved_by?: string | null
          completed_on?: string | null
          deliverable?: string | null
          due_on?: string | null
          id?: string
          invoice_id?: string | null
          phase_id?: string | null
          position: number
          release_id: string
          status?: string
          title: string
        }
        Update: {
          amount_cents?: number
          approval_required?: boolean
          approved_at?: string | null
          approved_by?: string | null
          completed_on?: string | null
          deliverable?: string | null
          due_on?: string | null
          id?: string
          invoice_id?: string | null
          phase_id?: string | null
          position?: number
          release_id?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_milestones_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "rz_phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rz_milestones_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "rz_phases_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rz_milestones_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_notifications: {
        Row: {
          audience: string | null
          body: string
          created_at: string
          id: string
          kind: string | null
          link: string | null
          read_at: string | null
          release_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audience?: string | null
          body: string
          created_at?: string
          id?: string
          kind?: string | null
          link?: string | null
          read_at?: string | null
          release_id?: string | null
          user_id: string
        }
        Update: {
          audience?: string | null
          body?: string
          created_at?: string
          id?: string
          kind?: string | null
          link?: string | null
          read_at?: string | null
          release_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_notifications_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_open_roles: {
        Row: {
          amount_cents: number | null
          currency: string | null
          discuss: boolean
          headcount: number
          id: string
          location: string | null
          position: number
          rate_unit: string | null
          release_id: string
          responsibilities: string | null
          skills: string | null
          timing: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          currency?: string | null
          discuss?: boolean
          headcount?: number
          id?: string
          location?: string | null
          position?: number
          rate_unit?: string | null
          release_id: string
          responsibilities?: string | null
          skills?: string | null
          timing?: string | null
          title: string
        }
        Update: {
          amount_cents?: number | null
          currency?: string | null
          discuss?: boolean
          headcount?: number
          id?: string
          location?: string | null
          position?: number
          rate_unit?: string | null
          release_id?: string
          responsibilities?: string | null
          skills?: string | null
          timing?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_open_roles_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_payments: {
        Row: {
          amount_cents: number
          card_brand: string | null
          created_at: string | null
          id: string
          invoice_id: string
          last4: string | null
          receipt_url: string | null
          square_payment_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          card_brand?: string | null
          created_at?: string | null
          id?: string
          invoice_id: string
          last4?: string | null
          receipt_url?: string | null
          square_payment_id: string
          status: string
        }
        Update: {
          amount_cents?: number
          card_brand?: string | null
          created_at?: string | null
          id?: string
          invoice_id?: string
          last4?: string | null
          receipt_url?: string | null
          square_payment_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "rz_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_phases: {
        Row: {
          allocated_cents: number
          due_on: string | null
          id: string
          position: number
          release_id: string
          starts_on: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          allocated_cents?: number
          due_on?: string | null
          id?: string
          position: number
          release_id: string
          starts_on?: string | null
          status?: string
          title: string
        }
        Update: {
          allocated_cents?: number
          due_on?: string | null
          id?: string
          position?: number
          release_id?: string
          starts_on?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_phases_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_points_ledger: {
        Row: {
          applied_invoice_id: string | null
          created_at: string
          id: string
          kind: string
          points: number
          reference: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          applied_invoice_id?: string | null
          created_at?: string
          id?: string
          kind: string
          points: number
          reference: string
          user_id: string
        }
        Update: {
          applied_invoice_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          points?: number
          reference?: string
          user_id?: string
        }
        Relationships: []
      }
      rz_proposals: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          currency: string
          id: string
          line_items: NonNullable<Json>
          price_cents: number
          release_id: string
          revision_note: string | null
          roadmap: NonNullable<Json>
          scope: string
          status: string
          tax_cents: number
          valid_until: string | null
          version_num: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          line_items?: NonNullable<Json>
          price_cents: number
          release_id: string
          revision_note?: string | null
          roadmap?: NonNullable<Json>
          scope?: string
          status?: string
          tax_cents?: number
          valid_until?: string | null
          version_num?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          line_items?: NonNullable<Json>
          price_cents?: number
          release_id?: string
          revision_note?: string | null
          roadmap?: NonNullable<Json>
          scope?: string
          status?: string
          tax_cents?: number
          valid_until?: string | null
          version_num?: number
        }
        Relationships: [
          {
            foreignKeyName: "rz_proposals_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_reminder_keys: {
        Row: {
          created_at: string
          reminder_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reminder_key: string
        }
        Update: {
          created_at?: string
          reminder_key?: string
        }
        Relationships: []
      }
      rz_roadmap_versions: {
        Row: {
          created_at: string | null
          created_by: string | null
          id: string
          release_id: string
          snapshot: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          release_id: string
          snapshot: NonNullable<Json>
          version: number
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          release_id?: string
          snapshot?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "rz_roadmap_versions_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_square_events: {
        Row: {
          event_id: string
          payload: Json | null
          received_at: string | null
          type: string | null
        }
        ComputedFields: never
        Insert: {
          event_id: string
          payload?: Json | null
          received_at?: string | null
          type?: string | null
        }
        Update: {
          event_id?: string
          payload?: Json | null
          received_at?: string | null
          type?: string | null
        }
        Relationships: []
      }
      rz_tasks: {
        Row: {
          done: boolean | null
          id: string
          milestone_id: string | null
          position: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          done?: boolean | null
          id?: string
          milestone_id?: string | null
          position?: number | null
          title: string
        }
        Update: {
          done?: boolean | null
          id?: string
          milestone_id?: string | null
          position?: number | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_tasks_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "rz_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rz_tasks_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "rz_milestones_public"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_timecode_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          timecode_ms: number | null
          version_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          timecode_ms?: number | null
          version_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          timecode_ms?: number | null
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_timecode_comments_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "rz_deliverable_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_updates: {
        Row: {
          audience: string
          author_id: string
          body: string | null
          created_at: string | null
          id: string
          media: Json | null
          release_id: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          author_id: string
          body?: string | null
          created_at?: string | null
          id?: string
          media?: Json | null
          release_id: string
        }
        Update: {
          audience?: string
          author_id?: string
          body?: string | null
          created_at?: string | null
          id?: string
          media?: Json | null
          release_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rz_updates_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_profiles: {
        Row: {
          created_at: string
          id: string
          photo_url: string | null
          profile_kind: string
          profile_name: string
          profile_slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          photo_url?: string | null
          profile_kind: string
          profile_name?: string
          profile_slug: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          photo_url?: string | null
          profile_kind?: string
          profile_name?: string
          profile_slug?: string
          user_id?: string
        }
        Relationships: []
      }
      service_packages: {
        Row: {
          billing_interval: string | null
          category: string | null
          created_at: string
          credits: number
          credits_cost: number
          description: string | null
          id: string
          is_active: boolean
          kind: string
          min_quantity: number
          name: string
          price_cents: number
          slug: string
          sort_order: number
          stripe_price_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_interval?: string | null
          category?: string | null
          created_at?: string
          credits?: number
          credits_cost?: number
          description?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          min_quantity?: number
          name: string
          price_cents?: number
          slug: string
          sort_order?: number
          stripe_price_id?: string | null
          updated_at?: string
        }
        Update: {
          billing_interval?: string | null
          category?: string | null
          created_at?: string
          credits?: number
          credits_cost?: number
          description?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          min_quantity?: number
          name?: string
          price_cents?: number
          slug?: string
          sort_order?: number
          stripe_price_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      staff_completion_acks: {
        Row: {
          agreed_at: string
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          agreed_at?: string
          user_id: string
          version: string
        }
        Update: {
          agreed_at?: string
          user_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_completion_acks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_completion_acks_version_fkey"
            columns: ["version"]
            isOneToOne: false
            referencedRelation: "staff_completion_campaign"
            referencedColumns: ["version"]
          },
        ]
      }
      staff_completion_campaign: {
        Row: {
          launched_at: string | null
          launched_by: string | null
          summary: string
          version: string
        }
        ComputedFields: never
        Insert: {
          launched_at?: string | null
          launched_by?: string | null
          summary: string
          version: string
        }
        Update: {
          launched_at?: string | null
          launched_by?: string | null
          summary?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_completion_campaign_launched_by_fkey"
            columns: ["launched_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_completion_rollout_log: {
        Row: {
          notified_at: string
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          notified_at?: string
          user_id: string
          version: string
        }
        Update: {
          notified_at?: string
          user_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_completion_rollout_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_completion_rollout_log_version_fkey"
            columns: ["version"]
            isOneToOne: false
            referencedRelation: "staff_completion_campaign"
            referencedColumns: ["version"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          created_at: string | null
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          pending_price_id: string | null
          price_id: string
          product_id: string
          project_id: string | null
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          pending_price_id?: string | null
          price_id: string
          product_id: string
          project_id?: string | null
          status?: string
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          pending_price_id?: string | null
          price_id?: string
          product_id?: string
          project_id?: string | null
          status?: string
          stripe_customer_id?: string
          stripe_subscription_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      task_activity: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          task_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          task_id?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          acknowledged_at: string | null
          assigned_by: string | null
          assigned_to: string | null
          carried_from: string | null
          completed_at: string | null
          created_at: string
          department: Database["public"]["Enums"]["department"] | null
          detail: string | null
          done: boolean
          due_date: string | null
          huddle_group: string
          huddle_id: string | null
          huddle_origin: string | null
          id: string
          important: boolean
          notes: string | null
          objective_id: string | null
          owner_id: string
          quadrant_manual: boolean
          release_id: string | null
          scope: string
          source_key: string | null
          title: string
          updated_at: string
          urgent: boolean
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          assigned_by?: string | null
          assigned_to?: string | null
          carried_from?: string | null
          completed_at?: string | null
          created_at?: string
          department?: Database["public"]["Enums"]["department"] | null
          detail?: string | null
          done?: boolean
          due_date?: string | null
          huddle_group?: string
          huddle_id?: string | null
          huddle_origin?: string | null
          id?: string
          important?: boolean
          notes?: string | null
          objective_id?: string | null
          owner_id: string
          quadrant_manual?: boolean
          release_id?: string | null
          scope?: string
          source_key?: string | null
          title: string
          updated_at?: string
          urgent?: boolean
        }
        Update: {
          acknowledged_at?: string | null
          assigned_by?: string | null
          assigned_to?: string | null
          carried_from?: string | null
          completed_at?: string | null
          created_at?: string
          department?: Database["public"]["Enums"]["department"] | null
          detail?: string | null
          done?: boolean
          due_date?: string | null
          huddle_group?: string
          huddle_id?: string | null
          huddle_origin?: string | null
          id?: string
          important?: boolean
          notes?: string | null
          objective_id?: string | null
          owner_id?: string
          quadrant_manual?: boolean
          release_id?: string | null
          scope?: string
          source_key?: string | null
          title?: string
          updated_at?: string
          urgent?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "tasks_huddle_id_fkey"
            columns: ["huddle_id"]
            isOneToOne: false
            referencedRelation: "huddles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_objective_id_fkey"
            columns: ["objective_id"]
            isOneToOne: false
            referencedRelation: "huddle_objectives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      team_availability: {
        Row: {
          created_at: string
          days: string[]
          id: string
          notes: string | null
          slots: string[]
          time_blocks: string[]
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days?: string[]
          id?: string
          notes?: string | null
          slots?: string[]
          time_blocks?: string[]
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          days?: string[]
          id?: string
          notes?: string | null
          slots?: string[]
          time_blocks?: string[]
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      team_invites: {
        Row: {
          accepted_at: string | null
          email: string
          id: string
          invited_at: string
          invited_by: string | null
          note: string | null
          role: Database["public"]["Enums"]["app_role"]
          status: Database["public"]["Enums"]["invite_status"]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          email: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          note?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          status?: Database["public"]["Enums"]["invite_status"]
          user_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          email?: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          note?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          status?: Database["public"]["Enums"]["invite_status"]
          user_id?: string | null
        }
        Relationships: []
      }
      timesheet_entries: {
        Row: {
          created_at: string
          day: string | null
          deliverable: string
          drive_url: string | null
          end_time: string | null
          entry_kind: string
          hours: number
          huddle_objective_id: string | null
          id: string
          internal_area: string | null
          notes: string | null
          project_id: string | null
          proof_url: string | null
          release_id: string | null
          start_time: string | null
          task_id: string | null
          timesheet_id: string
          work_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string | null
          deliverable: string
          drive_url?: string | null
          end_time?: string | null
          entry_kind?: string
          hours?: number
          huddle_objective_id?: string | null
          id?: string
          internal_area?: string | null
          notes?: string | null
          project_id?: string | null
          proof_url?: string | null
          release_id?: string | null
          start_time?: string | null
          task_id?: string | null
          timesheet_id: string
          work_type?: string
        }
        Update: {
          created_at?: string
          day?: string | null
          deliverable?: string
          drive_url?: string | null
          end_time?: string | null
          entry_kind?: string
          hours?: number
          huddle_objective_id?: string | null
          id?: string
          internal_area?: string | null
          notes?: string | null
          project_id?: string | null
          proof_url?: string | null
          release_id?: string | null
          start_time?: string | null
          task_id?: string | null
          timesheet_id?: string
          work_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_entries_huddle_objective_id_fkey"
            columns: ["huddle_objective_id"]
            isOneToOne: false
            referencedRelation: "huddle_objectives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entries_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entries_timesheet_id_fkey"
            columns: ["timesheet_id"]
            isOneToOne: false
            referencedRelation: "timesheets"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheet_entry_files: {
        Row: {
          created_at: string
          entry_id: string
          file_name: string
          id: string
          mime: string | null
          size_bytes: number | null
          storage_path: string
          timesheet_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_id: string
          file_name: string
          id?: string
          mime?: string | null
          size_bytes?: number | null
          storage_path: string
          timesheet_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          entry_id?: string
          file_name?: string
          id?: string
          mime?: string | null
          size_bytes?: number | null
          storage_path?: string
          timesheet_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_entry_files_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "timesheet_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_entry_files_timesheet_id_fkey"
            columns: ["timesheet_id"]
            isOneToOne: false
            referencedRelation: "timesheets"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheet_entry_pay: {
        Row: {
          entry_id: string
          expense_cents: number
          rate_amount_cents: number
        }
        ComputedFields: never
        Insert: {
          entry_id: string
          expense_cents?: number
          rate_amount_cents?: number
        }
        Update: {
          entry_id?: string
          expense_cents?: number
          rate_amount_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_entry_pay_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: true
            referencedRelation: "timesheet_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheet_feedback: {
        Row: {
          author_id: string
          body: string
          carry_to_huddle: boolean
          created_at: string
          id: string
          timesheet_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          carry_to_huddle?: boolean
          created_at?: string
          id?: string
          timesheet_id: string
        }
        Update: {
          author_id?: string
          body?: string
          carry_to_huddle?: boolean
          created_at?: string
          id?: string
          timesheet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_feedback_timesheet_id_fkey"
            columns: ["timesheet_id"]
            isOneToOne: false
            referencedRelation: "timesheets"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheet_periods: {
        Row: {
          closed_at: string | null
          created_at: string
          end_date: string
          id: string
          is_open: boolean
          label: string
          pay_date: string
          start_date: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          end_date: string
          id?: string
          is_open?: boolean
          label: string
          pay_date: string
          start_date: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          end_date?: string
          id?: string
          is_open?: boolean
          label?: string
          pay_date?: string
          start_date?: string
        }
        Relationships: []
      }
      timesheet_reminder_log: {
        Row: {
          kind: string
          period_id: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          kind: string
          period_id: string
          sent_at?: string
          user_id: string
        }
        Update: {
          kind?: string
          period_id?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_reminder_log_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "timesheet_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheets: {
        Row: {
          approved_at: string | null
          blockers: string | null
          created_at: string
          huddle_progress: string | null
          id: string
          kpi_progress: string | null
          next_period_goals: string | null
          notes: string | null
          period_id: string
          standard_version: number
          status: string
          submitted_at: string | null
          updated_at: string
          user_id: string
          work_summary: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          blockers?: string | null
          created_at?: string
          huddle_progress?: string | null
          id?: string
          kpi_progress?: string | null
          next_period_goals?: string | null
          notes?: string | null
          period_id: string
          standard_version?: number
          status?: string
          submitted_at?: string | null
          updated_at?: string
          user_id: string
          work_summary?: string | null
        }
        Update: {
          approved_at?: string | null
          blockers?: string | null
          created_at?: string
          huddle_progress?: string | null
          id?: string
          kpi_progress?: string | null
          next_period_goals?: string | null
          notes?: string | null
          period_id?: string
          standard_version?: number
          status?: string
          submitted_at?: string | null
          updated_at?: string
          user_id?: string
          work_summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "timesheets_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "timesheet_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      user_rewards_ledger: {
        Row: {
          amount: number
          created_at: string
          id: string
          kind: string
          reason: string | null
          ref_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          kind: string
          reason?: string | null
          ref_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          kind?: string
          reason?: string | null
          ref_id?: string | null
          user_id?: string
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
      user_wallets: {
        Row: {
          created_at: string
          is_custodial: boolean
          pubkey: string
          secret_encrypted: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_custodial?: boolean
          pubkey: string
          secret_encrypted?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          is_custodial?: boolean
          pubkey?: string
          secret_encrypted?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      waitlist_entries: {
        Row: {
          created_at: string
          email: string
          id: string
          project_line: string
          referrer_id: string | null
          role: string
          share_code: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          project_line?: string
          referrer_id?: string | null
          role: string
          share_code?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          project_line?: string
          referrer_id?: string | null
          role?: string
          share_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_entries_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "waitlist_entries"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      community_avatars: {
        Row: {
          avatar_url: string | null
          handle_key: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          handle_key?: never
        }
        Update: {
          avatar_url?: string | null
          handle_key?: never
        }
        Relationships: []
      }
      rz_milestones_public: {
        Row: {
          due_on: string | null
          id: string | null
          position: number | null
          release_id: string | null
          status: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "rz_milestones_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_open_roles_public: {
        Row: {
          headcount: number | null
          id: string | null
          location: string | null
          position: number | null
          release_id: string | null
          responsibilities: string | null
          skills: string | null
          timing: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "rz_open_roles_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      rz_phases_public: {
        Row: {
          due_on: string | null
          id: string | null
          position: number | null
          release_id: string | null
          starts_on: string | null
          status: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "rz_phases_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
        ]
      }
      user_wallet_pubkeys: {
        Row: {
          created_at: string | null
          is_custodial: boolean | null
          pubkey: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          is_custodial?: boolean | null
          pubkey?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          is_custodial?: boolean | null
          pubkey?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      _release_can_access: {
        Args: {
          p_token: string
          r: Omit<
            Database["public"]["Tables"]["releases"]["Row"],
            Database["public"]["Tables"]["releases"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      _rhoze_ensure_balance: {
        Args: { _project_id: string }
        Returns: undefined
      }
      admin_award_rhoze_points: {
        Args: {
          p_kind: string
          p_points: number
          p_ref: string
          p_user: string
        }
        Returns: undefined
      }
      admin_clear_pending_community_submissions: {
        Args: { _notes?: string }
        Returns: number
      }
      admin_decide_rhoze_send: {
        Args: { p_approve: boolean; p_id: string; p_note: string; p_tx: string }
        Returns: undefined
      }
      admin_fulfill_investor_pledge: {
        Args: {
          _pledge_id: string
          _project_id: string
          _tx_signature?: string
        }
        Returns: number
      }
      admin_get_service_packages: {
        Args: Record<PropertyKey, never>
        Returns: {
          billing_interval: string | null
          category: string | null
          created_at: string
          credits: number
          credits_cost: number
          description: string | null
          id: string
          is_active: boolean
          kind: string
          min_quantity: number
          name: string
          price_cents: number
          slug: string
          sort_order: number
          stripe_price_id: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "service_packages"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_mark_payout_sent: {
        Args: { p_payout_id: string; p_reference: string }
        Returns: undefined
      }
      admin_pending_reward_counts: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_reject_pending_rhoze_sends: {
        Args: { _note?: string }
        Returns: number
      }
      application_start_conversation: {
        Args: { p_application_id: string }
        Returns: string
      }
      apply_pending_tier_change: {
        Args: { _subscription_id: string }
        Returns: undefined
      }
      apply_project_topup: {
        Args: {
          _credits: number
          _dollar_cents: number
          _label: string
          _project_id: string
          _stripe_payment_intent_id?: string
          _stripe_session_id: string
        }
        Returns: undefined
      }
      apply_tier_credits: {
        Args: { _project_id: string; _tier_slug: string }
        Returns: undefined
      }
      archive_expired_projects: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      book_project_call: {
        Args: {
          _pay_with_credits?: boolean
          _release_id: string
          _slot_start: string
        }
        Returns: string
      }
      brand_can_edit: { Args: { p_slug: string }; Returns: boolean }
      brand_save_profile: {
        Args: {
          p_bio: string
          p_category: string
          p_logo: string
          p_name: string
          p_slug: string
        }
        Returns: undefined
      }
      can_edit_community: { Args: { _uid: string }; Returns: boolean }
      community_avatar_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          handle_key: string
        }[]
      }
      community_reset_weekly: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      community_reset_weekly_points: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      community_submission_approve: {
        Args: { _notes?: string; _points: number; _submission_id: string }
        Returns: undefined
      }
      community_submission_reject: {
        Args: { _notes?: string; _submission_id: string }
        Returns: undefined
      }
      consume_referral_code: {
        Args: { _code: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      content_day_adjust: {
        Args: {
          p_booking: string
          p_deposit_cents: number
          p_extra_ids: string[]
          p_note?: string
          p_price_cents: number
        }
        Returns: undefined
      }
      content_day_decide: {
        Args: { p_approve: boolean; p_booking: string; p_note?: string }
        Returns: Json
      }
      content_day_for_release: { Args: { p_release: string }; Returns: Json }
      content_day_is_team: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      content_day_partner_revenue: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      content_day_price: {
        Args: {
          p_creator: string
          p_extras: Json
          p_package: string
          p_room_hours?: number
          p_spot: string
        }
        Returns: Json
      }
      content_day_request_space: { Args: { p_data: Json }; Returns: Json }
      content_day_review_space: {
        Args: { p_approve: boolean; p_id: string; p_note?: string }
        Returns: Json
      }
      content_day_save_prep: {
        Args: { p_booking: string; p_links: string[]; p_prep: Json }
        Returns: undefined
      }
      content_day_submit: { Args: { p_data: Json }; Returns: Json }
      copilot_attachment_allowed: { Args: { p_name: string }; Returns: boolean }
      copilot_capture_email: {
        Args: {
          p_conversation_id: string
          p_guest_token: string
          p_seed: string
        }
        Returns: undefined
      }
      copilot_create_conversation: {
        Args: { p_guest_token: string }
        Returns: {
          brief_json: NonNullable<Json>
          created_at: string
          email_captured_at: string | null
          estimate_high_cents: number | null
          estimate_low_cents: number | null
          guest_token: string | null
          id: string
          recommended_pathway: string | null
          status: string
          submitted_intake_id: string | null
          timeline_weeks_high: number | null
          timeline_weeks_low: number | null
          turn_budget: number
          turns_used: number
          updated_at: string
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "copilot_conversations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      copilot_find_draft: {
        Args: { p_guest_token: string }
        Returns: {
          brief_json: NonNullable<Json>
          created_at: string
          email_captured_at: string | null
          estimate_high_cents: number | null
          estimate_low_cents: number | null
          guest_token: string | null
          id: string
          recommended_pathway: string | null
          status: string
          submitted_intake_id: string | null
          timeline_weeks_high: number | null
          timeline_weeks_low: number | null
          turn_budget: number
          turns_used: number
          updated_at: string
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "copilot_conversations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      copilot_get_conversation: {
        Args: { p_guest_token: string; p_id: string }
        Returns: {
          brief_json: NonNullable<Json>
          created_at: string
          email_captured_at: string | null
          estimate_high_cents: number | null
          estimate_low_cents: number | null
          guest_token: string | null
          id: string
          recommended_pathway: string | null
          status: string
          submitted_intake_id: string | null
          timeline_weeks_high: number | null
          timeline_weeks_low: number | null
          turn_budget: number
          turns_used: number
          updated_at: string
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "copilot_conversations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      copilot_guest_token_ok: { Args: { p_token: string }; Returns: boolean }
      copilot_list_messages: {
        Args: { p_conversation_id: string; p_guest_token: string }
        Returns: {
          content: string
          created_at: string
          id: string
          role: string
          transcript_source: string
        }[]
      }
      create_investor_pledge: {
        Args: {
          _amount_usd_cents: number
          _lock_months: number
          _notes?: string
          _path: Database["public"]["Enums"]["pledge_path"]
          _payment_method: Database["public"]["Enums"]["pledge_payment"]
          _solana_wallet?: string
        }
        Returns: string
      }
      create_project_from_intake: {
        Args: { _intake_id: string }
        Returns: string
      }
      creator_credits: {
        Args: { p_slug: string }
        Returns: {
          brand: string
          hired_at: string
          release_slug: string
          role_name: string
          title: string
        }[]
      }
      creator_progress: { Args: { p_user_id?: string }; Returns: Json }
      creator_save_details: {
        Args: {
          p_disciplines: string[]
          p_id: string
          p_name: string
          p_photo: string
          p_rate_cents: number
        }
        Returns: undefined
      }
      creator_save_location: {
        Args: { p_city: string; p_country: string; p_id: string }
        Returns: undefined
      }
      creator_save_profile: {
        Args: {
          p_bio: string
          p_id: string
          p_instagram: string
          p_samples: Json
          p_website: string
        }
        Returns: undefined
      }
      creator_save_rate_max: {
        Args: { p_id: string; p_max_cents: number }
        Returns: undefined
      }
      creator_set_visibility: {
        Args: { p_id: string; p_public: boolean }
        Returns: undefined
      }
      creator_standings: {
        Args: Record<PropertyKey, never>
        Returns: {
          contributions: number
          display_name: string
          photo_url: string
          rank_position: number
          slug: string
          xp: number
        }[]
      }
      credit_request_cancel: {
        Args: { _request_id: string }
        Returns: undefined
      }
      credit_request_client_approve: {
        Args: { _client_notes?: string; _request_id: string }
        Returns: undefined
      }
      credit_request_complete: {
        Args: { _request_id: string }
        Returns: undefined
      }
      credit_request_team_accept: {
        Args: {
          _estimated_credits: number
          _request_id: string
          _team_notes?: string
        }
        Returns: undefined
      }
      credit_request_team_reject: {
        Args: { _request_id: string; _team_notes?: string }
        Returns: undefined
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      dm_can_access: { Args: { _thread: string }; Returns: boolean }
      dm_open: { Args: { p_kind: string; p_slug: string }; Returns: string }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      ensure_personal_project: { Args: { _user_id: string }; Returns: string }
      featured_published: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          facebook_url: string
          instagram_url: string
          name: string
          published_at: string
        }[]
      }
      featured_reply: {
        Args: { p_id: string; p_reply: string }
        Returns: undefined
      }
      finance_assign_first_owner: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      finance_grant_access: {
        Args: { p_role?: string; p_user_id: string }
        Returns: undefined
      }
      finance_my_access: { Args: Record<PropertyKey, never>; Returns: Json }
      finance_open_project_payments: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_cents: number
          due_date: string
          id: string
          label: string
          project_title: string
        }[]
      }
      finance_payroll_months: {
        Args: Record<PropertyKey, never>
        Returns: {
          employer_cost_cents: number
          gross_cents: number
          month: string
          net_cents: number
          stub_count: number
        }[]
      }
      finance_payroll_remittances: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_cents: number
          month: string
          remitted_on: string
        }[]
      }
      finance_revoke_access: { Args: { p_user_id: string }; Returns: undefined }
      get_checkout_outcome: {
        Args: { _session_id: string }
        Returns: {
          contact_email: string
          kind: string
          project_code: string
          project_id: string
        }[]
      }
      get_package_stripe_lookup: { Args: { _slug: string }; Returns: string }
      has_active_subscription: {
        Args: { check_env?: string; user_uuid: string }
        Returns: boolean
      }
      has_finance_access: { Args: Record<PropertyKey, never>; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_finance_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_project_member: {
        Args: { _project_id: string; _user_id: string }
        Returns: boolean
      }
      is_release_owner: { Args: { _release_id: string }; Returns: boolean }
      is_team_member: { Args: { _user_id: string }; Returns: boolean }
      list_busy_slots: {
        Args: { _from?: string }
        Returns: {
          slot_end: string
          slot_start: string
          status: string
        }[]
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      my_application_inbox: { Args: Record<PropertyKey, never>; Returns: Json }
      my_call_credits: {
        Args: Record<PropertyKey, never>
        Returns: {
          balance_credits: number
          call_cost: number
          rhoze_per_credit: number
        }[]
      }
      my_contribution_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      my_profile: { Args: { p_kind?: string; p_name?: string }; Returns: Json }
      my_project_calls: {
        Args: Record<PropertyKey, never>
        Returns: {
          booking_id: string
          paid_credits: number
          release_id: string
          slot_end: string
          slot_start: string
        }[]
      }
      my_releases: {
        Args: Record<PropertyKey, never>
        Returns: {
          answers: NonNullable<Json>
          artist_pct: number
          assigned_to: string | null
          booking_id: string | null
          budget_cents: number
          cause_name: string | null
          cause_pct: number
          chain_signature: string | null
          client_status: string
          coin_image: string | null
          coin_mint: string | null
          coin_name: string | null
          coin_ticker: string | null
          cover_url: string | null
          created_at: string
          creator_email: string | null
          creator_name: string
          current_step: number
          drive_folder_id: string | null
          drive_folder_url: string | null
          email_notifications_enabled: boolean
          fee_pct: number
          fingerprint: string | null
          fingerprinted_at: string | null
          id: string
          kind: string
          milestones: NonNullable<Json>
          owner_note: string | null
          owner_token: string
          payout_wallet: string | null
          priority: string | null
          published_at: string | null
          slug: string | null
          square_customer_id: string | null
          status: string
          title: string
          updated_at: string
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "releases"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      my_rewards: {
        Args: Record<PropertyKey, never>
        Returns: {
          balance: number
          entries: Json
        }[]
      }
      payroll_mark_sin_received: {
        Args: { p_received: boolean; p_user: string }
        Returns: undefined
      }
      payroll_save_my_pay_details: {
        Args: { p_payment_email: string; p_payment_method: string }
        Returns: undefined
      }
      payroll_save_my_payment_email: {
        Args: { p_payment_email: string }
        Returns: undefined
      }
      payroll_save_my_setup: {
        Args: {
          p_extra_tax_cents: number
          p_province: string
          p_sin_last4: string
          p_td1_federal_cents: number
          p_td1_provincial_cents: number
          p_worker_type: string
        }
        Returns: undefined
      }
      portfolio_coin_pairs: {
        Args: Record<PropertyKey, never>
        Returns: {
          coin_mint: string
          coin_ticker: string
          slug: string
        }[]
      }
      portfolio_detail: {
        Args: { p_slug: string }
        Returns: {
          coin_mint: string
          coin_ticker: string
          cultural_context: string
          rhozeland_contribution: string
          slug: string
          story: string
        }[]
      }
      portfolio_reward_stats: { Args: { p_slug: string }; Returns: Json }
      profile_member_update_ok: { Args: { p_id: string }; Returns: boolean }
      profile_pay: {
        Args: { p_user: string }
        Returns: {
          hourly_rate_cents: number
          opening_vacation_balance_cents: number
          payment_email: string
          payment_method: string
          wage: string
        }[]
      }
      profile_pay_roster: {
        Args: Record<PropertyKey, never>
        Returns: {
          hourly_rate_cents: number
          opening_vacation_balance_cents: number
          payment_email: string
          payment_method: string
          user_id: string
          wage: string
        }[]
      }
      profile_private: {
        Args: { p_user: string }
        Returns: {
          address: string
          date_of_birth: string
          emergency_contact_name: string
          emergency_contact_phone: string
          emergency_contact_relation: string
          employment_notes: string
          internal_notes: string
          legal_name: string
          phone: string
        }[]
      }
      project_discussion: {
        Args: { p_release_id: string }
        Returns: {
          body: string
          created_at: string
          display_name: string
          id: string
          is_mine: boolean
          slug: string
        }[]
      }
      project_reward_stats: { Args: { p_release_id: string }; Returns: Json }
      purchase_rhoze_square: {
        Args: {
          _amount_usd_cents: number
          _lock_months?: number
          _notes?: string
          _solana_wallet?: string
          _square_order_ref?: string
        }
        Returns: {
          credits_awarded: number
          new_balance: number
          pledge_id: string
          project_id: string
        }[]
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      redeem_project_code: { Args: { _code: string }; Returns: string }
      release_apply:
        | {
            Args: {
              p_availability: string
              p_link: string
              p_name: string
              p_role_index: number
              p_slug: string
            }
            Returns: string
          }
        | {
            Args: {
              p_availability: string
              p_files?: Json
              p_link: string
              p_name: string
              p_role_index: number
              p_slug: string
            }
            Returns: string
          }
      release_approve_milestone: {
        Args: { p_milestone_id: string }
        Returns: undefined
      }
      release_claim: { Args: { p_token: string }; Returns: number }
      release_delete: { Args: { p_id: string }; Returns: undefined }
      release_get_draft: {
        Args: { p_id: string; p_token: string }
        Returns: {
          answers: NonNullable<Json>
          artist_pct: number
          assigned_to: string | null
          booking_id: string | null
          budget_cents: number
          cause_name: string | null
          cause_pct: number
          chain_signature: string | null
          client_status: string
          coin_image: string | null
          coin_mint: string | null
          coin_name: string | null
          coin_ticker: string | null
          cover_url: string | null
          created_at: string
          creator_email: string | null
          creator_name: string
          current_step: number
          drive_folder_id: string | null
          drive_folder_url: string | null
          email_notifications_enabled: boolean
          fee_pct: number
          fingerprint: string | null
          fingerprinted_at: string | null
          id: string
          kind: string
          milestones: NonNullable<Json>
          owner_note: string | null
          owner_token: string
          payout_wallet: string | null
          priority: string | null
          published_at: string | null
          slug: string | null
          square_customer_id: string | null
          status: string
          title: string
          updated_at: string
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "releases"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      release_list_applications: {
        Args: { p_id: string; p_token: string }
        Returns: {
          applicant_user_id: string | null
          availability: string
          created_at: string
          files: NonNullable<Json>
          id: string
          link: string
          name: string
          release_id: string
          role_index: number
          role_name: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "release_applications"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      release_make_private: { Args: { p_id: string }; Returns: undefined }
      release_public_metrics: {
        Args: { p_slug: string }
        Returns: {
          likes: number
        }[]
      }
      release_public_posts: {
        Args: { p_slug: string }
        Returns: {
          body: string
          created_at: string
          id: string
          link_url: string
          media_kind: string
          media_path: string
        }[]
      }
      release_publish: {
        Args: { p_id: string; p_token: string }
        Returns: string
      }
      release_record_payment: {
        Args: {
          p_amount_cents: number
          p_currency: string
          p_milestone_id: string
          p_session_id: string
        }
        Returns: undefined
      }
      release_save: {
        Args: { p_data: Json; p_id: string; p_token: string }
        Returns: string
      }
      release_set_application_status: {
        Args: { p_app_id: string; p_status: string; p_token: string }
        Returns: undefined
      }
      release_set_archived: {
        Args: { p_archived: boolean; p_id: string }
        Returns: undefined
      }
      release_set_milestone_plan: {
        Args: { p_assignees: Json; p_due_date: string; p_milestone_id: string }
        Returns: undefined
      }
      release_set_note: {
        Args: { p_id: string; p_note: string }
        Returns: undefined
      }
      release_sync_milestones: {
        Args: { p_id: string }
        Returns: {
          amount_cents: number
          approved_at: string | null
          assignees: NonNullable<Json>
          created_at: string
          due_date: string | null
          funded_at: string | null
          id: string
          position: number
          release_id: string
          status: string
          title: string
        }[]
        SetofOptions: {
          from: "*"
          to: "release_milestones"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      request_rhoze_send: {
        Args: { p_amount: number; p_wallet: string }
        Returns: string
      }
      rhoze_award: {
        Args: {
          _amount: number
          _kind: Database["public"]["Enums"]["rhoze_kind"]
          _project_id: string
          _reason?: string
          _related_payment_id?: string
        }
        Returns: number
      }
      rhoze_queue_airdrop: {
        Args: { _amount: number; _notes?: string; _project_id: string }
        Returns: string
      }
      rhoze_redeem_for_credits: {
        Args: { _credits: number; _project_id: string }
        Returns: number
      }
      rz_accept_intake: { Args: { p_intake: string }; Returns: string }
      rz_accept_proposal: { Args: { p_release: string }; Returns: undefined }
      rz_analysis_object: { Args: { p_analysis: Json }; Returns: Json }
      rz_apply_meeting_item: {
        Args: {
          p_actor: string
          p_existing_huddle: boolean
          p_group: string
          p_huddle: string
          p_item: Json
        }
        Returns: string
      }
      rz_approve_estimate: { Args: { p_release: string }; Returns: string }
      rz_assign_client: {
        Args: { p_assignee: string; p_release: string }
        Returns: undefined
      }
      rz_award_points: {
        Args: {
          p_kind: string
          p_points: number
          p_ref: string
          p_user: string
        }
        Returns: undefined
      }
      rz_check_cron_secret: { Args: { candidate: string }; Returns: boolean }
      rz_deadline_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      rz_decide: {
        Args: {
          p_decision: string
          p_note: string
          p_release: string
          p_subject: string
          p_subject_id: string
        }
        Returns: undefined
      }
      rz_decision_items: { Args: { p_decisions: string }; Returns: Json }
      rz_dismiss_intake: { Args: { p_intake: string }; Returns: undefined }
      rz_email_new_request: { Args: { p_id: string }; Returns: undefined }
      rz_finalize_project: {
        Args: { p_data: Json; p_token: string }
        Returns: Json
      }
      rz_invoke_workspace_job: { Args: { p_name: string }; Returns: undefined }
      rz_mark_huddle_recap_send: {
        Args: {
          p_email: string
          p_error: string
          p_huddle: string
          p_kind: string
          p_person: string
          p_status: string
        }
        Returns: undefined
      }
      rz_mark_messages_read: { Args: { p_release: string }; Returns: undefined }
      rz_mark_notifications_read: {
        Args: { ids: string[] }
        Returns: undefined
      }
      rz_my_client_projects: {
        Args: Record<PropertyKey, never>
        Returns: {
          answers: Json
          client_status: string
          cover_url: string
          id: string
          kind: string
          status: string
          title: string
          updated_at: string
        }[]
      }
      rz_next_rqa_standard: {
        Args: { p_exclude?: string; p_held_at: string }
        Returns: number
      }
      rz_notify:
        | {
            Args: { p_body: string; p_release: string; p_user: string }
            Returns: undefined
          }
        | {
            Args: {
              p_audience: string
              p_body: string
              p_kind: string
              p_link: string
              p_release: string
              p_user: string
            }
            Returns: undefined
          }
      rz_objective_id: {
        Args: { p_group: string; p_key: string }
        Returns: string
      }
      rz_on_deposit_paid: { Args: { p_release: string }; Returns: undefined }
      rz_open_workspace: { Args: { p_id: string }; Returns: Json }
      rz_owns_release: { Args: { _rid: string }; Returns: boolean }
      rz_owns_release_path: { Args: { _name: string }; Returns: boolean }
      rz_paste_estimate: {
        Args: {
          p_ref: string
          p_release: string
          p_summary: string
          p_total_cents: number
        }
        Returns: string
      }
      rz_points_ref_id: { Args: { p_ref: string }; Returns: string }
      rz_post_deliverable: {
        Args: {
          p_kind: string
          p_note: string
          p_path: string
          p_release: string
          p_title: string
        }
        Returns: string
      }
      rz_post_update: {
        Args: { p_body: string; p_release: string }
        Returns: string
      }
      rz_project_calls: {
        Args: { p_release: string }
        Returns: {
          booking_id: string
          meet_url: string
          slot_end: string
          slot_start: string
          status: string
        }[]
      }
      rz_release_reader: { Args: { _rid: string }; Returns: boolean }
      rz_request_estimate_changes: {
        Args: { p_note: string; p_release: string }
        Returns: undefined
      }
      rz_reward_amount: { Args: { p_kind: string }; Returns: number }
      rz_save_estimate: {
        Args: {
          p_line_items: Json
          p_price_cents: number
          p_release: string
          p_roadmap: Json
          p_scope: string
          p_valid_until: string
        }
        Returns: string
      }
      rz_save_huddle: {
        Args: { p_items: Json; p_notes: string; p_title: string }
        Returns: string
      }
      rz_save_huddle_from_notes: {
        Args: {
          p_analysis?: Json
          p_decisions: string
          p_group_key?: string
          p_held_at: string
          p_items: Json
          p_notes_url: string
          p_rqa_standard?: number
          p_source_doc_id: string
          p_summary?: string
          p_title: string
        }
        Returns: string
      }
      rz_save_huddle_portal: {
        Args: {
          p_analysis?: Json
          p_decisions: string
          p_group_key?: string
          p_items: Json
          p_notes_url: string
          p_rqa_standard?: number
          p_summary?: string
          p_title: string
        }
        Returns: string
      }
      rz_save_meeting_tasks: {
        Args: {
          p_group_key?: string
          p_items: Json
          p_kind: string
          p_source_doc_id: string
        }
        Returns: number
      }
      rz_save_objectives: {
        Args: { p_group_key?: string; p_objectives: Json }
        Returns: number
      }
      rz_save_phase: {
        Args: {
          p_due_on: string
          p_phase: string
          p_position: number
          p_release: string
          p_status: string
          p_title: string
        }
        Returns: string
      }
      rz_send_estimate: {
        Args: { p_estimate: string; p_release: string }
        Returns: string
      }
      rz_send_huddle_recap: { Args: { p_huddle: string }; Returns: Json }
      rz_send_proposal: {
        Args: {
          p_price_cents: number
          p_release: string
          p_roadmap: Json
          p_scope: string
        }
        Returns: string
      }
      rz_set_client_priority: {
        Args: { p_priority: string; p_release: string }
        Returns: undefined
      }
      rz_set_client_status: {
        Args: { p_release: string; p_status: string }
        Returns: undefined
      }
      rz_set_drive_folder: {
        Args: { p_folder_id: string; p_folder_url: string; p_release: string }
        Returns: undefined
      }
      rz_set_file_audience: {
        Args: { p_audience: string; p_file: string; p_release: string }
        Returns: undefined
      }
      rz_set_project_email: {
        Args: { p_enabled: boolean; p_release: string }
        Returns: undefined
      }
      rz_slugify: { Args: { _t: string }; Returns: string }
      rz_write_huddle: {
        Args: {
          p_actor: string
          p_analysis?: Json
          p_decisions: string
          p_group_key?: string
          p_held_at: string
          p_items: Json
          p_notes: string
          p_notes_url: string
          p_rqa_standard?: number
          p_source_doc_id: string
          p_summary?: string
          p_title: string
        }
        Returns: string
      }
      staff_admin_missing_fields: {
        Args: { p_user: string }
        Returns: string[]
      }
      staff_completion_ack: { Args: { p_version: string }; Returns: string }
      staff_completion_notify: {
        Args: { p_body: string; p_sender: string; p_user: string }
        Returns: undefined
      }
      staff_completion_rollout: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      staff_completion_roster: {
        Args: Record<PropertyKey, never>
        Returns: {
          admin_missing: string[]
          agreed_at: string
          display_name: string
          missing: string[]
          notified_at: string
          profile_complete: boolean
          user_id: string
          version: string
        }[]
      }
      staff_is_current_member: { Args: { p_user: string }; Returns: boolean }
      staff_missing_fields: { Args: { p_user: string }; Returns: string[] }
      staff_my_completion: { Args: Record<PropertyKey, never>; Returns: Json }
      team_member_ids: {
        Args: Record<PropertyKey, never>
        Returns: {
          user_id: string
        }[]
      }
      timesheet_can_read: { Args: { p_timesheet: string }; Returns: boolean }
      timesheet_close_periods: { Args: { p_ids: string[] }; Returns: number }
      timesheet_entries_pay: {
        Args: { p_sheet_ids: string[] }
        Returns: {
          expense_cents: number
          id: string
          rate_amount_cents: number
        }[]
      }
      timesheet_notify: {
        Args: {
          p_body: string
          p_kind: string
          p_once?: boolean
          p_period: string
          p_user: string
        }
        Returns: boolean
      }
      timesheet_proof_uuid: { Args: { p_text: string }; Returns: string }
      timesheet_remind_due: { Args: { p_period: string }; Returns: number }
      validate_referral_code: {
        Args: { _code: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      waitlist_admin_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          id: string
          project_line: string
          referrals: number
          referrer: string
          role: string
          share_code: string
        }[]
      }
      waitlist_join: {
        Args: {
          p_email: string
          p_project_line?: string
          p_referrer?: string
          p_role: string
        }
        Returns: Json
      }
      waitlist_public_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
    }
    Enums: {
      activity_type: "call" | "email" | "meeting" | "note" | "task"
      app_role: "admin" | "employee" | "client" | "marketing"
      community_submission_category:
        | "raid"
        | "meme"
        | "tweet"
        | "thread"
        | "infographic"
        | "video"
        | "bounty"
      community_submission_status: "pending" | "approved" | "rejected"
      contact_type: "lead" | "client" | "partner" | "vendor"
      credit_request_status:
        | "pending_team"
        | "client_review"
        | "accepted"
        | "rejected"
        | "cancelled"
        | "completed"
      deal_stage:
        | "lead"
        | "qualified"
        | "proposal"
        | "negotiation"
        | "won"
        | "lost"
      department: "marketing" | "hr" | "development" | "sales" | "operations"
      invite_status: "pending" | "accepted" | "revoked"
      milestone_status: "pending" | "submitted" | "approved" | "cancelled"
      pledge_path: "self_serve" | "assisted"
      pledge_payment: "square" | "etransfer" | "sol" | "usdc" | "other"
      pledge_status:
        | "pending"
        | "confirmed"
        | "settled"
        | "fulfilled"
        | "cancelled"
      pledge_tier: "supporter" | "builder" | "core"
      rhoze_kind:
        | "earn_payment"
        | "earn_first_project"
        | "earn_event"
        | "earn_referral"
        | "earn_adjust"
        | "spend_credits"
        | "airdrop_queued"
        | "airdrop_sent"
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
      activity_type: ["call", "email", "meeting", "note", "task"],
      app_role: ["admin", "employee", "client", "marketing"],
      community_submission_category: [
        "raid",
        "meme",
        "tweet",
        "thread",
        "infographic",
        "video",
        "bounty",
      ],
      community_submission_status: ["pending", "approved", "rejected"],
      contact_type: ["lead", "client", "partner", "vendor"],
      credit_request_status: [
        "pending_team",
        "client_review",
        "accepted",
        "rejected",
        "cancelled",
        "completed",
      ],
      deal_stage: [
        "lead",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
      ],
      department: ["marketing", "hr", "development", "sales", "operations"],
      invite_status: ["pending", "accepted", "revoked"],
      milestone_status: ["pending", "submitted", "approved", "cancelled"],
      pledge_path: ["self_serve", "assisted"],
      pledge_payment: ["square", "etransfer", "sol", "usdc", "other"],
      pledge_status: [
        "pending",
        "confirmed",
        "settled",
        "fulfilled",
        "cancelled",
      ],
      pledge_tier: ["supporter", "builder", "core"],
      rhoze_kind: [
        "earn_payment",
        "earn_first_project",
        "earn_event",
        "earn_referral",
        "earn_adjust",
        "spend_credits",
        "airdrop_queued",
        "airdrop_sent",
      ],
    },
  },
} as const
