"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff, Loader2, LogIn, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context";

export function LoginScreen() {
  const { signIn, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Preencha e-mail e senha para entrar.");
      return;
    }
    setSubmitting(true);
    try {
      const s = await signIn(email.trim(), password);
      toast.success(`Bem-vinda(o), ${s.user.full_name.split(" ")[0]}!`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Não foi possível entrar."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(role: "therapist" | "parent" | "super_admin") {
    if (role === "therapist") {
      setEmail("to@demo.com");
      setPassword("demo1234");
    } else if (role === "super_admin") {
      setEmail("admin@demo.com");
      setPassword("demo1234");
    } else {
      setEmail("maria@demo.com");
      setPassword("demo1234");
    }
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-[#FBF3E9] to-[#F0F4F8] flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center px-5 py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="w-full max-w-md"
        >
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="flex size-20 items-center justify-center rounded-3xl bg-gradient-to-br from-[#F8A13B] to-[#D2740C] shadow-md">
              <Star className="size-10 text-white" fill="currentColor" strokeWidth={1.5} />
            </div>
            <h1 className="font-heading mt-4 text-3xl font-bold text-[#D2740C]">
              Meu Desfralde
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Acompanhamento de trocas com carinho
            </p>
          </div>

          <Card className="rounded-2xl shadow-md border-[#DDE1E6]">
            <CardHeader>
              <CardTitle className="font-heading text-xl">Entrar</CardTitle>
              <CardDescription>
                Use seu e-mail e senha cadastrados pela clínica.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="seu@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={submitting || loading}
                    className="h-11 rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Senha</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={submitting || loading}
                      className="h-11 rounded-lg pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 grid size-8 place-items-center text-muted-foreground hover:text-foreground rounded-md"
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={submitting || loading}
                  className="h-12 w-full rounded-xl text-base font-semibold bg-[#F08916] hover:bg-[#D2740C] text-white shadow-sm"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-5 animate-spin" />
                      Entrando...
                    </>
                  ) : (
                    <>
                      <LogIn className="size-5" />
                      ENTRAR
                    </>
                  )}
                </Button>
              </form>

              <div className="mt-4 rounded-xl border border-dashed border-[#F08916]/40 bg-[#F08916]/5 p-3 text-sm">
                <p className="font-semibold text-[#D2740C]">Contas demo</p>
                <div className="mt-1.5 space-y-1 text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => fillDemo("therapist")}
                    className="block w-full text-left hover:text-[#D2740C] transition-colors"
                  >
                    Clínica: <span className="font-mono text-foreground">to@demo.com</span> / <span className="font-mono text-foreground">demo1234</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo("super_admin")}
                    className="block w-full text-left hover:text-[#D2740C] transition-colors"
                  >
                    Administrador: <span className="font-mono text-foreground">admin@demo.com</span> / <span className="font-mono text-foreground">demo1234</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo("parent")}
                    className="block w-full text-left hover:text-[#D2740C] transition-colors"
                  >
                    Responsável: <span className="font-mono text-foreground">maria@demo.com</span> / <span className="font-mono text-foreground">demo1234</span>
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>

          <p className="mt-6 text-center text-xs text-muted-foreground leading-relaxed">
            Salve o site na tela inicial do seu celular para usar todos os dias.
            <br />Modo demonstração — seus dados ficam salvos apenas neste aparelho.
          </p>
        </motion.div>
      </main>
    </div>
  );
}
