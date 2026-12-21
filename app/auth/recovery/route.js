import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function redirectToRecoveryError(request, reason = "lien") {
  const destination = new URL("/mot-de-passe-oublie", request.url);
  destination.searchParams.set("erreur", reason);
  return NextResponse.redirect(destination);
}

/**
 * Valide le lien de récupération Supabase côté serveur et écrit la session
 * dans les cookies SSR avant d'afficher le formulaire de nouveau mot de passe.
 */
export async function GET(request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const code = url.searchParams.get("code");
  const authError = url.searchParams.get("error");

  if (authError) {
    console.error("Supabase a refusé le lien de récupération :", {
      error: authError,
      errorCode: url.searchParams.get("error_code"),
      description: url.searchParams.get("error_description"),
    });
    return redirectToRecoveryError(request, "lien");
  }

  const supabase = await createClient();
  let validationError = null;

  if (tokenHash) {
    if (type !== "recovery") {
      return redirectToRecoveryError(request, "type");
    }
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "recovery",
    });
    validationError = error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    validationError = error;
  } else {
    console.error(
      "Lien de récupération sans token_hash ni code. Vérifier le modèle Supabase « Reset Password » et utiliser .TokenHash."
    );
    return redirectToRecoveryError(request, "format");
  }

  if (validationError) {
    console.error("Échec de validation du lien de récupération :", {
      code: validationError.code,
      status: validationError.status,
      message: validationError.message,
    });
    return redirectToRecoveryError(request, "lien");
  }

  const { data, error: userError } = await supabase.auth.getUser();
  if (userError || !data?.user?.id) {
    console.error("Aucune session après validation du lien de récupération :", userError);
    return redirectToRecoveryError(request, "session");
  }

  return NextResponse.redirect(new URL("/reinitialiser-mot-de-passe", request.url));
}
