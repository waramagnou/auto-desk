import Link from "next/link";
import { AlertTriangle, Mail, RefreshCw } from "lucide-react";

export const metadata = {
  title: "Lien d'invitation invalide | AutoDesk",
};

export default async function InvitationErreurPage({ searchParams }) {
  const params = await searchParams;
  const raison = typeof params?.raison === "string" ? params.raison : "invalide";

  const expired = raison === "expire";
  const session = raison === "session";
  const format = raison === "format";

  let message = "Le lien d'invitation ne peut pas être validé.";
  if (expired) {
    message = "Ce lien a expiré, a déjà été utilisé ou n'est plus valide.";
  } else if (session) {
    message = "L'invitation a été traitée, mais la session de connexion n'a pas pu être créée.";
  } else if (format) {
    message = "Le lien reçu ne contient pas le jeton attendu par AutoDesk. Le modèle d'e-mail d'invitation Supabase doit être configuré pour transmettre le jeton sécurisé.";
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F6F8FC] px-4 py-10">
      <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <AlertTriangle size={26} />
        </div>
        <div className="mt-6 text-center">
          <h1 className="text-2xl font-bold text-[#101B35]">Impossible d'activer le compte</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">{message}</p>
        </div>

        <div className="mt-7 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-950">
          <div className="flex items-center gap-2 font-semibold">
            <Mail size={17} /> Que faire ?
          </div>
          <ol className="mt-3 list-decimal space-y-2 pl-5">
            <li>Demandez à l'administrateur de vérifier le modèle « Invite user » dans Supabase → Authentication → Email Templates.</li>
            <li>Le lien doit transmettre <code className="rounded bg-white px-1 py-0.5">token_hash</code> et <code className="rounded bg-white px-1 py-0.5">type=invite</code> à <code className="rounded bg-white px-1 py-0.5">/auth/confirm</code>.</li>
            <li>Demandez ensuite à l'administrateur de renvoyer une nouvelle invitation. Les liens déjà cliqués ou expirés ne peuvent généralement plus être réutilisés.</li>
          </ol>
        </div>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Link href="/connexion" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700">
            Retour à la connexion
          </Link>
          <Link href="/" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
            <RefreshCw size={16} /> Accueil AutoDesk
          </Link>
        </div>
      </section>
    </main>
  );
}
