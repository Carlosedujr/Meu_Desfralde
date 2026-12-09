import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomInt } from "crypto";

export const runtime = "nodejs";

const bad = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return bad("Servidor não configurado.", 500);
  const admin = createClient(url, key, { auth: { persistSession: false } });

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: auth } = await admin.auth.getUser(token);
  if (!token || !auth?.user) return bad("Sessão expirada. Entre novamente.", 401);

  const profile = (id: string) =>
    admin.from("profiles").select("role, email").eq("id", id).maybeSingle();
  const { data: caller } = await profile(auth.user.id);
  if (caller?.role !== "therapist" && caller?.role !== "super_admin")
    return bad("Sem permissão.", 403);

  const { childId } = await req.json().catch(() => ({}));
  const { data: child } = await admin
    .from("children").select("parent_user_id").eq("id", childId).maybeSingle();
  if (!child?.parent_user_id) return bad("Criança sem responsável vinculado.", 404);
  // só contas de responsável podem ter a senha trocada por aqui
  const { data: parent } = await profile(child.parent_user_id);
  if (parent?.role !== "parent") return bad("Esta conta não é de um responsável.", 403);

  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const password = Array.from({ length: 10 }, () => chars[randomInt(chars.length)]).join("");
  const { data, error } = await admin.auth.admin.updateUserById(child.parent_user_id, { password });
  if (error) return bad(error.message, 500);
  return NextResponse.json({ email: data.user.email, password });
}
