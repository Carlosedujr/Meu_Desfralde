// Shared types for Meu Desfralde
// These types mirror the Supabase Postgres schema and are used both by the
// localStorage mock layer and the (optional) Supabase backend.

import type { LegendCode } from "./config";

export type Role = "therapist" | "parent" | "super_admin";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  // Mock-only: stores password used by the demo localStorage backend.
  // In Supabase mode the password lives only in auth.users — never stored here.
  password?: string;
  created_at: string;
}

export interface Child {
  id: string;
  name: string;
  start_date: string; // ISO date (YYYY-MM-DD)
  planned_days: number; // 5..10
  therapist_id: string;
  parent_user_id?: string | null;
  // Stored in mock to allow login as parent (demo only).
  parent_email?: string | null;
  parent_password?: string | null;
  notes?: string | null;
  created_at: string;
}

export interface DiaperRecord {
  id: string;
  child_id: string;
  recorded_by?: string | null;
  // Role of the person who made the record (Responsável or Clínica). Lets the
  // clinic track who registered each verification on the Folha de Registro.
  recorded_by_role?: Role | null;
  day_number: number;
  recorded_date: string; // YYYY-MM-DD
  recorded_time: string; // HH:mm:ss
  legend: LegendCode;
  location: "Casa" | "Clínica";
  created_at: string;
}

export interface AuthSession {
  user: Profile;
  // session token (mock uses a synthetic token; Supabase uses access_token)
  access_token: string;
}

// Unioned helper types for the data layer's public API
export interface CreateChildInput {
  name: string;
  start_date: string;
  planned_days: number;
  notes?: string;
  parent_email: string;
  parent_password: string;
}

export interface AddRecordInput {
  child_id: string;
  legend: LegendCode;
  location: "Casa" | "Clínica";
  // Optional explicit recorded_date / recorded_time (defaults to now)
  recorded_date?: string;
  recorded_time?: string;
}
