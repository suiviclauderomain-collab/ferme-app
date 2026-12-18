import { useMemo, useState } from 'react';
import { supabase } from '../supabase';
import { comparer, lireNombre } from '../format';

function traduireErreur(error) {
  if (/row-level security|permission denied/i.test(error.message)) {
    return 'Refusé : seul Romain peut modifier l’assolement.';
  }
  return error.message;
}

export default function FeuilleParcelle({ parcelle, recolte, parcelles, fermer, apres }) {
  const nouvelle = !parcelle;
  const [nom, setNom] = useState(parcelle?.nom ?? '');
  const [village, setVillage] = useState(parcelle?.village ?? '');
  const [culture, setCulture] = useState(parcelle?.culture ?? '');
  const [surface, setSurface] = useState(
    parcelle?.surface_ha != null ? String(parcelle.surface_ha).replace('.', ',') : '',
  );
  const [precedent, setPrecedent] = useState(parcelle?.precedent ?? '');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const villages = useMemo(() => [...new Set(parcelles.map((p) => p.village).filter(Boolean))].sort(comparer), [parcelles]);
  const cultures = useMemo(
    () => [...new Set(parcelles.flatMap((p) => [p.culture, p.precedent]).filter(Boolean))].sort(comparer),
    [parcelles],
  );

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    if (!nom.trim()) return setErreur('Indiquez le nom de la parcelle.');
    if (!village.trim()) return setErreur('Indiquez la commune.');
    let surfaceHa = null;
    if (surface.trim() !== '') {
      surfaceHa = lireNombre(surface);
      if (Number.isNaN(surfaceHa) || surfaceHa < 0 || surfaceHa >= 10000) {
        return setErreur('La surface doit être un nombre d’hectares, par exemple 12,5.');
      }
    }
    const champs = {
      nom: nom.trim(),
      village: village.trim(),
      culture: culture.trim() || null,
      surface_ha: surfaceHa,
      precedent: precedent.trim() || null,
    };
    setEnvoi(true);
    const requete = nouvelle
      ? supabase.from('parcelles').insert({ ...champs, recolte }).select('id')
      : supabase.from('parcelles').update(champs).eq('id', parcelle.id).select('id');
    const { data, error } = await requete;
    setEnvoi(false);
    if (error) return setErreur(traduireErreur(error));
    if (!data || data.length === 0) return setErreur('Refusé : seul Romain peut modifier l’assolement.');
    await apres(nouvelle ? 'Parcelle ajoutée' : 'Parcelle modifiée');
  }

  async function supprimer() {
    const ok = window.confirm(
      `Supprimer la parcelle « ${parcelle.nom} » de la récolte ${parcelle.recolte} ?\n\n` +
        'Les interventions enregistrées sur cette parcelle seront supprimées aussi. Cette action est définitive.',
    );
    if (!ok) return;
    setEnvoi(true);
    const { data, error } = await supabase.from('parcelles').delete().eq('id', parcelle.id).select('id');
    setEnvoi(false);
    if (error) return setErreur(traduireErreur(error));
    if (!data || data.length === 0) return setErreur('Refusé : seul Romain peut supprimer une parcelle.');
    await apres('Parcelle supprimée');
  }

  return (
    <>
      <button className="voile sombre" aria-label="Fermer" onClick={fermer} />
      <form className="feuille" role="dialog" aria-label={nouvelle ? 'Nouvelle parcelle' : 'Modifier la parcelle'} onSubmit={enregistrer}>
        <h2 className="feuille-titre">{nouvelle ? `Nouvelle parcelle ${recolte}` : 'Modifier la parcelle'}</h2>
        <label className="champ">
          Nom
          <input value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="off" />
        </label>
        <label className="champ">
          Commune
          <input value={village} onChange={(e) => setVillage(e.target.value)} list="liste-communes" autoComplete="off" />
          <datalist id="liste-communes">
            {villages.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </label>
        <div className="deux-colonnes">
          <label className="champ">
            Culture
            <input value={culture} onChange={(e) => setCulture(e.target.value)} list="liste-cultures" autoComplete="off" />
            <datalist id="liste-cultures">
              {cultures.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="champ">
            Surface (ha)
            <input value={surface} onChange={(e) => setSurface(e.target.value)} inputMode="decimal" autoComplete="off" />
          </label>
        </div>
        <label className="champ">
          Précédent (culture de l’an dernier)
          <input value={precedent} onChange={(e) => setPrecedent(e.target.value)} list="liste-cultures" autoComplete="off" />
        </label>
        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}
        <div className="boutons">
          <button className="bouton principal" disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </button>
          <button type="button" className="bouton" onClick={fermer}>
            Annuler
          </button>
        </div>
        {!nouvelle && (
          <button type="button" className="bouton danger" onClick={supprimer} disabled={envoi}>
            Supprimer cette parcelle
          </button>
        )}
      </form>
    </>
  );
}
