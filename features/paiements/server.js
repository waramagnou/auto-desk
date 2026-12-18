import "server-only";

import { requireRole } from "@/features/auth/server";

export async function requireGerantPaiements() {
  return requireRole("gerant");
}
