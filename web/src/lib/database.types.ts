/**
 * Talab v2 database types — shape matches `supabase gen types typescript`.
 *
 * Source of truth: web/supabase/migrations/20261218000002_v2_sellers.sql.
 * Regenerate after applying the migration:
 *   npx supabase gen types typescript --project-id <project-ref> --schema public > src/lib/database.types.ts
 *   # or locally: npx supabase gen types typescript --local --schema public > src/lib/database.types.ts
 */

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
      customers: {
        Row: {
          created_at: string;
          default_address: string | null;
          id: string;
          name: string | null;
          notes: string | null;
          phone_e164: string;
          seller_id: string;
          tags: string[];
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          default_address?: string | null;
          id?: string;
          name?: string | null;
          notes?: string | null;
          phone_e164: string;
          seller_id: string;
          tags?: string[];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          default_address?: string | null;
          id?: string;
          name?: string | null;
          notes?: string | null;
          phone_e164?: string;
          seller_id?: string;
          tags?: string[];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customers_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "sellers";
            referencedColumns: ["id"];
          },
        ];
      };
      captures: {
        Row: {
          confirmed_at: string | null;
          created_at: string;
          extraction: Json | null;
          id: string;
          media_path: string | null;
          raw_text: string | null;
          seller_id: string;
          source: string;
          status: string;
        };
        Insert: {
          confirmed_at?: string | null;
          created_at?: string;
          extraction?: Json | null;
          id?: string;
          media_path?: string | null;
          raw_text?: string | null;
          seller_id: string;
          source: string;
          status?: string;
        };
        Update: {
          confirmed_at?: string | null;
          created_at?: string;
          extraction?: Json | null;
          id?: string;
          media_path?: string | null;
          raw_text?: string | null;
          seller_id?: string;
          source?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "captures_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "sellers";
            referencedColumns: ["id"];
          },
        ];
      };
      order_items: {
        Row: {
          id: string;
          name: string;
          order_id: string;
          quantity: number;
          seller_id: string;
          unit_price: number;
          variant: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          order_id: string;
          quantity?: number;
          seller_id: string;
          unit_price?: number;
          variant?: string | null;
        };
        Update: {
          id?: string;
          name?: string;
          order_id?: string;
          quantity?: number;
          seller_id?: string;
          unit_price?: number;
          variant?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_order_fk";
            columns: ["order_id", "seller_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id", "seller_id"];
          },
        ];
      };
      products: {
        Row: {
          active: boolean;
          aliases: string[];
          created_at: string;
          id: string;
          name: string;
          price: number;
          seller_id: string;
          updated_at: string;
        };
        Insert: {
          active?: boolean;
          aliases?: string[];
          created_at?: string;
          id?: string;
          name: string;
          price?: number;
          seller_id: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          aliases?: string[];
          created_at?: string;
          id?: string;
          name?: string;
          price?: number;
          seller_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "products_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "sellers";
            referencedColumns: ["id"];
          },
        ];
      };
      order_status_history: {
        Row: {
          actor_id: string;
          changed_at: string;
          from_status: string | null;
          id: string;
          order_id: string;
          seller_id: string;
          to_status: string;
        };
        Insert: {
          actor_id: string;
          changed_at?: string;
          from_status?: string | null;
          id?: string;
          order_id: string;
          seller_id: string;
          to_status: string;
        };
        Update: {
          actor_id?: string;
          changed_at?: string;
          from_status?: string | null;
          id?: string;
          order_id?: string;
          seller_id?: string;
          to_status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_fk";
            columns: ["order_id", "seller_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id", "seller_id"];
          },
        ];
      };
      orders: {
        Row: {
          created_at: string;
          customer_id: string | null;
          delivery_date: string | null;
          delivery_fee: number;
          id: string;
          notes: string | null;
          paid_at: string | null;
          payment_method: string | null;
          payment_status: string;
          seller_id: string;
          source_capture_id: string | null;
          status: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          customer_id?: string | null;
          delivery_date?: string | null;
          delivery_fee?: number;
          id?: string;
          notes?: string | null;
          paid_at?: string | null;
          payment_method?: string | null;
          payment_status?: string;
          seller_id: string;
          source_capture_id?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          customer_id?: string | null;
          delivery_date?: string | null;
          delivery_fee?: number;
          id?: string;
          notes?: string | null;
          paid_at?: string | null;
          payment_method?: string | null;
          payment_status?: string;
          seller_id?: string;
          source_capture_id?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "orders_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "sellers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_customer_fk";
            columns: ["customer_id", "seller_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id", "seller_id"];
          },
          {
            foreignKeyName: "orders_source_capture_fk";
            columns: ["source_capture_id", "seller_id"];
            isOneToOne: false;
            referencedRelation: "captures";
            referencedColumns: ["id", "seller_id"];
          },
        ];
      };
      sellers: {
        Row: {
          clerk_org_id: string | null;
          clerk_user_id: string;
          created_at: string;
          currency: string;
          id: string;
          language: string;
          message_templates: Json;
          name: string;
          updated_at: string;
        };
        Insert: {
          clerk_org_id?: string | null;
          clerk_user_id: string;
          created_at?: string;
          currency?: string;
          id?: string;
          language?: string;
          message_templates?: Json;
          name: string;
          updated_at?: string;
        };
        Update: {
          clerk_org_id?: string | null;
          clerk_user_id?: string;
          created_at?: string;
          currency?: string;
          id?: string;
          language?: string;
          message_templates?: Json;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      usage_counters: {
        Row: {
          ai_calls: number;
          month: string;
          orders_created: number;
          seller_id: string;
        };
        Insert: {
          ai_calls?: number;
          month: string;
          orders_created?: number;
          seller_id: string;
        };
        Update: {
          ai_calls?: number;
          month?: string;
          orders_created?: number;
          seller_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "usage_counters_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "sellers";
            referencedColumns: ["id"];
          },
        ];
      };
      whatsapp_connections: {
        Row: {
          connected_at: string | null;
          created_at: string;
          last_seen_at: string | null;
          phone_e164: string | null;
          qr_code: string | null;
          seller_id: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          connected_at?: string | null;
          created_at?: string;
          last_seen_at?: string | null;
          phone_e164?: string | null;
          qr_code?: string | null;
          seller_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          connected_at?: string | null;
          created_at?: string;
          last_seen_at?: string | null;
          phone_e164?: string | null;
          qr_code?: string | null;
          seller_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "whatsapp_connections_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: true;
            referencedRelation: "sellers";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      customer_stats: {
        Row: {
          customer_id: string;
          last_order_at: string | null;
          lifetime_value: number;
          orders_count: number;
          seller_id: string;
        };
        Relationships: [];
      };
      daily_item_sales: {
        Row: {
          cairo_date: string;
          name: string;
          quantity_sold: number;
          seller_id: string;
        };
        Relationships: [];
      };
      daily_order_stats: {
        Row: {
          cairo_date: string;
          orders_count: number;
          revenue: number;
          revenue_orders_count: number;
          seller_id: string;
        };
        Relationships: [];
      };
      order_totals: {
        Row: {
          created_at: string;
          customer_id: string | null;
          delivery_fee: number;
          items_subtotal: number;
          order_id: string;
          seller_id: string;
          status: string;
          total: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      increment_usage: {
        Args: {
          p_ai_calls?: number;
          p_month: string;
          p_orders_created?: number;
          p_seller_id: string;
        };
        Returns: undefined;
      };
      my_seller_id: {
        Args: Record<PropertyKey, never>;
        Returns: string;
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

type PublicSchema = Database[Extract<keyof Database, "public">];

export type Tables<
  PublicTableNameOrOptions extends
    | keyof (PublicSchema["Tables"] & PublicSchema["Views"])
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
        Database[PublicTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
      Database[PublicTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : PublicTableNameOrOptions extends keyof (PublicSchema["Tables"] &
        PublicSchema["Views"])
    ? (PublicSchema["Tables"] &
        PublicSchema["Views"])[PublicTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  PublicEnumNameOrOptions extends
    | keyof PublicSchema["Enums"]
    | { schema: keyof Database },
  EnumName extends PublicEnumNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = PublicEnumNameOrOptions extends { schema: keyof Database }
  ? Database[PublicEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : PublicEnumNameOrOptions extends keyof PublicSchema["Enums"]
    ? PublicSchema["Enums"][PublicEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof PublicSchema["CompositeTypes"]
    | { schema: keyof Database },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof Database;
  }
    ? keyof Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof Database }
  ? Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof PublicSchema["CompositeTypes"]
    ? PublicSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;
