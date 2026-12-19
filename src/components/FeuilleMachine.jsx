import { useState } from 'react';
import { supabase } from '../supabase';
import { lireNombre, messageBase } from '../format';

export const GENRES = ['Tracteur', 'Moissonneuse-batteuse', 'Télescopique', 'Pulvérisateur', 'Remorque', 'Outil', 'Autre'];

export default function FeuilleMachine({ machine, fermer, apres }) {
  const nouvelle = !machine;
  const [nom, setNom] = useState(machine?.nom ?? '');
  const [genre, setGenre] = useState(machine?.genre ?? 'Tracteur');
  const [heures, setHeures] = useState(machine ? String(machine.heures ?? 0).replace('.', ',') : '');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    if (!nom.trim()) return setErreur('Indiquez le nom de la machine.');
    const h = heures.trim() === '' ? 0 : lireNombre(heures);
    if (Number.isNaN(h) || h < 0) return setErreur('Le compteur doit être un nombre d’heures, par exemple 4820.');
    const champs = { nom: nom.trim(), genre, heures: h };
    setEnvoi(true);
    const requete = nouvelle
      ? supabase.from('machines').insert(champs).select('id')
      : supabase.from('machines').update(champs).eq('id', machine.id).select('id');
    const { data, error } = await requete;
    setEnvoi(false);
    if (error) return setErreur(messageBase(error));
    if (!data || data.length === 0) return setErreur('Enregistrement refusé.');
    await apres(nouvelle ? 'Machine ajoutée' : 'Machine modifiée', nouvelle ? data[0].id : null);
  }

  async function supprimer() {
    if (
      !window.confirm(
        `Supprimer « ${machine.nom} » ?\n\nSon historique d’entretien sera supprimé aussi. Cette action est définitive.`,
      )
    )
      return;
    setEnvoi(true);
    const { data, error } = await supabase.from('machines').delete().eq('id', machine.id).select('id');
    setEnvoi(false);
    if (error) return setErreur(messageBase(error));
    if (!data || data.length === 0) return setErreur('Suppression refusée.');
    await apres('Machine supprimée', 'supprimee');
  }

  return (
    <>
      <button className="voile sombre" aria-label="Fermer" onClick={fermer} />
      <form className="feuille" role="dialog" aria-label={nouvelle ? 'Nouvelle machine' : 'Modifier la machine'} onSubmit={enregistrer}>
        <h2 className="feuille-titre">{nouvelle ? 'Ajouter un véhicule' : 'Modifier la machine'}</h2>
        <label className="champ">
          Nom
          <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. : 720 Romain" autoComplete="off" />
        </label>
        <div className="deux-colonnes">
          <label className="champ">
            Type
            <select value={genre} onChange={(e) => setGenre(e.target.value)}>
              {GENRES.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label className="champ">
            Compteur (h)
            <input value={heures} onChange={(e) => setHeures(e.target.value)} inputMode="decimal" autoComplete="off" />
          </label>
        </div>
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
            Supprimer cette machine
          </button>
        )}
      </form>
    </>
  );
}
