import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { messageBase } from '../format';
import { etatProcedure, formatHeures } from '../alertes';
import { lireMachines, tachesParDefaut } from '../machines';
import { useData } from '../data';
import Icone from '../components/Icones';
import OngletsEntretien from '../components/OngletsEntretien';
import FeuilleCompteurs from '../components/FeuilleCompteurs';
import FeuilleProcedure from '../components/FeuilleProcedure';

export default function Procedures() {
  const { rechargerEntretien } = useData();
  const [machines, setMachines] = useState(null);
  const [procedures, setProcedures] = useState([]);
  const [derniers, setDerniers] = useState([]);
  const [erreur, setErreur] = useState('');
  const [compteurs, setCompteurs] = useState(false);
  const [edition, setEdition] = useState(null); // { machine, type }
  const [message, setMessage] = useState('');

  const charger = useCallback(async () => {
    const [m, p, d] = await Promise.all([
      lireMachines(),
      supabase.from('modeles_entretien').select('machine_id, type, intervalle_h, derniere_h'),
      supabase.from('derniers_entretiens').select('machine_id, type, date, heures'),
    ]);
    const err = m.error || p.error || d.error;
    setErreur(err ? messageBase(err) : '');
    setMachines((m.data ?? []).filter((x) => x.genre !== 'Pulvérisateur'));
    setProcedures(p.data ?? []);
    setDerniers(d.data ?? []);
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  function afficher(texte) {
    setMessage(texte);
    setTimeout(() => setMessage(''), 3000);
  }

  async function apres(msg) {
    setEdition(null);
    setCompteurs(false);
    await charger();
    rechargerEntretien();
    afficher(msg);
  }

  return (
    <>
      <header className="entete">
        <h1>Entretien</h1>
        <p className="aide">Définissez à combien d’heures chaque entretien revient : l’application prévient quand il approche.</p>
      </header>
      <OngletsEntretien />

      {erreur && (
        <p className="erreur bandeau" role="alert">
          {erreur}
        </p>
      )}

      <button className="bouton principal grand" onClick={() => setCompteurs(true)} disabled={!machines || machines.length === 0}>
        <Icone nom="cle" taille={20} />
        Saisir les heures des machines
      </button>

      {machines === null && !erreur && <p className="aide">Chargement…</p>}
      {machines && machines.length === 0 && !erreur && (
        <div className="carte vide">
          <span className="carte-titre">Aucune machine</span>
          <span className="aide">Ajoutez d’abord vos machines dans l’onglet Machines.</span>
        </div>
      )}

      {(machines ?? []).map((m) => {
        const types = Array.isArray(m.taches) ? m.taches : tachesParDefaut(m.genre);
        return (
          <section key={m.id} className="proc-machine">
            <div className="proc-entete">
              <h2>{m.nom}</h2>
              <span className="ligne-heures">{formatHeures(m.heures)}</span>
            </div>
            <div className="liste-lignes">
              {types.map((t) => {
                const proc = procedures.find((p) => p.machine_id === m.id && p.type === t);
                const dernier = derniers.find((d) => d.machine_id === m.id && d.type === t);
                const e = etatProcedure(m, proc, dernier);
                return (
                  <button key={t} className="proc-ligne" onClick={() => setEdition({ machine: m, type: t, proc, dernier })}>
                    <span className="proc-texte">
                      <strong>{t}</strong>
                      <span>
                        {e.etat === 'aucune' && 'Pas de procédure définie'}
                        {e.etat === 'inconnue' && `Tous les ${formatHeures(e.intervalle)} · dernière fois à renseigner`}
                        {['ok', 'bientot', 'retard'].includes(e.etat) && `Tous les ${formatHeures(e.intervalle)} · prochain à ${formatHeures(e.prochain)}`}
                      </span>
                    </span>
                    {e.etat === 'retard' && <span className="badge-niveau urgent">EN RETARD DE {formatHeures(-e.reste).toUpperCase()}</span>}
                    {e.etat === 'bientot' && <span className="badge-niveau attention">DANS {formatHeures(e.reste).toUpperCase()}</span>}
                    {e.etat === 'ok' && <span className="proc-reste">{formatHeures(e.reste)}</span>}
                    {e.etat === 'aucune' && <Icone nom="plus" taille={20} />}
                  </button>
                );
              })}
              {types.length === 0 && <p className="aide">Aucun type d’entretien pour cette machine.</p>}
            </div>
          </section>
        );
      })}

      {compteurs && <FeuilleCompteurs machines={machines} fermer={() => setCompteurs(false)} apres={apres} />}
      {edition && (
        <FeuilleProcedure
          machine={edition.machine}
          type={edition.type}
          procedure={edition.proc}
          dernier={edition.dernier}
          fermer={() => setEdition(null)}
          apres={apres}
        />
      )}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </>
  );
}
