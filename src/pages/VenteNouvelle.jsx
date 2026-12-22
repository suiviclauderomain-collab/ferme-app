import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { supabase } from '../supabase';
import { useAuth } from '../auth';
import { useData } from '../data';
import { lireNombre, messageBase } from '../format';
import { aujourdhui } from '../interventions';
import { ACHETEURS, EXPLOITATIONS, agreger, culturesDe, eurosTonne, tonnes } from '../ventes';
import { ReserveRomain, useRecoltesVente } from './Ventes';
import Icone from '../components/Icones';

const AUTRE = '__autre__';
const versMois = (iso) => (iso ? iso.slice(0, 7) : '');
const txt = (v) => (v == null ? '' : String(v).replace('.', ','));

export default function VenteNouvelle() {
  const { id } = useParams(); // présent = modification d'une vente
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { estRomain } = useAuth();
  const { recolte: recolteAccueil } = useData();

  const [f, setF] = useState(() => ({
    recolte: Number(params.get('recolte')) || recolteAccueil,
    exploitation: EXPLOITATIONS[0],
    culture: 'Blé',
    acheteur: ACHETEURS[0],
    autreAcheteur: '',
    quantite: '',
    prix: '',
    du: '',
    au: '',
    date: aujourdhui(),
    commentaire: '',
  }));
  const [livre, setLivre] = useState(null); // { livre_t, livre_le } d'une vente modifiée
  const [ajouts, setAjouts] = useState([]);
  const [contexte, setContexte] = useState({ ventes: [], aVendre: [] });
  const [nouvelleCulture, setNouvelleCulture] = useState(null); // null = fermé, sinon texte
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const recoltes = useRecoltesVente(f.recolte);
  const maj = (champ) => (e) => setF((x) => ({ ...x, [champ]: e.target.value }));

  // Vente existante
  useEffect(() => {
    if (!id || !estRomain) return;
    supabase
      .from('ventes')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) return setErreur(messageBase(error));
        if (!data) return setErreur('Cette vente n’existe plus.');
        const connu = ACHETEURS.includes(data.acheteur);
        setF({
          recolte: data.recolte,
          exploitation: data.exploitation,
          culture: data.culture,
          acheteur: connu ? data.acheteur : AUTRE,
          autreAcheteur: connu ? '' : data.acheteur,
          quantite: txt(data.quantite_t),
          prix: txt(data.prix_t),
          du: versMois(data.livraison_debut),
          au: versMois(data.livraison_fin),
          date: data.date_vente,
          commentaire: data.commentaire ?? '',
        });
        setLivre({ livre_t: data.livre_t, livre_le: data.livre_le });
      });
  }, [id, estRomain]);

  // Cultures ajoutées, ventes et tonnes à vendre de la récolte (pour l'aperçu)
  useEffect(() => {
    if (!estRomain) return;
    Promise.all([
      supabase.from('ventes_cultures').select('recolte, nom').eq('recolte', f.recolte),
      supabase.from('ventes').select('id, exploitation, culture, quantite_t, prix_t, livre_t').eq('recolte', f.recolte),
      supabase.from('ventes_a_vendre').select('exploitation, culture, quantite_t').eq('recolte', f.recolte),
    ]).then(([c, v, a]) => {
      setAjouts(c.data ?? []);
      setContexte({ ventes: v.data ?? [], aVendre: a.data ?? [] });
    });
  }, [f.recolte, estRomain]);

  if (!estRomain) return <ReserveRomain />;

  const cultures = culturesDe(f.recolte, ajouts);
  if (f.culture && !cultures.includes(f.culture)) cultures.push(f.culture);

  async function ajouterCulture() {
    const nom = (nouvelleCulture ?? '').trim();
    if (!nom) return setErreur('Indiquez le nom de la culture, par exemple Lentilles.');
    const propre = nom.charAt(0).toUpperCase() + nom.slice(1);
    if (!cultures.includes(propre)) {
      const { error } = await supabase.from('ventes_cultures').insert({ recolte: f.recolte, nom: propre });
      if (error) return setErreur(messageBase(error));
      setAjouts((x) => [...x, { recolte: f.recolte, nom: propre }]);
    }
    setErreur('');
    setF((x) => ({ ...x, culture: propre }));
    setNouvelleCulture(null);
  }

  // Aperçu : ce qui est déjà vendu pour cette exploitation et cette culture (hors vente modifiée)
  const memes = contexte.ventes.filter((v) => v.exploitation === f.exploitation && v.culture === f.culture && v.id !== id);
  const deja = agreger(memes);
  const objectif = contexte.aVendre.filter((l) => l.exploitation === f.exploitation && l.culture === f.culture).reduce((s, l) => s + Number(l.quantite_t || 0), 0);
  const q = lireNombre(f.quantite);
  const p = lireNombre(f.prix);
  const qOk = !Number.isNaN(q) && q > 0 ? q : 0;
  const pOk = !Number.isNaN(p) && p >= 0 ? p : 0;
  const prixMoyen = deja.q + qOk > 0 ? (deja.ca + qOk * pOk) / (deja.q + qOk) : null;

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    const acheteur = f.acheteur === AUTRE ? f.autreAcheteur.trim() : f.acheteur;
    if (!acheteur) return setErreur('Indiquez le nom de l’acheteur.');
    if (Number.isNaN(q) || q <= 0) return setErreur('Indiquez la quantité vendue en tonnes, par exemple 200.');
    if (Number.isNaN(p) || p < 0 || f.prix.trim() === '') return setErreur('Indiquez le prix en €/t, par exemple 214.');
    if (f.du && f.au && f.au < f.du) return setErreur('La fin de la période de livraison est avant son début.');
    const champs = {
      recolte: f.recolte,
      exploitation: f.exploitation,
      culture: f.culture,
      acheteur,
      quantite_t: q,
      prix_t: p,
      livraison_debut: f.du ? `${f.du}-01` : null,
      livraison_fin: f.au ? `${f.au}-01` : f.du ? `${f.du}-01` : null,
      date_vente: f.date || aujourdhui(),
      commentaire: f.commentaire.trim() || null,
    };
    if (livre && Number(livre.livre_t) > q) champs.livre_t = q; // la quantité a baissé : le livré suit
    setEnvoi(true);
    const req = id ? supabase.from('ventes').update(champs).eq('id', id).select('id') : supabase.from('ventes').insert(champs).select('id');
    const { data, error } = await req;
    setEnvoi(false);
    if (error) return setErreur(messageBase(error));
    if (!data?.length) return setErreur('Enregistrement refusé : vos droits ne le permettent pas.');
    navigate(`/ventes?recolte=${f.recolte}`);
  }

  async function supprimer() {
    if (!window.confirm('Supprimer cette vente ?\n\nCette action est définitive.')) return;
    const { data, error } = await supabase.from('ventes').delete().eq('id', id).select('id');
    if (error) return setErreur(messageBase(error));
    if (!data?.length) return setErreur('Suppression refusée.');
    navigate(`/ventes?recolte=${f.recolte}`);
  }

  const choix = (liste, champ, libelle = (x) => x) =>
    liste.map((x) => (
      <button key={x} type="button" aria-pressed={f[champ] === x} className={'puce haute' + (f[champ] === x ? ' choisie' : '')} onClick={() => setF((y) => ({ ...y, [champ]: x }))}>
        {libelle(x)}
      </button>
    ));

  return (
    <>
      <header className="entete parcelle-entete">
        <Link to={`/ventes?recolte=${f.recolte}`} className="retour" aria-label="Retour aux ventes">
          <Icone nom="retour" />
        </Link>
        <div className="parcelle-titres">
          <h1>{id ? 'Modifier la vente' : 'Nouvelle vente'}</h1>
        </div>
      </header>

      <form className="formulaire" onSubmit={enregistrer}>
        <div className="champ">
          Récolte
          <div className="puces">{choix(recoltes, 'recolte')}</div>
        </div>

        <div className="champ">
          Pour qui ?
          <div className="puces">{choix(EXPLOITATIONS, 'exploitation')}</div>
        </div>

        <div className="champ">
          Céréale vendue
          <div className="grille-choix">
            {choix(cultures, 'culture')}
            <button type="button" className="puce haute pointille" onClick={() => setNouvelleCulture('')}>
              + Autre culture
            </button>
          </div>
        </div>
        {nouvelleCulture !== null && (
          <div className="carte encadre">
            <label className="champ">
              Nouvelle culture pour la récolte {f.recolte}
              <input value={nouvelleCulture} onChange={(e) => setNouvelleCulture(e.target.value)} placeholder="Ex. : lentilles, pois, tournesol, maïs" autoFocus autoComplete="off" />
              <span className="aide">Elle sera proposée pour toutes les ventes de cette récolte, et dans « À vendre ».</span>
            </label>
            <div className="deux-colonnes">
              <button type="button" className="bouton principal" onClick={ajouterCulture}>
                Ajouter la culture
              </button>
              <button type="button" className="bouton" onClick={() => setNouvelleCulture(null)}>
                Annuler
              </button>
            </div>
          </div>
        )}

        <div className="champ">
          Acheteur
          <div className="grille-choix quatre">{choix([...ACHETEURS, AUTRE], 'acheteur', (x) => (x === AUTRE ? 'Autre' : x))}</div>
        </div>
        {f.acheteur === AUTRE && (
          <label className="champ">
            Nom de l’acheteur
            <input value={f.autreAcheteur} onChange={maj('autreAcheteur')} autoComplete="off" />
          </label>
        )}

        <div className="deux-colonnes">
          <label className="champ">
            Quantité (t)
            <input inputMode="decimal" value={f.quantite} onChange={maj('quantite')} autoComplete="off" />
          </label>
          <label className="champ">
            Prix (€/t)
            <input inputMode="decimal" value={f.prix} onChange={maj('prix')} autoComplete="off" />
          </label>
        </div>

        <div className="champ">
          Période de livraison
          <div className="deux-colonnes">
            <label className="champ petit">
              du
              <input type="month" value={f.du} onChange={maj('du')} />
            </label>
            <label className="champ petit">
              au
              <input type="month" value={f.au} onChange={maj('au')} />
            </label>
          </div>
        </div>

        <div className="deux-colonnes">
          <label className="champ">
            Date de la vente
            <input type="date" value={f.date} onChange={maj('date')} />
          </label>
        </div>

        <label className="champ">
          Commentaire
          <textarea rows={2} value={f.commentaire} onChange={maj('commentaire')} placeholder="Contrat, qualité, conditions…" />
        </label>

        <div className="carte apercu-vente">
          <strong>
            {f.exploitation} · {f.culture} · récolte {f.recolte}
            {objectif ? ` (${tonnes(objectif)} à vendre)` : ''}
          </strong>
          <span className="pv-ligne">
            <span>Déjà vendu</span>
            <b>{deja.q ? `${tonnes(deja.q)} à ${eurosTonne(deja.prix)}` : 'rien'}</b>
          </span>
          {objectif > 0 && (
            <span className="pv-ligne">
              <span>Reste à vendre après cette vente</span>
              <b className="ventes-reste">{tonnes(Math.max(0, objectif - deja.q - qOk))}</b>
            </span>
          )}
          <span className="pv-ligne">
            <span>Nouveau prix moyen</span>
            <b>{eurosTonne(prixMoyen)}</b>
          </span>
          {!objectif && (
            <Link to={`/ventes/a-vendre?recolte=${f.recolte}`} className="aide souligne">
              Indiquer les tonnes à vendre
            </Link>
          )}
        </div>

        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}
        <button className="bouton principal grand" disabled={envoi}>
          {envoi ? 'Enregistrement…' : id ? 'Enregistrer les modifications' : 'Enregistrer la vente'}
        </button>
        {id && (
          <button type="button" className="bouton danger" onClick={supprimer}>
            <Icone nom="corbeille" taille={18} /> Supprimer cette vente
          </button>
        )}
      </form>
    </>
  );
}
