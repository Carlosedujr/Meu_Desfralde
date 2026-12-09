// =============================================================================
// Meu Desfralde — Admin-only endpoint to create auth accounts server-side.
// -----------------------------------------------------------------------------
// This route uses the Supabase service_role key (server-only, NEVER exposed to
// the browser) to create a new auth.users + profiles row in one shot.
//
// Who can call it:
//   - Authenticated super_admin  → can create "therapist" (clinic staff) accounts.
//   - Authenticated super_admin or therapist → can create "parent" (responsável)
//     accounts, linked to a child.
//
// The client side calls this via the fetch wrapper in src/lib/db.ts
// (supabaseSuperAdmin.createStaffAccount and supabaseChildren.createChild).
//
// Required env vars (set on Vercel Project Settings → Environment Variables):
//   - NEXT_PUBLIC_SUPABASE_URL
//   - NEXT_PUBLIC_SUPABASE_ANON_KEY
//   - SUPABASE_SERVICE_ROLE_KEY   (server-only — DO NOT prefix with NEXT_PUBLIC_)
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;

type Role = "therapist" | "parent" | "super_admin";

interface CreateAccountBody {
  email: string;
  password: string;
  full_name: string;
  role: Role;
}

function bad(msg: string, status = 400) {
  return NextResponse.json({ error: msg }, { status });
}

async function getUserRole(
  admin: ReturnType<typeof createClient>,
  userId: string
): Promise<Role | null> {
  const { data, error } = await admin
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return data.role as Role;
}

export async function POST(req: NextRequest) {
  // ---------- 0. Validate env ----------
  if (!SUPABASE_URL || !SERVICE_ROLE) {
    return bad(
      "Servidor não configurado. Faltam NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY.",
      500
    );
  }

  // ---------- 1. Parse + validate body ----------
  let body: CreateAccountBody;
  try {
    body = (await req.json()) as CreateAccountBody;
  } catch {
    return bad("Corpo da requisição inválido (esperado JSON).");
  }
  const email = (body.email || "").trim().toLowerCase();
  const password = body.password || "";
  const full_name = (body.full_name || "").trim();
  const role: Role = body.role;
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return bad("E-mail inválido.");
  }
  if (password.length < 6) {
    return bad("Senha deve ter no mínimo 6 caracteres.");
  }
  if (!full_name) {
    return bad("Nome é obrigatório.");
  }
  if (role !== "therapist" && role !== "parent") {
    return bad("Papel inválido. Este endpoint só cria 'therapist' ou 'parent'.");
  }

  // ---------- 2. Authenticate caller with the ANON client ----------
  // We need to verify the caller's JWT so we know WHO is making the request,
  // then check (via the admin client) that they are allowed to do so.
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!anonKey) {
    return bad("Servidor sem NEXT_PUBLIC_SUPABASE_ANON_KEY.", 500);
  }
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return bad("Não autorizado: token ausente.", 401);
  }
  const userClient = createClient(SUPABASE_URL, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser(token);
  if (userErr || !userData?.user) {
    return bad("Não autorizado: token inválido.", 401);
  }
  const callerId = userData.user.id;

  // ---------- 3. Admin client (service_role) ----------
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // ---------- 4. Check caller's role + permission ----------
  let callerRole: Role | null;
  try {
    callerRole = await getUserRole(admin, callerId);
  } catch (e) {
    return bad(`Erro ao ler seu perfil: ${(e as Error).message}`, 500);
  }
  if (!callerRole) {
    return bad("Não autorizado: perfil não encontrado.", 403);
  }
  // super_admin can create both therapist and parent.
  // therapist can only create parent (linked to a child they registered).
  if (callerRole === "therapist" && role !== "parent") {
    return bad(
      "Funcionários da clínica só podem criar contas de responsável.",
      403
    );
  }
  if (callerRole === "parent") {
    return bad("Responsáveis não podem criar contas.", 403);
  }

  // ---------- 5. Create auth.users + profiles atomically ----------
  // Supabase admin.createUser triggers our handle_new_user() function, which
  // inserts a row in profiles with role='parent' by default. We then UPDATE
  // that row to set the correct role + full_name. If the role we want IS the
  // default 'parent', we still want to enforce full_name.
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // skip email confirmation
    user_metadata: { full_name, role },
  });
  if (createErr) {
    const msg = createErr.message.toLowerCase();
    if (msg.includes("already") || msg.includes("exists")) {
      return bad("Já existe uma conta com este e-mail.", 409);
    }
    return bad(`Erro ao criar usuário: ${createErr.message}`, 500);
  }
  const newUserId = created.user.id;

  // Upsert profile row with the desired role + name. (The trigger may have
  // already inserted one; onConflict do update ensures we end up with the
  // correct role even if the user_metadata role was not respected.)
  const { error: upsertErr } = await admin
    .from("profiles")
    .upsert(
      { id: newUserId, full_name, email, role },
      { onConflict: "id" }
    );
  if (upsertErr) {
    // Best effort: we already created the auth.users row. Roll back is
    // not possible without admin delete. Surface the error.
    return bad(
      `Conta criada, mas falhou ao atualizar perfil: ${upsertErr.message}. Peça ao admin para corrigir manualmente no SQL Editor.`,
      500
    );
  }

  return NextResponse.json({
    id: newUserId,
    email,
    full_name,
    role,
  });
}

// Health-check helper (handy for debugging from the browser devtools)
export async function GET() {
  return NextResponse.json({
    ok: true,
    configured: Boolean(SUPABASE_URL && SERVICE_ROLE),
  });
}
