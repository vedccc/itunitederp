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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      agent_events: {
        Row: {
          campaign_id: string
          created_at: string
          detail: string
          id: string
          kind: string
          lead_id: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          detail: string
          id?: string
          kind: string
          lead_id?: string | null
        }
        Update: {
          campaign_id?: string
          created_at?: string
          detail?: string
          id?: string
          kind?: string
          lead_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_events_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "campaign_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_leads: {
        Row: {
          campaign_id: string
          created_at: string
          handed_over_at: string | null
          id: string
          paused_at: string | null
          prospect_id: string
          stage: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          handed_over_at?: string | null
          id?: string
          paused_at?: string | null
          prospect_id: string
          stage?: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          handed_over_at?: string | null
          id?: string
          paused_at?: string | null
          prospect_id?: string
          stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_leads_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          auto_reply: boolean
          channels: string[]
          context: string
          created_at: string
          created_by: string | null
          created_by_name: string
          description: string
          email_gap: number
          email_steps: number
          goal: string
          id: string
          is_sample: boolean
          name: string
          paused_at: string | null
          qualify_score: number
          send_from: string
          send_to: string
          status: string
          stop_on_reply: boolean
          whatsapp_gap: number
          whatsapp_steps: number
        }
        ComputedFields: never
        Insert: {
          auto_reply?: boolean
          channels: string[]
          context?: string
          created_at?: string
          created_by?: string | null
          created_by_name?: string
          description?: string
          email_gap?: number
          email_steps?: number
          goal?: string
          id?: string
          is_sample?: boolean
          name: string
          paused_at?: string | null
          qualify_score?: number
          send_from?: string
          send_to?: string
          status?: string
          stop_on_reply?: boolean
          whatsapp_gap?: number
          whatsapp_steps?: number
        }
        Update: {
          auto_reply?: boolean
          channels?: string[]
          context?: string
          created_at?: string
          created_by?: string | null
          created_by_name?: string
          description?: string
          email_gap?: number
          email_steps?: number
          goal?: string
          id?: string
          is_sample?: boolean
          name?: string
          paused_at?: string | null
          qualify_score?: number
          send_from?: string
          send_to?: string
          status?: string
          stop_on_reply?: boolean
          whatsapp_gap?: number
          whatsapp_steps?: number
        }
        Relationships: []
      }
      companies: {
        Row: {
          employees: string
          id: string
          industry: string
          is_sample: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          employees: string
          id?: string
          industry: string
          is_sample?: boolean
          name: string
        }
        Update: {
          employees?: string
          id?: string
          industry?: string
          is_sample?: boolean
          name?: string
        }
        Relationships: []
      }
      job_listings: {
        Row: {
          company_id: string
          id: string
          is_relevant: boolean
          location: string
          posted_at: string
          title: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          id?: string
          is_relevant?: boolean
          location: string
          posted_at: string
          title: string
        }
        Update: {
          company_id?: string
          id?: string
          is_relevant?: boolean
          location?: string
          posted_at?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_listings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          address: string | null
          card_path: string | null
          city: string | null
          company: string | null
          country: string | null
          created_at: string
          created_by: string | null
          email: string | null
          full_name: string
          id: string
          industry: string | null
          is_sample: boolean
          job_title: string | null
          notes: string | null
          other_phone: string | null
          phone: string | null
          source: string
          status: string
          unclear_fields: string[]
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          card_path?: string | null
          city?: string | null
          company?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name: string
          id?: string
          industry?: string | null
          is_sample?: boolean
          job_title?: string | null
          notes?: string | null
          other_phone?: string | null
          phone?: string | null
          source?: string
          status?: string
          unclear_fields?: string[]
          website?: string | null
        }
        Update: {
          address?: string | null
          card_path?: string | null
          city?: string | null
          company?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name?: string
          id?: string
          industry?: string | null
          is_sample?: boolean
          job_title?: string | null
          notes?: string | null
          other_phone?: string | null
          phone?: string | null
          source?: string
          status?: string
          unclear_fields?: string[]
          website?: string | null
        }
        Relationships: []
      }
      linkedin_posts: {
        Row: {
          body: string
          comments: number
          id: string
          is_hiring: boolean
          likes: number
          posted_at: string
          prospect_id: string
          reposts: number
          roles: string[]
        }
        ComputedFields: never
        Insert: {
          body: string
          comments?: number
          id?: string
          is_hiring?: boolean
          likes?: number
          posted_at: string
          prospect_id: string
          reposts?: number
          roles?: string[]
        }
        Update: {
          body?: string
          comments?: number
          id?: string
          is_hiring?: boolean
          likes?: number
          posted_at?: string
          prospect_id?: string
          reposts?: number
          roles?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "linkedin_posts_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          channel: string
          created_at: string
          direction: string
          id: string
          kind: string
          lead_id: string
          occurs_at: string
          opened_at: string | null
          sentiment: string | null
          status: string
          step: number | null
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          channel: string
          created_at?: string
          direction: string
          id?: string
          kind: string
          lead_id: string
          occurs_at: string
          opened_at?: string | null
          sentiment?: string | null
          status?: string
          step?: number | null
          subject?: string | null
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          direction?: string
          id?: string
          kind?: string
          lead_id?: string
          occurs_at?: string
          opened_at?: string | null
          sentiment?: string | null
          status?: string
          step?: number | null
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "campaign_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      prospects: {
        Row: {
          city: string
          company_id: string
          country: string
          created_at: string
          email: string | null
          followers: number
          full_name: string
          id: string
          is_sample: boolean
          job_title: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          city: string
          company_id: string
          country: string
          created_at?: string
          email?: string | null
          followers?: number
          full_name: string
          id?: string
          is_sample?: boolean
          job_title: string
          phone?: string | null
        }
        Update: {
          city?: string
          company_id?: string
          country?: string
          created_at?: string
          email?: string | null
          followers?: number
          full_name?: string
          id?: string
          is_sample?: boolean
          job_title?: string
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prospects_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          created_at: string
          full_name: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      launch_campaign: {
        Args: {
          details: Json
          email_templates: Json
          prospect_ids: string[]
          tz: string
          whatsapp_templates: Json
        }
        Returns: string
      }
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
