"use client";

import React, { useState } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { getSupabase } from "@/lib/supabase";

export function ChangePasswordButton() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (password.length < 6) return toast.error("A senha deve ter no mínimo 6 caracteres.");
    if (password !== confirm) return toast.error("As senhas não são iguais.");
    const sb = getSupabase();
    if (!sb) return toast.error("Não foi possível alterar a senha.");
    setSaving(true);
    const { error } = await sb.auth.updateUser({ password });
    setSaving(false);
    if (error) return toast.error(`Não foi possível alterar: ${error.message}`);
    toast.success("Senha alterada!");
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); setPassword(""); setConfirm(""); }}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-9 px-2">
          <KeyRound className="size-4" /> Senha
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Alterar senha</DialogTitle>
        </DialogHeader>
        <Input type="password" autoComplete="new-password" placeholder="Nova senha"
          value={password} onChange={(e) => setPassword(e.target.value)} />
        <Input type="password" autoComplete="new-password" placeholder="Repita a nova senha"
          value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <DialogFooter>
          <Button onClick={() => void save()} disabled={saving}
            className="bg-[#F08916] text-white hover:bg-[#D2740C]">
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
