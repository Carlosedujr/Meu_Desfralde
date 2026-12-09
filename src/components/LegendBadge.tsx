"use client";

import React from "react";
import { Star, Droplets, Baby, Home, Stethoscope, User } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  LEGEND_COLORS,
  LEGEND_LABELS,
  ORIGIN_LABELS,
  type LegendCode,
  type RecordOrigin,
} from "@/lib/config";

const ICONS: Record<LegendCode, React.ComponentType<{ className?: string }>> = {
  S: Star,
  X: Droplets,
  F: Baby,
  "X+F": Baby,
};

const SHORT: Record<LegendCode, string> = {
  S: "S",
  X: "X",
  F: "F",
  "X+F": "X+F",
};

interface LegendBadgeProps {
  code: LegendCode;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  className?: string;
}

export function LegendBadge({
  code,
  size = "md",
  showLabel = true,
  className,
}: LegendBadgeProps) {
  const Icon = ICONS[code];
  const color = LEGEND_COLORS[code];
  const sizes = {
    sm: {
      box: "h-6 min-w-[2rem] px-2 text-xs gap-1",
      icon: "size-3.5",
    },
    md: {
      box: "h-8 min-w-[2.5rem] px-2.5 text-sm gap-1.5",
      icon: "size-4",
    },
    lg: {
      box: "h-10 min-w-[3rem] px-3 text-base gap-2",
      icon: "size-5",
    },
  }[size];

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full font-semibold",
        sizes.box,
        className
      )}
      style={{
        backgroundColor: color + "1A", // ~10% alpha
        color: color,
        border: `1.5px solid ${color}55`,
      }}
      title={LEGEND_LABELS[code]}
      aria-label={LEGEND_LABELS[code]}
    >
      <Icon className={sizes.icon} />
      {showLabel && <span>{SHORT[code]}</span>}
    </span>
  );
}

export function LegendSwatch({
  code,
  className,
}: {
  code: LegendCode;
  className?: string;
}) {
  const color = LEGEND_COLORS[code];
  const Icon = ICONS[code];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm", className)}>
      <span
        className="inline-flex size-4 items-center justify-center rounded-full"
        style={{ backgroundColor: color + "22", color }}
      >
        <Icon className="size-3" />
      </span>
      <span className="font-medium" style={{ color }}>
        [{SHORT[code]}] {LEGEND_LABELS[code]}
      </span>
    </span>
  );
}

// ---------- Origin icon (Responsável vs Clínica) ----------
// Shows who registered a verification on the Folha de Registro. Also reused on the
// record screen to label the location toggle and on the today's records list.
const ORIGIN_ICONS: Record<RecordOrigin, React.ComponentType<{ className?: string }>> = {
  parent: User,
  therapist: Stethoscope,
};

const ORIGIN_COLORS: Record<RecordOrigin, string> = {
  parent: "#856F85",   // muted purple — Responsável
  therapist: "#83A3C0", // soft sky blue — Clínica
};

export function OriginIcon({
  origin,
  className,
  size = "sm",
  showLabel = false,
}: {
  origin: RecordOrigin;
  className?: string;
  size?: "sm" | "md";
  showLabel?: boolean;
}) {
  const Icon = ORIGIN_ICONS[origin];
  const color = ORIGIN_COLORS[origin];
  const box = size === "sm" ? "size-5" : "size-6";
  const iconSize = size === "sm" ? "size-3" : "size-3.5";
  return (
    <span
      className={cn("inline-flex items-center gap-1", className)}
      title={ORIGIN_LABELS[origin]}
      aria-label={ORIGIN_LABELS[origin]}
    >
      <span
        className={cn("inline-flex items-center justify-center rounded-full", box)}
        style={{ backgroundColor: color + "22", color }}
      >
        <Icon className={iconSize} />
      </span>
      {showLabel && (
        <span className="text-xs font-medium" style={{ color }}>
          {ORIGIN_LABELS[origin]}
        </span>
      )}
    </span>
  );
}
