import "server-only";
import { requireRole } from "@/features/auth/server";

export async function requireGerant() {
  return requireRole("gerant");
}
