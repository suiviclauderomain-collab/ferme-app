import { useState } from 'react';
import { supabase } from '../supabase';
import { lireNombre, messageBase, nombreFr } from '../format';

export default function FeuilleCompteurs({ machines, fermer, apres }) {
  const [saisies, setSaisies] = useState(() => Object.fromEntries(machines.map((m) => [m.id, String(m.heures ?? 0).replace('.', ',')])));
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    const modifs = [];
    for (const m of machines) {
      const brut = (saisies[m.id] ?? '').trim();
      const n = lireNombre(brut);
      if (brut === '' || Number.isNaN(n) || n < 0) return setErreur(`Le compteur de « ${m.nom} » doit être un nombre d’heures.`);
      if (n < Number(m.heures)) {
        return setErreur(`« ${m.nom} » : ${nombreFr.format(n)} h est inférieur au compteur actuel (${nombreFr.format(m.heures)} h). Pour corriger une erreur, utilisez « Modifier la machine ».`);
      }
      if (n !== Number(m.heures)) modifs.push([m.id, n]);
    }
    if (modifs.length === 0) return fermer();
    setEnvoi(true);
    const resultats = await Promise.all(modifs.map(([id, heures]) => supabase.from('machines').update({ heures }).eq('id', id).select('id')));
    setEnvoi(false);
    const echec = resultats.find((r) => r.error);
    if (echec) return setErreur(messageBase(echec.error));
    if (resultats.some((r) => !r.data?.length)) return setErreur('Enregistrement refusé.');
    await apres(modifs.length > 1 ? 'Compteurs mis à jour' : 'Compteur mis à jour');
  }

  return (
    <>
      <button className="voile sombre" aria-label="Fermer" onClick={fermer} />
      <form className="feuille" role="dialog" aria-label="Relevé des compteurs" onSubmit={enregistrer}>
        <div className="feuille-entete">
          <h2 className="feuille-titre">{machines.length > 1 ? 'Relevé des compteurs' : 'Compteur d’heures'}</h2>
          <span className="aide">Tapez les heures lues au compteur : les entretiens qui approchent s’affichent sur l’accueil.</span>
        </div>
        {machines.map((m) => (
          <label key={m.id} className="champ">
            {m.nom} <span className="aide">(actuellement {nombreFr.format(m.heures)} h)</span>
            <input
              inputMode="decimal"
              value={saisies[m.id]}
              onChange={(e) => setSaisies({ ...saisies, [m.id]: e.target.value })}
              onFocus={(e) => e.target.select()}
              autoComplete="off"
            />
          </label>
        ))}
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
