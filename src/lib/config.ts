// Site-wide configuration constants for Meu Desfralde.
// MEU_DESFRALDE_URL is configurable via NEXT_PUBLIC_SITE_URL.
// In production (Vercel) set this env var to your deployed URL (e.g. https://meu-desfralde.vercel.app).
// In demo/localStorage mode (no Supabase env vars) the URL is still used for the WhatsApp invite link.

export const MEU_DESFRALDE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://meu-desfralde.vercel.app";

// Brand palette — extracted from the user-supplied palette image (7 circular icons).
// The legend colors preserve their clinical meaning (S=seca/green, X=xixi/yellow, F=fezes/orange)
// while the rest of the project theme uses the warm cream + slate + sky-blue + vivid-orange palette.
export const BRAND = {
  // Clinical legend (kept meaningful — S green has no direct match in the image palette)
  seca: "#52B788", // [S] Seca — soft mint green (estrela/fralda limpa)
  xixi: "#F8BD40", // [X] Com xixi — warm sun yellow (from palette image)
  fezes: "#F08916", // [F] Com fezes — vivid orange (from palette image)
  // Project theme (from palette image)
  bg: "#FBF3E9", // soft cream background (lightened from #F9DBBD)
  bgAlt: "#F0F4F8", // very light sky-blue alternative (from #83A3C0)
  surface: "#FFFFFF", // white cards
  text: "#464F53", // slate dark — primary text
  textMuted: "#6B7780", // muted slate
  border: "#DDE1E6", // light gray border
  primary: "#F08916", // vivid orange — brand primary (CTAs, headers)
  primaryHover: "#D2740C", // darker orange hover
  secondary: "#83A3C0", // soft sky blue — secondary accent
  tertiary: "#856F85", // muted purple — tertiary accent
  yellow: "#F8BD40", // warm yellow — highlights, X legend
};

export type LegendCode = "S" | "X" | "F" | "X+F";

export const LEGEND_LABELS: Record<LegendCode, string> = {
  S: "Seca",
  X: "Com xixi",
  F: "Com fezes",
  "X+F": "Xixi e Fezes",
};

export const LEGEND_SHORT: Record<LegendCode, string> = {
  S: "S",
  X: "X",
  F: "F",
  "X+F": "X+F",
};

export const LEGEND_COLORS: Record<LegendCode, string> = {
  S: BRAND.seca,
  X: BRAND.xixi,
  F: BRAND.fezes,
  "X+F": BRAND.fezes,
};

// Locations where a verification can happen. "Escola" was replaced by "Clínica"
// at the user's request — the clinic also records verifications during sessions.
export type Location = "Casa" | "Clínica";

export const LOCATIONS: Location[] = ["Casa", "Clínica"];

export const LOCATION_LABELS: Record<Location, string> = {
  Casa: "Casa",
  Clínica: "Clínica",
};

// Origin of a record — which role made it. Drives the icon shown on the Folha de Registro.
// "Responsável" can be a parent, grandparent, guardian — anyone linked to the child.
// "Clínica" can be the occupational therapist, an assistant, an intern — anyone at the clinic.
export type RecordOrigin = "parent" | "therapist";

export const ORIGIN_LABELS: Record<RecordOrigin, string> = {
  parent: "Responsável",
  therapist: "Clínica",
};

// Role labels shown in the UI (e.g. on login demo credentials and headers).
import type { Role } from "./types";

export const ROLE_LABELS: Record<Role, string> = {
  therapist: "Clínica",
  parent: "Responsável",
  super_admin: "Administrador",
};

// localStorage keys
export const STORAGE_KEYS = {
  session: "meu_desfralde_session",
  mockProfiles: "meu_desfralde_mock_profiles",
  mockChildren: "meu_desfralde_mock_children",
  mockRecords: "meu_desfralde_mock_records",
  pendingRecords: "meu_desfralde_pending_records",
  installBanner: "meu_desfralde_install_banner_dismissed",
  protocolReminder15: "meu_desfralde_reminder_15_end",
  timerVaso: "meu_desfralde_timer_vaso_end",
  locationPref: "meu_desfralde_location_pref",
};
