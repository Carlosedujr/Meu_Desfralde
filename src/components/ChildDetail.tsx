"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Baby,
  Loader2,
  Printer,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { childrenApi, computeDayNumber, recordsApi } from "@/lib/db";
import type { Child, DiaperRecord } from "@/lib/types";
import { LEGEND_COLORS, LEGEND_LABELS } from "@/lib/config";
import { LegendBadge, LegendSwatch, OriginIcon } from "@/components/LegendBadge";
import { Plus } from "lucide-react";

export interface ChildDetailProps {
  childId: string;
  onBack: () => void;
  // Open the record screen for this child (clinic registering a verification).
  onRecord?: (childId: string) => void;
}

const HOURS_BUCKETS = [
  { label: "0–6h", start: 0, end: 6 },
  { label: "6–9h", start: 6, end: 9 },
  { label: "9–12h", start: 9, end: 12 },
  { label: "12–15h", start: 12, end: 15 },
  { label: "15–18h", start: 15, end: 18 },
  { label: "18–21h", start: 18, end: 21 },
  { label: "21–24h", start: 21, end: 24 },
];

function hourToBucket(h: number) {
  const b = HOURS_BUCKETS.find((x) => h >= x.start && h < x.end);
  return b || HOURS_BUCKETS[HOURS_BUCKETS.length - 1];
}

export function ChildDetail({ childId, onBack, onRecord }: ChildDetailProps) {
  const [child, setChild] = useState<Child | null>(null);
  const [records, setRecords] = useState<DiaperRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const c = await childrenApi.getChild(childId);
      if (!c) {
        toast.error("Criança não encontrada.");
        onBack();
        return;
      }
      setChild(c);
      const recs = await recordsApi.listRecords(c.id);
      setRecords(recs);
    } catch (err) {
      toast.error("Erro ao carregar criança.");
    } finally {
      setLoading(false);
    }
  }, [childId, onBack]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalDays = child?.planned_days ?? 10;

  // ---------- Folha de Registro (matrix) ----------
  // For each day 1..N, group records by hour bucket; show legend badges per bucket
  const matrix = useMemo(() => {
    if (!child) return [];
    const rows: Array<{
      day: number;
      cells: Record<string, DiaperRecord[]>;
    }> = [];
    for (let d = 1; d <= totalDays; d++) {
      const dayRecs = records.filter((r) => r.day_number === d);
      const cells: Record<string, DiaperRecord[]> = {};
      for (const b of HOURS_BUCKETS) cells[b.label] = [];
      for (const r of dayRecs) {
        const h = Number(r.recorded_time.slice(0, 2));
        const b = hourToBucket(h);
        cells[b.label].push(r);
      }
      rows.push({ day: d, cells });
    }
    return rows;
  }, [records, child, totalDays]);

  // ---------- Quadro Resumo ----------
  // Per day + per-origin totals (Responsável vs Clínica) so the clinic can compare
  // adesão da família versus registros da clínica.
  const summaryRows = useMemo(() => {
    if (!child) return { rows: [], totals: { S: 0, X: 0, F: 0, XF: 0, total: 0 } };
    const rows = [];
    const totals = { S: 0, X: 0, F: 0, XF: 0, total: 0 };
    for (let d = 1; d <= totalDays; d++) {
      const dayRecs = records.filter((r) => r.day_number === d);
      const s = dayRecs.filter((r) => r.legend === "S").length;
      const x = dayRecs.filter((r) => r.legend === "X").length;
      const f = dayRecs.filter((r) => r.legend === "F").length;
      const xf = dayRecs.filter((r) => r.legend === "X+F").length;
      rows.push({
        day: d,
        S: s,
        X: x,
        F: f,
        XF: xf,
        total: dayRecs.length,
      });
      totals.S += s;
      totals.X += x;
      totals.F += f;
      totals.XF += xf;
      totals.total += dayRecs.length;
    }
    return { rows, totals };
  }, [records, child, totalDays]);

  // Per-origin breakdown (for the totals row in the resumo table)
  const originTotals = useMemo(() => {
    const parent = records.filter((r) => (r.recorded_by_role || "parent") === "parent").length;
    const therapist = records.filter((r) => r.recorded_by_role === "therapist").length;
    return { parent, therapist };
  }, [records]);

  // ---------- Horários de Pico ----------
  const chartData = useMemo(() => {
    return HOURS_BUCKETS.map((b) => {
      const recs = records.filter((r) => {
        const h = Number(r.recorded_time.slice(0, 2));
        return h >= b.start && h < b.end;
      });
      const xCount = recs.filter((r) => r.legend === "X" || r.legend === "X+F").length;
      const fCount = recs.filter((r) => r.legend === "F" || r.legend === "X+F").length;
      return {
        bucket: b.label,
        Xixi: xCount,
        Fezes: fCount,
      };
    });
  }, [records]);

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
            Criança não encontrada
          </h2>
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="size-4" /> Voltar
          </Button>
        </div>
      </div>
    );
  }

  const dayNumber = computeDayNumber(child);

  return (
    <div className="min-h-screen w-full bg-[#FBF3E9]">
      <div className="mx-auto max-w-5xl px-4 py-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={onBack} className="h-11 px-3">
              <ArrowLeft className="size-4" /> Voltar
            </Button>
            <div>
              <h1 className="font-heading text-2xl font-bold text-foreground">
                {child.name}
              </h1>
              <p className="text-sm text-muted-foreground">
                Início {formatDate(child.start_date)} • Dia {dayNumber} de {child.planned_days} •{" "}
                {records.length} registros
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onRecord ? (
              <Button
                onClick={() => onRecord(childId)}
                className="h-11 rounded-xl bg-[#F08916] hover:bg-[#D2740C] text-white shadow-sm"
              >
                <Plus className="size-4" /> Registrar troca
              </Button>
            ) : null}
            <Button
              onClick={() => window.print()}
              variant="outline"
              className="h-11 rounded-xl border-[#DDE1E6]"
            >
              <Printer className="size-4" /> Exportar / Imprimir (PDF)
            </Button>
          </div>
        </header>

        {child.notes && (
          <div className="mb-4 rounded-xl border border-[#F08916]/30 bg-[#F08916]/5 p-3 text-sm text-foreground">
            <span className="font-semibold text-[#D2740C]">Observações: </span>
            {child.notes}
          </div>
        )}

        {/* Tabs */}
        <div className="no-print">
          <Tabs defaultValue="folha" className="w-full">
            <TabsList className="w-full justify-start bg-white border border-[#DDE1E6] p-1 rounded-xl">
              <TabsTrigger value="folha" className="rounded-lg">
                Folha de Registro
              </TabsTrigger>
              <TabsTrigger value="resumo" className="rounded-lg">
                Quadro Resumo
              </TabsTrigger>
              <TabsTrigger value="pico" className="rounded-lg">
                Horários de Pico
              </TabsTrigger>
            </TabsList>

            <TabsContent value="folha" className="mt-4">
              <FolhaRegistroTable rows={matrix} />
            </TabsContent>

            <TabsContent value="resumo" className="mt-4">
              <ResumoTable summary={summaryRows} originTotals={originTotals} />
            </TabsContent>

            <TabsContent value="pico" className="mt-4">
              <PicoChart data={chartData} />
            </TabsContent>
          </Tabs>
        </div>

        {/* Print-only — always shows all sections */}
        <div className="print-area hidden print:block">
          <h1 className="font-heading text-2xl font-bold">
            Meu Desfralde — Folha de Registro
          </h1>
          <p>
            Criança: <strong>{child.name}</strong> • Início:{" "}
            {formatDate(child.start_date)} • Período: {child.planned_days} dias
          </p>
          {child.notes && <p>Observações: {child.notes}</p>}
          <FolhaRegistroTable rows={matrix} />
          <div className="mt-4">
            <ResumoTable summary={summaryRows} originTotals={originTotals} />
          </div>
          <div className="mt-4 text-sm">
            <p>
              A partir deste registro será estabelecida uma tabela de horários para o treino.
              Consultar a Terapeuta Ocupacional (TO).
            </p>
          </div>
        </div>

        {/* Footer banner */}
        <footer className="mt-6 rounded-xl border border-[#F08916]/30 bg-[#F08916]/5 p-3 text-sm text-foreground no-print">
          <span className="font-semibold text-[#D2740C]">
            A partir deste registro será estabelecida uma tabela de horários para o treino.
          </span>{" "}
          Consultar a Terapeuta Ocupacional (TO).
        </footer>
      </div>
    </div>
  );
}

// ---------- Folha de Registro ----------

interface FolhaRow {
  day: number;
  cells: Record<string, DiaperRecord[]>;
}

function FolhaRegistroTable({ rows }: { rows: FolhaRow[] }) {
  const hasData = rows.some((r) =>
    Object.values(r.cells).some((arr) => arr.length > 0)
  );

  return (
    <Card className="rounded-2xl border-[#DDE1E6] shadow-sm overflow-hidden">
      <CardContent className="p-0">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#DDE1E6] flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-foreground">Matriz Dia × Horário</span>
            <LegendSwatch code="S" />
            <LegendSwatch code="X" />
            <LegendSwatch code="F" />
            <LegendSwatch code="X+F" />
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span className="text-base leading-none">🏠</span> Casa
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="text-base leading-none">🏥</span> Clínica
            </span>
            <span className="inline-flex items-center gap-1.5">
              <OriginIcon origin="parent" /> Responsável
            </span>
            <span className="inline-flex items-center gap-1.5">
              <OriginIcon origin="therapist" /> Clínica
            </span>
          </div>
        </div>
        <div className="max-h-[60vh] overflow-auto no-scrollbar">
          <Table>
            <TableHeader className="sticky top-0 bg-white z-10">
              <TableRow>
                <TableHead className="sticky left-0 bg-white z-20">Dia</TableHead>
                {HOURS_BUCKETS.map((b) => (
                  <TableHead key={b.label} className="text-center whitespace-nowrap">
                    {b.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.day}>
                  <TableCell className="sticky left-0 bg-white font-medium z-10 whitespace-nowrap">
                    Dia {row.day}
                  </TableCell>
                  {HOURS_BUCKETS.map((b) => {
                    const recs = row.cells[b.label] || [];
                    return (
                      <TableCell key={b.label} className="text-center align-top">
                        {recs.length === 0 ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <div className="flex flex-col items-center gap-1">
                            {recs.map((r) => (
                              <div
                                key={r.id}
                                className="flex flex-col items-center gap-0.5"
                                title={`${r.recorded_time} • ${LEGEND_LABELS[r.legend]} • ${r.location} • ${
                                  (r.recorded_by_role || "parent") === "therapist"
                                    ? "Clínica"
                                    : "Responsável"
                                }`}
                              >
                                <LegendBadge code={r.legend} size="sm" showLabel={false} />
                                <span className="text-[10px] text-muted-foreground font-mono">
                                  {r.recorded_time.slice(0, 5)}
                                </span>
                                <div className="flex items-center gap-0.5 text-[9px] text-muted-foreground">
                                  <span>{r.location === "Casa" ? "🏠" : "🏥"}</span>
                                  <OriginIcon
                                    origin={r.recorded_by_role || "parent"}
                                    size="sm"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {!hasData && (
          <div className="px-4 py-6 text-center text-sm text-muted-foreground">
            Ainda não há registros. Volte quando o responsável começar a registrar as trocas.
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------- Quadro Resumo ----------

function ResumoTable({
  summary,
  originTotals,
}: {
  summary: {
    rows: Array<{ day: number; S: number; X: number; F: number; XF: number; total: number }>;
    totals: { S: number; X: number; F: number; XF: number; total: number };
  };
  originTotals?: { parent: number; therapist: number };
}) {
  return (
    <Card className="rounded-2xl border-[#DDE1E6] shadow-sm overflow-hidden">
      <CardContent className="p-0">
        <div className="px-4 py-3 border-b border-[#DDE1E6]">
          <span className="text-sm font-semibold text-foreground">
            Resumo por dia (contagem de verificações)
          </span>
        </div>
        <div className="max-h-[60vh] overflow-auto no-scrollbar">
          <Table>
            <TableHeader className="sticky top-0 bg-white z-10">
              <TableRow>
                <TableHead className="sticky left-0 bg-white z-20">Dia</TableHead>
                <TableHead className="text-center">
                  <span className="inline-flex items-center gap-1 text-[#52B788] font-semibold">
                    S — Seca
                  </span>
                </TableHead>
                <TableHead className="text-center">
                  <span className="inline-flex items-center gap-1 text-[#B17A0C] font-semibold">
                    X — Com xixi
                  </span>
                </TableHead>
                <TableHead className="text-center">
                  <span className="inline-flex items-center gap-1 text-[#D2740C] font-semibold">
                    F — Com fezes
                  </span>
                </TableHead>
                <TableHead className="text-center">
                  <span className="inline-flex items-center gap-1 text-[#D2740C] font-semibold">
                    X+F — Juntos
                  </span>
                </TableHead>
                <TableHead className="text-center">Total verificações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.rows.map((row) => (
                <TableRow key={row.day}>
                  <TableCell className="sticky left-0 bg-white font-medium whitespace-nowrap">
                    Dia {row.day}
                  </TableCell>
                  <TableCell className="text-center">{row.S}</TableCell>
                  <TableCell className="text-center">{row.X}</TableCell>
                  <TableCell className="text-center">{row.F}</TableCell>
                  <TableCell className="text-center">{row.XF}</TableCell>
                  <TableCell className="text-center font-semibold">{row.total}</TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-[#F0F4F8] font-semibold">
                <TableCell className="sticky left-0 bg-[#F0F4F8]">Total</TableCell>
                <TableCell className="text-center">{summary.totals.S}</TableCell>
                <TableCell className="text-center">{summary.totals.X}</TableCell>
                <TableCell className="text-center">{summary.totals.F}</TableCell>
                <TableCell className="text-center">{summary.totals.XF}</TableCell>
                <TableCell className="text-center">{summary.totals.total}</TableCell>
              </TableRow>
              {originTotals ? (
                <TableRow className="bg-white text-xs">
                  <TableCell className="sticky left-0 bg-white text-muted-foreground">
                    <span className="inline-flex items-center gap-2">
                      <OriginIcon origin="parent" /> Responsável
                    </span>
                  </TableCell>
                  <TableCell colSpan={4} className="text-muted-foreground">
                    <span className="inline-flex items-center gap-2">
                      <OriginIcon origin="therapist" /> Clínica
                    </span>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className="inline-flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <OriginIcon origin="parent" />
                        {originTotals.parent}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <OriginIcon origin="therapist" />
                        {originTotals.therapist}
                      </span>
                    </span>
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- Horários de Pico (chart) ----------

function PicoChart({
  data,
}: {
  data: Array<{ bucket: string; Xixi: number; Fezes: number }>;
}) {
  const totalEvents = data.reduce((acc, d) => acc + d.Xixi + d.Fezes, 0);
  return (
    <Card className="rounded-2xl border-[#DDE1E6] shadow-sm">
      <CardContent className="pt-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-foreground">
              Horários de pico — registros de xixi e fezes por faixa de horário
            </p>
            <p className="text-xs text-muted-foreground">
              Total: {totalEvents} eventos (X / X+F / F / X+F). Faixas de 3 horas.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block size-3 rounded-sm"
                style={{ backgroundColor: LEGEND_COLORS.X }}
              />
              Xixi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block size-3 rounded-sm"
                style={{ backgroundColor: LEGEND_COLORS.F }}
              />
              Fezes
            </span>
          </div>
        </div>
        {totalEvents === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            <Baby className="mx-auto size-8 text-muted-foreground/60" />
            <p className="mt-2">Ainda não há registros de xixi/fezes para exibir o pico.</p>
          </div>
        ) : (
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 10, right: 8, left: -10, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DDE1E6" vertical={false} />
                <XAxis
                  dataKey="bucket"
                  tick={{ fontSize: 12, fill: "#71717a" }}
                  stroke="#A1A1AA"
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#71717a" }}
                  stroke="#A1A1AA"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #DDE1E6",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="Xixi"
                  stackId="a"
                  fill={LEGEND_COLORS.X}
                  radius={[0, 0, 0, 0]}
                  name="Xixi"
                />
                <Bar
                  dataKey="Fezes"
                  stackId="a"
                  fill={LEGEND_COLORS.F}
                  radius={[6, 6, 0, 0]}
                  name="Fezes"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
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

// Suppress unused import
void motion;
