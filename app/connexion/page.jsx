"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ConnexionPage() {
  const router = useRouter();
  const supabase = createClient();

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Gestion du formulaire
  // L'authentification Supabase.

const handleSubmit = async (event) => {
  event.preventDefault();

  setMessage("");
  setIsLoading(true);

  try {
    // 1. Authentifier l'utilisateur avec Supabase
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    
    if (error) {
      console.error("Erreur Supabase lors de la connexion :", {
        name: error.name,
        message: error.message,
        status: error.status,
        code: error.code,
      });

      setMessage("Adresse e-mail ou mot de passe incorrect.");
      setIsLoading(false);
      return;
    }


    // 2. Vérifier que l'utilisateur possède un profil
    const { data: profil, error: profilError } = await supabase
      .from("profils")
      .select("role, actif")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profilError) {
      console.error("Erreur de récupération du profil :", profilError);

      await supabase.auth.signOut();

      setMessage(
        "Impossible de vérifier votre profil. Veuillez réessayer."
      );

      setIsLoading(false);
      return;
    }

    // 3. Vérifier l'existence et l'activité du profil
    if (!profil || !profil.actif) {
      await supabase.auth.signOut();

      setMessage(
        "Votre compte n'est pas activé. Veuillez contacter votre auto-école."
      );

      setIsLoading(false);
      return;
    }

    // 4. Déterminer la destination selon le rôle
    const destinations = {
      gerant: "/gerant",
      moniteur: "/moniteur",
      candidat: "/candidat",
    };

    const destination = destinations[profil.role];

    // 5. Refuser les rôles inconnus
    if (!destination) {
      await supabase.auth.signOut();

      setMessage(
        "Votre rôle ne permet pas d'accéder à cette application."
      );

      setIsLoading(false);
      return;
    }

    // 6. Rediriger vers l'espace correspondant
    router.replace(destination);
    router.refresh();

  } catch (error) {
    console.error("Erreur de connexion :", error);

    setMessage(
      "Une erreur inattendue est survenue. Veuillez réessayer."
    );

    setIsLoading(false);
  }
};


  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-6 sm:px-6 lg:px-8">

      {/* Conteneur principal */}
      <div className="grid w-full max-w-[1150px] overflow-hidden rounded-[28px] bg-white shadow-[0_20px_70px_rgba(15,23,42,0.10)] ring-1 ring-slate-200/70 lg:min-h-[690px] lg:grid-cols-[0.92fr_1.08fr]">

        {/* =====================================
            PARTIE GAUCHE : PRESENTATION
        ====================================== */}

        <section className="relative hidden overflow-hidden bg-brand-navy px-10 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-12">

          {/* Décoration d'arrière-plan */}
          <div className="pointer-events-none absolute -right-32 -top-24 h-96 w-96 rounded-full border-[45px] border-white/[0.035]" />

          <div className="pointer-events-none absolute -bottom-48 -left-32 h-[430px] w-[430px] rounded-full border-[55px] border-white/[0.035]" />

          <div className="relative z-10">

            {/* Identification de la plateforme */}
            <div className="mb-14 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-4 py-2">

              <span className="h-2 w-2 rounded-full bg-teal-400" />

              <span className="text-xs font-medium tracking-wide text-slate-200">
                PLATEFORME DE GESTION
              </span>

            </div>

            {/* Présentation */}
            <h1 className="max-w-lg text-4xl font-bold leading-[1.2] tracking-tight xl:text-[43px]">

              Pilotez votre auto-école

              <span className="mt-2 block text-teal-400">
                en toute simplicité.
              </span>

            </h1>

            <p className="mt-6 max-w-md text-[15px] leading-7 text-slate-300">
              Centralisez vos activités administratives et pédagogiques
              dans un espace unique. Gérez vos candidats, vos moniteurs,
              vos véhicules et vos examens blancs.
            </p>

            {/* Carte illustrative */}
            <div className="mt-12 rounded-2xl border border-white/10 bg-white/[0.055] p-5 backdrop-blur-sm">

              <div className="flex items-center justify-between">

                <div className="flex items-center gap-3">

                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/20 font-bold text-blue-300">
                    A
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-white">
                      AutoDesk
                    </p>

                    <p className="mt-0.5 text-xs text-slate-400">
                      Votre espace de gestion
                    </p>
                  </div>

                </div>

                <span className="rounded-full bg-teal-400/10 px-3 py-1 text-[11px] font-medium text-teal-300">
                  Tout-en-un
                </span>

              </div>

              <div className="my-5 h-px bg-white/10" />

              <div className="grid grid-cols-3 gap-3">

                <div className="rounded-xl bg-white/[0.045] p-3">
                  <p className="text-xs text-slate-400">
                    Candidats
                  </p>
                  <div className="mt-3 h-1.5 w-full rounded-full bg-blue-400/30" />
                </div>

                <div className="rounded-xl bg-white/[0.045] p-3">
                  <p className="text-xs text-slate-400">
                    Séances
                  </p>
                  <div className="mt-3 h-1.5 w-full rounded-full bg-teal-400/30" />
                </div>

                <div className="rounded-xl bg-white/[0.045] p-3">
                  <p className="text-xs text-slate-400">
                    Examens
                  </p>
                  <div className="mt-3 h-1.5 w-full rounded-full bg-indigo-400/30" />
                </div>

              </div>

            </div>
          </div>

          {/* Bas de la présentation */}
          <div className="relative z-10 mt-10">

            <div className="mb-4 h-px bg-white/10" />

            <p className="text-xs text-slate-400">
              Une gestion plus simple, une formation mieux suivie.
            </p>

            <p className="mt-2 text-xs text-slate-500">
              © 2026 AutoDesk. Tous droits réservés.
            </p>

          </div>

        </section>


        {/* =====================================
            PARTIE DROITE : FORMULAIRE
        ====================================== */}

        <section className="flex items-center justify-center px-6 py-10 sm:px-10 lg:px-14 xl:px-20">

          <div className="w-full max-w-[390px]">

            {/* Logo */}
            <div className="mb-10">

              <Image
                src="/images/logo-autodesk.webp"
                alt="Logo AutoDesk"
                width={769}
                height={203}
                priority
                className="h-auto w-[220px] sm:w-[245px]"
              />

            </div>

            {/* Titre */}
            <div className="mb-8">

              <p className="mb-3 text-sm font-semibold text-primary">
                ESPACE UTILISATEUR
              </p>

              <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                Bienvenue sur AutoDesk
              </h2>

              <p className="mt-3 text-sm leading-6 text-slate-500">
                Connectez-vous pour accéder à votre espace de travail.
              </p>

            </div>


            {/* Formulaire */}
            <form onSubmit={handleSubmit} className="space-y-5">

              {/* Adresse e-mail */}
              <div>

                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Adresse e-mail
                </label>

                <div className="relative">

                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400">

                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="19"
                      height="19"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path d="m3 7 9 6 9-6" />
                    </svg>

                  </div>

                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="exemple@email.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    className="h-[52px] w-full rounded-xl border border-border bg-white pl-12 pr-4 text-sm text-foreground outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-primary focus:ring-4 focus:ring-blue-100"
                  />

                </div>

              </div>


              {/* Mot de passe */}
              <div>

                <div className="mb-2 flex items-center justify-between">

                  <label
                    htmlFor="password"
                    className="text-sm font-semibold text-slate-700"
                  >
                    Mot de passe
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      setMessage(
                        "La récupération du mot de passe sera configurée ultérieurement."
                      )
                    }
                    className="text-xs font-semibold text-primary transition hover:text-primary-hover"
                  >
                    Mot de passe oublié ?
                  </button>

                </div>

                <div className="relative">

                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400">

                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="19"
                      height="19"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="11" width="18" height="11" rx="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>

                  </div>

                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Entrez votre mot de passe"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    className="h-[52px] w-full rounded-xl border border-border bg-white pl-12 pr-12 text-sm text-foreground outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-primary focus:ring-4 focus:ring-blue-100"
                  />

                  {/* Afficher / masquer le mot de passe */}
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword
                        ? "Masquer le mot de passe"
                        : "Afficher le mot de passe"
                    }
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 flex items-center px-4 text-slate-400 transition hover:text-slate-700"
                  >

                    {showPassword ? (

                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="19"
                        height="19"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m3 3 18 18" />
                        <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                        <path d="M9.9 5.1A11.4 11.4 0 0 1 12 5c7 0 10 7 10 7a13 13 0 0 1-4 4.5" />
                        <path d="M6.6 6.6C3.6 8.5 2 12 2 12s3 7 10 7a10.8 10.8 0 0 0 3.4-.5" />
                      </svg>

                    ) : (

                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="19"
                        height="19"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>

                    )}

                  </button>

                </div>

              </div>


              {/* Message */}
              {message && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs leading-5 text-blue-800"
                >
                  {message}
                </div>
              )}


              {/* Bouton connexion */}
              <button
                type="submit"
                disabled={isLoading}
                className="group flex h-[52px] w-full items-center justify-center gap-3 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-lg shadow-blue-900/10 transition duration-200 hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-blue-900/20 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? "Connexion en cours..." : "Se connecter"}

                {!isLoading && (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="transition-transform group-hover:translate-x-1"
                  >
                    <path d="M5 12h14" />
                    <path d="m12 5 7 7-7 7" />
                  </svg>
                )}
              </button>

            </form>


            {/* Informations de sécurité */}
            <div className="mt-8 flex items-start gap-3 rounded-xl bg-surface-muted p-4">

              <div className="mt-0.5 text-accent">

                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>

              </div>

              <div>

                <p className="text-xs font-semibold text-slate-700">
                  Connexion sécurisée
                </p>

                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Votre espace est réservé aux utilisateurs autorisés de votre auto-école.
                </p>

              </div>

            </div>


            {/* Pied de page */}
            <div className="mt-10 text-center">

              <p className="text-xs text-slate-400">
                © 2026 AutoDesk. Tous droits réservés.
              </p>

              <p className="mt-2 text-[11px] text-slate-400">
                Gestion administrative et suivi pédagogique.
              </p>

              <p className="mt-4 text-xs text-slate-500">
                Découvrir les interfaces sans compte :{" "}
                <Link href="/demo/candidat" className="font-semibold text-blue-700 hover:text-blue-900">Espace candidat</Link>
                {" · "}
                <Link href="/demo/moniteur" className="font-semibold text-blue-700 hover:text-blue-900">Espace moniteur</Link>
              </p>

            </div>

          </div>

        </section>

      </div>

    </main>
  );
}
