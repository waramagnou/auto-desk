import { Save, UserRound } from "lucide-react";

const inputClass = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#101B35] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

export default function ProfileSettingsForm({
  action,
  person = {},
  email = "",
  roleLabel,
  updated = false,
  error = null,
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><UserRound size={21} /></span>
        <div>
          <h2 className="font-bold text-[#101B35]">Informations personnelles</h2>
          <p className="mt-1 text-xs text-slate-500">Modifie les coordonnées associées à ton compte {roleLabel?.toLowerCase() || "AutoDesk"}.</p>
        </div>
      </div>

      {updated && <p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Tes informations ont été mises à jour.</p>}
      {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <form action={action} className="mt-6 space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-semibold text-[#101B35]">Nom *</span>
            <input name="nom" type="text" required maxLength={100} defaultValue={person.nom || ""} className={inputClass} />
          </label>
          <label className="block">
            <span className="text-sm font-semibold text-[#101B35]">Prénom *</span>
            <input name="prenom" type="text" required maxLength={100} defaultValue={person.prenom || ""} className={inputClass} />
          </label>
          <label className="block">
            <span className="text-sm font-semibold text-[#101B35]">Date de naissance</span>
            <input name="date_naissance" type="date" defaultValue={person.date_naissance || ""} className={inputClass} />
          </label>
          <label className="block">
            <span className="text-sm font-semibold text-[#101B35]">Téléphone</span>
            <input name="telephone" type="tel" maxLength={40} defaultValue={person.telephone || ""} className={inputClass} />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-sm font-semibold text-[#101B35]">Adresse e-mail de connexion</span>
            <input type="email" value={email || person.email || ""} readOnly className={`${inputClass} cursor-not-allowed bg-slate-50 text-slate-500`} />
            <span className="mt-2 block text-xs leading-5 text-slate-400">Cette adresse est aussi utilisée pour la connexion. Pour la modifier, demande à l'administrateur de mettre à jour le compte utilisateur.</span>
          </label>
          <label className="block sm:col-span-2">
            <span className="text-sm font-semibold text-[#101B35]">Adresse</span>
            <textarea name="adresse" rows={3} maxLength={500} defaultValue={person.adresse || ""} className={inputClass} />
          </label>
        </div>
        <div className="flex justify-end border-t border-slate-100 pt-5">
          <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"><Save size={17} /> Enregistrer les informations</button>
        </div>
      </form>
    </section>
  );
}
