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

  const role = (id: string) =>
    admin.from("profiles").select("role").eq("id", id).maybeSingle();
  // somente o administrador pode excluir funcionários
  if ((await role(auth.user.id)).data?.role !== "super_admin")
    return bad("Sem permissão.", 403);

  const { staffId } = await req.json().catch(() => ({}));
  if (!staffId || staffId === auth.user.id) return bad("Funcionário inválido.", 400);
  if ((await role(staffId)).data?.role !== "therapist")
    return bad("Esta conta não é de um funcionário da clínica.", 403);

  // as crianças dele passam para o administrador, para não ficarem sem vínculo
  const moved = await admin.from("children").update({ therapist_id: auth.user.id }).eq("therapist_id", staffId);
  if (moved.error) return bad(moved.error.message, 500);
  const { error } = await admin.auth.admin.deleteUser(staffId);
  if (error) return bad(`Erro ao excluir o acesso: ${error.message}`, 500);
  await admin.from("profiles").delete().eq("id", staffId);
  return NextResponse.json({ ok: true });
}
