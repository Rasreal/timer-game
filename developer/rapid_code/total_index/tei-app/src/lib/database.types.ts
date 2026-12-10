/**
 * Types for the `public` schema, mirroring supabase/migrations/0001_init.sql.
 *
 * Normally generated with `supabase gen types typescript`, which needs Docker.
 * Written by hand here to keep the prototype toolchain light — if you change a
 * migration, update this file to match.
 */

export type TeiTier = 'elemental' | 'basic' | 'premium';

/** Premium-only display preference. See migration 0008. */
export type TeiTheme = 'dark' | 'light';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          first_name: string;
          last_name: string;
          email: string;
          tier: TeiTier;
          accent_color: string;
          theme: TeiTheme;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          first_name?: string;
          last_name?: string;
          email: string;
          tier?: TeiTier;
          accent_color?: string;
          theme?: TeiTheme;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          first_name?: string;
          last_name?: string;
          email?: string;
          tier?: TeiTier;
          accent_color?: string;
          theme?: TeiTheme;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      sessions: {
        Row: {
          id: string;
          user_id: string;
          performed_at: string;
          sets: number | null;
          rest_seconds: number | null;
          exertion_percent: number | null;
          cardio_minutes: number;
          breakdowns: number | null;
          exercises: number | null;
          circuits: number | null;
          yoga_minutes: number | null;
          notes_title: string | null;
          notes: string | null;
          tei: number;
          calculator: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          performed_at: string;
          sets?: number | null;
          rest_seconds?: number | null;
          exertion_percent?: number | null;
          cardio_minutes: number;
          breakdowns?: number | null;
          exercises?: number | null;
          circuits?: number | null;
          yoga_minutes?: number | null;
          notes_title?: string | null;
          notes?: string | null;
          tei: number;
          calculator?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          performed_at?: string;
          sets?: number | null;
          rest_seconds?: number | null;
          exertion_percent?: number | null;
          cardio_minutes?: number;
          breakdowns?: number | null;
          exercises?: number | null;
          circuits?: number | null;
          yoga_minutes?: number | null;
          notes_title?: string | null;
          notes?: string | null;
          tei?: number;
          calculator?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      plans: {
        Row: {
          id: string;
          user_id: string;
          planned_for: string;
          tei: number;
          calculator: string;
          sets: number | null;
          rest_seconds: number | null;
          exertion_percent: number | null;
          cardio_minutes: number | null;
          breakdowns: number | null;
          exercises: number | null;
          circuits: number | null;
          yoga_minutes: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          planned_for: string;
          tei: number;
          calculator?: string;
          sets?: number | null;
          rest_seconds?: number | null;
          exertion_percent?: number | null;
          cardio_minutes?: number | null;
          breakdowns?: number | null;
          exercises?: number | null;
          circuits?: number | null;
          yoga_minutes?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          planned_for?: string;
          tei?: number;
          calculator?: string;
          sets?: number | null;
          rest_seconds?: number | null;
          exertion_percent?: number | null;
          cardio_minutes?: number | null;
          breakdowns?: number | null;
          exercises?: number | null;
          circuits?: number | null;
          yoga_minutes?: number | null;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          stripe_customer_id: string;
          stripe_subscription_id: string;
          stripe_price_id: string | null;
          tier: Exclude<TeiTier, 'elemental'>;
          status: string;
          cancel_at_period_end: boolean;
          current_period_end: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      join_premium_waitlist: {
        Args: { waitlist_email: string; waitlist_name?: string };
        Returns: undefined;
      };
    };
    Enums: {
      tei_tier: TeiTier;
    };
    CompositeTypes: Record<never, never>;
  };
}

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type SessionRow = Database['public']['Tables']['sessions']['Row'];
export type SessionInsert = Database['public']['Tables']['sessions']['Insert'];
