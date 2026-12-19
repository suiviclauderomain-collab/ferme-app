import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { comparer, lireNombre, messageBase, nombreFr } from '../format';
import Icone from '../components/Icones';
import FeuillePiece from '../components/FeuillePiece';

export default function Stock() {
  const [pieces, setPieces] = useState(null);
  const [erreur, setErreur] = useState('');
  const [filtre, setFiltre] = useState('tout');
  const [ouvert, setOuvert] = useState(null);
  const [ajout, setAjout] = useState(null); // quantité à entrer, texte
  const [feuille, setFeuille] = useState(null); // null | 'nouvelle' | pièce
  const [message, setMessage] = useState('');

  const charger = useCallback(async () => {
    const { data, error } = await supabase
      .from('stock_atelier')
      .select('id, nom, quantite, seuil, unite, categorie, machines, pas')
      .order('nom');
    if (error) setErreur(messageBase(error));
    else setErreur('');
    setPieces(data ?? []);
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  function afficher(texte) {
    setMessage(texte);
    setTimeout(() => setMessage(''), 3000);
  }

  const bas = (p) => Number(p.seuil) > 0 && Number(p.quantite) < Number(p.seuil);
  const liste = pieces ?? [];
  const nBas = liste.filter(bas).length;
  const categories = [...new Set(liste.map((p) => p.categorie).filter(Boolean))].sort(comparer);
  const affichees = liste
    .filter((p) => filtre === 'tout' || (filtre === 'bas' ? bas(p) : p.categorie === filtre))
    .sort((a, b) => Number(bas(b)) - Number(bas(a)) || comparer(a.nom, b.nom));
  const u = (p) => (p.unite ?? '').trimEnd();

  function ouvrir(p) {
    if (ouvert === p.id) return setOuvert(null);
    setOuvert(p.id);
    setAjout(String(p.pas ?? 1).replace('.', ','));
  }

  const pasDe = (p) => Number(p.pas) > 0 ? Number(p.pas) : 1;

  async function ajouter(p) {
    const n = lireNombre(ajout);
    if (Number.isNaN(n) || n <= 0) return setErreur('Indiquez une quantité supérieure à 0.');
    const { error } = await supabase.rpc('ajuster_stock', { p_id: p.id, p_delta: n });
    if (error) return setErreur(messageBase(error));
    setOuvert(null);
    await charger();
    afficher('Stock mis à jour');
  }

  return (
    <>
      <header className="entete parcelle-entete">
        <Link to="/entretien" className="retour" aria-label="Retour à l’entretien">
          <Icone nom="retour" />
        </Link>
        <div className="parcelle-titres">
          <h1>Stock atelier</h1>
        </div>
      </header>
      <p className="aide">
        {nBas === 0
          ? 'Tout est au-dessus des seuils.'
          : `${nBas} ${nBas > 1 ? 'pièces sous le seuil : elles sont' : 'pièce sous le seuil : elle est'} dans Besoins.`}
      </p>

      {erreur && (
        <p className="erreur bandeau" role="alert">
          {erreur}
        </p>
      )}

      <div className="puces defile" role="group" aria-label="Filtrer">
        {[['tout', 'Tout'], ['bas', `Stock bas ${nBas}`], ...categories.map((c) => [c, c])].map(([cle, libelle]) => (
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

      <div className="liste-lignes">
        {pieces === null && !erreur && <p className="aide">Chargement…</p>}
        {affichees.map((p) => {
          const ouverte = ouvert === p.id;
          const pct = Number(p.seuil) > 0 ? Math.max(4, Math.min(100, Math.round((Number(p.quantite) / (Number(p.seuil) * 2)) * 100))) : 100;
          return (
            <div key={p.id} className={'fiche-panne' + (ouverte ? ' ouverte' : '')}>
              <button className="fiche-tete" aria-expanded={ouverte} onClick={() => ouvrir(p)}>
                <span className="fiche-texte">
                  <span className="stock-haut">
                    <span className="fiche-titre">{p.nom}</span>
                    <span className={'stock-qte' + (bas(p) ? ' bas' : '')}>
                      {nombreFr.format(p.quantite)}
                      {u(p)}
                    </span>
                  </span>
                  <span className="stock-haut">
                    <span className="fiche-meta">{p.machines || p.categorie}</span>
                    <span className="fiche-meta">
                      Seuil {nombreFr.format(p.seuil)}
                      {u(p)}
                    </span>
                  </span>
                  <span className="jauge">
                    <span className={bas(p) ? 'bas' : ''} style={{ width: `${pct}%` }} />
                  </span>
                  {bas(p) && <span className="badge-niveau urgent alone">STOCK BAS · DANS BESOINS</span>}
                </span>
              </button>
              {ouverte && (
                <div className="fiche-corps">
                  <span className="bloc-titre">Entrée de stock</span>
                  <div className="stepper">
                    <button
                      type="button"
                      aria-label="Diminuer"
                      onClick={() => setAjout(String(Math.max(pasDe(p), (lireNombre(ajout) || 0) - pasDe(p))).replace('.', ','))}
                    >
                      −
                    </button>
                    <input
                      inputMode="decimal"
                      value={ajout}
                      onChange={(e) => setAjout(e.target.value)}
                      aria-label="Quantité à ajouter"
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      aria-label="Augmenter"
                      onClick={() => setAjout(String((lireNombre(ajout) || 0) + pasDe(p)).replace('.', ','))}
                    >
                      +
                    </button>
                  </div>
                  <button className="bouton principal grand" onClick={() => ajouter(p)}>
                    Ajouter au stock
                  </button>
                  <button className="bouton" onClick={() => setFeuille(p)}>
                    Modifier la pièce
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {pieces && affichees.length === 0 && !erreur && (
          <div className="carte vide">
            <span className="carte-titre">{liste.length === 0 ? 'Stock vide' : 'Rien dans cette liste'}</span>
            <span className="aide">
              {liste.length === 0 ? 'Ajoutez vos filtres, huiles et autres pièces d’atelier.' : 'Aucune pièce ne correspond à ce filtre.'}
            </span>
          </div>
        )}
      </div>
      <button className="bouton pointille grand" onClick={() => setFeuille('nouvelle')}>
        <Icone nom="plus" taille={20} />
        Ajouter une pièce
      </button>

      {feuille && (
        <FeuillePiece
          piece={feuille === 'nouvelle' ? null : feuille}
          categories={categories}
          fermer={() => setFeuille(null)}
          apres={async (msg) => {
            setFeuille(null);
            setOuvert(null);
            await charger();
            afficher(msg);
          }}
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
