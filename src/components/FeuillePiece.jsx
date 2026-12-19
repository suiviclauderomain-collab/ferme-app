import { useState } from 'react';
import { supabase } from '../supabase';
import { lireNombre, messageBase } from '../format';

const CATEGORIES = ['Filtres', 'Huiles', 'Autre'];

export default function FeuillePiece({ piece, categories, fermer, apres }) {
  const nouvelle = !piece;
  const txt = (v) => (v == null ? '' : String(v).replace('.', ','));
  const [nom, setNom] = useState(piece?.nom ?? '');
  const [categorie, setCategorie] = useState(piece?.categorie ?? 'Filtres');
  const [unite, setUnite] = useState((piece?.unite ?? '').trim());
  const [quantite, setQuantite] = useState(txt(piece?.quantite ?? 0));
  const [seuil, setSeuil] = useState(txt(piece?.seuil ?? 1));
  const [pas, setPas] = useState(txt(piece?.pas ?? 1));
  const [machines, setMachines] = useState(piece?.machines ?? '');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const toutes = [...new Set([...CATEGORIES, ...categories])];

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    if (!nom.trim()) return setErreur('Indiquez le nom de la pièce.');
    const q = lireNombre(quantite || '0');
    const s = lireNombre(seuil || '0');
    const p = lireNombre(pas || '1');
    if ([q, s, p].some((n) => Number.isNaN(n) || n < 0) || p === 0) {
      return setErreur('Quantité, seuil et pas doivent être des nombres (le pas ne peut pas être 0).');
    }
    const champs = {
      nom: nom.trim(),
      categorie: categorie.trim() || 'Autre',
      unite: unite ? ` ${unite}` : '',
      quantite: q,
      seuil: s,
      pas: p,
      machines: machines.trim() || null,
    };
    setEnvoi(true);
    const requete = nouvelle
      ? supabase.from('stock_atelier').insert(champs).select('id')
      : supabase.from('stock_atelier').update(champs).eq('id', piece.id).select('id');
    const { data, error } = await requete;
    setEnvoi(false);
    if (error) return setErreur(messageBase(error));
    if (!data || data.length === 0) return setErreur('Enregistrement refusé.');
    await apres(nouvelle ? 'Pièce ajoutée' : 'Pièce modifiée');
  }

  async function supprimer() {
    if (!window.confirm(`Supprimer « ${piece.nom} » du stock ?\n\nSon éventuelle ligne dans Besoins sera retirée aussi.`)) return;
    setEnvoi(true);
    const { data, error } = await supabase.from('stock_atelier').delete().eq('id', piece.id).select('id');
    setEnvoi(false);
    if (error) return setErreur(messageBase(error));
    if (!data || data.length === 0) return setErreur('Suppression refusée.');
    await apres('Pièce supprimée');
  }

  return (
    <>
      <button className="voile sombre" aria-label="Fermer" onClick={fermer} />
      <form className="feuille" role="dialog" aria-label={nouvelle ? 'Nouvelle pièce' : 'Modifier la pièce'} onSubmit={enregistrer}>
        <h2 className="feuille-titre">{nouvelle ? 'Ajouter une pièce' : 'Modifier la pièce'}</h2>
        <label className="champ">
          Nom
          <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. : Filtre à air 720" autoComplete="off" />
        </label>
        <div className="deux-colonnes">
          <label className="champ">
            Catégorie
            <input value={categorie} onChange={(e) => setCategorie(e.target.value)} list="liste-categories" autoComplete="off" />
            <datalist id="liste-categories">
              {toutes.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="champ">
            Unité
            <select value={unite} onChange={(e) => setUnite(e.target.value)}>
              <option value="">Pièces</option>
              <option value="L">Litres</option>
              <option value="kg">Kilos</option>
            </select>
          </label>
        </div>
        <div className="deux-colonnes">
          <label className="champ">
            En stock
            <input value={quantite} onChange={(e) => setQuantite(e.target.value)} inputMode="decimal" autoComplete="off" />
          </label>
          <label className="champ">
            Seuil d’alerte
            <input value={seuil} onChange={(e) => setSeuil(e.target.value)} inputMode="decimal" autoComplete="off" />
          </label>
        </div>
        <label className="champ">
          Pas du bouton + (ex. 1 filtre, 20 L)
          <input value={pas} onChange={(e) => setPas(e.target.value)} inputMode="decimal" autoComplete="off" />
        </label>
        <label className="champ">
          Machines concernées (facultatif)
          <input value={machines} onChange={(e) => setMachines(e.target.value)} placeholder="Ex. : 720 Romain · 720 Benoît" autoComplete="off" />
        </label>
        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}
        <div className="boutons">
          <button className="bouton principal" disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </button>
          <button type="button" className="bouton" onClick={fermer}>
            Annuler
          </button>
        </div>
        {!nouvelle && (
          <button type="button" className="bouton danger" onClick={supprimer} disabled={envoi}>
            Supprimer cette pièce
          </button>
        )}
      </form>
    </>
  );
}
