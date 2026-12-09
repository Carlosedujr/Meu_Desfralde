import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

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
    admin.from("profiles").select("role").eq("id", id).maybeSingle();
  const { data: caller } = await profile(auth.user.id);
  if (caller?.role !== "therapist" && caller?.role !== "super_admin")
    return bad("Sem permissão.", 403);

  const { childId } = await req.json().catch(() => ({}));
  const { data: child, error: childError } = await admin
    .from("children").select("parent_user_id").eq("id", childId).maybeSingle();
  if (childError || !child) return bad("Criança não encontrada.", 404);

  // O acesso é excluído primeiro: se falhar, nada se perde e dá para tentar de novo.
  const parentId = child.parent_user_id;
  if (parentId) {
    const { data: parent } = await profile(parentId);
    const { count, error } = await admin
      .from("children").select("id", { count: "exact", head: true })
      .eq("parent_user_id", parentId).neq("id", childId);
    if (error) return bad(error.message, 500);
    // mantém o acesso se for conta da equipe ou se houver irmão cadastrado
    if (parent?.role === "parent" && count === 0) {
      const { error: userError } = await admin.auth.admin.deleteUser(parentId);
      if (userError) return bad(`Erro ao excluir o acesso: ${userError.message}`, 500);
      await admin.from("profiles").delete().eq("id", parentId);
    }
  }

  const records = await admin.from("diaper_records").delete().eq("child_id", childId);
  if (records.error) return bad(records.error.message, 500);
  const removed = await admin.from("children").delete().eq("id", childId);
  if (removed.error) return bad(removed.error.message, 500);
  return NextResponse.json({ ok: true });
}
