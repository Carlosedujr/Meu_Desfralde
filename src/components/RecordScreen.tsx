"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Bell,
  Clock,
  Home,
  Stethoscope,
  BookOpen,
  Star,
  Droplets,
  Baby,
  Trash2,
  Loader2,
  LogOut,
  WifiOff,
  Info,
  RotateCcw,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  childrenApi,
  computeDayNumber,
  recordsApi,
  readPending,
  pushPending,
  flushPending,
} from "@/lib/db";
import type { Child, DiaperRecord } from "@/lib/types";
import {
  LEGEND_LABELS,
  STORAGE_KEYS,
  type Location,
  type RecordOrigin,
} from "@/lib/config";
import type { LegendCode } from "@/lib/config";
import { InstructionsModal } from "@/components/InstructionsModal";
import { LegendBadge, OriginIcon } from "@/components/LegendBadge";
import {
  usePersistentCountdown,
  formatMs,
  TIMER_KEYS,
} from "@/hooks/use-persistent-countdown";
import { ChangePasswordButton } from "@/components/ChangePasswordButton";
import { useAuth } from "@/lib/auth-context";

function vibrate(ms: number | number[] = 200) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      /* ignore */
    }
  }
}

const BIG_BUTTONS: Array<{
  code: LegendCode;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  color: string;
}> = [
  { code: "S", label: "SECA", Icon: Star, color: "#52B788" },
  { code: "X", label: "COM XIXI", Icon: Droplets, color: "#F8BD40" },
  { code: "F", label: "COM FEZES", Icon: Baby, color: "#F08916" },
];

interface RecordScreenProps {
  // When provided (therapist flow), opens the record screen for that specific child.
  // When undefined (parent flow), loads the child linked to the current parent account.
  childId?: string;
  // Optional back button — for the therapist flow. When undefined, shows Sign out instead.
  onBack?: () => void;
}

export function RecordScreen({ childId, onBack }: RecordScreenProps) {
  const { session, signOut } = useAuth();
  const [child, setChild] = useState<Child | null>(null);
  const [records, setRecords] = useState<DiaperRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [location, setLocation] = useState<Location>("Casa");
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [showInstructions, setShowInstructions] = useState(false);
  const [lastRecorded, setLastRecorded] = useState<DiaperRecord | null>(null);

  // 15-min reminder + 5-min vaso timer
  const reminder = usePersistentCountdown(TIMER_KEYS.reminder15);
  const vaso = usePersistentCountdown(TIMER_KEYS.vaso);

  // origin = role of the person currently using the screen
  const origin: RecordOrigin =
    session?.user.role === "therapist" ? "therapist" : "parent";

  const loadChild = useCallback(async () => {
    if (!session) return;
    try {
      let c: Child | null = null;
      if (childId) {
        c = await childrenApi.getChild(childId);
      } else {
        c = await childrenApi.getChildForParent(session.user.id);
      }
      setChild(c);
      if (c) {
        const recs = await recordsApi.listRecords(c.id);
        setRecords(recs);
      }
    } catch {
      toast.error("Não foi possível carregar os dados.");
    } finally {
      setLoading(false);
    }
  }, [session, childId]);

  useEffect(() => {
    void loadChild();
  }, [loadChild]);

  // Restore location preference
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem(STORAGE_KEYS.locationPref);
    if (saved === "Casa" || saved === "Clínica") setLocation(saved as Location);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEYS.locationPref, location);
  }, [location]);

  // Online/offline detection
  useEffect(() => {
    if (typeof window === "undefined") return;
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    setOnline(window.navigator.onLine);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // When back online, flush pending queue
  useEffect(() => {
    if (!online) return;
    let mounted = true;
    (async () => {
      const pending = readPending();
      if (pending.length === 0) return;
      await flushPending();
      if (mounted && child) {
        const recs = await recordsApi.listRecords(child.id);
        setRecords(recs);
        toast.success("Conexão restabelecida. Registros sincronizados.");
      }
    })();
    return () => {
      mounted = false;
    };
  }, [online, child]);

  const dayNumber = useMemo(
    () => (child ? computeDayNumber(child) : 1),
    [child]
  );

  const todayDateStr = new Date().toISOString().slice(0, 10);
  const todays = useMemo(
    () => records.filter((r) => r.recorded_date === todayDateStr),
    [records, todayDateStr]
  );

  const lastRecordTimeStr = useMemo(() => {
    if (todays.length === 0) return null;
    return todays[todays.length - 1]?.recorded_time || null;
  }, [todays]);

  const handleRecord = useCallback(
    async (code: LegendCode) => {
      if (!child || !session) return;
      const input = {
        child_id: child.id,
        legend: code,
        location,
      };
      // If offline, queue locally
      if (!online) {
        const tempId =
          Date.now().toString(36) + Math.random().toString(36).slice(2);
        pushPending({
          tempId,
          input,
          recordedBy: session.user.id,
          recordedByRole: origin,
          queuedAt: new Date().toISOString(),
        });
        // optimistic UI
        const optimistic: DiaperRecord = {
          id: tempId,
          child_id: child.id,
          recorded_by: session.user.id,
          recorded_by_role: origin,
          day_number: dayNumber,
          recorded_date: todayDateStr,
          recorded_time: new Date().toTimeString().slice(0, 8),
          legend: code,
          location,
          created_at: new Date().toISOString(),
        };
        setRecords((prev) => [...prev, optimistic]);
        setLastRecorded(optimistic);
        vibrate(120);
        toast.success("Sem conexão — salvo no celular.", {
          description: "Será enviado quando voltar a conexão.",
        });
        return;
      }
      try {
        const rec = await recordsApi.addRecord(
          input,
          session.user.id,
          origin
        );
        setRecords((prev) => [...prev, rec]);
        setLastRecorded(rec);
        vibrate(120);
        toast.success("Registrado! ✓", {
          description: `${formatTime(rec.recorded_time)} — ${LEGEND_LABELS[code]} • ${location}`,
          action: {
            label: "Desfazer",
            onClick: async () => {
              try {
                await recordsApi.deleteRecord(rec.id);
                setRecords((prev) => prev.filter((r) => r.id !== rec.id));
                toast.success("Registro removido.");
              } catch {
                toast.error("Não foi possível desfazer.");
              }
            },
          },
          duration: 10000,
        });
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao registrar troca."
        );
      }
    },
    [child, session, location, online, dayNumber, todayDateStr, origin]
  );

  const handleDelete = useCallback(async (id: string) => {
    try {
      await recordsApi.deleteRecord(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
      toast.success("Registro apagado.");
    } catch {
      toast.error("Não foi possível apagar.");
    }
  }, []);

  const startReminder = useCallback(() => {
    reminder.start(15);
    toast.success("Lembrete de 15 minutos iniciado.");
  }, [reminder]);

  const startVaso = useCallback(() => {
    vaso.start(5);
    toast.success("Timer Vaso (5 min) iniciado.");
  }, [vaso]);

  // Toast when reminder or vaso expires
  useEffect(() => {
    const handler = setInterval(() => {
      if (typeof window === "undefined") return;
      const rEnd = window.localStorage.getItem(TIMER_KEYS.reminder15);
      const vEnd = window.localStorage.getItem(TIMER_KEYS.vaso);
      const now = Date.now();
      if (rEnd && Number(rEnd) <= now) {
        window.localStorage.removeItem(TIMER_KEYS.reminder15);
        vibrate([200, 100, 200]);
        toast.info("Hora de verificar a fralda!", {
          description: "Lembrete de 15 min. Verifique e registre.",
        });
      }
      if (vEnd && Number(vEnd) <= now) {
        window.localStorage.removeItem(TIMER_KEYS.vaso);
        vibrate([200, 100, 200, 100, 200]);
        toast.info("Timer do vaso acabou (5 min).", {
          description: "Se não fez, retire e tente novamente em 10 min.",
        });
      }
    }, 1000);
    return () => clearInterval(handler);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#FBF3E9]">
        <Loader2 className="size-8 animate-spin text-[#F08916]" />
      </div>
    );
  }

  if (!child) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#FBF3E9] px-5 text-center">
        <div className="max-w-md space-y-3">
          <Info className="mx-auto size-10 text-[#F08916]" />
          <h2 className="font-heading text-xl text-foreground">
            Nenhuma criança vinculada a esta conta.
          </h2>
          <p className="text-sm text-muted-foreground">
            Aguarde a clínica cadastrar sua criança e vinculá-la a este e-mail.
            Se já cadastrou, faça logout e entre novamente.
          </p>
          <Button variant="outline" onClick={() => void signOut()}>
            <LogOut className="size-4" /> Sair
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#FBF3E9]">
      <div className="mx-auto max-w-md">
        {/* Header */}
        <header className="px-4 pt-6 pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {onBack ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onBack}
                  aria-label="Voltar"
                  className="size-9 p-0"
                >
                  <ArrowLeft className="size-4" />
                </Button>
              ) : null}
              <div className="flex size-9 items-center justify-center rounded-xl bg-[#F08916]/10 shrink-0">
                <Baby className="size-5 text-[#F08916]" />
              </div>
              <div className="min-w-0">
                <h1 className="font-heading text-lg font-bold text-foreground leading-tight truncate">
                  {child.name}
                </h1>
                <p className="text-xs text-muted-foreground truncate">
                  {origin === "therapist"
                    ? `Registro pela clínica • ${session?.user.full_name}`
                    : session?.user.full_name}
                </p>
              </div>
            </div>
            {session?.user.role === "parent" && <ChangePasswordButton />}
            {!onBack ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void signOut()}
                aria-label="Sair"
                className="h-9 px-2"
              >
                <LogOut className="size-4" />
              </Button>
            ) : null}
          </div>

          <div className="mt-3 flex items-center justify-between rounded-xl bg-white border border-[#DDE1E6] px-3 py-2.5 shadow-sm">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Dia {dayNumber} de {child.planned_days}
              </p>
              <p className="text-sm font-semibold text-foreground">
                Levantamento de Trocas
              </p>
            </div>
            {!online && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F8BD40]/15 px-2 py-1 text-xs font-medium text-[#B17A0C]">
                <WifiOff className="size-3.5" />
                Sem conexão — salvando no celular
              </span>
            )}
          </div>

          {/* Location toggle: Casa / Clínica */}
          <div className="mt-3 flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#DDE1E6] bg-white p-1 shadow-sm w-full">
              <button
                onClick={() => setLocation("Casa")}
                aria-pressed={location === "Casa"}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium transition ${
                  location === "Casa"
                    ? "bg-[#F08916] text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Home className="size-4" /> Casa
              </button>
              <button
                onClick={() => setLocation("Clínica")}
                aria-pressed={location === "Clínica"}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium transition ${
                  location === "Clínica"
                    ? "bg-[#F08916] text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Stethoscope className="size-4" /> Clínica
              </button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowInstructions(true)}
              className="h-10 rounded-xl border-[#F08916]/40 text-[#D2740C] hover:bg-[#F08916]/10"
            >
              <BookOpen className="size-4" /> Instruções
            </Button>
          </div>

          {/* Timers */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <TimerCard
              title="Lembrete 15 min"
              endLabel="Verificar fralda"
              remaining={reminder.remainingMs}
              isRunning={reminder.isRunning}
              onStart={startReminder}
              onCancel={reminder.cancel}
              icon={<Bell className="size-4" />}
            />
            <TimerCard
              title="Timer Vaso 5 min"
              endLabel="Sentada no vaso"
              remaining={vaso.remainingMs}
              isRunning={vaso.isRunning}
              onStart={startVaso}
              onCancel={vaso.cancel}
              icon={<Clock className="size-4" />}
            />
          </div>
        </header>

        {/* Quick record area */}
        <section className="px-4">
          <Card className="rounded-2xl border-[#DDE1E6] shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-center font-heading text-base text-foreground">
                Como está a fralda / ida ao vaso agora?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3">
                {BIG_BUTTONS.map((b) => (
                  <motion.button
                    key={b.code}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => void handleRecord(b.code)}
                    disabled={loading}
                    className="flex min-h-[80px] w-full items-center justify-between rounded-2xl px-5 py-4 text-left shadow-sm transition active:shadow-md focus-visible:outline-none focus-visible:ring-4"
                    style={{
                      backgroundColor: b.color + "1A",
                      border: `2px solid ${b.color}55`,
                    }}
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className="flex size-12 items-center justify-center rounded-full"
                        style={{ backgroundColor: b.color }}
                      >
                        <b.Icon className="size-6 text-white" />
                      </span>
                      <span>
                        <span
                          className="block text-lg font-bold"
                          style={{ color: b.color }}
                        >
                          [{b.code}] {b.label}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          Toque para registrar
                        </span>
                      </span>
                    </span>
                    <CheckCircle2
                      className="size-5 opacity-40"
                      style={{ color: b.color }}
                    />
                  </motion.button>
                ))}
              </div>
              <Button
                variant="ghost"
                onClick={() => void handleRecord("X+F")}
                className="min-h-[48px] w-full rounded-xl border border-dashed border-[#F08916]/40 bg-[#F08916]/5 text-[#D2740C] hover:bg-[#F08916]/10"
              >
                <Baby className="size-4" /> [X + F] Xixi e Fezes juntos
              </Button>
            </CardContent>
          </Card>
        </section>

        {/* Today's records list */}
        <section className="px-4 mt-4 pb-8">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold text-foreground">
              Registros de hoje
            </h2>
            <span className="text-xs text-muted-foreground">
              {todays.length} {todays.length === 1 ? "registro" : "registros"}
              {lastRecordTimeStr ? ` • último ${formatTime(lastRecordTimeStr)}` : ""}
            </span>
          </div>
          <Card className="rounded-2xl border-[#DDE1E6] shadow-sm">
            <CardContent className="p-0">
              {todays.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <Baby className="mx-auto size-8 text-muted-foreground/60" />
                  <p className="mt-2 text-sm text-muted-foreground">
                    Nenhum registro hoje ainda. Toque em um botão acima.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#DDE1E6] max-h-96 overflow-y-auto no-scrollbar">
                  {[...todays]
                    .sort((a, b) =>
                      a.recorded_time < b.recorded_time ? 1 : -1
                    )
                    .map((r) => (
                      <li
                        key={r.id}
                        className="flex items-center justify-between px-4 py-3"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-sm text-foreground shrink-0">
                            {formatTime(r.recorded_time)}
                          </span>
                          <LegendBadge code={r.legend} size="sm" />
                          <OriginIcon
                            origin={r.recorded_by_role || origin}
                            className="shrink-0"
                          />
                          <span className="text-xs text-muted-foreground truncate">
                            • {r.location}
                          </span>
                        </div>
                        <button
                          aria-label="Apagar registro"
                          onClick={() => void handleDelete(r.id)}
                          className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </li>
                    ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Legend */}
        <section className="px-4 pb-12">
          <div className="rounded-xl border border-[#DDE1E6] bg-white p-3 shadow-sm">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Legenda
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              <LegendRow code="S" />
              <LegendRow code="X" />
              <LegendRow code="F" />
              <LegendRow code="X+F" />
            </div>
            <div className="mt-3 pt-3 border-t border-[#DDE1E6] flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <OriginIcon origin="parent" /> Responsável
              </span>
              <span className="inline-flex items-center gap-1.5">
                <OriginIcon origin="therapist" /> Clínica
              </span>
            </div>
          </div>
        </section>
      </div>

      <InstructionsModal open={showInstructions} onOpenChange={setShowInstructions} />

      {lastRecorded && (
        <span className="sr-only">Último: {lastRecorded.legend}</span>
      )}
    </div>
  );
}

// ---------- helpers ----------

function formatTime(t: string): string {
  // "08:15:30" -> "08:15"
  const parts = t.split(":");
  if (parts.length < 2) return t;
  return `${parts[0]}:${parts[1]}`;
}

function LegendRow({ code }: { code: LegendCode }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <LegendBadge code={code} size="sm" showLabel />
      <span className="text-foreground">
        [{code}] {LEGEND_LABELS[code]}
      </span>
    </span>
  );
}

interface TimerCardProps {
  title: string;
  endLabel: string;
  remaining: number;
  isRunning: boolean;
  onStart: () => void;
  onCancel: () => void;
  icon: React.ReactNode;
}

function TimerCard({
  title,
  endLabel,
  remaining,
  isRunning,
  onStart,
  onCancel,
  icon,
}: TimerCardProps) {
  return (
    <div
      className={`rounded-xl border p-3 shadow-sm ${
        isRunning
          ? "border-[#F08916] bg-[#F08916]/5"
          : "border-[#DDE1E6] bg-white"
      }`}
    >
      <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        {icon}
        {title}
      </div>
      <div className="my-1 font-mono text-2xl font-bold text-foreground tabular-nums">
        {isRunning ? formatMs(remaining) : "00:00"}
      </div>
      <p className="text-[10px] text-muted-foreground leading-tight">{endLabel}</p>
      <div className="mt-2 flex gap-1.5">
        {!isRunning ? (
          <Button
            type="button"
            size="sm"
            onClick={onStart}
            className="h-8 flex-1 rounded-lg bg-[#F08916] hover:bg-[#D2740C] text-xs"
          >
            Iniciar
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onCancel}
            className="h-8 flex-1 rounded-lg text-xs"
          >
            <RotateCcw className="size-3.5" /> Cancelar
          </Button>
        )}
      </div>
    </div>
  );
}
