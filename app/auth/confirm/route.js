import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function redirectToInvitationError(request, reason = "invalide") {
  const destination = new URL("/auth/invitation-erreur", request.url);
  destination.searchParams.set("raison", reason);
  return NextResponse.redirect(destination);
}

/**
 * Valide une invitation Supabase côté serveur.
 *
 * Le flux privilégié utilise token_hash + type=invite, fourni par le modèle
 * d'e-mail « Invite user » personnalisé. Le paramètre code est également
 * accepté pour les retours PKCE qui disposent d'un vérificateur compatible.
 * Les jetons placés dans un fragment (#access_token=...) ne sont jamais
 * transmis au serveur : le modèle d'e-mail fourni dans
 * supabase/email-templates/invite-user.html est donc nécessaire.
 */
export async function GET(request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const code = url.searchParams.get("code");
  const authError = url.searchParams.get("error");

  if (authError) {
    console.error("Supabase a refusé le lien d'invitation :", {
      error: authError,
      errorCode: url.searchParams.get("error_code"),
      description: url.searchParams.get("error_description"),
    });
    return redirectToInvitationError(request, "expire");
  }

  const supabase = await createClient();
  let validationError = null;

  if (tokenHash) {
    if (type !== "invite") {
      return redirectToInvitationError(request, "type");
    }

    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "invite",
    });
    validationError = error;
  } else if (code) {
    // Compatibilité avec un retour d'authentification utilisant PKCE.
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    validationError = error;
  } else {
    // En mode implicite, Supabase place les jetons dans le fragment URL.
    // Le fragment n'est pas transmis au serveur. Le modèle d'e-mail doit
    // donc générer un lien token_hash vers cette route.
    console.error(
      "Lien d'invitation sans token_hash ni code. Vérifier le modèle Supabase « Invite user » : utiliser .TokenHash."
    );
    return redirectToInvitationError(request, "format");
  }

  if (validationError) {
    console.error("Erreur de validation de l'invitation :", {
      message: validationError.message,
      code: validationError.code,
      status: validationError.status,
    });
    return redirectToInvitationError(request, "expire");
  }

  // Confirme que la session a bien été créée avant d'afficher le formulaire.
  const { data: authData, error: userError } = await supabase.auth.getUser();

  if (userError || !authData?.user?.id) {
    console.error("Session absente après validation de l'invitation :", userError);
    return redirectToInvitationError(request, "session");
  }

  return NextResponse.redirect(new URL("/definir-mot-de-passe", request.url));
}
