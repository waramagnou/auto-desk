import FormField from "@/components/forms/FormField";
import { formatDateTimeForInput } from "@/features/seances/queries";

export default function SeanceFields({ options, seance = null }) {
  const selectedCandidateExists = options.candidats.some(
    (item) => item.id === seance?.candidat_id
  );
  const selectedMonitorExists = options.moniteurs.some(
    (item) => item.id === seance?.moniteur_id
  );
  const selectedVehicleExists = options.vehicules.some(
    (item) => item.id === seance?.vehicule_id
  );

  return (
    <div className="space-y-7">
      <section>
        <h2 className="font-bold text-[#101B35]">Affectations</h2>
        <p className="mt-1 text-xs leading-5 text-slate-400">
          Chaque séance doit être liée à un candidat, un moniteur et un véhicule disponible.
        </p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <FormField label="Candidat" name="candidatId" as="select" required defaultValue={seance?.candidat_id || ""}>
            <option value="" disabled>Sélectionner un candidat</option>
            {seance?.candidat_id && !selectedCandidateExists && (
              <option value={seance.candidat_id}>Candidat actuellement affecté</option>
            )}
            {options.candidats.map((candidat) => (
              <option key={candidat.id} value={candidat.id}>{candidat.label}</option>
            ))}
          </FormField>
          <FormField label="Moniteur" name="moniteurId" as="select" required defaultValue={seance?.moniteur_id || ""}>
            <option value="" disabled>Sélectionner un moniteur</option>
            {seance?.moniteur_id && !selectedMonitorExists && (
              <option value={seance.moniteur_id}>Moniteur actuellement affecté</option>
            )}
            {options.moniteurs.map((moniteur) => (
              <option key={moniteur.id} value={moniteur.id}>{moniteur.label}</option>
            ))}
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Véhicule" name="vehiculeId" as="select" required defaultValue={seance?.vehicule_id || ""}>
              <option value="" disabled>Sélectionner un véhicule</option>
              {seance?.vehicule_id && !selectedVehicleExists && (
                <option value={seance.vehicule_id}>Véhicule actuellement affecté</option>
              )}
              {options.vehicules.map((vehicule) => (
                <option key={vehicule.id} value={vehicule.id}>
                  {vehicule.immatriculation} — {vehicule.marque} {vehicule.modele}
                </option>
              ))}
            </FormField>
          </div>
        </div>
      </section>

      <div className="border-t border-slate-100" />

      <section>
        <h2 className="font-bold text-[#101B35]">Planification</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <FormField
            label="Date et heure de début"
            name="dateHeureDebut"
            type="datetime-local"
            required
            defaultValue={formatDateTimeForInput(seance?.date_heure_debut) || formatDateTimeForInput(new Date().toISOString())}
          />
          <FormField
            label="Durée prévue (minutes)"
            name="dureePrevueMinutes"
            type="number"
            min="15"
            max="480"
            step="15"
            required
            defaultValue={seance?.duree_prevue_minutes || 60}
            hint="De 15 minutes à 8 heures."
          />
        </div>
      </section>

      <div className="border-t border-slate-100" />

      <section>
        <h2 className="font-bold text-[#101B35]">Observations</h2>
        <div className="mt-5">
          <FormField
            label="Note ou consigne (facultatif)"
            name="observations"
            as="textarea"
            rows={3}
            defaultValue={seance?.observations || ""}
            placeholder="Précisions utiles concernant cette séance..."
          />
        </div>
      </section>
    </div>
  );
}
