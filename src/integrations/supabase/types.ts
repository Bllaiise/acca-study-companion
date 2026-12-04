export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      error_log: {
        Row: {
          agent: string;
          app_version: string;
          first_seen: string;
          hash: string;
          id: number;
          is_test: boolean;
          last_pushed_at: string | null;
          last_seen: string;
          message: string;
          occurrences: number;
          route: string;
          source: string;
          stack: string;
          user_id: string | null;
        };
        Insert: {
          agent?: string;
          app_version?: string;
          first_seen?: string;
          hash: string;
          id?: number;
          is_test?: boolean;
          last_pushed_at?: string | null;
          last_seen?: string;
          message: string;
          occurrences?: number;
          route?: string;
          source: string;
          stack?: string;
          user_id?: string | null;
        };
        Update: {
          agent?: string;
          app_version?: string;
          first_seen?: string;
          hash?: string;
          id?: number;
          is_test?: boolean;
          last_pushed_at?: string | null;
          last_seen?: string;
          message?: string;
          occurrences?: number;
          route?: string;
          source?: string;
          stack?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      error_push_days: {
        Row: { day: string; sent: number };
        Insert: { day: string; sent?: number };
        Update: { day?: string; sent?: number };
        Relationships: [];
      };
      exams: {
        Row: {
          results_date: string | null;
          code: string;
          created_at: string;
          exam_date: string | null;
          has_session: boolean;
          id: string;
          level: string;
          name: string;
          notes: string | null;
          score: number | null;
          session_month: number | null;
          session_year: number | null;
          sort_order: number;
          status: string;
          target_hours: number | null;
          user_id: string;
        };
        Insert: {
          results_date?: string | null;
          code: string;
          created_at?: string;
          exam_date?: string | null;
          has_session?: boolean;
          id?: string;
          level: string;
          name: string;
          notes?: string | null;
          score?: number | null;
          session_month?: number | null;
          session_year?: number | null;
          sort_order: number;
          status?: string;
          target_hours?: number | null;
          user_id: string;
        };
        Update: {
          results_date?: string | null;
          code?: string;
          created_at?: string;
          exam_date?: string | null;
          has_session?: boolean;
          id?: string;
          level?: string;
          name?: string;
          notes?: string | null;
          score?: number | null;
          session_month?: number | null;
          session_year?: number | null;
          sort_order?: number;
          status?: string;
          target_hours?: number | null;
          user_id?: string;
        };
        Relationships: [];
      };
      exam_reminders: {
        Row: {
          exam_date: string;
          exam_id: string;
          sent_at: string;
          stage: number;
        };
        Insert: {
          exam_date: string;
          exam_id: string;
          sent_at?: string;
          stage: number;
        };
        Update: {
          exam_date?: string;
          exam_id?: string;
          sent_at?: string;
          stage?: number;
        };
        Relationships: [];
      };
      job_runs: {
        Row: {
          id: number;
          ok: boolean;
          problems: string[];
          ran_at: string;
          summary: Json | null;
        };
        Insert: {
          id?: number;
          ok: boolean;
          problems?: string[];
          ran_at?: string;
          summary?: Json | null;
        };
        Update: {
          id?: number;
          ok?: boolean;
          problems?: string[];
          ran_at?: string;
          summary?: Json | null;
        };
        Relationships: [];
      };
      linked_progress: {
        Row: {
          data: Json;
          exam_code: string;
          fetched_at: string;
        };
        Insert: {
          data: Json;
          exam_code: string;
          fetched_at?: string;
        };
        Update: {
          data?: Json;
          exam_code?: string;
          fetched_at?: string;
        };
        Relationships: [];
      };
      oauth_clients: {
        Row: {
          client_id: string;
          client_name: string | null;
          created_at: string;
          last_used_at: string | null;
          redirect_uris: string[];
        };
        Insert: {
          client_id: string;
          client_name?: string | null;
          created_at?: string;
          last_used_at?: string | null;
          redirect_uris: string[];
        };
        Update: {
          client_id?: string;
          client_name?: string | null;
          created_at?: string;
          last_used_at?: string | null;
          redirect_uris?: string[];
        };
        Relationships: [];
      };
      oauth_codes: {
        Row: {
          client_id: string;
          code_challenge: string;
          code_hash: string;
          expires_at: string;
          redirect_uri: string;
          scope: string | null;
          used_at: string | null;
          user_id: string;
        };
        Insert: {
          client_id: string;
          code_challenge: string;
          code_hash: string;
          expires_at: string;
          redirect_uri: string;
          scope?: string | null;
          used_at?: string | null;
          user_id: string;
        };
        Update: {
          client_id?: string;
          code_challenge?: string;
          code_hash?: string;
          expires_at?: string;
          redirect_uri?: string;
          scope?: string | null;
          used_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      oauth_tokens: {
        Row: {
          access_expires_at: string;
          access_hash: string;
          client_id: string;
          created_at: string;
          id: string;
          last_used_at: string | null;
          refresh_expires_at: string;
          refresh_hash: string;
          revoked_at: string | null;
          scope: string | null;
          user_id: string;
        };
        Insert: {
          access_expires_at: string;
          access_hash: string;
          client_id: string;
          created_at?: string;
          id?: string;
          last_used_at?: string | null;
          refresh_expires_at: string;
          refresh_hash: string;
          revoked_at?: string | null;
          scope?: string | null;
          user_id: string;
        };
        Update: {
          access_expires_at?: string;
          access_hash?: string;
          client_id?: string;
          created_at?: string;
          id?: string;
          last_used_at?: string | null;
          refresh_expires_at?: string;
          refresh_hash?: string;
          revoked_at?: string | null;
          scope?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          created_at: string;
          endpoint: string;
          id: string;
          keys: Json;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          endpoint: string;
          id?: string;
          keys: Json;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          endpoint?: string;
          id?: string;
          keys?: Json;
          user_id?: string;
        };
        Relationships: [];
      };
      study_sessions: {
        Row: {
          source: string | null;
          created_at: string;
          exam_id: string;
          id: string;
          minutes: number;
          note: string | null;
          studied_on: string;
          topic: string | null;
          user_id: string;
        };
        Insert: {
          source?: string | null;
          created_at?: string;
          exam_id: string;
          id?: string;
          minutes: number;
          note?: string | null;
          studied_on?: string;
          topic?: string | null;
          user_id?: string;
        };
        Update: {
          source?: string | null;
          created_at?: string;
          exam_id?: string;
          id?: string;
          minutes?: number;
          note?: string | null;
          studied_on?: string;
          topic?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "study_sessions_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "exams";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      error_log_claim_push: {
        Args: { _id: number; _max_per_day?: number; _seen?: string };
        Returns: boolean;
      };
      error_log_reader: { Args: never; Returns: boolean };
      error_log_record: {
        Args: {
          _agent: string;
          _app_version: string;
          _hash: string;
          _is_test?: boolean;
          _message: string;
          _route: string;
          _source: string;
          _stack: string;
          _user_id?: string;
        };
        Returns: {
          id: number;
          last_pushed_at: string | null;
          occurrences: number;
          pushes_today: number;
        }[];
      };
      hub_signing_key: { Args: never; Returns: string };
      linked_sources: { Args: never; Returns: string };
      hub_store_signing_key: { Args: { _jwk: string }; Returns: string };
      check_cron_secret: { Args: { _secret: string }; Returns: boolean };
      is_owner: { Args: never; Returns: boolean };
      mcp_log_study_session: {
        Args: {
          _exam_code: string;
          _minutes: number;
          _note: string | null;
          _studied_on: string;
          _token_id: string;
          _topic: string | null;
        };
        Returns: string;
      };
      my_connections: {
        Args: never;
        Returns: {
          client_name: string | null;
          created_at: string;
          id: string;
          last_used_at: string | null;
          redirect_host: string | null;
        }[];
      };
      oauth_cleanup: { Args: never; Returns: undefined };
      revoke_connection: { Args: { _id: string }; Returns: undefined };
      vapid_seed: { Args: never; Returns: string };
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

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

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
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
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
