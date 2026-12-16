
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  console.log("Diagnostic Supabase :", {
    urlDisponible: Boolean(supabaseUrl),
    cleDisponible: Boolean(supabaseKey),
    urlCorrecte: supabaseUrl?.includes(".supabase.co"),
    formatCleCorrect: supabaseKey?.startsWith("sb_publishable_"),
    longueurCle: supabaseKey?.length || 0,
  });

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Configuration Supabase incomplète.");
  }

  return createBrowserClient(supabaseUrl, supabaseKey);
}
