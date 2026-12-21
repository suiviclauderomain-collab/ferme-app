import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { useData } from '../data';
import { ilYa } from '../format';
import { adressesPhotos } from '../photos';
import Icone from '../components/Icones';

export const NIVEAUX = {
  urgent: { badge: 'URGENT', libelle: 'Urgent' },
  hiver: { badge: 'ENTRETIEN HIVER', libelle: 'Entretien hiver' },
};

function Photos({ chemins }) {
  const [liste, setListe] = useState(null);
  const [grande, setGrande] = useState(null);
  useEffect(() => {
    let annule = false;
    adressesPhotos(chemins).then((r) => !annule && setListe(r));
    return () => {
      annule = true;
    };
  }, [chemins]);
  if (!liste || liste.length === 0) return null;
  return (
    <>
      <div className="photos-fiche">
        {liste.map((p, i) => (
          <button key={p.chemin} className="photo-mini grande-vignette" aria-label={`Agrandir la photo ${i + 1}`} onClick={() => setGrande(p.url)}>
            <img src={p.url} alt={`Photo ${i + 1}`} />
          </button>
        ))}
      </div>
      {grande && (
        <div className="photo-plein" role="dialog" aria-label="Photo agrandie" onClick={() => setGrande(null)}>
          <img src={grande} alt="Photo agrandie" />
          <button className="bouton principal" onClick={() => setGrande(null)}>
            Fermer
          </button>
        </div>
      )}
    </>
  );
}

export default function Pannes() {
  const { pannes, rechargerPannes } = useData();
  const [filtre, setFiltre] = useState('tout');
  const [ouvert, setOuvert] = useState(null);
  const [derniere, setDerniere] = useState(null); // { id, titre }
  const [erreur, setErreur] = useState('');
  const minuteur = useRef(null);

  useEffect(() => () => clearTimeout(minuteur.current), []);

  const nU = pannes.filter((x) => x.niveau === 'urgent').length;
  const nH = pannes.filter((x) => x.niveau === 'hiver').length;
  const liste = pannes
    .filter((x) => filtre === 'tout' || x.niveau === filtre)
    .sort((a, b) => (a.niveau === b.niveau ? 0 : a.niveau === 'urgent' ? -1 : 1));

  async function marquer(id, realise) {
    setErreur('');
    if (id.startsWith('semence-')) return marquerSemence(id.slice(8), realise);
    const { data, error } = await supabase.from('pannes').update({ realise }).eq('id', id).select('id');
    if (error) return setErreur(error.message);
    if (!data || data.length === 0) return setErreur('Modification refusée : vos droits ne le permettent pas.');
    await rechargerPannes();
    return true;
  }

  // Alerte semence : on note « traitée » dans le semis, la parcelle reste en semence
  async function marquerSemence(id, traitee) {
    const { data: lu, error: e1 } = await supabase.from('interventions').select('details').eq('id', id).maybeSingle();
    if (e1) return setErreur(e1.message);
    const details = { ...(lu?.details || {}) };
    if (traitee) details.semence_traitee = true;
    else delete details.semence_traitee;
    const { data, error } = await supabase.from('interventions').update({ details }).eq('id', id).select('id');
    if (error) return setErreur(error.message);
    if (!data || data.length === 0) return setErreur('Modification refusée : vos droits ne le permettent pas.');
    await rechargerPannes();
    return true;
  }

  async function realise(x) {
    setOuvert(null);
    if (await marquer(x.id, true)) {
      setDerniere(x.id);
      clearTimeout(minuteur.current);
      minuteur.current = setTimeout(() => setDerniere(null), 6000);
    }
  }

  async function annuler() {
    const id = derniere;
    setDerniere(null);
    clearTimeout(minuteur.current);
    await marquer(id, false);
  }

  const filtres = [
    ['tout', `Tout ${pannes.length}`],
    ['urgent', `Urgent ${nU}`],
    ['hiver', `Entretien hiver ${nH}`],
  ];

  return (
    <>
      <header className="entete">
        <h1>Pannes &amp; observations</h1>
        <p className="aide">Touchez une fiche pour la marquer comme réalisée.</p>
      </header>

      <div className="puces" role="group" aria-label="Filtrer">
        {filtres.map(([cle, libelle]) => (
          <button
            key={cle}
            className={'puce' + (filtre === cle ? ' choisie' : '')}
            aria-pressed={filtre === cle}
            onClick={() => {
              setFiltre(cle);
              setOuvert(null);
            }}
          >
            {libelle}
          </button>
        ))}
      </div>

      {erreur && (
        <p className="erreur bandeau" role="alert">
          {erreur}
        </p>
      )}

      <div className="liste-lignes">
        {liste.map((x) => {
          const ouverte = ouvert === x.id;
          const urgent = x.niveau === 'urgent';
          return (
            <div key={x.id} className={'fiche-panne' + (ouverte ? ' ouverte' : '')}>
              <button className="fiche-tete" aria-expanded={ouverte} onClick={() => setOuvert(ouverte ? null : x.id)}>
                <span className="fiche-texte">
                  <span className="fiche-haut">
                    <span className={'badge-niveau ' + (urgent ? 'urgent' : 'hiver')}>{NIVEAUX[x.niveau]?.badge}</span>
                    <span className="fiche-genre">
                      {x.genre === 'panne' ? 'Panne' : x.genre === 'semence' ? 'Semence' : 'Observation'}
                      {x.lieu ? ` · ${x.lieu}` : ''}
                    </span>
                  </span>
                  <span className="fiche-titre">{x.titre}</span>
                  <span className="fiche-meta">
                    {x.source === 'semence' ? `Récolte ${x.intervention.parcelles.recolte} · à partir du 15 juin` : (
                      <>
                        {x.profiles?.nom ? `${x.profiles.nom} · ` : ''}
                        {ilYa(x.cree_le)}
                      </>
                    )}
                    {x.photos?.length ? ` · ${x.photos.length} photo${x.photos.length > 1 ? 's' : ''}` : ''}
                  </span>
                </span>
                <span className={'fiche-fleche' + (ouverte ? ' haut' : '')}>
                  <Icone nom="chevron" />
                </span>
              </button>
              {ouverte && (
                <div className="fiche-corps">
                  {x.details && <p className="fiche-details">{x.details}</p>}
                  {x.source === 'semence' && (
                    <Link to={`/saisie/parcelle/${x.intervention.parcelles.id}`} className="lien-parcelle">
                      Ouvrir la fiche de la parcelle et tous ses commentaires
                    </Link>
                  )}
                  {x.photos?.length > 0 && <Photos chemins={x.photos} />}
                  <span className="aide">Une fois réparé ou traité, la fiche disparaît de cette liste.</span>
                  <div className="boutons">
                    <button className="bouton principal grand" onClick={() => realise(x)}>
                      <Icone nom="coche" taille={20} epaisseur={2.4} />
                      Réalisé
                    </button>
                    <button className="bouton grand" onClick={() => setOuvert(null)}>
                      Fermer
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {liste.length === 0 && (
          <div className="vide-ok">
            <span className="vide-ok-icone">
              <Icone nom="coche" taille={28} epaisseur={2.4} />
            </span>
            <strong>Rien à traiter ici</strong>
            <span className="aide">Toutes les fiches de cette liste sont réalisées.</span>
          </div>
        )}
      </div>

      <Link to="/pannes/nouveau" className="bouton principal fab" aria-label="Ajouter une panne ou une observation">
        <Icone nom="plus" taille={22} epaisseur={2.4} />
        Signaler
      </Link>

      {derniere && (
        <div className="toast avec-action" role="status">
          <span>Marqué comme réalisé</span>
          <button onClick={annuler}>Annuler</button>
        </div>
      )}
    </>
  );
}
