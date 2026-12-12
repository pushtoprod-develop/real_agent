export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      agencies: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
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
      agency_members: {
        Row: {
          agency_id: string;
          created_at: string;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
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
      billing_requests: {
        Row: {
          agency_id: string;
          billing_interval: string | null;
          created_at: string;
          id: string;
          plan_code: string | null;
          request_type: string;
          requested_by: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          billing_interval?: string | null;
          created_at?: string;
          id?: string;
          plan_code?: string | null;
          request_type: string;
          requested_by: string;
          status?: string;
        };
        Update: {
          agency_id?: string;
          billing_interval?: string | null;
          created_at?: string;
          id?: string;
          plan_code?: string | null;
          request_type?: string;
          requested_by?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "billing_requests_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "billing_requests_plan_code_fkey";
            columns: ["plan_code"];
            isOneToOne: false;
            referencedRelation: "subscription_plans";
            referencedColumns: ["code"];
          },
        ];
      };
      customer_requirements: {
        Row: {
          agency_id: string;
          created_at: string;
          customer_id: string;
          data: NonNullable<Json>;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          created_at?: string;
          customer_id: string;
          data: NonNullable<Json>;
          id: string;
          updated_at?: string;
        };
        Update: {
          agency_id?: string;
          created_at?: string;
          customer_id?: string;
          data?: NonNullable<Json>;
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
          data: NonNullable<Json>;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          created_at?: string;
          data: NonNullable<Json>;
          id: string;
          updated_at?: string;
        };
        Update: {
          agency_id?: string;
          created_at?: string;
          data?: NonNullable<Json>;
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
      founding_customer_allocations: {
        Row: {
          agency_id: string;
          allocated_at: string;
          introductory_price_ends_at: string;
          slot: number;
          subscription_id: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          allocated_at?: string;
          introductory_price_ends_at: string;
          slot: number;
          subscription_id: string;
        };
        Update: {
          agency_id?: string;
          allocated_at?: string;
          introductory_price_ends_at?: string;
          slot?: number;
          subscription_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "founding_customer_allocations_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: true;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "founding_customer_allocations_subscription_id_agency_id_fkey";
            columns: ["subscription_id", "agency_id"];
            isOneToOne: false;
            referencedRelation: "subscriptions";
            referencedColumns: ["id", "agency_id"];
          },
        ];
      };
      manual_payments: {
        Row: {
          agency_id: string;
          amount_minor: number;
          billing_interval: string;
          created_at: string;
          currency: string;
          id: string;
          notes: string;
          plan_code: string;
          received_at: string;
          reference: string;
          reference_normalized: string;
          status: string;
          subscription_id: string;
          verified_at: string;
          verified_by: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          amount_minor: number;
          billing_interval: string;
          created_at?: string;
          currency?: string;
          id?: string;
          notes?: string;
          plan_code: string;
          received_at: string;
          reference: string;
          reference_normalized: string;
          status?: string;
          subscription_id: string;
          verified_at?: string;
          verified_by: string;
        };
        Update: {
          agency_id?: string;
          amount_minor?: number;
          billing_interval?: string;
          created_at?: string;
          currency?: string;
          id?: string;
          notes?: string;
          plan_code?: string;
          received_at?: string;
          reference?: string;
          reference_normalized?: string;
          status?: string;
          subscription_id?: string;
          verified_at?: string;
          verified_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "manual_payments_plan_code_fkey";
            columns: ["plan_code"];
            isOneToOne: false;
            referencedRelation: "subscription_plans";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "manual_payments_subscription_id_agency_id_fkey";
            columns: ["subscription_id", "agency_id"];
            isOneToOne: false;
            referencedRelation: "subscriptions";
            referencedColumns: ["id", "agency_id"];
          },
        ];
      };
      plan_entitlements: {
        Row: {
          feature_key: string;
          is_enabled: boolean;
          plan_code: string;
          usage_limit: number | null;
        };
        ComputedFields: never;
        Insert: {
          feature_key: string;
          is_enabled: boolean;
          plan_code: string;
          usage_limit?: number | null;
        };
        Update: {
          feature_key?: string;
          is_enabled?: boolean;
          plan_code?: string;
          usage_limit?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "plan_entitlements_plan_code_fkey";
            columns: ["plan_code"];
            isOneToOne: false;
            referencedRelation: "subscription_plans";
            referencedColumns: ["code"];
          },
        ];
      };
      plan_prices: {
        Row: {
          amount_minor: number;
          billing_interval: string;
          currency: string;
          effective_from: string;
          effective_until: string | null;
          id: string;
          plan_code: string;
        };
        ComputedFields: never;
        Insert: {
          amount_minor: number;
          billing_interval: string;
          currency?: string;
          effective_from?: string;
          effective_until?: string | null;
          id?: string;
          plan_code: string;
        };
        Update: {
          amount_minor?: number;
          billing_interval?: string;
          currency?: string;
          effective_from?: string;
          effective_until?: string | null;
          id?: string;
          plan_code?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_prices_plan_code_fkey";
            columns: ["plan_code"];
            isOneToOne: false;
            referencedRelation: "subscription_plans";
            referencedColumns: ["code"];
          },
        ];
      };
      platform_admins: {
        Row: {
          granted_at: string;
          granted_by: string | null;
          revoked_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          granted_at?: string;
          granted_by?: string | null;
          revoked_at?: string | null;
          user_id: string;
        };
        Update: {
          granted_at?: string;
          granted_by?: string | null;
          revoked_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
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
        ComputedFields: never;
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
          data: NonNullable<Json>;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          created_at?: string;
          data: NonNullable<Json>;
          id: string;
          updated_at?: string;
        };
        Update: {
          agency_id?: string;
          created_at?: string;
          data?: NonNullable<Json>;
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
        ComputedFields: never;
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
      shortlists: {
        Row: {
          agency_id: string;
          created_at: string;
          created_by: string;
          customer_id: string;
          property_id: string;
        };
        ComputedFields: never;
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
      subscription_events: {
        Row: {
          agency_id: string;
          created_at: string;
          event_type: string;
          id: string;
          performed_by: string | null;
          reason: string;
          subscription_id: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          created_at?: string;
          event_type: string;
          id?: string;
          performed_by?: string | null;
          reason?: string;
          subscription_id: string;
        };
        Update: {
          agency_id?: string;
          created_at?: string;
          event_type?: string;
          id?: string;
          performed_by?: string | null;
          reason?: string;
          subscription_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subscription_events_subscription_id_agency_id_fkey";
            columns: ["subscription_id", "agency_id"];
            isOneToOne: false;
            referencedRelation: "subscriptions";
            referencedColumns: ["id", "agency_id"];
          },
        ];
      };
      subscription_plans: {
        Row: {
          code: string;
          is_available: boolean;
          is_public: boolean;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          is_available?: boolean;
          is_public?: boolean;
          name: string;
        };
        Update: {
          code?: string;
          is_available?: boolean;
          is_public?: boolean;
          name?: string;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          agency_id: string;
          agreed_amount_minor: number | null;
          billing_interval: string | null;
          cancel_at_period_end: boolean;
          cancelled_at: string | null;
          created_at: string;
          currency: string;
          current_period_end: string | null;
          current_period_start: string | null;
          external_subscription_id: string | null;
          grace_period_ends_at: string;
          id: string;
          introductory_price_ends_at: string | null;
          payment_provider: string | null;
          plan_code: string | null;
          plan_price_id: string | null;
          status: string;
          trial_ends_at: string;
          trial_started_at: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          agreed_amount_minor?: number | null;
          billing_interval?: string | null;
          cancel_at_period_end?: boolean;
          cancelled_at?: string | null;
          created_at?: string;
          currency?: string;
          current_period_end?: string | null;
          current_period_start?: string | null;
          external_subscription_id?: string | null;
          grace_period_ends_at: string;
          id?: string;
          introductory_price_ends_at?: string | null;
          payment_provider?: string | null;
          plan_code?: string | null;
          plan_price_id?: string | null;
          status: string;
          trial_ends_at: string;
          trial_started_at: string;
          updated_at?: string;
        };
        Update: {
          agency_id?: string;
          agreed_amount_minor?: number | null;
          billing_interval?: string | null;
          cancel_at_period_end?: boolean;
          cancelled_at?: string | null;
          created_at?: string;
          currency?: string;
          current_period_end?: string | null;
          current_period_start?: string | null;
          external_subscription_id?: string | null;
          grace_period_ends_at?: string;
          id?: string;
          introductory_price_ends_at?: string | null;
          payment_provider?: string | null;
          plan_code?: string | null;
          plan_price_id?: string | null;
          status?: string;
          trial_ends_at?: string;
          trial_started_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subscriptions_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: true;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subscriptions_plan_code_fkey";
            columns: ["plan_code"];
            isOneToOne: false;
            referencedRelation: "subscription_plans";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "subscriptions_plan_price_id_plan_code_fkey";
            columns: ["plan_price_id", "plan_code"];
            isOneToOne: false;
            referencedRelation: "plan_prices";
            referencedColumns: ["id", "plan_code"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_get_billing_request: {
        Args: { target_request: string };
        Returns: {
          agency_id: string;
          agency_name: string;
          agreed_amount_minor: number;
          billing_interval: string;
          cancel_at_period_end: boolean;
          current_period_end: string;
          current_period_start: string;
          grace_period_ends_at: string;
          plan_code: string;
          request_id: string;
          request_status: string;
          request_type: string;
          requested_at: string;
          requested_by: string;
          subscription_status: string;
          trial_ends_at: string;
        }[];
      };
      admin_list_billing_requests: {
        Args: Record<PropertyKey, never>;
        Returns: {
          agency_id: string;
          agency_name: string;
          billing_interval: string;
          current_period_end: string;
          plan_code: string;
          request_id: string;
          request_status: string;
          request_type: string;
          requested_at: string;
          subscription_status: string;
        }[];
      };
      admin_reject_billing_request: {
        Args: { rejection_reason: string; target_request: string };
        Returns: undefined;
      };
      admin_set_subscription_state: {
        Args: {
          action_reason: string;
          requested_action: string;
          target_agency: string;
        };
        Returns: undefined;
      };
      admin_verify_manual_payment: {
        Args: {
          payment_notes?: string;
          payment_received_at: string;
          payment_reference: string;
          received_amount_minor: number;
          target_request: string;
        };
        Returns: string;
      };
      assert_workspace_mutation: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      create_agency: { Args: { agency_name: string }; Returns: string };
      mutate_shortlist: {
        Args: {
          operation?: string;
          target_customer: string;
          target_property?: string;
        };
        Returns: undefined;
      };
      request_billing: {
        Args: {
          desired_interval?: string;
          desired_plan?: string;
          kind: string;
          target: string;
        };
        Returns: string;
      };
      save_customer_record: {
        Args: { customer_data: Json; requirement_data: Json };
        Returns: undefined;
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
