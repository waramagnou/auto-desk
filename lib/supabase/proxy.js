
import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";

export async function updateSession(request) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          supabaseResponse = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });

          Object.entries(headers ?? {}).forEach(([key, value]) => {
            supabaseResponse.headers.set(key, value);
          });
        },
      },
    }
  );

  // Vérifier les informations du jeton et maintenir la session à jour.
  // Après une rotation de session ou un ancien cookie local, Supabase peut
  // retourner refresh_token_not_found. On efface uniquement les cookies
  // d'authentification concernés afin de permettre une nouvelle connexion,
  // au lieu de répéter l'erreur à chaque navigation.
  try {
    const { error } = await supabase.auth.getClaims();
    const message = String(error?.message || "").toLowerCase();
    const code = String(error?.code || "").toLowerCase();
    const jetonInvalide = Boolean(error) && (
      code.includes("refresh_token") ||
      message.includes("invalid refresh token") ||
      message.includes("refresh token not found") ||
      message.includes("refresh token has been revoked")
    );

    if (jetonInvalide) {
      const cookiesAuth = request.cookies.getAll()
        .filter(({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name));
      const reponseNettoyee = NextResponse.next({ request });
      for (const cookie of cookiesAuth) {
        request.cookies.delete(cookie.name);
        reponseNettoyee.cookies.set(cookie.name, "", {
          path: "/",
          maxAge: 0,
          expires: new Date(0),
          httpOnly: true,
          sameSite: "lax",
          secure: request.nextUrl.protocol === "https:",
        });
      }
      return reponseNettoyee;
    }

    if (error) console.error("Vérification de la session Supabase :", error);
  } catch (error) {
    const message = String(error?.message || "").toLowerCase();
    if (!message.includes("refresh token")) {
      console.error("Erreur lors de la vérification de la session Supabase :", error);
    }
  }

  return supabaseResponse;
}
