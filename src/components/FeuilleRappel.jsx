import { useState } from 'react';
import { supabase } from '../supabase';
import { lireNombre, messageBase } from '../format';
import { aujourdhui, dateLongue } from '../interventions';
import { ajouterJours } from '../dates';

const RACCOURCIS = [30, 90, 180, 365];

export default function FeuilleRappel({ machine, propositions, fermer, apres }) {
  const [titre, setTitre] = useState('');
  const [jours, setJours] = useState('90');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const n = lireNombre(jours);
  const valide = !Number.isNaN(n) && Number.isInteger(n) && n >= 1 && n <= 3650;
  const date = valide ? ajouterJours(aujourdhui(), n) : null;

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    if (!titre.trim()) return setErreur('Indiquez quel entretien programmer.');
    if (!valide) return setErreur('Indiquez un nombre de jours entier, par exemple 90.');
    setEnvoi(true);
    const { error } = await supabase.from('rappels').insert({ machine_id: machine.id, titre: titre.trim(), echeance: date });
    setEnvoi(false);
    if (error) return setErreur(messageBase(error));
    await apres(`Entretien programmé le ${dateLongue(date)}`);
  }

  return (
    <>
      <button className="voile sombre" aria-label="Fermer" onClick={fermer} />
      <form className="feuille" role="dialog" aria-label="Programmer un entretien" onSubmit={enregistrer}>
        <div className="feuille-entete">
          <h2 className="feuille-titre">Programmer un entretien</h2>
          <span className="aide">{machine.nom}</span>
        </div>
        <label className="champ">
          Quel entretien ?
          <input value={titre} onChange={(e) => setTitre(e.target.value)} list="liste-propositions" placeholder="Ex. : vidange moteur" autoComplete="off" />
          <datalist id="liste-propositions">
            {propositions.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </label>
        <label className="champ">
          Dans combien de jours ?
          <input inputMode="numeric" value={jours} onChange={(e) => setJours(e.target.value)} autoComplete="off" />
        </label>
        <div className="puces">
          {RACCOURCIS.map((j) => (
            <button type="button" key={j} className={'puce' + (String(j) === jours.trim() ? ' choisie' : '')} onClick={() => setJours(String(j))}>
              {j} j
            </button>
          ))}
        </div>
        <div className="pv-rappel">
          <span>Rappel prévu le</span>
          <strong>{date ? dateLongue(date) : '—'}</strong>
        </div>
        <span className="aide">Une semaine avant la date, le rappel apparaît dans « À traiter en urgence » sur l’accueil.</span>
        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}
        <div className="boutons colonne">
          <button className="bouton principal grand" disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Programmer'}
          </button>
          <button type="button" className="bouton grand" onClick={fermer}>
            Annuler
          </button>
        </div>
      </form>
    </>
  );
}
