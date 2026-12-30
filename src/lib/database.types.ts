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
      flow_people: {
        Row: {
          created_at: string
          due_at: string
          flow_id: string
          id: string
          last_sent: string | null
          lead_id: string
          on_yes: Json | null
          outcome: string | null
          replied_at: string | null
          status: string
          steps: NonNullable<Json>
          waiting_since: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          due_at?: string
          flow_id: string
          id?: string
          last_sent?: string | null
          lead_id: string
          on_yes?: Json | null
          outcome?: string | null
          replied_at?: string | null
          status?: string
          steps: NonNullable<Json>
          waiting_since?: string
        }
        Update: {
          created_at?: string
          due_at?: string
          flow_id?: string
          id?: string
          last_sent?: string | null
          lead_id?: string
          on_yes?: Json | null
          outcome?: string | null
          replied_at?: string | null
          status?: string
          steps?: NonNullable<Json>
          waiting_since?: string
        }
        Relationships: [
          {
            foreignKeyName: "flow_people_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flow_people_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      flow_tasks: {
        Row: {
          attempts: number
          body: string
          closed_at: string | null
          closed_by: string | null
          created_at: string
          id: string
          kind: string
          message_id: string | null
          opened_at: string | null
          person_id: string
          retry_at: string | null
          send_error: string | null
          sending_at: string | null
          status: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body?: string
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          id?: string
          kind: string
          message_id?: string | null
          opened_at?: string | null
          person_id: string
          retry_at?: string | null
          send_error?: string | null
          sending_at?: string | null
          status?: string
          subject?: string | null
        }
        Update: {
          attempts?: number
          body?: string
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          id?: string
          kind?: string
          message_id?: string | null
          opened_at?: string | null
          person_id?: string
          retry_at?: string | null
          send_error?: string | null
          sending_at?: string | null
          status?: string
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "flow_tasks_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "flow_people"
            referencedColumns: ["id"]
          },
        ]
      }
      flows: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          paused_at: string | null
          status: string
          steps: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          paused_at?: string | null
          status?: string
          steps?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          paused_at?: string | null
          status?: string
          steps?: NonNullable<Json>
          updated_at?: string
          version?: number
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
      mailbox_checks: {
        Row: {
          checked_at: string
          id: boolean
        }
        ComputedFields: never
        Insert: {
          checked_at: string
          id?: boolean
        }
        Update: {
          checked_at?: string
          id?: boolean
        }
        Relationships: []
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
      sent_emails: {
        Row: {
          body: string | null
          bounce_reason: string | null
          bounced_at: string | null
          flow_id: string | null
          flow_name: string | null
          id: string
          kind: string
          lead_id: string | null
          message_id: string
          sent_at: string
          sent_by: string | null
          subject: string
          task_id: string | null
          to_email: string
          to_name: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          bounce_reason?: string | null
          bounced_at?: string | null
          flow_id?: string | null
          flow_name?: string | null
          id?: string
          kind: string
          lead_id?: string | null
          message_id: string
          sent_at?: string
          sent_by?: string | null
          subject?: string
          task_id?: string | null
          to_email: string
          to_name?: string | null
        }
        Update: {
          body?: string | null
          bounce_reason?: string | null
          bounced_at?: string | null
          flow_id?: string | null
          flow_name?: string | null
          id?: string
          kind?: string
          lead_id?: string | null
          message_id?: string
          sent_at?: string
          sent_by?: string | null
          subject?: string
          task_id?: string | null
          to_email?: string
          to_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sent_emails_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sent_emails_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sent_emails_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "flow_tasks"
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
      whatsapp_events: {
        Row: {
          id: number
          kind: string
          message_id: string | null
          payload: NonNullable<Json>
          received_at: string
          wa_id: string | null
        }
        ComputedFields: never
        Insert: {
          id?: never
          kind: string
          message_id?: string | null
          payload: NonNullable<Json>
          received_at?: string
          wa_id?: string | null
        }
        Update: {
          id?: never
          kind?: string
          message_id?: string | null
          payload?: NonNullable<Json>
          received_at?: string
          wa_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      close_flow_task: {
        Args: { result: string; task: string }
        Returns: undefined
      }
      flow_reply: { Args: { person: string }; Returns: undefined }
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
      pause_flow: { Args: { flow: string; pause: boolean }; Returns: undefined }
      retry_email: { Args: { task: string }; Returns: undefined }
      start_flow: {
        Args: { flow: string; lead_ids: string[] }
        Returns: number
      }
      stop_flow_person: { Args: { person: string }; Returns: undefined }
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
