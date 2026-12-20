import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import { useData } from '../data';
import { messageBase } from '../format';
import { MAX_PHOTOS, envoyerPhotos, messagePhoto, reduirePhoto, retirerPhotos } from '../photos';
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
  const [photos, setPhotos] = useState([]); // { blob, apercu }
  const [lecture, setLecture] = useState(false);
  const champPhoto = useRef(null);

  useEffect(() => {
    supabase
      .from('machines')
      .select('id, nom')
      .order('nom')
      .then(({ data }) => setMachines(data ?? []));
  }, []);

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.apercu)), []); // eslint-disable-line react-hooks/exhaustive-deps

  async function choisirPhotos(ev) {
    const fichiers = Array.from(ev.target.files ?? []).slice(0, MAX_PHOTOS - photos.length);
    ev.target.value = '';
    if (!fichiers.length) return;
    setErreur('');
    setLecture(true);
    try {
      const nouvelles = [];
      for (const f of fichiers) {
        const blob = await reduirePhoto(f);
        nouvelles.push({ blob, apercu: URL.createObjectURL(blob) });
      }
      setPhotos((ancien) => [...ancien, ...nouvelles].slice(0, MAX_PHOTOS));
    } catch {
      setErreur('Impossible de lire cette photo. Essayez-en une autre (format JPEG ou PNG).');
    }
    setLecture(false);
  }

  function retirerPhoto(i) {
    URL.revokeObjectURL(photos[i].apercu);
    setPhotos(photos.filter((_, j) => j !== i));
  }

  const duneAnnee = parcelles.filter((p) => p.recolte === recolte);

  async function enregistrer(ev) {
    ev.preventDefault();
    setErreur('');
    if (!titre.trim()) return setErreur('Indiquez ce qui se passe.');
    if (lieu === AUTRE && !precision.trim()) return setErreur('Précisez le matériel ou la parcelle concerné.');
    setEnvoi(true);
    let chemins = [];
    if (photos.length) {
      try {
        chemins = await envoyerPhotos(photos.map((p) => p.blob));
      } catch (e) {
        setEnvoi(false);
        return setErreur(messagePhoto(e));
      }
    }
    const fiche = {
      genre,
      niveau,
      titre: titre.trim(),
      lieu: lieu === AUTRE ? precision.trim() : lieu || null,
      details: details.trim() || null,
    };
    if (chemins.length) fiche.photos = chemins;
    const { error } = await supabase.from('pannes').insert(fiche);
    setEnvoi(false);
    if (error) {
      await retirerPhotos(chemins);
      return setErreur(chemins.length ? messageBase(error) : error.message);
    }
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

        <div className="champ">
          Photos (facultatif)
          <div className="photos-saisie">
            {photos.map((p, i) => (
              <span key={p.apercu} className="photo-mini">
                <img src={p.apercu} alt={`Photo ${i + 1}`} />
                <button type="button" aria-label={`Retirer la photo ${i + 1}`} onClick={() => retirerPhoto(i)}>
                  ×
                </button>
              </span>
            ))}
            {photos.length < MAX_PHOTOS && (
              <button type="button" className="photo-ajout" onClick={() => champPhoto.current?.click()} disabled={lecture}>
                <Icone nom="photo" taille={26} />
                <span>{lecture ? 'Lecture…' : photos.length ? 'Ajouter' : 'Ajouter une photo'}</span>
              </button>
            )}
          </div>
          <input ref={champPhoto} type="file" accept="image/*" multiple hidden onChange={choisirPhotos} />
          <span className="aide">Jusqu’à {MAX_PHOTOS} photos : prises avec l’appareil photo ou choisies dans la galerie.</span>
        </div>

        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}
        <button className="bouton principal grand" disabled={envoi || lecture}>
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
