
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request) {
  const url = new URL(request.url);

  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");

  if (!tokenHash || type !== "invite") {
    return NextResponse.redirect(
      new URL("/connexion?erreur=invitation", request.url)
    );
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: "invite",
  });

  if (error) {
    console.error("Erreur de validation de l'invitation :", error);

    return NextResponse.redirect(
      new URL("/connexion?erreur=invitation", request.url)
    );
  }

  return NextResponse.redirect(
    new URL("/definir-mot-de-passe", request.url)
  );
}
