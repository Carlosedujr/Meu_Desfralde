"use client";

import { useEffect } from "react";

/**
 * Registers the service worker at /sw.js on app mount (production only —
 * Next.js HMR can interfere with SW caching in dev mode, but registering
 * here is still safe because the SW skips _next/webpack-hmr).
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    // Register only on https or localhost
    const isLocal = window.location.hostname === "localhost";
    const isHttps = window.location.protocol === "https:";
    if (!isLocal && !isHttps) return;
    // Avoid re-registering during HMR churn — wait for load
    const onLoad = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => {
          /* silently ignore — SW is progressive enhancement only */
        });
    };
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });
    return () => window.removeEventListener("load", onLoad);
  }, []);
  return null;
}
