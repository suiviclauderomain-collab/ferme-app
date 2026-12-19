import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import { messageBase, nombreFr } from '../format';
import { dateLongue } from '../interventions';
import { dans, joursAvant } from '../dates';
import { statutControle } from '../alertes';
import { lireMachines } from '../machines';
import Icone from '../components/Icones';
import FeuilleMachine from '../components/FeuilleMachine';
import OngletsEntretien from '../components/OngletsEntretien';
import FeuilleCompteurs from '../components/FeuilleCompteurs';
import { useData } from '../data';

export default function Entretien() {
  const navigate = useNavigate();
  const [machines, setMachines] = useState(null);
  const [dernier, setDernier] = useState({});
  const [nbBas, setNbBas] = useState(0);
  const [cuvesBasses, setCuvesBasses] = useState(0);
  const [rappels, setRappels] = useState([]);
  const [erreur, setErreur] = useState('');
  const [feuille, setFeuille] = useState(false);
  const [compteurs, setCompteurs] = useState(false);
  const { rechargerEntretien } = useData();

  const charger = useCallback(async () => {
    const [m, e, s, ra, cu, ni] = await Promise.all([
      lireMachines(),
      supabase.from('entretiens').select('machine_id, type, date').order('date', { ascending: false }).limit(500),
      supabase.from('stock_atelier').select('quantite, seuil'),
      supabase.from('rappels').select('machine_id, titre, echeance').eq('fait', false).order('echeance'),
      supabase.from('cuves').select('id, seuil_l'),
      supabase.from('niveaux_cuves').select('cuve_id, niveau'),
    ]);
    setCuvesBasses(
      cu.error || ni.error
        ? 0
        : (cu.data ?? []).filter((c) => {
            const n = (ni.data ?? []).find((x) => x.cuve_id === c.id);
            return n?.niveau != null && c.seuil_l != null && Number(n.niveau) < Number(c.seuil_l);
          }).length,
    );
    const err = m.error || e.error || s.error || ra.error;
    if (err) setErreur(messageBase(err));
    else setErreur('');
    setMachines(m.data ?? []);
    setRappels(ra.data ?? []);
    const d = {};
    (e.data ?? []).forEach((x) => {
      if (!d[x.machine_id]) d[x.machine_id] = x;
    });
    setDernier(d);
    setNbBas((s.data ?? []).filter((x) => Number(x.seuil) > 0 && Number(x.quantite) < Number(x.seuil)).length);
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  return (
    <>
      <header className="entete">
        <h1>Entretien</h1>
        <p className="aide">Choisissez la machine pour noter un entretien.</p>
      </header>
      <OngletsEntretien />

      {erreur && (
        <p className="erreur bandeau" role="alert">
          {erreur}
        </p>
      )}

      <div className="grille-tuiles">
        <Link to="/entretien/gasoil" className="tuile petite">
          <span className="tuile-icone sable">
            <Icone nom="cle" />
          </span>
          <span className="tuile-texte">
            <span className="tuile-titre petit">Gasoil &amp; AdBlue</span>
            <span className="tuile-sous">{cuvesBasses > 0 ? `${cuvesBasses} sous le seuil` : 'Niveaux des cuves'}</span>
          </span>
        </Link>
        <Link to="/entretien/stock" className="tuile petite">
          <span className="tuile-icone vert-clair">
            <Icone nom="panier" />
          </span>
          <span className="tuile-texte">
            <span className="tuile-titre petit">Stock atelier</span>
            <span className="tuile-sous">{nbBas === 0 ? 'Tout est en stock' : `${nbBas} sous le seuil`}</span>
          </span>
        </Link>
      </div>

      <button
        className="bouton contour grand"
        onClick={() => setCompteurs(true)}
        disabled={!machines || machines.filter((m) => m.genre !== 'Pulvérisateur').length === 0}
      >
        <Icone nom="cle" taille={20} />
        Saisir les heures des machines
      </button>

      <h2 className="titre-section">Machines</h2>
      <div className="liste-lignes">
        {machines === null && !erreur && <p className="aide">Chargement…</p>}
        {machines &&
          machines.map((m) => {
            const d = dernier[m.id];
            const pv = m.genre === 'Pulvérisateur';
            const sp = pv ? statutControle(m) : null;
            const prochain = rappels.find((r) => r.machine_id === m.id);
            const jp = prochain ? joursAvant(prochain.echeance) : null;
            return (
              <Link key={m.id} to={`/entretien/machine/${m.id}`} className="ligne-lien">
                <span className="pastille-icone bleu">
                  <Icone nom="cle" />
                </span>
                <span className="ligne-texte">
                  <span className="ligne-titre-h">
                    <span className="ligne-titre">{m.nom}</span>
                    {!pv && <span className="ligne-heures">{nombreFr.format(m.heures)} h</span>}
                  </span>
                  <span className="ligne-sous">
                    {pv
                      ? `Contrôle périodique · ${m.controle_echeance ? `échéance ${dateLongue(m.controle_echeance)}` : 'échéance à renseigner'}`
                      : d
                        ? `Dernier : ${d.type} · ${dateLongue(d.date)}`
                        : `${m.genre} · aucun entretien noté`}
                  </span>
                  {pv && (sp.etat === 'rappel' || sp.etat === 'retard') && (
                    <span className={'badge-niveau alone ' + (sp.etat === 'retard' ? 'urgent' : 'attention')}>
                      {sp.etat === 'retard' ? 'CONTRÔLE DÉPASSÉ' : 'RAPPEL : CONTRÔLE À PRÉVOIR'}
                    </span>
                  )}
                  {prochain && jp <= 30 && (
                    <span className={'badge-niveau alone ' + (jp <= 7 ? 'attention' : 'hiver')}>
                      {prochain.titre.toUpperCase()} · {dans(jp).toUpperCase()}
                    </span>
                  )}
                </span>
                <Icone nom="suivant" />
              </Link>
            );
          })}
        {machines && machines.length === 0 && !erreur && (
          <div className="carte vide">
            <span className="carte-titre">Aucune machine</span>
            <span className="aide">Ajoutez vos tracteurs et autres véhicules pour suivre leur entretien.</span>
          </div>
        )}
      </div>
      <button className="bouton pointille grand" onClick={() => setFeuille(true)}>
        <Icone nom="plus" taille={20} />
        Ajouter un véhicule
      </button>

      {compteurs && (
        <FeuilleCompteurs
          machines={machines.filter((m) => m.genre !== 'Pulvérisateur')}
          fermer={() => setCompteurs(false)}
          apres={async () => {
            setCompteurs(false);
            await charger();
            rechargerEntretien();
          }}
        />
      )}

      {feuille && (
        <FeuilleMachine
          fermer={() => setFeuille(false)}
          apres={async (_msg, id) => {
            setFeuille(false);
            if (id) navigate(`/entretien/machine/${id}`);
            else charger();
          }}
        />
      )}
    </>
  );
}
