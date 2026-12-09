"use client";

import { auth } from "@/lib/db";
import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Loader2,
  LogOut,
  Plus,
  Baby,
  Calendar,
  Clock,
  ListChecks,
  Copy,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth-context";
import { childrenApi, recordsApi, computeDayNumber } from "@/lib/db";
import type { Child } from "@/lib/types";
import { MEU_DESFRALDE_URL } from "@/lib/config";

interface NewChildForm {
  name: string;
  start_date: string;
  planned_days: number;
  notes: string;
  parent_email: string;
  parent_password: string;
}

function defaultForm(): NewChildForm {
  return {
    name: "",
    start_date: new Date().toISOString().slice(0, 10),
    planned_days: 10,
    notes: "",
    parent_email: "",
    parent_password: "",
  };
}

interface ChildCardStats {
  todayCount: number;
  lastTime: string | null;
  dayNumber: number;
}

interface ChildWithStats extends Child {
  stats: ChildCardStats;
}

export interface TherapistDashboardProps {
  onOpenChild: (childId: string) => void;
  // Open the record screen for a specific child — lets the clinic register a
  // verification directly from the dashboard (recorded_by_role = 'therapist').
  onRecordChild: (childId: string) => void;
}

export function TherapistDashboard({
  onOpenChild,
  onRecordChild,
}: TherapistDashboardProps) {
  const { session, signOut } = useAuth();
  const [loading, setLoading] = useState(true);
  const [children, setChildren] = useState<ChildWithStats[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<NewChildForm>(defaultForm());
  const [submitting, setSubmitting] = useState(false);
  const [lastCreated, setLastCreated] = useState<Child | null>(null);

  const loadChildren = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      const list = await childrenApi.listChildrenForTherapist(session.user.id);
      // Load today's stats for each child
      const today = new Date().toISOString().slice(0, 10);
      const enriched: ChildWithStats[] = await Promise.all(
        list.map(async (c) => {
          const recs = await recordsApi.listRecords(c.id);
          const todays = recs.filter((r) => r.recorded_date === today);
          const lastTime =
            recs.length > 0 ? recs[recs.length - 1].recorded_time : null;
          return {
            ...c,
            stats: {
              todayCount: todays.length,
              lastTime,
              dayNumber: computeDayNumber(c),
            },
          };
        })
      );
      setChildren(enriched);
    } catch (err) {
      toast.error("Não foi possível carregar as crianças.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void loadChildren();
  }, [loadChildren]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!session) return;
      if (!form.name.trim() || !form.start_date || !form.parent_email || !form.parent_password) {
        toast.error("Preencha os campos obrigatórios (nome, data, e-mail e senha do responsável).");
        return;
      }
      if (form.planned_days < 5 || form.planned_days > 10) {
        toast.error("Período deve ser entre 5 e 10 dias.");
        return;
      }
      setSubmitting(true);
      try {
        const c = await childrenApi.createChild({
          name: form.name.trim(),
          start_date: form.start_date,
          planned_days: form.planned_days,
          notes: form.notes.trim() || undefined,
          parent_email: form.parent_email.trim(),
          parent_password: form.parent_password,
          therapistId: session.user.id,
        });
        setLastCreated(c);
        await loadChildren();
        toast.success(`${c.name} cadastrada(o) com sucesso!`);
        setForm(defaultForm());
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao cadastrar criança."
        );
      } finally {
        setSubmitting(false);
      }
    },
    [form, session, loadChildren]
  );

  const [resetChild, setResetChild] = useState<Child | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<Child | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const token = (await auth.getSession())?.access_token;
      const resp = await fetch("/api/admin/delete-child", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ childId: deleteTarget.id }),
      });
      const j = await resp.json();
      if (!resp.ok) throw new Error(j.error);
      toast.success("Criança excluída.");
      setDeleteTarget(null);
      await loadChildren();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir.");
    } finally {
      setDeleting(false);
    }
  };

  const handleResetPassword = async () => {
    const c = resetChild;
    if (!c) return;
    if (newPassword.length < 6) {
      toast.error("A senha deve ter no mínimo 6 caracteres.");
      return;
    }
    try {
      const token = (await auth.getSession())?.access_token;
      const resp = await fetch("/api/admin/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ childId: c.id, password: newPassword }),
      });
      const j = await resp.json();
      if (!resp.ok) throw new Error(j.error);
      setResetChild(null);
      setLastCreated({ ...c, parent_email: j.email, parent_password: j.password });
      setDialogOpen(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao gerar senha.");
    }
  };

  const handleCopyInvite = useCallback(async (c: Child) => {
    const message = `Olá! Seja bem-vindo(a) ao Meu Desfralde 🌿\nAcesse pelo link: ${MEU_DESFRALDE_URL}\nE-mail: ${c.parent_email}\nSenha: ${c.parent_password || "a que a clínica já informou"}\n— Salve o site na tela inicial do celular para usar todos os dias.`;
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Convite copiado!", {
        description: "Cole no WhatsApp para enviar ao responsável.",
      });
    } catch {
      // Fallback for browsers without clipboard permissions
      const ta = document.createElement("textarea");
      ta.value = message;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        toast.success("Convite copiado!");
      } catch {
        toast.error("Não foi possível copiar. Selecione e copie manualmente.");
      }
      document.body.removeChild(ta);
    }
  }, []);

  return (
    <div className="min-h-screen w-full bg-[#FBF3E9]">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-[#F08916] shadow-sm">
              <Sparkles className="size-5 text-white" />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-bold text-foreground">
                Painel da Clínica
              </h1>
              <p className="text-sm text-muted-foreground">
                {session?.user.full_name} • Clínica
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => {
                setLastCreated(null);
                setForm(defaultForm());
                setDialogOpen(true);
              }}
              className="h-11 rounded-xl bg-[#F08916] hover:bg-[#D2740C] text-white shadow-sm"
            >
              <Plus className="size-4" /> Cadastrar Nova Criança
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void signOut()}
              aria-label="Sair"
              className="h-11 px-3"
            >
              <LogOut className="size-4" /> Sair
            </Button>
          </div>
        </header>

        {loading ? (
          <div className="grid place-items-center py-20">
            <Loader2 className="size-8 animate-spin text-[#F08916]" />
          </div>
        ) : children.length === 0 ? (
          <Card className="rounded-2xl border-dashed border-[#F08916]/40 bg-white">
            <CardContent className="py-12 text-center">
              <Baby className="mx-auto size-10 text-[#F08916]" />
              <h2 className="font-heading mt-3 text-lg font-semibold text-foreground">
                Nenhuma criança cadastrada ainda
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Clique em &quot;Cadastrar Nova Criança&quot; para começar um levantamento.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {children.map((c, idx) => (
              <motion.button
                key={c.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
                onClick={() => onOpenChild(c.id)}
                className="text-left"
              >
                <Card className="h-full rounded-2xl border-[#DDE1E6] bg-white shadow-sm hover:shadow-md hover:border-[#F08916]/50 transition cursor-pointer">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex size-10 items-center justify-center rounded-xl bg-[#F08916]/10">
                          <Baby className="size-5 text-[#F08916]" />
                        </div>
                        <div>
                          <CardTitle className="text-base text-foreground">
                            {c.name}
                          </CardTitle>
                          <CardDescription className="text-xs">
                            Início: {formatDate(c.start_date)}
                          </CardDescription>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Calendar className="size-3.5" /> Dia
                      </span>
                      <span className="font-medium text-foreground">
                        Dia {c.stats.dayNumber} de {c.planned_days}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <ListChecks className="size-3.5" /> Hoje
                      </span>
                      <span className="font-medium text-foreground">
                        {c.stats.todayCount}{" "}
                        {c.stats.todayCount === 1 ? "registro" : "registros"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Clock className="size-3.5" /> Último
                      </span>
                      <span className="font-medium text-foreground">
                        {c.stats.lastTime ? formatTime(c.stats.lastTime) : "—"}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-[#DDE1E6] flex flex-wrap gap-2">
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          setNewPassword("");
                          setResetChild(c);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            e.stopPropagation();
                            setNewPassword("");
                          setResetChild(c);
                          }
                        }}
                        className="order-last w-full cursor-pointer rounded-lg border border-[#DDE1E6] px-3 py-2 text-center text-xs font-semibold text-muted-foreground hover:bg-[#F08916]/10"
                      >
                        Gerar nova senha
                      </span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(c);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            e.stopPropagation();
                            setDeleteTarget(c);
                          }
                        }}
                        className="order-last w-full cursor-pointer rounded-lg border border-red-200 px-3 py-2 text-center text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        Excluir criança
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRecordChild(c.id);
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#F08916] px-3 py-2 text-xs font-semibold text-white hover:bg-[#D2740C] transition"
                      >
                        <Plus className="size-3.5" /> Registrar troca
                      </button>
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleCopyInvite(c);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#F08916]/40 bg-[#F08916]/5 px-3 py-2 text-xs font-semibold text-[#D2740C] hover:bg-[#F08916]/10 transition cursor-pointer"
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            e.stopPropagation();
                            void handleCopyInvite(c);
                          }
                        }}
                      >
                        <Copy className="size-3.5" /> Convite
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </motion.button>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!resetChild} onOpenChange={(o) => !o && setResetChild(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova senha: {resetChild?.name}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Digite a nova senha do responsável (mínimo 6 caracteres). A senha atual deixará de funcionar.
          </p>
          <Input
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="off"
            placeholder="Nova senha"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetChild(null)}>Cancelar</Button>
            <Button onClick={() => void handleResetPassword()} className="bg-[#F08916] text-white hover:bg-[#D2740C]">
              Salvar senha
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && !deleting && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir {deleteTarget?.name}?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            A criança, todos os registros e o acesso do responsável serão apagados. Não dá para desfazer.
          </p>
          <DialogFooter>
            <Button variant="outline" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="destructive" disabled={deleting} onClick={() => void handleDelete()}>
              {deleting ? "Excluindo..." : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New child dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(o) => {
          setDialogOpen(o);
          if (!o) setLastCreated(null);
        }}
      >
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto no-scrollbar">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl text-[#D2740C]">
              {lastCreated ? "Convite pronto" : "Cadastrar Nova Criança"}
            </DialogTitle>
            <DialogDescription>
              {lastCreated
                ? `Compartilhe o convite abaixo com o responsável via WhatsApp.`
                : `Preencha os dados da criança e do responsável para liberar o acesso.`}
            </DialogDescription>
          </DialogHeader>

          {lastCreated ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#F0F4F8] p-3 text-sm">
                <p className="font-semibold text-foreground">
                  {lastCreated.name}
                </p>
                <p className="mt-1 text-muted-foreground">
                  E-mail do responsável: {" "}
                  <span className="font-mono text-foreground">
                    {lastCreated.parent_email}
                  </span>
                </p>
                <p className="text-muted-foreground">
                  Senha:{" "}
                  <span className="font-mono text-foreground">
                    {lastCreated.parent_password || "a que a clínica já informou"}
                  </span>
                </p>
              </div>
              <pre className="whitespace-pre-wrap rounded-xl border border-[#DDE1E6] bg-[#FBF3E9] p-3 text-sm text-foreground">
{`Olá! Seja bem-vindo(a) ao Meu Desfralde 🌿
Acesse pelo link: ${MEU_DESFRALDE_URL}
E-mail: ${lastCreated.parent_email}
Senha: ${lastCreated.parent_password || "a que a clínica já informou"}
— Salve o site na tela inicial do celular para usar todos os dias.`}
              </pre>
              <div className="flex gap-2">
                <Button
                  onClick={() => void handleCopyInvite(lastCreated)}
                  className="flex-1 bg-[#F08916] hover:bg-[#D2740C] text-white"
                >
                  <Copy className="size-4" /> Copiar convite para WhatsApp
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setDialogOpen(false);
                    setLastCreated(null);
                  }}
                  className="flex-1"
                >
                  Fechar
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="child-name">Nome da criança *</Label>
                <Input
                  id="child-name"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  required
                  className="h-11 rounded-lg"
                  placeholder="Ex.: Sofia"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="start-date">Data de início *</Label>
                  <Input
                    id="start-date"
                    type="date"
                    value={form.start_date}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, start_date: e.target.value }))
                    }
                    required
                    className="h-11 rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Período (dias) *</Label>
                  <Select
                    value={String(form.planned_days)}
                    onValueChange={(v) =>
                      setForm((f) => ({ ...f, planned_days: Number(v) }))
                    }
                  >
                    <SelectTrigger className="h-11 rounded-lg w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[5, 6, 7, 8, 9, 10].map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {n} dias
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="notes">Observações</Label>
                <Textarea
                  id="notes"
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  className="min-h-[80px] rounded-lg"
                  placeholder="Histórico, queixas, observações do responsável..."
                />
              </div>
              <div className="rounded-xl border border-dashed border-[#F08916]/40 bg-[#F08916]/5 p-3 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#D2740C]">
                  Conta do responsável
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="parent-email">E-mail do responsável *</Label>
                  <Input
                    id="parent-email"
                    type="email"
                    value={form.parent_email}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, parent_email: e.target.value }))
                    }
                    required
                    className="h-11 rounded-lg"
                    placeholder="responsavel@email.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="parent-password">Senha do responsável *</Label>
                  <Input
                    id="parent-password"
                    value={form.parent_password}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, parent_password: e.target.value }))
                    }
                    required
                    minLength={6}
                    className="h-11 rounded-lg"
                    placeholder="Mínimo 6 caracteres"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setDialogOpen(false)}
                  disabled={submitting}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-[#F08916] hover:bg-[#D2740C] text-white"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Salvando...
                    </>
                  ) : (
                    "Cadastrar"
                  )}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------- helpers ----------

function formatDate(iso: string): string {
  try {
    const [y, m, d] = iso.split("-");
    if (!y || !m || !d) return iso;
    return `${d}/${m}/${y}`;
  } catch {
    return iso;
  }
}

function formatTime(t: string): string {
  const parts = t.split(":");
  if (parts.length < 2) return t;
  return `${parts[0]}:${parts[1]}`;
}
