"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Loader2,
  LogOut,
  Plus,
  Users,
  Baby,
  UserCheck,
  ClipboardList,
  Shield,
  Mail,
  Calendar,
  Clock,
  Activity,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/lib/auth-context";
import {
  superAdminApi,
  auth,
  type StaffWithStats,
  type ResponsavelWithStats,
  type ChildWithFullStats,
} from "@/lib/db";
import type { DiaperRecord } from "@/lib/types";
import { LEGEND_LABELS, ORIGIN_LABELS } from "@/lib/config";
import { LegendBadge } from "@/components/LegendBadge";

type RecordWithMeta = DiaperRecord & {
  child_name?: string;
  recorded_by_name?: string;
};

export interface SuperAdminDashboardProps {
  // When a child row is clicked, the parent (AppShell) opens the existing
  // ChildDetail view in read-only mode (no "Registrar troca" button).
  onOpenChild?: (childId: string) => void;
}

export function SuperAdminDashboard({ onOpenChild }: SuperAdminDashboardProps) {
  const { session, signOut } = useAuth();
  const [loading, setLoading] = useState(true);
  const [staff, setStaff] = useState<StaffWithStats[]>([]);
  const [responsaveis, setResponsaveis] = useState<ResponsavelWithStats[]>([]);
  const [children, setChildren] = useState<ChildWithFullStats[]>([]);
  const [records, setRecords] = useState<RecordWithMeta[]>([]);
  // Origin filter for the Registros timeline (all | parent | therapist).
  const [originFilter, setOriginFilter] = useState<"all" | "parent" | "therapist">("all");

  const loadAll = useCallback(async () => {
    try {
      const [s, r, c, recs] = await Promise.all([
        superAdminApi.listStaff(),
        superAdminApi.listResponsaveis(),
        superAdminApi.listChildren(),
        superAdminApi.listAllRecords(),
      ]);
      setStaff(s);
      setResponsaveis(r);
      setChildren(c);
      setRecords(recs);
    } catch (err) {
      console.error("[SuperAdmin] loadAll error:", err);
      toast.error("Erro ao carregar dados do painel.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // ---------- Aggregated metrics for the overview cards ----------
  const todayISODate = new Date().toISOString().slice(0, 10);
  const recordsToday = useMemo(
    () => records.filter((r) => r.recorded_date === todayISODate).length,
    [records, todayISODate]
  );
  const activeChildren = useMemo(
    () => children.filter((c) => c.stats.dayNumber <= c.planned_days).length,
    [children]
  );
  const activeResponsaveis = useMemo(() => {
    const threeDaysAgo = Date.now() - 3 * 24 * 60 * 60 * 1000;
    return responsaveis.filter(
      (r) => r.stats.lastRecordAt && new Date(r.stats.lastRecordAt).getTime() >= threeDaysAgo
    ).length;
  }, [responsaveis]);

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#FBF3E9]">
        <Loader2 className="size-8 animate-spin text-[#F08916]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#FBF3E9]">
      <div className="mx-auto max-w-6xl px-4 py-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-[#856F85] shadow-sm">
              <Shield className="size-5 text-white" />
            </div>
            <div>
              <h1 className="font-heading text-xl font-bold text-foreground">
                Painel do Administrador
              </h1>
              <p className="text-sm text-muted-foreground">
                {session?.user.full_name} • Visão geral da clínica
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void signOut()}
            className="h-10 rounded-xl border-[#DDE1E6]"
          >
            <LogOut className="size-4" /> Sair
          </Button>
        </header>

        {/* Overview cards */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-3 pb-4">
          <MetricCard
            icon={<Baby className="size-5" />}
            label="Crianças cadastradas"
            value={children.length}
            hint={`${activeChildren} em levantamento ativo`}
          />
          <MetricCard
            icon={<UserCheck className="size-5" />}
            label="Responsáveis ativos"
            value={activeResponsaveis}
            hint={`${responsaveis.length - activeResponsaveis} inativos nos últimos 3 dias`}
          />
          <MetricCard
            icon={<Users className="size-5" />}
            label="Funcionários da clínica"
            value={staff.length}
            hint="TOs, assistentes e estagiários"
          />
          <MetricCard
            icon={<ClipboardList className="size-5" />}
            label="Registros hoje"
            value={recordsToday}
            hint={`${records.length} registros no total`}
          />
        </section>

        {/* Tabs */}
        <Tabs defaultValue="staff" className="w-full">
          <TabsList className="w-full justify-start bg-white border border-[#DDE1E6] p-1 rounded-xl overflow-x-auto no-scrollbar">
            <TabsTrigger value="staff" className="rounded-lg">
              Funcionários
            </TabsTrigger>
            <TabsTrigger value="responsaveis" className="rounded-lg">
              Responsáveis
            </TabsTrigger>
            <TabsTrigger value="criancas" className="rounded-lg">
              Crianças
            </TabsTrigger>
            <TabsTrigger value="registros" className="rounded-lg">
              Registros
            </TabsTrigger>
          </TabsList>

          <TabsContent value="staff" className="mt-4">
            <StaffTab staff={staff} onCreated={loadAll} />
          </TabsContent>

          <TabsContent value="responsaveis" className="mt-4">
            <ResponsaveisTab responsaveis={responsaveis} />
          </TabsContent>

          <TabsContent value="criancas" className="mt-4">
            <CriançasTab childrenList={children} onOpenChild={onOpenChild} />
          </TabsContent>

          <TabsContent value="registros" className="mt-4">
            <RegistrosTab
              records={records}
              originFilter={originFilter}
              onOriginFilterChange={setOriginFilter}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// ============== Sub-components ==============

function MetricCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <Card className="rounded-2xl border-[#DDE1E6] bg-white shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {label}
            </p>
            <p className="mt-1 font-heading text-2xl font-bold text-foreground">
              {value}
            </p>
            {hint && (
              <p className="mt-0.5 text-[11px] text-muted-foreground leading-tight">
                {hint}
              </p>
            )}
          </div>
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#F08916]/10 text-[#F08916]">
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- Staff tab (with create dialog) ----------

function StaffTab({
  staff,
  onCreated,
}: {
  staff: StaffWithStats[];
  onCreated: () => Promise<void> | void;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<StaffWithStats | null>(null);
  const [removing, setRemoving] = useState(false);

  async function removeStaff() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      const token = (await auth.getSession())?.access_token;
      const resp = await fetch("/api/admin/delete-staff", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ staffId: removeTarget.id }),
      });
      const j = await resp.json();
      if (!resp.ok) throw new Error(j.error);
      toast.success("Funcionário excluído.");
      setRemoveTarget(null);
      await onCreated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir.");
    } finally {
      setRemoving(false);
    }
  }
  const [form, setForm] = useState({ full_name: "", email: "", password: "" });

  const submit = async () => {
    if (!form.full_name.trim() || !form.email.trim() || form.password.length < 6) {
      toast.error("Preencha nome, e-mail e senha (mínimo 6 caracteres).");
      return;
    }
    setSubmitting(true);
    try {
      await superAdminApi.createStaffAccount({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      toast.success("Funcionário cadastrado com sucesso!");
      setForm({ full_name: "", email: "", password: "" });
      setDialogOpen(false);
      await onCreated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao cadastrar funcionário.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="rounded-2xl border-[#DDE1E6] bg-white shadow-sm overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-[#DDE1E6]">
        <CardTitle className="text-base">Funcionários da clínica</CardTitle>
        <Button
          onClick={() => setDialogOpen(true)}
          className="h-9 rounded-xl bg-[#F08916] hover:bg-[#D2740C] text-white"
        >
          <Plus className="size-4" /> Cadastrar funcionário
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        {staff.length === 0 ? (
          <EmptyState
            icon={<Users className="size-8 text-muted-foreground/60" />}
            title="Nenhum funcionário cadastrado"
            hint='Clique em "Cadastrar funcionário" para começar.'
          />
        ) : (
          <div className="max-h-[60vh] overflow-auto no-scrollbar">
            <Table>
              <TableHeader className="sticky top-0 bg-white z-10">
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead className="text-center">Crianças</TableHead>
                  <TableHead className="text-center">Registros</TableHead>
                  <TableHead>Último registro</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.full_name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="size-3.5" /> {s.email}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">{s.stats.childrenCount}</TableCell>
                    <TableCell className="text-center">{s.stats.recordsCount}</TableCell>
                    <TableCell>
                      {s.stats.lastRecordAt
                        ? formatDateTime(s.stats.lastRecordAt)
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        onClick={() => setRemoveTarget(s)}
                      >
                        Excluir
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <Dialog open={!!removeTarget} onOpenChange={(o) => !o && !removing && setRemoveTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Excluir {removeTarget?.full_name}?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            O acesso desta pessoa será removido. As crianças e os registros continuam na clínica, e as crianças dela passam para o administrador. Não dá para desfazer.
          </p>
          <DialogFooter>
            <Button variant="outline" disabled={removing} onClick={() => setRemoveTarget(null)}>Cancelar</Button>
            <Button variant="destructive" disabled={removing} onClick={() => void removeStaff()}>
              {removing ? "Excluindo..." : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl text-[#D2740C]">
              Cadastrar funcionário da clínica
            </DialogTitle>
            <DialogDescription>
              O funcionário poderá cadastrar crianças, gerar convites para os responsáveis
              e registrar as trocas no painel da clínica.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="staff-name">Nome completo *</Label>
              <Input
                id="staff-name"
                value={form.full_name}
                onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                placeholder="Ex: Dra. Ana TO, Aux. Carla, Est. João"
                className="h-11 rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="staff-email">E-mail *</Label>
              <Input
                id="staff-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="funcionario@clinica.com"
                className="h-11 rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="staff-password">Senha (mín. 6 caracteres) *</Label>
              <Input
                id="staff-password"
                type="text"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="Mínimo 6 caracteres"
                className="h-11 rounded-lg"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)} className="rounded-xl">
              Cancelar
            </Button>
            <Button
              onClick={submit}
              disabled={submitting}
              className="rounded-xl bg-[#F08916] hover:bg-[#D2740C] text-white"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Salvando...
                </>
              ) : (
                <>
                  <Plus className="size-4" /> Cadastrar
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

// ---------- Responsáveis tab (with adherence indicator) ----------

function ResponsaveisTab({ responsaveis }: { responsaveis: ResponsavelWithStats[] }) {
  return (
    <Card className="rounded-2xl border-[#DDE1E6] bg-white shadow-sm overflow-hidden">
      <CardHeader className="border-b border-[#DDE1E6]">
        <CardTitle className="text-base">Responsáveis vinculados a crianças</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {responsaveis.length === 0 ? (
          <EmptyState
            icon={<UserCheck className="size-8 text-muted-foreground/60" />}
            title="Nenhum responsável cadastrado"
            hint="Os responsáveis são criados quando uma criança é cadastrada por um funcionário da clínica."
          />
        ) : (
          <div className="max-h-[60vh] overflow-auto no-scrollbar">
            <Table>
              <TableHeader className="sticky top-0 bg-white z-10">
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Criança</TableHead>
                  <TableHead className="text-center">Registros</TableHead>
                  <TableHead>Último registro</TableHead>
                  <TableHead>Adesão</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {responsaveis.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.full_name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="size-3.5" /> {r.email}
                      </span>
                    </TableCell>
                    <TableCell>{r.child?.name || <span className="text-muted-foreground">— sem vínculo —</span>}</TableCell>
                    <TableCell className="text-center">{r.stats.recordsCount}</TableCell>
                    <TableCell>
                      {r.stats.lastRecordAt
                        ? formatDateTime(r.stats.lastRecordAt)
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <AdherenceBadge lastRecordAt={r.stats.lastRecordAt} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AdherenceBadge({ lastRecordAt }: { lastRecordAt: string | null }) {
  if (!lastRecordAt) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#E07A5F]/15 px-2 py-0.5 text-xs font-medium text-[#C0573A]">
        <Activity className="size-3" /> Sem registros
      </span>
    );
  }
  const diffMs = Date.now() - new Date(lastRecordAt).getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#52B788]/15 px-2 py-0.5 text-xs font-medium text-[#3F9E76]">
        <Activity className="size-3" /> Ativo hoje
      </span>
    );
  }
  if (days <= 3) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#F8BD40]/20 px-2 py-0.5 text-xs font-medium text-[#B17A0C]">
        <Activity className="size-3" /> Há {days}d
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#E07A5F]/15 px-2 py-0.5 text-xs font-medium text-[#C0573A]">
      <Activity className="size-3" /> Há {days}d
    </span>
  );
}

// ---------- Crianças tab ----------

function CriançasTab({
  childrenList,
  onOpenChild,
}: {
  childrenList: ChildWithFullStats[];
  onOpenChild?: (childId: string) => void;
}) {
  return (
    <Card className="rounded-2xl border-[#DDE1E6] bg-white shadow-sm overflow-hidden">
      <CardHeader className="border-b border-[#DDE1E6]">
        <CardTitle className="text-base">Crianças em acompanhamento</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {childrenList.length === 0 ? (
          <EmptyState
            icon={<Baby className="size-8 text-muted-foreground/60" />}
            title="Nenhuma criança cadastrada"
            hint="Quando um funcionário da clínica cadastra uma criança, ela aparece aqui."
          />
        ) : (
          <div className="max-h-[60vh] overflow-auto no-scrollbar">
            <Table>
              <TableHeader className="sticky top-0 bg-white z-10">
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Início</TableHead>
                  <TableHead>Progresso</TableHead>
                  <TableHead>Funcionário</TableHead>
                  <TableHead>Responsável</TableHead>
                  <TableHead className="text-center">Hoje</TableHead>
                  <TableHead className="text-center">Total</TableHead>
                  <TableHead>Último</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {childrenList.map((c) => (
                  <TableRow
                    key={c.id}
                    className={onOpenChild ? "cursor-pointer hover:bg-[#F08916]/5" : ""}
                    onClick={() => onOpenChild?.(c.id)}
                  >
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3.5" /> {formatDate(c.start_date)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1 text-foreground">
                        <Clock className="size-3.5 text-[#F08916]" />
                        Dia {c.stats.dayNumber}/{c.planned_days}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {c.therapist?.full_name || "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {c.parent?.full_name || "—"}
                    </TableCell>
                    <TableCell className="text-center font-semibold">
                      {c.stats.recordsToday}
                    </TableCell>
                    <TableCell className="text-center">{c.stats.recordsTotal}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {c.stats.lastRecordAt
                        ? formatDateTime(c.stats.lastRecordAt)
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------- Registros tab (timeline of all records, filterable by origin) ----------

function RegistrosTab({
  records,
  originFilter,
  onOriginFilterChange,
}: {
  records: RecordWithMeta[];
  originFilter: "all" | "parent" | "therapist";
  onOriginFilterChange: (f: "all" | "parent" | "therapist") => void;
}) {
  const filtered = useMemo(
    () =>
      records.filter((r) => {
        if (originFilter === "all") return true;
        return r.location === (originFilter === "parent" ? "Casa" : "Clínica");
      }),
    [records, originFilter]
  );

  return (
    <Card className="rounded-2xl border-[#DDE1E6] bg-white shadow-sm overflow-hidden">
      <CardHeader className="border-b border-[#DDE1E6] flex flex-row items-center justify-between gap-2 flex-wrap">
        <CardTitle className="text-base">
          Registros recentes
          <span className="ml-2 text-sm text-muted-foreground font-normal">
            ({filtered.length} {filtered.length === 1 ? "registro" : "registros"})
          </span>
        </CardTitle>
        <div className="inline-flex rounded-xl border border-[#DDE1E6] bg-[#FBF3E9] p-1">
          {(["all", "parent", "therapist"] as const).map((f) => (
            <button
              key={f}
              onClick={() => onOriginFilterChange(f)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                originFilter === f
                  ? "bg-[#F08916] text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {f === "all" ? "Todos" : f === "parent" ? "🏠 Casa" : "🏥 Clínica"}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="size-8 text-muted-foreground/60" />}
            title="Nenhum registro"
            hint="Os registros aparecerão aqui assim que os responsáveis ou a clínica começarem a lançar."
          />
        ) : (
          <div className="max-h-[60vh] overflow-auto no-scrollbar">
            <Table>
              <TableHeader className="sticky top-0 bg-white z-10">
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Hora</TableHead>
                  <TableHead>Criança</TableHead>
                  <TableHead>Legenda</TableHead>
                  <TableHead>Local</TableHead>
                  <TableHead>Quem registrou</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.slice(0, 200).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-muted-foreground whitespace-nowrap">
                      {formatDate(r.recorded_date)}
                    </TableCell>
                    <TableCell className="font-mono whitespace-nowrap">
                      {r.recorded_time.slice(0, 5)}
                    </TableCell>
                    <TableCell className="font-medium">{r.child_name || "—"}</TableCell>
                    <TableCell>
                      <LegendBadge code={r.legend} size="sm" />
                      <span className="ml-1 text-xs text-muted-foreground">
                        {LEGEND_LABELS[r.legend]}
                      </span>
                    </TableCell>
                    <TableCell>{r.location}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {r.recorded_by_name || "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function EmptyState({
  icon,
  title,
  hint,
}: {
  icon: React.ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <div className="px-5 py-12 text-center">
      <div className="mx-auto mb-2 flex size-10 items-center justify-center">
        {icon}
      </div>
      <p className="font-semibold text-foreground">{title}</p>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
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

function formatDateTime(iso: string): string {
  // Accepts "YYYY-MM-DDTHH:mm:ss" or similar
  try {
    const [date, time = ""] = iso.split("T");
    const [y, m, d] = date.split("-");
    const hhmm = time.slice(0, 5);
    if (!y || !m || !d) return iso;
    return `${d}/${m}/${y} ${hhmm}`;
  } catch {
    return iso;
  }
}

// Suppress unused import warning
void motion;
void X;
