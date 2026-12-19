import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import { messageBase, nombreFr } from '../format';
import { dateLongue } from '../interventions';
import Icone from '../components/Icones';
import FeuilleMachine from '../components/FeuilleMachine';

export default function Entretien() {
  const navigate = useNavigate();
  const [machines, setMachines] = useState(null);
  const [dernier, setDernier] = useState({});
  const [nbBas, setNbBas] = useState(0);
  const [erreur, setErreur] = useState('');
  const [feuille, setFeuille] = useState(false);

  const charger = useCallback(async () => {
    const [m, e, s] = await Promise.all([
      supabase.from('machines').select('id, nom, genre, heures').order('nom'),
      supabase.from('entretiens').select('machine_id, type, date').order('date', { ascending: false }).limit(500),
      supabase.from('stock_atelier').select('quantite, seuil'),
    ]);
    const err = m.error || e.error || s.error;
    if (err) setErreur(messageBase(err));
    else setErreur('');
    setMachines(m.data ?? []);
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
            <span className="tuile-sous">Bientôt disponible</span>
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

      <h2 className="titre-section">Machines</h2>
      <div className="liste-lignes">
        {machines === null && !erreur && <p className="aide">Chargement…</p>}
        {machines &&
          machines.map((m) => {
            const d = dernier[m.id];
            return (
              <Link key={m.id} to={`/entretien/machine/${m.id}`} className="ligne-lien">
                <span className="pastille-icone bleu">
                  <Icone nom="cle" />
                </span>
                <span className="ligne-texte">
                  <span className="ligne-titre-h">
                    <span className="ligne-titre">{m.nom}</span>
                    <span className="ligne-heures">{nombreFr.format(m.heures)} h</span>
                  </span>
                  <span className="ligne-sous">{d ? `Dernier : ${d.type} · ${dateLongue(d.date)}` : `${m.genre} · aucun entretien noté`}</span>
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
