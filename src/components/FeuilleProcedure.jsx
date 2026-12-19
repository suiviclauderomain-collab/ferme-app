import { useState } from 'react';
import { supabase } from '../supabase';
import { lireNombre, messageBase } from '../format';
import { dateLongue } from '../interventions';
import { formatHeures } from '../alertes';

export default function FeuilleProcedure({ machine, type, procedure, dernier, fermer, apres }) {
  const txt = (v) => (v == null ? '' : String(v).replace('.', ','));
  const [intervalle, setIntervalle] = useState(txt(procedure?.intervalle_h));
  const [derniere, setDerniere] = useState(txt(procedure?.derniere_h));
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    const i = intervalle.trim() === '' ? null : lireNombre(intervalle);
    const d = derniere.trim() === '' ? null : lireNombre(derniere);
    if (i !== null && (Number.isNaN(i) || i <= 0)) return setErreur('L’intervalle doit être un nombre d’heures, par exemple 350.');
    if (d !== null && (Number.isNaN(d) || d < 0)) return setErreur('Les heures de la dernière réalisation doivent être un nombre.');
    setEnvoi(true);
    const { error } = await supabase
      .from('modeles_entretien')
      .upsert({ machine_id: machine.id, type, intervalle_h: i, derniere_h: d }, { onConflict: 'machine_id,type' });
    setEnvoi(false);
    if (error) return setErreur(messageBase(error));
    await apres(i === null ? 'Procédure retirée' : 'Procédure enregistrée');
  }

  return (
    <>
      <button className="voile sombre" aria-label="Fermer" onClick={fermer} />
      <form className="feuille" role="dialog" aria-label="Procédure d’entretien" onSubmit={enregistrer}>
        <div className="feuille-entete">
          <h2 className="feuille-titre">{type}</h2>
          <span className="aide">
            {machine.nom} · compteur actuel {formatHeures(machine.heures)}
          </span>
        </div>
        <label className="champ">
          À faire tous les … heures
          <input inputMode="decimal" value={intervalle} onChange={(e) => setIntervalle(e.target.value)} placeholder="Ex. : 350" autoComplete="off" />
          <span className="aide">Laissez vide si cet entretien ne se fait pas à intervalle fixe.</span>
        </label>
        <label className="champ">
          Dernière réalisation à … heures
          <input inputMode="decimal" value={derniere} onChange={(e) => setDerniere(e.target.value)} placeholder="Ex. : 4 500" autoComplete="off" />
          <span className="aide">
            {dernier
              ? `Dernier entretien noté dans l’application : ${formatHeures(dernier.heures)} le ${dateLongue(dernier.date)} (c’est celui-ci qui est utilisé s’il est plus récent).`
              : 'Aucun entretien de ce type noté dans l’application : indiquez ici le compteur de la dernière fois, pour que le calcul démarre.'}
          </span>
        </label>
        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}
        <div className="boutons colonne">
          <button className="bouton principal grand" disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </button>
          <button type="button" className="bouton grand" onClick={fermer}>
            Annuler
          </button>
        </div>
      </form>
    </>
  );
}
