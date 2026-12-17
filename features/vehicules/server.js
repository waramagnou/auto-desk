import "server-only";

import { requireRole } from "@/features/auth/server";

export async function requireGerantVehicules() {
  return requireRole("gerant");
}
