"use client";

import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Bell, Clock, Heart, Baby, X } from "lucide-react";

export interface InstructionsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STEPS: Array<{
  icon: React.ReactNode;
  title: string;
  body: string;
}> = [
  {
    icon: <Clock className="size-5 text-[#F08916]" />,
    title: "Verifique a fralda a cada 15 minutos",
    body:
      "Faça uma verificação rápida da fralda a cada 15 minutos, ao longo de 5 a 10 dias. Toque no botão \"Lembrete de 15 min\" para te avisar.",
  },
  {
    icon: <Heart className="size-5 text-[#D2740C]" />,
    title: "Ao trocar, não faça comentários nem bronca",
    body:
      "Quando for trocar a fralda (seca ou com xixi/fezes), faça de forma neutra e silenciosa. Evite comentários, broncas ou elogios.",
  },
  {
    icon: <Baby className="size-5 text-[#B17A0C]" />,
    title: "No vaso: no máximo 5 minutos",
    body:
      "Na ida ao vaso/cadeirinha, a criança fica sentada no máximo 5 minutos (sai antes, se fizer xixi). Se não fizer em 5 minutos, retire e tente novamente após 10 minutos.",
  },
];

export function InstructionsModal({ open, onOpenChange }: InstructionsModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl text-[#D2740C]">
            Instruções do Protocolo
          </DialogTitle>
          <DialogDescription>
            Leia com calma. Sua atenção carinhosa faz toda a diferença. 
          </DialogDescription>
        </DialogHeader>
        <ol className="space-y-3">
          {STEPS.map((s, i) => (
            <li
              key={i}
              className="flex gap-3 rounded-xl border border-[#DDE1E6] bg-white p-3 shadow-sm"
            >
              <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-[#F08916]/10">
                {s.icon}
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-foreground">
                  <span className="text-[#D2740C]">{i + 1}.</span> {s.title}
                </p>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="rounded-xl bg-[#F0F4F8] p-3 text-sm text-[#D2740C]">
          <Bell className="inline size-4" /> Lembre-se: você também pode usar os
          cronômetros abaixo para não perder a hora.
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Convenience: a Card content variant for embedding in the page (no dialog).
export function InstructionsCard() {
  return (
    <div className="space-y-3">
      {STEPS.map((s, i) => (
        <div
          key={i}
          className="flex gap-3 rounded-xl border border-[#DDE1E6] bg-white p-3 shadow-sm"
        >
          <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-[#F08916]/10">
            {s.icon}
          </div>
          <div className="space-y-1">
            <p className="font-semibold text-foreground">
              <span className="text-[#D2740C]">{i + 1}.</span> {s.title}
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">{s.body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

// Unused import suppression for future variants
void X;
