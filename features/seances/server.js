import "server-only";

import { requireRole } from "@/features/auth/server";

export async function requireGerantSeances() {
  return requireRole("gerant");
}
