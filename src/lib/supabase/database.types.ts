export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      agencies: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      agency_invitations: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          agency_id: string;
          created_at: string;
          email: string;
          id: string;
          invited_by: string;
          status: string;
        };
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          agency_id: string;
          created_at?: string;
          email: string;
          id?: string;
          invited_by: string;
          status?: string;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          agency_id?: string;
          created_at?: string;
          email?: string;
          id?: string;
          invited_by?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agency_invitations_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      agency_members: {
        Row: {
          agency_id: string;
          created_at: string;
          role: string;
          user_id: string;
        };
        Insert: {
          agency_id: string;
          created_at?: string;
          role: string;
          user_id: string;
        };
        Update: {
          agency_id?: string;
          created_at?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agency_members_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      app_settings: {
        Row: {
          agency_signup_open: boolean;
          singleton: boolean;
        };
        Insert: {
          agency_signup_open?: boolean;
          singleton?: boolean;
        };
        Update: {
          agency_signup_open?: boolean;
          singleton?: boolean;
        };
        Relationships: [];
      };
      customer_deletions: {
        Row: {
          agency_id: string;
          deleted_at: string;
          deleted_by: string | null;
          id: string;
        };
        Insert: {
          agency_id: string;
          deleted_at?: string;
          deleted_by?: string | null;
          id?: string;
        };
        Update: {
          agency_id?: string;
          deleted_at?: string;
          deleted_by?: string | null;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customer_deletions_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_requirements: {
        Row: {
          agency_id: string;
          created_at: string;
          customer_id: string;
          data: Json;
          id: string;
          updated_at: string;
        };
        Insert: {
          agency_id: string;
          created_at?: string;
          customer_id: string;
          data: Json;
          id: string;
          updated_at?: string;
        };
        Update: {
          agency_id?: string;
          created_at?: string;
          customer_id?: string;
          data?: Json;
          id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customer_requirements_customer_id_agency_id_fkey";
            columns: ["customer_id", "agency_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id", "agency_id"];
          },
        ];
      };
      customers: {
        Row: {
          agency_id: string;
          created_at: string;
          data: Json;
          id: string;
          updated_at: string;
        };
        Insert: {
          agency_id: string;
          created_at?: string;
          data: Json;
          id: string;
          updated_at?: string;
        };
        Update: {
          agency_id?: string;
          created_at?: string;
          data?: Json;
          id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customers_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      follow_ups: {
        Row: {
          agency_id: string;
          assignee_id: string | null;
          completed_at: string | null;
          completed_by: string | null;
          created_at: string;
          created_by: string | null;
          customer_id: string;
          due_date: string;
          due_time: string | null;
          id: string;
          note: string;
          result: string | null;
          updated_at: string;
        };
        Insert: {
          agency_id: string;
          assignee_id?: string | null;
          completed_at?: string | null;
          completed_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_id: string;
          due_date: string;
          due_time?: string | null;
          id?: string;
          note?: string;
          result?: string | null;
          updated_at?: string;
        };
        Update: {
          agency_id?: string;
          assignee_id?: string | null;
          completed_at?: string | null;
          completed_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string;
          due_date?: string;
          due_time?: string | null;
          id?: string;
          note?: string;
          result?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "follow_ups_agency_id_assignee_id_fkey";
            columns: ["agency_id", "assignee_id"];
            isOneToOne: false;
            referencedRelation: "agency_members";
            referencedColumns: ["agency_id", "user_id"];
          },
          {
            foreignKeyName: "follow_ups_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "follow_ups_customer_id_agency_id_fkey";
            columns: ["customer_id", "agency_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id", "agency_id"];
          },
        ];
      };
      leads: {
        Row: {
          agency_id: string;
          created_at: string;
          data: Json;
          id: string;
          updated_at: string;
        };
        Insert: {
          agency_id: string;
          created_at?: string;
          data: Json;
          id: string;
          updated_at?: string;
        };
        Update: {
          agency_id?: string;
          created_at?: string;
          data?: Json;
          id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "leads_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          agency_id: string;
          display_name: string;
          phone: string;
          updated_at: string;
          user_id: string;
          whatsapp_phone: string;
        };
        Insert: {
          agency_id: string;
          display_name?: string;
          phone?: string;
          updated_at?: string;
          user_id: string;
          whatsapp_phone?: string;
        };
        Update: {
          agency_id?: string;
          display_name?: string;
          phone?: string;
          updated_at?: string;
          user_id?: string;
          whatsapp_phone?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      properties: {
        Row: {
          agency_id: string;
          created_at: string;
          data: Json;
          id: string;
          updated_at: string;
        };
        Insert: {
          agency_id: string;
          created_at?: string;
          data: Json;
          id: string;
          updated_at?: string;
        };
        Update: {
          agency_id?: string;
          created_at?: string;
          data?: Json;
          id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "properties_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      property_images: {
        Row: {
          agency_id: string;
          alt: string;
          created_at: string;
          display_order: number;
          id: string;
          property_id: string;
          storage_path: string;
        };
        Insert: {
          agency_id: string;
          alt?: string;
          created_at?: string;
          display_order?: number;
          id?: string;
          property_id: string;
          storage_path: string;
        };
        Update: {
          agency_id?: string;
          alt?: string;
          created_at?: string;
          display_order?: number;
          id?: string;
          property_id?: string;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "property_images_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "property_images_property_id_agency_id_fkey";
            columns: ["property_id", "agency_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id", "agency_id"];
          },
        ];
      };
      security_events: {
        Row: {
          action: string;
          actor: string | null;
          agency_id: string;
          created_at: string;
          id: string;
        };
        Insert: {
          action: string;
          actor?: string | null;
          agency_id: string;
          created_at?: string;
          id?: string;
        };
        Update: {
          action?: string;
          actor?: string | null;
          agency_id?: string;
          created_at?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "security_events_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      shortlists: {
        Row: {
          agency_id: string;
          created_at: string;
          created_by: string;
          customer_id: string;
          property_id: string;
        };
        Insert: {
          agency_id: string;
          created_at?: string;
          created_by: string;
          customer_id: string;
          property_id: string;
        };
        Update: {
          agency_id?: string;
          created_at?: string;
          created_by?: string;
          customer_id?: string;
          property_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shortlists_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shortlists_customer_id_agency_id_fkey";
            columns: ["customer_id", "agency_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id", "agency_id"];
          },
          {
            foreignKeyName: "shortlists_property_id_agency_id_fkey";
            columns: ["property_id", "agency_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id", "agency_id"];
          },
        ];
      };
      site_visits: {
        Row: {
          agency_id: string;
          agent_id: string | null;
          created_at: string;
          created_by: string | null;
          customer_id: string;
          id: string;
          outcome: string | null;
          outcome_note: string;
          property_id: string;
          recorded_at: string | null;
          recorded_by: string | null;
          visit_date: string;
          visit_time: string;
        };
        Insert: {
          agency_id: string;
          agent_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_id: string;
          id?: string;
          outcome?: string | null;
          outcome_note?: string;
          property_id: string;
          recorded_at?: string | null;
          recorded_by?: string | null;
          visit_date: string;
          visit_time: string;
        };
        Update: {
          agency_id?: string;
          agent_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string;
          id?: string;
          outcome?: string | null;
          outcome_note?: string;
          property_id?: string;
          recorded_at?: string | null;
          recorded_by?: string | null;
          visit_date?: string;
          visit_time?: string;
        };
        Relationships: [
          {
            foreignKeyName: "site_visits_agency_id_agent_id_fkey";
            columns: ["agency_id", "agent_id"];
            isOneToOne: false;
            referencedRelation: "agency_members";
            referencedColumns: ["agency_id", "user_id"];
          },
          {
            foreignKeyName: "site_visits_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "site_visits_customer_id_agency_id_fkey";
            columns: ["customer_id", "agency_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id", "agency_id"];
          },
          {
            foreignKeyName: "site_visits_property_id_agency_id_fkey";
            columns: ["property_id", "agency_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id", "agency_id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_agency_invitation: {
        Args: { target_invitation: string };
        Returns: string;
      };
      book_site_visit: {
        Args: {
          agent?: string;
          target_customer: string;
          target_property: string;
          visit_at: string;
          visit_on: string;
        };
        Returns: string;
      };
      complete_follow_up: {
        Args: {
          next_assignee?: string;
          next_at?: string;
          next_details?: string;
          next_on?: string;
          outcome: string;
          target_follow_up: string;
        };
        Returns: undefined;
      };
      create_agency: {
        Args: { admin_display_name?: string; agency_name: string };
        Returns: string;
      };
      decline_agency_invitation: {
        Args: { target_invitation: string };
        Returns: undefined;
      };
      delete_customer_permanently: {
        Args: { target_customer: string };
        Returns: undefined;
      };
      invite_agent: { Args: { invitee_email: string }; Returns: string };
      list_agency_team: { Args: never; Returns: Json };
      list_my_invitations: { Args: never; Returns: Json };
      mutate_shortlist: {
        Args: {
          operation?: string;
          target_customer: string;
          target_property?: string;
        };
        Returns: undefined;
      };
      record_security_event: {
        Args: { actor: string; agency: string; event_action: string };
        Returns: undefined;
      };
      record_site_visit: {
        Args: {
          details?: string;
          new_agent?: string;
          new_at?: string;
          new_on?: string;
          result: string;
          target_visit: string;
        };
        Returns: undefined;
      };
      remove_agent: { Args: { target_user: string }; Returns: undefined };
      revoke_agent_invitation: {
        Args: { target_invitation: string };
        Returns: undefined;
      };
      save_follow_up: {
        Args: {
          assignee?: string;
          details?: string;
          due_at?: string;
          due_on: string;
          existing?: string;
          target_customer: string;
        };
        Returns: string;
      };
      server_import_records: {
        Args: {
          actor: string;
          agency: string;
          customer_rows: Json;
          property_rows: Json;
        };
        Returns: Json;
      };
      server_save_customer: {
        Args: {
          actor: string;
          agency: string;
          customer_payload: Json;
          operation: string;
          record_id: string;
          requirement_payload: Json;
        };
        Returns: Json;
      };
      server_save_property: {
        Args: {
          actor: string;
          agency: string;
          operation: string;
          payload: Json;
          record_id: string;
        };
        Returns: Json;
      };
      update_agent_profile: {
        Args: {
          target_display_name: string;
          target_phone: string;
          target_whatsapp_phone: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
