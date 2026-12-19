import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import { useData } from '../data';
import Icone from '../components/Icones';

const AUTRE = '__autre__';
const NIVEAUX = [
  { cle: 'urgent', titre: 'Urgent', sous: 'Revient sur le tableau de bord de l’accueil', classe: 'urgent' },
  { cle: 'hiver', titre: 'Entretien d’hiver', sous: 'À consulter pour les travaux de l’hiver', classe: 'hiver' },
];

export default function PanneNouvelle() {
  const navigate = useNavigate();
  const { parcelles, recolte, rechargerPannes } = useData();
  const [machines, setMachines] = useState([]);
  const [genre, setGenre] = useState('panne');
  const [titre, setTitre] = useState('');
  const [lieu, setLieu] = useState('');
  const [precision, setPrecision] = useState('');
  const [niveau, setNiveau] = useState('urgent');
  const [details, setDetails] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    supabase
      .from('machines')
      .select('id, nom')
      .order('nom')
      .then(({ data }) => setMachines(data ?? []));
  }, []);

  const duneAnnee = parcelles.filter((p) => p.recolte === recolte);

  async function enregistrer(ev) {
    ev.preventDefault();
    setErreur('');
    if (!titre.trim()) return setErreur('Indiquez ce qui se passe.');
    if (lieu === AUTRE && !precision.trim()) return setErreur('Précisez le matériel ou la parcelle concerné.');
    setEnvoi(true);
    const { error } = await supabase.from('pannes').insert({
      genre,
      niveau,
      titre: titre.trim(),
      lieu: lieu === AUTRE ? precision.trim() : lieu || null,
      details: details.trim() || null,
    });
    setEnvoi(false);
    if (error) return setErreur(error.message);
    await rechargerPannes();
    navigate('/pannes');
  }

  return (
    <>
      <header className="entete parcelle-entete">
        <Link to="/pannes" className="retour" aria-label="Retour aux pannes et observations">
          <Icone nom="retour" />
        </Link>
        <div className="parcelle-titres">
          <h1>Signaler</h1>
        </div>
      </header>

      <form className="formulaire" onSubmit={enregistrer}>
        <div className="puces" role="group" aria-label="Type de fiche">
          {[
            ['panne', 'Panne de matériel'],
            ['observation', 'Observation au champ'],
          ].map(([cle, libelle]) => (
            <button
              type="button"
              key={cle}
              className={'puce' + (genre === cle ? ' choisie' : '')}
              aria-pressed={genre === cle}
              onClick={() => setGenre(cle)}
            >
              {libelle}
            </button>
          ))}
        </div>

        <label className="champ">
          Que se passe-t-il ?
          <input
            value={titre}
            onChange={(e) => setTitre(e.target.value)}
            placeholder="Ex. : fuite sur la rampe, rouille sur blé"
            autoComplete="off"
          />
        </label>

        <label className="champ">
          Matériel ou parcelle concerné
          <select value={lieu} onChange={(e) => setLieu(e.target.value)}>
            <option value="">Non précisé</option>
            {machines.length > 0 && (
              <optgroup label="Matériel">
                {machines.map((m) => (
                  <option key={m.id} value={m.nom}>
                    {m.nom}
                  </option>
                ))}
              </optgroup>
            )}
            {duneAnnee.length > 0 && (
              <optgroup label={`Parcelles ${recolte}`}>
                {duneAnnee.map((p) => (
                  <option key={p.id} value={`${p.village} · ${p.nom}`}>
                    {p.village} · {p.nom}
                  </option>
                ))}
              </optgroup>
            )}
            <option value={AUTRE}>Autre (préciser)</option>
          </select>
        </label>
        {lieu === AUTRE && (
          <label className="champ">
            Précisez
            <input value={precision} onChange={(e) => setPrecision(e.target.value)} placeholder="Ex. : herse, bâtiment, chemin…" autoComplete="off" />
          </label>
        )}

        <div className="champ">
          Niveau
          <div className="niveaux">
            {NIVEAUX.map((n) => (
              <button
                type="button"
                key={n.cle}
                className={'niveau ' + n.classe + (niveau === n.cle ? ' choisi' : '')}
                aria-pressed={niveau === n.cle}
                onClick={() => setNiveau(n.cle)}
              >
                <strong>{n.titre}</strong>
                <span>{n.sous}</span>
              </button>
            ))}
          </div>
        </div>

        <label className="champ">
          Détails
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={4}
            placeholder="Ce que vous avez vu, ce qu’il faut faire… (ex. : eau stagnante, gros caillou, betteraves montées, rouille)"
          />
        </label>

        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}
        <button className="bouton principal grand" disabled={envoi}>
          {envoi ? 'Enregistrement…' : 'Enregistrer'}
        </button>
        <p className="note-centre">
          {niveau === 'urgent'
            ? 'Cette fiche s’affichera dans « À traiter en urgence » sur l’accueil.'
            : 'Cette fiche sera classée dans les entretiens d’hiver.'}
        </p>
      </form>
    </>
  );
}
