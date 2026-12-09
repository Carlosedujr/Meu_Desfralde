"use client";

// =============================================================================
// Meu Desfralde — Data Access Layer
// -----------------------------------------------------------------------------
// This module exposes a single async API (`auth`, `listChildren`, `createChild`,
// `listRecords`, `addRecord`, `deleteRecord`, etc.) used by all UI components.
//
// At runtime it DETECTS whether valid Supabase env vars are present
// (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).
//   - If they ARE present -> uses real Supabase Auth + Postgres (with RLS).
//   - If they are NOT present -> transparently uses a localStorage-backed mock
//     that mimics the SAME public API.
//
// UI components import ONLY from this file (`@/lib/db`) and from the
// auth-context (`@/lib/auth-context`) — never directly from `@/lib/supabase`.
// This way swapping backends is invisible to the UI.
// =============================================================================

import { getSupabase, isSupabaseConfigured } from "./supabase";
import { LEGEND_LABELS, STORAGE_KEYS } from "./config";
import type {
  AddRecordInput,
  AuthSession,
  Child,
  CreateChildInput,
  DiaperRecord,
  LegendCode,
  Profile,
  Role,
} from "./types";

// ---------- helpers ----------

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  // Fallback RFC4122-ish
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function nowISO(): string {
  return new Date().toISOString();
}

function todayISODate(): string {
  return new Date().toISOString().slice(0, 10);
}

function nowTime(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

// ---------- Seed demo data ----------

// Default demo accounts. The seed is idempotent: any missing account is added
// without removing or overwriting existing data. This lets us introduce new
// default accounts (like the super admin) to users who already had seeded
// data from an earlier app version, so they don't get "invalid e-mail/password"
// when trying the new credentials.
const DEFAULT_ACCOUNTS: Array<{
  id: string;
  full_name: string;
  email: string;
  role: Role;
  password: string;
}> = [
  {
    id: "demo-super-admin-0001",
    full_name: "Administrador do Sistema",
    email: "admin@demo.com",
    role: "super_admin",
    password: "demo1234",
  },
  {
    id: "demo-therapist-0001",
    full_name: "Dra. Ana TO",
    email: "to@demo.com",
    role: "therapist",
    password: "demo1234",
  },
  {
    id: "demo-parent-0001",
    full_name: "Responsável da Sofia",
    email: "maria@demo.com",
    role: "parent",
    password: "demo1234",
  },
];

function seedDemoData(): void {
  if (typeof window === "undefined") return;

  // ---------- 1. Ensure default demo accounts exist ----------
  // Adds any missing account without touching existing data. This is what
  // lets returning users (who first used the app before the super admin was
  // added) log in with the new demo credentials.
  const profiles = readJSON<Profile[]>(STORAGE_KEYS.mockProfiles, []);
  let profilesChanged = false;
  for (const def of DEFAULT_ACCOUNTS) {
    if (
      !profiles.some(
        (p) => p.email.toLowerCase() === def.email.toLowerCase()
      )
    ) {
      profiles.push({
        id: def.id,
        full_name: def.full_name,
        email: def.email,
        role: def.role,
        password: def.password,
        created_at: nowISO(),
      });
      profilesChanged = true;
    }
  }
  if (profilesChanged) writeJSON(STORAGE_KEYS.mockProfiles, profiles);

  // ---------- 2. First-time seed: demo child + sample records ----------
  // Only seed if there are no children yet, so we never overwrite a user's
  // actual data. (Returning users keep their own children/records intact.)
  const existingChildren = readJSON<Child[] | null>(
    STORAGE_KEYS.mockChildren,
    null
  );
  if (existingChildren && existingChildren.length > 0) return;

  const therapistId = "demo-therapist-0001";
  const parentId = "demo-parent-0001";
  const childId = "demo-child-0001";

  const today = new Date();
  const startISO = today.toISOString().slice(0, 10);

  const child: Child = {
    id: childId,
    name: "Sofia",
    start_date: startISO,
    planned_days: 10,
    therapist_id: therapistId,
    parent_user_id: parentId,
    parent_email: "maria@demo.com",
    parent_password: "demo1234",
    notes:
      "Acompanhamento inicial. Responsável relata recusa em usar o vaso. Iniciando levantamento de 10 dias.",
    created_at: nowISO(),
  };

  // Sample records spread across today.
  // Mixed origins: some registered by the responsável (Casa) and some by the clinic (Clínica).
  const records: DiaperRecord[] = [];
  const samples: Array<{
    time: string;
    legend: LegendCode;
    location: "Casa" | "Clínica";
    by: Role;
  }> = [
    { time: "07:30:00", legend: "X", location: "Casa", by: "parent" },
    { time: "09:15:00", legend: "S", location: "Clínica", by: "therapist" },
    { time: "11:00:00", legend: "F", location: "Clínica", by: "therapist" },
    { time: "13:45:00", legend: "S", location: "Casa", by: "parent" },
    { time: "15:20:00", legend: "X+F", location: "Casa", by: "parent" },
    { time: "17:10:00", legend: "S", location: "Casa", by: "parent" },
    { time: "19:05:00", legend: "X", location: "Casa", by: "parent" },
  ];
  samples.forEach((s) => {
    records.push({
      id: uuid(),
      child_id: childId,
      recorded_by: s.by === "therapist" ? therapistId : parentId,
      recorded_by_role: s.by,
      day_number: 1,
      recorded_date: startISO,
      recorded_time: s.time,
      legend: s.legend,
      location: s.location,
      created_at: nowISO(),
    });
  });

  writeJSON(STORAGE_KEYS.mockChildren, [child]);
  writeJSON(STORAGE_KEYS.mockRecords, records);
}

// ---------- Day number helper (also used by UI) ----------

export function computeDayNumber(child: Pick<Child, "start_date">, date: Date = new Date()): number {
  const start = new Date(child.start_date + "T00:00:00");
  const d = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    0,
    0,
    0,
    0
  );
  const diffMs = d.getTime() - start.getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
  return days < 1 ? 1 : days;
}

// =============================================================================
// AUTH API
// =============================================================================

export interface AuthApi {
  /** Returns the current session (from localStorage / Supabase) or null. */
  getSession(): Promise<AuthSession | null>;
  signIn(email: string, password: string): Promise<AuthSession>;
  signUp(input: {
    email: string;
    password: string;
    full_name: string;
    role: Role;
  }): Promise<AuthSession>;
  signOut(): Promise<void>;
  /** Subscribe to session changes. Returns an unsubscribe fn. */
  onAuthChange(cb: (session: AuthSession | null) => void): () => void;
}

// ---------- Mock auth (localStorage) ----------

function mockSessionFromProfile(p: Profile): AuthSession {
  return {
    user: { ...p, password: undefined }, // never expose password to UI
    access_token: "mock-" + p.id,
  };
}

function persistMockSession(session: AuthSession | null) {
  if (typeof window === "undefined") return;
  if (session) {
    window.localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
  } else {
    window.localStorage.removeItem(STORAGE_KEYS.session);
  }
}

const authListeners: Set<(s: AuthSession | null) => void> = new Set();
function emitAuth(session: AuthSession | null) {
  authListeners.forEach((l) => l(session));
}

const mockAuth: AuthApi = {
  async getSession() {
    if (typeof window === "undefined") return null;
    seedDemoData();
    const cached = readJSON<AuthSession | null>(STORAGE_KEYS.session, null);
    if (cached) {
      // refresh profile info from "DB" in case it changed
      const profiles = readJSON<Profile[]>(STORAGE_KEYS.mockProfiles, []);
      const fresh = profiles.find((p) => p.id === cached.user.id);
      if (fresh) {
        const s = mockSessionFromProfile(fresh);
        return s;
      }
    }
    return null;
  },
  async signIn(email, password) {
    seedDemoData();
    const profiles = readJSON<Profile[]>(STORAGE_KEYS.mockProfiles, []);
    const found = profiles.find(
      (p) => p.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (!found || found.password !== password) {
      throw new Error("E-mail ou senha inválidos.");
    }
    const session = mockSessionFromProfile(found);
    persistMockSession(session);
    emitAuth(session);
    return session;
  },
  async signUp({ email, password, full_name, role }) {
    seedDemoData();
    const profiles = readJSON<Profile[]>(STORAGE_KEYS.mockProfiles, []);
    if (profiles.some((p) => p.email.toLowerCase() === email.toLowerCase())) {
      throw new Error("E-mail já cadastrado.");
    }
    const p: Profile = {
      id: uuid(),
      full_name,
      email,
      role,
      password,
      created_at: nowISO(),
    };
    profiles.push(p);
    writeJSON(STORAGE_KEYS.mockProfiles, profiles);
    const session = mockSessionFromProfile(p);
    persistMockSession(session);
    emitAuth(session);
    return session;
  },
  async signOut() {
    persistMockSession(null);
    emitAuth(null);
  },
  onAuthChange(cb) {
    authListeners.add(cb);
    return () => authListeners.delete(cb);
  },
};

// ---------- Supabase auth (production) ----------

const supabaseAuth: AuthApi = {
  async getSession() {
    const sb = getSupabase();
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    const u = data.session?.user;
    if (!u) return null;
    // fetch profile row
    const { data: profileRow } = await sb
      .from("profiles")
      .select("*")
      .eq("id", u.id)
      .single();
    if (!profileRow) return null;
    return {
      user: {
        id: profileRow.id,
        full_name: profileRow.full_name,
        email: u.email || "",
        role: profileRow.role as Role,
        created_at: profileRow.created_at,
      },
      access_token: data.session?.access_token || "",
    };
  },
  async signIn(email, password) {
    const sb = getSupabase();
    if (!sb) throw new Error("Supabase não configurado");
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    const session = await supabaseAuth.getSession();
    if (!session) throw new Error("Sessão inválida");
    emitAuth(session);
    return session;
  },
  async signUp({ email, password, full_name, role }) {
    const sb = getSupabase();
    if (!sb) throw new Error("Supabase não configurado");
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { full_name, role } },
    });
    if (error) throw new Error(error.message);
    // The DB trigger auto-creates the profile row with role 'parent' default.
    // If user wants therapist, they (or admin) must update profiles.role after signup.
    const session = await supabaseAuth.getSession();
    if (session && role === "therapist") {
      // Best-effort attempt to flip role (will succeed only if an RLS policy allows).
      await sb.from("profiles").update({ role }).eq("id", session.user.id);
      session.user.role = role;
    }
    if (session) emitAuth(session);
    if (!session) {
      // Email confirmation required — return a synthetic "pending" session
      throw new Error(
        "Confirmação de e-mail necessária. Verifique sua caixa de entrada."
      );
    }
    void data;
    return session;
  },
  async signOut() {
    const sb = getSupabase();
    if (sb) await sb.auth.signOut();
    emitAuth(null);
  },
    onAuthChange(cb) {
    const sb = getSupabase();
    if (!sb) return () => {};
    const { data } = sb.auth.onAuthStateChange(() => {
      setTimeout(async () => {
        const s = await supabaseAuth.getSession();
        cb(s);
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  },
};

export const auth: AuthApi = isSupabaseConfigured ? supabaseAuth : mockAuth;

// =============================================================================
// CHILDREN API
// =============================================================================

export interface ChildrenApi {
  listChildrenForTherapist(therapistId: string): Promise<Child[]>;
  getChildForParent(parentUserId: string): Promise<Child | null>;
  getChild(childId: string): Promise<Child | null>;
  createChild(input: CreateChildInput & { therapistId: string }): Promise<Child>;
  deleteChild(childId: string): Promise<void>;
  updateChild(childId: string, patch: Partial<Child>): Promise<void>;
}

const mockChildren: ChildrenApi = {
  async listChildrenForTherapist(therapistId) {
    seedDemoData();
    const children = readJSON<Child[]>(STORAGE_KEYS.mockChildren, []);
    return children
      .filter((c) => c.therapist_id === therapistId)
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  },
  async getChildForParent(parentUserId) {
    seedDemoData();
    const children = readJSON<Child[]>(STORAGE_KEYS.mockChildren, []);
    return children.find((c) => c.parent_user_id === parentUserId) || null;
  },
  async getChild(id) {
    seedDemoData();
    const children = readJSON<Child[]>(STORAGE_KEYS.mockChildren, []);
    return children.find((c) => c.id === id) || null;
  },
  async createChild(input) {
    seedDemoData();
    const children = readJSON<Child[]>(STORAGE_KEYS.mockChildren, []);
    const profiles = readJSON<Profile[]>(STORAGE_KEYS.mockProfiles, []);

    // Create (or find) the parent profile locally
    let parent = profiles.find(
      (p) => p.email.toLowerCase() === input.parent_email.toLowerCase()
    );
    if (!parent) {
      parent = {
        id: uuid(),
        full_name: "Responsável de " + input.name,
        email: input.parent_email,
        role: "parent",
        password: input.parent_password,
        created_at: nowISO(),
      };
      profiles.push(parent);
      writeJSON(STORAGE_KEYS.mockProfiles, profiles);
    } else {
      // update password (in case it changed)
      parent.password = input.parent_password;
      writeJSON(STORAGE_KEYS.mockProfiles, profiles);
    }

    const child: Child = {
      id: uuid(),
      name: input.name,
      start_date: input.start_date,
      planned_days: input.planned_days,
      therapist_id: input.therapistId,
      parent_user_id: parent.id,
      parent_email: input.parent_email,
      parent_password: input.parent_password,
      notes: input.notes || null,
      created_at: nowISO(),
    };
    children.push(child);
    writeJSON(STORAGE_KEYS.mockChildren, children);
    return child;
  },
  async deleteChild(id) {
    const children = readJSON<Child[]>(STORAGE_KEYS.mockChildren, []);
    writeJSON(
      STORAGE_KEYS.mockChildren,
      children.filter((c) => c.id !== id)
    );
    const records = readJSON<DiaperRecord[]>(STORAGE_KEYS.mockRecords, []);
    writeJSON(
      STORAGE_KEYS.mockRecords,
      records.filter((r) => r.child_id !== id)
    );
  },
  async updateChild(id, patch) {
    const children = readJSON<Child[]>(STORAGE_KEYS.mockChildren, []);
    const idx = children.findIndex((c) => c.id === id);
    if (idx >= 0) {
      children[idx] = { ...children[idx], ...patch };
      writeJSON(STORAGE_KEYS.mockChildren, children);
    }
  },
};

const supabaseChildren: ChildrenApi = {
  async listChildrenForTherapist(therapistId) {
    const sb = getSupabase();
    if (!sb) return [];
    const { data, error } = await sb
      .from("children")
      .select("*")
      .eq("therapist_id", therapistId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const children = (data || []) as Child[];
    const { data: parents } = await sb
      .from("profiles")
      .select("id, email")
      .in("id", children.map((c) => c.parent_user_id).filter(Boolean) as string[]);
    return children.map((c) => ({
      ...c,
      parent_email: parents?.find((p) => p.id === c.parent_user_id)?.email,
    }));
  },
  async getChildForParent(parentUserId) {
    const sb = getSupabase();
    if (!sb) return null;
    const { data, error } = await sb
      .from("children")
      .select("*")
      .eq("parent_user_id", parentUserId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as Child) || null;
  },
  async getChild(id) {
    const sb = getSupabase();
    if (!sb) return null;
    const { data, error } = await sb
      .from("children")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as Child) || null;
  },
  async createChild(input) {
    // In production we create the responsável's auth account via the
    // /api/admin/create-user endpoint (which uses the Supabase service_role
    // key server-side), then link the new auth user id to the child row.
    const sb = getSupabase();
    if (!sb) throw new Error("Supabase não configurado");
    const session = await supabaseAuth.getSession();
    if (!session) throw new Error("Sessão expirada");
    const insert: Record<string, unknown> = {
      name: input.name,
      start_date: input.start_date,
      planned_days: input.planned_days,
      therapist_id: input.therapistId,
      notes: input.notes || null,
    };

    // Try to attach parent_user_id if a profile already exists for that email.
    // If not, create a new auth account for the responsável via the server-side
    // endpoint (this also creates the profiles row via the DB trigger + upsert).
    const { data: existingParent } = await sb
      .from("profiles")
      .select("id")
      .eq("email", input.parent_email.toLowerCase())
      .maybeSingle();
    if (existingParent) {
      insert.parent_user_id = (existingParent as { id: string }).id;
    } else {
      // Create the responsável's auth account server-side.
      const resp = await fetch("/api/admin/create-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          email: input.parent_email,
          password: input.parent_password,
          full_name: `Responsável de ${input.name}`,
          role: "parent",
        }),
      });
      if (!resp.ok) {
        const j = await resp.json().catch(() => ({}));
        throw new Error(
          j.error || "Não foi possível criar a conta do responsável."
        );
      }
      const created = (await resp.json()) as { id: string };
      insert.parent_user_id = created.id;
    }

    const { data, error } = await sb.from("children").insert(insert).select().single();
    if (error) throw new Error(error.message);
    // E-mail e senha vão só para a tela do convite; a senha não é salva.
    return {
      ...(data as Child),
      parent_email: input.parent_email.toLowerCase(),
      parent_password: existingParent ? null : input.parent_password,
    };
  },
  async deleteChild(id) {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from("children").delete().eq("id", id);
    if (error) throw new Error(error.message);
  },
  async updateChild(id, patch) {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from("children").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
  },
};

export const childrenApi: ChildrenApi = isSupabaseConfigured
  ? supabaseChildren
  : mockChildren;

// =============================================================================
// RECORDS API
// =============================================================================

export interface RecordsApi {
  listRecords(childId: string): Promise<DiaperRecord[]>;
  addRecord(
    input: AddRecordInput,
    recordedBy: string,
    recordedByRole: Role
  ): Promise<DiaperRecord>;
  deleteRecord(recordId: string): Promise<void>;
}

const mockRecords: RecordsApi = {
  async listRecords(childId) {
    seedDemoData();
    const records = readJSON<DiaperRecord[]>(STORAGE_KEYS.mockRecords, []);
    return records
      .filter((r) => r.child_id === childId)
      .sort((a, b) =>
        (a.recorded_date + " " + a.recorded_time).localeCompare(
          b.recorded_date + " " + b.recorded_time
        )
      );
  },
  async addRecord(input, recordedBy, recordedByRole) {
    seedDemoData();
    const records = readJSON<DiaperRecord[]>(STORAGE_KEYS.mockRecords, []);
    const child = readJSON<Child[]>(STORAGE_KEYS.mockChildren, []).find(
      (c) => c.id === input.child_id
    );
    const day_number = child ? computeDayNumber(child) : 1;
    const rec: DiaperRecord = {
      id: uuid(),
      child_id: input.child_id,
      recorded_by: recordedBy,
      recorded_by_role: recordedByRole,
      day_number,
      recorded_date: input.recorded_date || todayISODate(),
      recorded_time: input.recorded_time || nowTime(),
      legend: input.legend,
      location: input.location,
      created_at: nowISO(),
    };
    records.push(rec);
    writeJSON(STORAGE_KEYS.mockRecords, records);
    return rec;
  },
  async deleteRecord(recordId) {
    const records = readJSON<DiaperRecord[]>(STORAGE_KEYS.mockRecords, []);
    writeJSON(
      STORAGE_KEYS.mockRecords,
      records.filter((r) => r.id !== recordId)
    );
  },
};

const supabaseRecords: RecordsApi = {
  async listRecords(childId) {
    const sb = getSupabase();
    if (!sb) return [];
    const { data, error } = await sb
      .from("diaper_records")
      .select("*")
      .eq("child_id", childId)
      .order("recorded_date", { ascending: true })
      .order("recorded_time", { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []) as DiaperRecord[];
  },
  async addRecord(input, recordedBy, recordedByRole) {
    const sb = getSupabase();
    if (!sb) throw new Error("Supabase não configurado");
    const child = await supabaseChildren.getChild(input.child_id);
    const day_number = child ? computeDayNumber(child) : 1;
    const insert = {
      child_id: input.child_id,
      recorded_by: recordedBy,
      recorded_by_role: recordedByRole,
      day_number,
      recorded_date: input.recorded_date || todayISODate(),
      recorded_time: input.recorded_time || nowTime(),
      legend: input.legend,
      location: input.location,
    };
    const { data, error } = await sb
      .from("diaper_records")
      .insert(insert)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as DiaperRecord;
  },
  async deleteRecord(recordId) {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from("diaper_records").delete().eq("id", recordId);
    if (error) throw new Error(error.message);
  },
};

export const recordsApi: RecordsApi = isSupabaseConfigured
  ? supabaseRecords
  : mockRecords;

// =============================================================================
// OFFLINE pending-records queue (mock only — Supabase handles its own retry)
// =============================================================================

export interface PendingRecord {
  tempId: string;
  input: AddRecordInput;
  recordedBy: string;
  recordedByRole: Role;
  queuedAt: string;
}

export function readPending(): PendingRecord[] {
  if (typeof window === "undefined") return [];
  return readJSON<PendingRecord[]>(STORAGE_KEYS.pendingRecords, []);
}

export function pushPending(p: PendingRecord) {
  if (typeof window === "undefined") return;
  const list = readPending();
  list.push(p);
  writeJSON(STORAGE_KEYS.pendingRecords, list);
}

export function removePending(tempId: string) {
  if (typeof window === "undefined") return;
  const list = readPending().filter((p) => p.tempId !== tempId);
  writeJSON(STORAGE_KEYS.pendingRecords, list);
}

export async function flushPending(): Promise<void> {
  if (typeof window === "undefined") return;
  const list = readPending();
  for (const p of list) {
    try {
      await recordsApi.addRecord(p.input, p.recordedBy, p.recordedByRole);
      removePending(p.tempId);
    } catch {
      // leave in queue
    }
  }
}

// =============================================================================
// SUPER ADMIN API
// -----------------------------------------------------------------------------
// Used by the Super Admin dashboard to oversee the whole clinic: list all
// staff/responsáveis/children/records, and create new clinic staff accounts.
// In Supabase mode these queries rely on RLS policies that grant full access
// to rows where current_user_role() = 'super_admin'. In mock mode they read
// directly from localStorage.
// =============================================================================

export interface StaffWithStats extends Profile {
  stats: {
    childrenCount: number;
    recordsCount: number;
    lastRecordAt: string | null; // ISO datetime or null
  };
}

export interface ResponsavelWithStats extends Profile {
  child?: Child | null;
  stats: {
    recordsCount: number;
    lastRecordAt: string | null;
  };
}

export interface ChildWithFullStats extends Child {
  therapist?: Profile | null;
  parent?: Profile | null;
  stats: {
    dayNumber: number;
    recordsToday: number;
    recordsTotal: number;
    lastRecordAt: string | null;
  };
}

export interface SuperAdminApi {
  listStaff(): Promise<StaffWithStats[]>;
  listResponsaveis(): Promise<ResponsavelWithStats[]>;
  listChildren(): Promise<ChildWithFullStats[]>;
  listAllRecords(): Promise<(DiaperRecord & { child_name?: string; recorded_by_name?: string })[]>;
  createStaffAccount(input: {
    full_name: string;
    email: string;
    password: string;
  }): Promise<Profile>;
}

const mockSuperAdmin: SuperAdminApi = {
  async listStaff() {
    seedDemoData();
    const profiles = readJSON<Profile[]>(STORAGE_KEYS.mockProfiles, []);
    const children = readJSON<Child[]>(STORAGE_KEYS.mockChildren, []);
    const records = readJSON<DiaperRecord[]>(STORAGE_KEYS.mockRecords, []);
    return profiles
      .filter((p) => p.role === "therapist")
      .map((p) => {
        const myChildren = children.filter((c) => c.therapist_id === p.id);
        const myChildrenIds = new Set(myChildren.map((c) => c.id));
        const myRecords = records.filter(
          (r) => myChildrenIds.has(r.child_id) && r.recorded_by === p.id
        );
        const lastRecordAt = myRecords.length
          ? myRecords
              .map((r) => `${r.recorded_date}T${r.recorded_time}`)
              .sort()
              .slice(-1)[0]
          : null;
        return {
          ...p,
          password: undefined,
          stats: {
            childrenCount: myChildren.length,
            recordsCount: myRecords.length,
            lastRecordAt,
          },
        };
      })
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  },
  async listResponsaveis() {
    seedDemoData();
    const profiles = readJSON<Profile[]>(STORAGE_KEYS.mockProfiles, []);
    const children = readJSON<Child[]>(STORAGE_KEYS.mockChildren, []);
    const records = readJSON<DiaperRecord[]>(STORAGE_KEYS.mockRecords, []);
    return profiles
      .filter((p) => p.role === "parent")
      .map((p) => {
        const child = children.find((c) => c.parent_user_id === p.id) || null;
        const myRecords = child
          ? records.filter((r) => r.child_id === child.id && r.recorded_by === p.id)
          : [];
        const lastRecordAt = myRecords.length
          ? myRecords
              .map((r) => `${r.recorded_date}T${r.recorded_time}`)
              .sort()
              .slice(-1)[0]
          : null;
        return {
          ...p,
          password: undefined,
          child,
          stats: {
            recordsCount: myRecords.length,
            lastRecordAt,
          },
        };
      })
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  },
  async listChildren() {
    seedDemoData();
    const profiles = readJSON<Profile[]>(STORAGE_KEYS.mockProfiles, []);
    const children = readJSON<Child[]>(STORAGE_KEYS.mockChildren, []);
    const records = readJSON<DiaperRecord[]>(STORAGE_KEYS.mockRecords, []);
    const today = todayISODate();
    return children
      .map((c) => {
        const therapist = profiles.find((p) => p.id === c.therapist_id) || null;
        const parent = profiles.find((p) => p.id === c.parent_user_id) || null;
        const childRecords = records.filter((r) => r.child_id === c.id);
        const todayRecords = childRecords.filter(
          (r) => r.recorded_date === today
        );
        const lastRecordAt = childRecords.length
          ? childRecords
              .map((r) => `${r.recorded_date}T${r.recorded_time}`)
              .sort()
              .slice(-1)[0]
          : null;
        return {
          ...c,
          therapist: therapist ? { ...therapist, password: undefined } : null,
          parent: parent ? { ...parent, password: undefined } : null,
          stats: {
            dayNumber: computeDayNumber(c),
            recordsToday: todayRecords.length,
            recordsTotal: childRecords.length,
            lastRecordAt,
          },
        };
      })
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  },
  async listAllRecords() {
    seedDemoData();
    const records = readJSON<DiaperRecord[]>(STORAGE_KEYS.mockRecords, []);
    const children = readJSON<Child[]>(STORAGE_KEYS.mockChildren, []);
    const profiles = readJSON<Profile[]>(STORAGE_KEYS.mockProfiles, []);
    return records
      .map((r) => {
        const child = children.find((c) => c.id === r.child_id);
        const recorder = profiles.find((p) => p.id === r.recorded_by);
        return {
          ...r,
          child_name: child?.name,
          recorded_by_name: recorder?.full_name,
        };
      })
      .sort((a, b) =>
        (b.recorded_date + " " + b.recorded_time).localeCompare(
          a.recorded_date + " " + a.recorded_time
        )
      );
  },
  async createStaffAccount({ full_name, email, password }) {
    seedDemoData();
    const profiles = readJSON<Profile[]>(STORAGE_KEYS.mockProfiles, []);
    if (
      profiles.some(
        (p) => p.email.toLowerCase() === email.trim().toLowerCase()
      )
    ) {
      throw new Error("Já existe uma conta com este e-mail.");
    }
    const p: Profile = {
      id: uuid(),
      full_name,
      email: email.trim(),
      role: "therapist",
      password,
      created_at: nowISO(),
    };
    profiles.push(p);
    writeJSON(STORAGE_KEYS.mockProfiles, profiles);
    return { ...p, password: undefined };
  },
};

const supabaseSuperAdmin: SuperAdminApi = {
  async listStaff() {
    const sb = getSupabase();
    if (!sb) return [];
    // RLS returns all rows for super_admin; we still need to compute stats
    // from children + diaper_records.
    const { data: profiles, error } = await sb
      .from("profiles")
      .select("*")
      .eq("role", "therapist")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    if (!profiles || profiles.length === 0) return [];
    const therapistIds = (profiles as Profile[]).map((p) => p.id);
    const { data: children } = await sb
      .from("children")
      .select("id, therapist_id")
      .in("therapist_id", therapistIds);
    const { data: records } = await sb
      .from("diaper_records")
      .select("id, child_id, recorded_by, recorded_date, recorded_time")
      .in(
        "child_id",
        (children || []).map((c: { id: string }) => c.id)
      );
    const childrenByTherapist = new Map<string, string[]>();
    (children || []).forEach((c: { id: string; therapist_id: string }) => {
      const list = childrenByTherapist.get(c.therapist_id) || [];
      list.push(c.id);
      childrenByTherapist.set(c.therapist_id, list);
    });
    return (profiles as Profile[]).map((p) => {
      const myChildrenIds = new Set(childrenByTherapist.get(p.id) || []);
      const myRecords = (records || []).filter(
        (r: { child_id: string; recorded_by: string }) =>
          myChildrenIds.has(r.child_id) && r.recorded_by === p.id
      ) as Array<{
        recorded_date: string;
        recorded_time: string;
      }>;
      const lastRecordAt = myRecords.length
        ? myRecords
            .map((r) => `${r.recorded_date}T${r.recorded_time}`)
            .sort()
            .slice(-1)[0]
        : null;
      return {
        ...p,
        password: undefined,
        stats: {
          childrenCount: myChildrenIds.size,
          recordsCount: myRecords.length,
          lastRecordAt,
        },
      };
    });
  },
  async listResponsaveis() {
    const sb = getSupabase();
    if (!sb) return [];
    const { data: profiles, error } = await sb
      .from("profiles")
      .select("*")
      .eq("role", "parent")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    if (!profiles || profiles.length === 0) return [];
    const parentIds = (profiles as Profile[]).map((p) => p.id);
    const { data: children } = await sb
      .from("children")
      .select("*")
      .in("parent_user_id", parentIds);
    const { data: records } = await sb
      .from("diaper_records")
      .select("id, child_id, recorded_by, recorded_date, recorded_time")
      .in(
        "child_id",
        (children || []).map((c: { id: string }) => c.id)
      );
    return (profiles as Profile[]).map((p) => {
      const child = (children || []).find(
        (c: { parent_user_id: string }) => c.parent_user_id === p.id
      ) as Child | undefined;
      const myRecords = child
        ? (records || []).filter(
            (r: { child_id: string; recorded_by: string }) =>
              r.child_id === child.id && r.recorded_by === p.id
          ) as Array<{ recorded_date: string; recorded_time: string }>
        : [];
      const lastRecordAt = myRecords.length
        ? myRecords
            .map((r) => `${r.recorded_date}T${r.recorded_time}`)
            .sort()
            .slice(-1)[0]
        : null;
      return {
        ...p,
        password: undefined,
        child: child || null,
        stats: {
          recordsCount: myRecords.length,
          lastRecordAt,
        },
      };
    });
  },
  async listChildren() {
    const sb = getSupabase();
    if (!sb) return [];
    const { data: children, error } = await sb
      .from("children")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    if (!children || children.length === 0) return [];
    const therapistIds = Array.from(
      new Set(
        (children as Child[])
          .map((c) => c.therapist_id)
          .filter(Boolean) as string[]
      )
    );
    const parentIds = Array.from(
      new Set(
        (children as Child[])
          .map((c) => c.parent_user_id)
          .filter(Boolean) as string[]
      )
    );
    const { data: therapists } = await sb
      .from("profiles")
      .select("*")
      .in("id", therapistIds);
    const { data: parents } = await sb
      .from("profiles")
      .select("*")
      .in("id", parentIds);
    const { data: records } = await sb
      .from("diaper_records")
      .select("id, child_id, recorded_date, recorded_time")
      .in(
        "child_id",
        (children as Child[]).map((c) => c.id)
      );
    const today = todayISODate();
    return (children as Child[]).map((c) => {
      const therapist = (therapists || []).find(
        (p: { id: string }) => p.id === c.therapist_id
      ) as Profile | undefined;
      const parent = (parents || []).find(
        (p: { id: string }) => p.id === c.parent_user_id
      ) as Profile | undefined;
      const childRecords = (records || []).filter(
        (r: { child_id: string }) => r.child_id === c.id
      ) as Array<{ recorded_date: string; recorded_time: string }>;
      const todayRecords = childRecords.filter(
        (r) => r.recorded_date === today
      );
      const lastRecordAt = childRecords.length
        ? childRecords
            .map((r) => `${r.recorded_date}T${r.recorded_time}`)
            .sort()
            .slice(-1)[0]
        : null;
      return {
        ...c,
        therapist: therapist ? { ...therapist, password: undefined } : null,
        parent: parent ? { ...parent, password: undefined } : null,
        stats: {
          dayNumber: computeDayNumber(c),
          recordsToday: todayRecords.length,
          recordsTotal: childRecords.length,
          lastRecordAt,
        },
      };
    });
  },
  async listAllRecords() {
    const sb = getSupabase();
    if (!sb) return [];
    const { data, error } = await sb
      .from("diaper_records")
      .select(
        "*, child:children(name), recorder:profiles!diaper_records_recorded_by_fkey(full_name)"
      )
      .order("recorded_date", { ascending: false })
      .order("recorded_time", { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map((r: Record<string, unknown>) => {
      const rec = r as unknown as DiaperRecord & {
        child?: { name?: string } | { name?: string }[];
        recorder?: { full_name?: string } | { full_name?: string }[];
      };
      const childName = Array.isArray(rec.child)
        ? rec.child[0]?.name
        : rec.child?.name;
      const recorderName = Array.isArray(rec.recorder)
        ? rec.recorder[0]?.full_name
        : rec.recorder?.full_name;
      // Strip nested objects before returning
      const { child: _c, recorder: _r, ...flat } = rec;
      void _c;
      void _r;
      return {
        ...flat,
        child_name: childName,
        recorded_by_name: recorderName,
      };
    });
  },
  async createStaffAccount({ full_name, email, password }) {
    // In production, creating a new auth account requires the Supabase admin
    // API (service_role key) — which must never live in the browser. We call
    // our own /api/admin/create-user endpoint, which validates the caller's
    // JWT and uses the service_role server-side.
    const session = await supabaseAuth.getSession();
    if (!session) throw new Error("Sessão expirada. Faça login novamente.");
    const resp = await fetch("/api/admin/create-user", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        full_name,
        email,
        password,
        role: "therapist",
      }),
    });
    if (!resp.ok) {
      const j = await resp.json().catch(() => ({}));
      throw new Error(j.error || "Erro ao criar funcionário.");
    }
    const created = (await resp.json()) as Profile;
    return created;
  },
};

export const superAdminApi: SuperAdminApi = isSupabaseConfigured
  ? supabaseSuperAdmin
  : mockSuperAdmin;

// Re-export labels for UI convenience
export { LEGEND_LABELS };

// Re-export commonly used helpers
export { todayISODate, nowTime };
