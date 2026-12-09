"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { LoginScreen } from "@/components/LoginScreen";
import { RecordScreen } from "@/components/RecordScreen";
import { TherapistDashboard } from "@/components/TherapistDashboard";
import { ChildDetail } from "@/components/ChildDetail";
import { SuperAdminDashboard } from "@/components/SuperAdminDashboard";
import { PWAInstallBanner } from "@/components/PWAInstallBanner";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { flushPending } from "@/lib/db";

function AppShell() {
  const { session, loading } = useAuth();
  // Therapist view state: when set, opens the child detail for that child.
  const [openChildId, setOpenChildId] = useState<string | null>(null);
  // Therapist "Registrar troca" flow: when set, opens the RecordScreen for that
  // child (same UI the parent uses, but records are stamped as originating from
  // the clinic — recorded_by_role = 'therapist').
  const [recordChildId, setRecordChildId] = useState<string | null>(null);

  // Flush any offline-queued records on app load
  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.onLine) {
      void flushPending();
    }
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#FBF3E9]">
        <div className="flex flex-col items-center gap-3">
          <div className="size-12 animate-pulse rounded-2xl bg-gradient-to-br from-[#F8A13B] to-[#D2740C]" />
          <p className="text-sm text-muted-foreground">Carregando Meu Desfralde...</p>
        </div>
      </div>
    );
  }

  let content: React.ReactNode = null;

  if (!session) {
    content = <LoginScreen />;
  } else if (session.user.role === "super_admin") {
    if (recordChildId) {
      // Super admin clicked a child row → open read-only detail (no register button).
      content = (
        <ChildDetail
          childId={recordChildId}
          onBack={() => setRecordChildId(null)}
        />
      );
    } else {
      content = (
        <SuperAdminDashboard
          onOpenChild={(id) => setRecordChildId(id)}
        />
      );
    }
  } else if (session.user.role === "therapist") {
    if (recordChildId) {
      content = (
        <RecordScreen
          childId={recordChildId}
          onBack={() => setRecordChildId(null)}
        />
      );
    } else if (openChildId) {
      content = (
        <ChildDetail
          childId={openChildId}
          onBack={() => setOpenChildId(null)}
          onRecord={(id) => {
            setOpenChildId(null);
            setRecordChildId(id);
          }}
        />
      );
    } else {
      content = (
        <TherapistDashboard
          onOpenChild={(id) => setOpenChildId(id)}
          onRecordChild={(id) => setRecordChildId(id)}
        />
      );
    }
  } else if (session.user.role === "parent") {
    // Parent flow: opens the record screen for the child linked to this account.
    content = <RecordScreen />;
  }

  return (
    <>
      <AnimatePresence mode="wait">
        <motion.div
          key={
            !session
              ? "login"
              : session.user.role === "super_admin"
                ? recordChildId
                  ? "admin-child-" + recordChildId
                  : "admin"
                : session.user.role === "therapist"
                  ? recordChildId
                    ? "record-" + recordChildId
                    : openChildId
                      ? "child-" + openChildId
                      : "therapist"
                  : "parent"
          }
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          {content}
        </motion.div>
      </AnimatePresence>
      <PWAInstallBanner />
      <ServiceWorkerRegister />
    </>
  );
}

export default function Home() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
