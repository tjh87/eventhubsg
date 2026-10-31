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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      calendar_feed_tokens: {
        Row: {
          created_at: string
          id: string
          token: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          token?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      event_attendance: {
        Row: {
          created_at: string
          event_id: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_attendance_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          additional_links: Json
          address: string | null
          category: string
          city: string
          confidence: number | null
          created_at: string
          description: string | null
          end_time: string | null
          host_event_count: number | null
          host_followers: number | null
          host_name: string | null
          id: string
          image_url: string | null
          is_approval_required: boolean
          normalized_title: string
          primary_source: string
          rsvp_count: number
          source_url: string
          start_time: string
          summary: string | null
          tags: string[]
          ticket_price: string | null
          tickets_remaining: number | null
          tickets_sold: number | null
          title: string
          updated_at: string
          venue_name: string | null
          why_go: string[]
        }
        Insert: {
          additional_links?: Json
          address?: string | null
          category: string
          city: string
          confidence?: number | null
          created_at?: string
          description?: string | null
          end_time?: string | null
          host_event_count?: number | null
          host_followers?: number | null
          host_name?: string | null
          id?: string
          image_url?: string | null
          is_approval_required?: boolean
          normalized_title: string
          primary_source: string
          rsvp_count?: number
          source_url: string
          start_time: string
          summary?: string | null
          tags?: string[]
          ticket_price?: string | null
          tickets_remaining?: number | null
          tickets_sold?: number | null
          title: string
          updated_at?: string
          venue_name?: string | null
          why_go?: string[]
        }
        Update: {
          additional_links?: Json
          address?: string | null
          category?: string
          city?: string
          confidence?: number | null
          created_at?: string
          description?: string | null
          end_time?: string | null
          host_event_count?: number | null
          host_followers?: number | null
          host_name?: string | null
          id?: string
          image_url?: string | null
          is_approval_required?: boolean
          normalized_title?: string
          primary_source?: string
          rsvp_count?: number
          source_url?: string
          start_time?: string
          summary?: string | null
          tags?: string[]
          ticket_price?: string | null
          tickets_remaining?: number | null
          tickets_sold?: number | null
          title?: string
          updated_at?: string
          venue_name?: string | null
          why_go?: string[]
        }
        Relationships: []
      }
      ingestion_runs: {
        Row: {
          ai_calls: number
          ai_input_tokens: number
          ai_output_tokens: number
          ai_provider: string | null
          city: string | null
          error: string | null
          finished_at: string | null
          found: number
          id: string
          kept: number
          merged: number
          platform: string
          started_at: string
          status: string
        }
        Insert: {
          ai_calls?: number
          ai_input_tokens?: number
          ai_output_tokens?: number
          ai_provider?: string | null
          city?: string | null
          error?: string | null
          finished_at?: string | null
          found?: number
          id?: string
          kept?: number
          merged?: number
          platform: string
          started_at?: string
          status?: string
        }
        Update: {
          ai_calls?: number
          ai_input_tokens?: number
          ai_output_tokens?: number
          ai_provider?: string | null
          city?: string | null
          error?: string | null
          finished_at?: string | null
          found?: number
          id?: string
          kept?: number
          merged?: number
          platform?: string
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      luma_registrations: {
        Row: {
          source_url: string
          status: string
          synced_at: string
        }
        Insert: {
          source_url: string
          status?: string
          synced_at?: string
        }
        Update: {
          source_url?: string
          status?: string
          synced_at?: string
        }
        Relationships: []
      }
      mice_events: {
        Row: {
          address: string | null
          category: string | null
          created_at: string
          date_only: boolean
          description: string | null
          end_time: string | null
          id: string
          image_url: string | null
          source_links: Json
          source_url: string
          start_time: string
          ticket_price: string | null
          title: string
          updated_at: string
          venue_name: string
        }
        Insert: {
          address?: string | null
          category?: string | null
          created_at?: string
          date_only?: boolean
          description?: string | null
          end_time?: string | null
          id?: string
          image_url?: string | null
          source_links?: Json
          source_url: string
          start_time: string
          ticket_price?: string | null
          title: string
          updated_at?: string
          venue_name: string
        }
        Update: {
          address?: string | null
          category?: string | null
          created_at?: string
          date_only?: boolean
          description?: string | null
          end_time?: string | null
          id?: string
          image_url?: string | null
          source_links?: Json
          source_url?: string
          start_time?: string
          ticket_price?: string | null
          title?: string
          updated_at?: string
          venue_name?: string
        }
        Relationships: []
      }
      mice_ingestion_runs: {
        Row: {
          error: string | null
          finished_at: string | null
          found: number
          id: string
          kept: number
          merged: number
          source_url: string
          started_at: string
          status: string
        }
        Insert: {
          error?: string | null
          finished_at?: string | null
          found?: number
          id?: string
          kept?: number
          merged?: number
          source_url: string
          started_at?: string
          status?: string
        }
        Update: {
          error?: string | null
          finished_at?: string | null
          found?: number
          id?: string
          kept?: number
          merged?: number
          source_url?: string
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      scheduler_config: {
        Row: {
          id: number
          token: string
        }
        Insert: {
          id?: number
          token?: string
        }
        Update: {
          id?: number
          token?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
