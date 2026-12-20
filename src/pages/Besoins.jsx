import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { ilYa, messageBase } from '../format';
import Icone from '../components/Icones';

const fr = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

function libelleQuantite(b) {
  if (b.quantite == null) return '';
  return b.origine === 'Cuve' ? `${fr.format(Number(b.quantite))} L` : `× ${fr.format(Number(b.quantite))}`;
}

function meta(b) {
  if (b.origine === 'Stock atelier') return 'Stock atelier : la pièce est sous son seuil';
  if (b.origine === 'Cuve') return 'Cuve sous son seuil d’alerte';
  return `${b.profiles?.nom ? `${b.profiles.nom} · ` : ''}${ilYa(b.cree_le)}`;
}

export default function Besoins() {
  const [liste, setListe] = useState(null);
  const [erreur, setErreur] = useState('');
  const [ouvert, setOuvert] = useState(null);
  const [ajout, setAjout] = useState(false);
  const [nom, setNom] = useState('');
  const [qte, setQte] = useState('1');
  const [envoi, setEnvoi] = useState(false);
  const [derniere, setDerniere] = useState(null);
  const minuteur = useRef(null);

  const charger = useCallback(async () => {
    let r = await supabase
      .from('besoins')
      .select('id, nom, quantite, origine, cree_le, profiles(nom)')
      .eq('achete', false)
      .order('cree_le', { ascending: false });
    if (r.error) {
      // au cas où le lien avec les profils n'existe pas : on relit sans le nom de l'auteur
      r = await supabase.from('besoins').select('id, nom, quantite, origine, cree_le').eq('achete', false).order('cree_le', { ascending: false });
    }
    if (r.error) {
      setErreur(messageBase(r.error));
      setListe([]);
      return;
    }
    setErreur('');
    setListe(r.data ?? []);
  }, []);

  useEffect(() => {
    charger();
    return () => clearTimeout(minuteur.current);
  }, [charger]);

  async function marquer(id, achete) {
    const { data, error } = await supabase.from('besoins').update({ achete }).eq('id', id).select('id');
    if (error) {
      setErreur(messageBase(error));
      return false;
    }
    if (!data?.length) {
      setErreur('Modification refusée : vos droits ne le permettent pas.');
      return false;
    }
    await charger();
    return true;
  }

  async function achete(b) {
    setOuvert(null);
    setErreur('');
    if (await marquer(b.id, true)) {
      setDerniere(b.id);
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

  async function valider(e) {
    e.preventDefault();
    if (!nom.trim()) return setErreur('Indiquez de quoi vous avez besoin.');
    const n = Math.max(1, parseInt(qte, 10) || 1);
    setEnvoi(true);
    const { error } = await supabase.from('besoins').insert({ nom: nom.trim(), quantite: n, origine: 'Saisie' });
    setEnvoi(false);
    if (error) return setErreur(messageBase(error));
    setErreur('');
    setAjout(false);
    setNom('');
    setQte('1');
    await charger();
  }

  if (liste === null) return <p className="chargement">Chargement…</p>;

  const n = liste.length;
  return (
    <>
      <header className="entete parcelle-entete">
        <Link to="/" className="retour" aria-label="Retour à l’accueil">
          <Icone nom="retour" />
        </Link>
        <div className="parcelle-titres">
          <h1 className="titre-ecran">Besoins</h1>
        </div>
        <button className="bouton principal" onClick={() => { setAjout(true); setOuvert(null); }}>
          <Icone nom="plus" taille={20} epaisseur={2.4} /> Besoin
        </button>
      </header>
      <p className="aide imprime-cache">
        {n === 0 ? 'Rien à acheter pour le moment.' : `${n} besoin${n > 1 ? 's' : ''} à acheter chez le concessionnaire`}
      </p>
      <h1 className="titre-impression">Liste de besoins : à commander chez le concessionnaire</h1>

      {erreur && (
        <p className="erreur bandeau" role="alert">
          {erreur}
        </p>
      )}

      {ajout && (
        <form className="carte nouveau-besoin imprime-cache" onSubmit={valider}>
          <span className="carte-titre">Nouveau besoin</span>
          <label className="champ">
            J’ai besoin de quoi ?
            <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. : pièces de charrue" autoFocus autoComplete="off" />
          </label>
          <label className="champ">
            Quantité
            <div className="pas-quantite">
              <button type="button" className="bouton" aria-label="Diminuer la quantité" onClick={() => setQte(String(Math.max(1, (parseInt(qte, 10) || 1) - 1)))}>
                −
              </button>
              <input inputMode="numeric" value={qte} onChange={(e) => setQte(e.target.value.replace(/[^0-9]/g, ''))} aria-label="Quantité" />
              <button type="button" className="bouton" aria-label="Augmenter la quantité" onClick={() => setQte(String((parseInt(qte, 10) || 1) + 1))}>
                +
              </button>
            </div>
          </label>
          <div className="boutons">
            <button className="bouton principal grand" disabled={envoi}>
              {envoi ? 'Enregistrement…' : 'Valider'}
            </button>
            <button type="button" className="bouton grand" onClick={() => { setAjout(false); setNom(''); setQte('1'); }}>
              Annuler
            </button>
          </div>
        </form>
      )}

      <div className="liste-lignes">
        {liste.map((b) => {
          const ouverte = ouvert === b.id;
          const auto = b.origine === 'Stock atelier' || b.origine === 'Cuve';
          return (
            <div key={b.id} className={'fiche-panne' + (ouverte ? ' ouverte' : '')}>
              <button className="fiche-tete" aria-expanded={ouverte} onClick={() => setOuvert(ouverte ? null : b.id)}>
                <span className="fiche-texte">
                  {auto && <span className="badge-niveau urgent">{b.origine === 'Cuve' ? 'CUVE BASSE · AUTOMATIQUE' : 'STOCK BAS · AUTOMATIQUE'}</span>}
                  <span className="fiche-titre">{b.nom}</span>
                  <span className="fiche-meta">{meta(b)}</span>
                </span>
                {b.quantite != null && <span className="badge-quantite">{libelleQuantite(b)}</span>}
                <span className={'fiche-fleche' + (ouverte ? ' haut' : '')}>
                  <Icone nom="chevron" />
                </span>
              </button>
              {ouverte && (
                <div className="fiche-corps">
                  <span className="aide">Une fois acheté, le besoin disparaît de la liste.</span>
                  <div className="boutons">
                    <button className="bouton principal grand" onClick={() => achete(b)}>
                      <Icone nom="coche" taille={20} epaisseur={2.4} /> Acheté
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
      </div>

      {n === 0 && !ajout && (
        <div className="carte vide imprime-cache">
          <span className="carte-titre">Aucun besoin en attente</span>
          <span className="aide">Touchez « Besoin » pour en ajouter un.</span>
        </div>
      )}

      {n > 0 && (
        <button className="bouton contour grand imprime-cache" onClick={() => window.print()}>
          <Icone nom="imprimer" taille={18} /> Imprimer la liste pour le concessionnaire
        </button>
      )}

      {derniere && (
        <div className="toast avec-action" role="status">
          <span>Marqué comme acheté</span>
          <button onClick={annuler}>Annuler</button>
        </div>
      )}
    </>
  );
}
