"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Share, Plus, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { STORAGE_KEYS } from "@/lib/config";

type Platform = "ios" | "android" | "other";

function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent.toLowerCase();
  const isIOS =
    /iphone|ipad|ipod/.test(ua) ||
    (ua.includes("mac") && "ontouchend" in document);
  const isAndroid = /android/.test(ua);
  if (isIOS) return "ios";
  if (isAndroid) return "android";
  return "other";
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  // iOS Safari
  if (window.matchMedia("(display-mode: standalone)").matches) return true;
  if ((window.navigator as unknown as { standalone?: boolean }).standalone) return true;
  return false;
}

export function PWAInstallBanner() {
  const [visible, setVisible] = useState(false);
  const [platform, setPlatform] = useState<Platform>("other");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isStandalone()) return; // already installed
    const dismissed = window.localStorage.getItem(STORAGE_KEYS.installBanner);
    if (dismissed === "1") return;
    setPlatform(detectPlatform());
    // small delay so it doesn't jolt on first paint
    const t = setTimeout(() => setVisible(true), 600);
    return () => clearTimeout(t);
  }, []);

  function dismiss() {
    setVisible(false);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEYS.installBanner, "1");
    }
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md"
          role="dialog"
          aria-label="Salvar aplicativo no celular"
        >
          <div className="rounded-2xl border border-[#F08916]/30 bg-white p-4 shadow-lg">
            <button
              onClick={dismiss}
              aria-label="Fechar aviso"
              className="absolute right-2 top-2 grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" />
            </button>
            <div className="flex items-start gap-3 pr-6">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#F08916]/10">
                <Smartphone className="size-5 text-[#F08916]" />
              </div>
              <div>
                <p className="font-heading text-base font-semibold text-foreground">
                  Salvar aplicativo no meu celular
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Acesse todos os dias direto pela tela inicial. É grátis e
                  funciona sem internet para registrar as trocas.
                </p>
              </div>
            </div>

            <div className="mt-3 space-y-2">
              {(platform === "android" || platform === "other") && (
                <div className="rounded-xl border border-[#DDE1E6] bg-[#FBF3E9] p-3">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#D2740C]">
                    <Smartphone className="size-4" /> Android (Chrome)
                  </p>
                  <ol className="mt-1.5 list-decimal space-y-0.5 pl-5 text-sm text-foreground">
                    <li>Toque no menu <span className="font-mono">⋮</span> (canto superior direito).</li>
                    <li>Escolha <strong>&quot;Adicionar à tela inicial&quot;</strong>.</li>
                    <li>Toque em <strong>&quot;Adicionar&quot;</strong>.</li>
                  </ol>
                </div>
              )}
              {(platform === "ios" || platform === "other") && (
                <div className="rounded-xl border border-[#DDE1E6] bg-[#FBF3E9] p-3">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#D2740C]">
                    <Share className="size-4" /> iPhone (Safari)
                  </p>
                  <ol className="mt-1.5 list-decimal space-y-0.5 pl-5 text-sm text-foreground">
                    <li>Toque no botão <strong>Compartilhar</strong> (quadrado com seta para cima).</li>
                    <li>Toque em <strong>&quot;Adicionar à Tela de Início&quot;</strong>.</li>
                    <li>Toque em <strong>&quot;Adicionar&quot;</strong>.</li>
                  </ol>
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={dismiss} className="h-9">
                Agora não
              </Button>
              <Button
                onClick={dismiss}
                className="h-9 rounded-lg bg-[#F08916] hover:bg-[#D2740C] text-white"
              >
                <Plus className="size-4" /> Entendi
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
