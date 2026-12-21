import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { lireNombre, messageBase } from '../format';
import { dateLongue } from '../interventions';
import { useData } from '../data';
import Icone from '../components/Icones';

const fr = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const L = (n) => `${fr.format(n)} L`;
const txt = (v) => (v == null ? '' : String(v).replace('.', ','));
const carburant = (c) => (c.produit === 'GNR' ? 'Gasoil GNR' : c.produit);
// Boutons de sortie rapide (plein d'un tracteur)
const SORTIES_RAPIDES = { AdBlue: [10, 20], GNR: [100, 200, 300] };
const rapidesDe = (c) => SORTIES_RAPIDES[c.produit] ?? SORTIES_RAPIDES.GNR;

export default function Gasoil() {
  const { rechargerEntretien } = useData();
  const [cuves, setCuves] = useState(null);
  const [selection, setSelection] = useState(null);
  const [mouvements, setMouvements] = useState([]);
  const [erreur, setErreur] = useState('');
  const [feuille, setFeuille] = useState(null); // 'liv' | 'rel' | 'rec' | 'edit'
  const [f, setF] = useState({});
  const [erreurFeuille, setErreurFeuille] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState('');
  const [deja, setDeja] = useState(0); // litres sortis avec les boutons depuis le dernier relevé
  const [annulable, setAnnulable] = useState(null); // { id, litres }
  const minuteur = useRef(null);
  useEffect(() => () => clearTimeout(minuteur.current), []);

  const chargerCuves = useCallback(async () => {
    const [c, n] = await Promise.all([
      supabase.from('cuves').select('id, nom, produit, capacite_l, seuil_l, livraison_l'),
      supabase.from('niveaux_cuves').select('cuve_id, niveau, compteur_l'),
    ]);
    const err = c.error || n.error;
    setErreur(err ? messageBase(err) : '');
    const liste = (c.data ?? [])
      .map((x) => {
        const niv = (n.data ?? []).find((y) => y.cuve_id === x.id);
        return { ...x, niveau: niv?.niveau != null ? Number(niv.niveau) : null, compteur: niv?.compteur_l != null ? Number(niv.compteur_l) : null };
      })
      .sort((a, b) => (a.produit === 'GNR' ? 0 : 1) - (b.produit === 'GNR' ? 0 : 1) || a.nom.localeCompare(b.nom, 'fr'));
    setCuves(liste);
    setSelection((s) => s ?? liste[0]?.id ?? null);
  }, []);

  const cuve = (cuves ?? []).find((c) => c.id === selection);

  const chargerMouvements = useCallback(async () => {
    if (!selection) return;
    const { data } = await supabase
      .from('mouvements_cuve')
      .select('id, type, litres, date, compteur_l, profiles(nom)')
      .eq('cuve_id', selection)
      .order('cree_le', { ascending: false })
      .limit(20);
    setMouvements(data ?? []);
  }, [selection]);

  useEffect(() => {
    chargerCuves();
  }, [chargerCuves]);
  useEffect(() => {
    chargerMouvements();
  }, [chargerMouvements]);

  function afficher(texte) {
    setMessage(texte);
    setTimeout(() => setMessage(''), 3500);
  }

  async function rafraichir(msg) {
    setFeuille(null);
    await Promise.all([chargerCuves(), chargerMouvements()]);
    rechargerEntretien();
    if (msg) afficher(msg);
  }

  // Sorties saisies avec les boutons (sans compteur) depuis la dernière lecture du compteur :
  // le relevé suivant ne les retire pas une deuxième fois.
  async function sortiesDejaSaisies() {
    const { data: der } = await supabase
      .from('mouvements_cuve')
      .select('cree_le')
      .eq('cuve_id', cuve.id)
      .not('compteur_l', 'is', null)
      .order('cree_le', { ascending: false })
      .limit(1);
    let q = supabase.from('mouvements_cuve').select('litres').eq('cuve_id', cuve.id).eq('type', 'sortie').is('compteur_l', null);
    if (der?.[0]) q = q.gt('cree_le', der[0].cree_le);
    const { data } = await q;
    return (data ?? []).reduce((t, m) => t + Number(m.litres || 0), 0);
  }

  async function sortieRapide(litres) {
    setErreur('');
    clearTimeout(minuteur.current);
    const { data, error } = await supabase
      .from('mouvements_cuve')
      .insert({ cuve_id: cuve.id, type: 'sortie', litres, compteur_l: null })
      .select('id');
    if (error) return setErreur(messageBase(error));
    await rafraichir();
    setAnnulable({ id: data?.[0]?.id, litres });
    minuteur.current = setTimeout(() => setAnnulable(null), 6000);
  }

  async function annulerSortie() {
    const a = annulable;
    setAnnulable(null);
    clearTimeout(minuteur.current);
    if (!a?.id) return;
    const { error } = await supabase.from('mouvements_cuve').delete().eq('id', a.id);
    if (error) return setErreur(messageBase(error));
    await rafraichir('Sortie annulée');
  }

  async function enregistrerSortie(e) {
    e.preventDefault();
    const q = nombre(f.qte ?? '');
    if (invalide(q) || q === 0) return setErreurFeuille('Indiquez la quantité sortie, en litres.');
    setFeuille(null);
    await sortieRapide(q);
  }

  function ouvrir(type) {
    setErreurFeuille('');
    setAnnulable(null);
    setDeja(0);
    if (type === 'rel' || type === 'liv') sortiesDejaSaisies().then(setDeja);
    if (type === 'sor') setF({ qte: '' });
    if (type === 'liv') setF({ qte: txt(cuve.livraison_l), compteur: txt(cuve.compteur) });
    if (type === 'rel') setF({ compteur: txt(cuve.compteur) });
    if (type === 'rec') setF({ mesure: txt(cuve.niveau), compteur: txt(cuve.compteur) });
    if (type === 'edit') setF({ nom: cuve.nom, cap: txt(cuve.capacite_l), seuil: txt(cuve.seuil_l), liv: txt(cuve.livraison_l) });
    setFeuille(type);
  }

  async function inserer(lignes, msg) {
    setEnvoi(true);
    const { error } = await supabase.from('mouvements_cuve').insert(lignes.map((l) => ({ cuve_id: cuve.id, ...l })));
    setEnvoi(false);
    if (error) return setErreurFeuille(messageBase(error));
    await rafraichir(msg);
  }

  const nombre = (s) => (s.trim() === '' ? null : lireNombre(s));
  const invalide = (n) => n === null || Number.isNaN(n) || n < 0;

  async function enregistrerLivraison(e) {
    e.preventDefault();
    const q = nombre(f.qte ?? '');
    const c = nombre(f.compteur ?? '');
    if (invalide(q) || q === 0) return setErreurFeuille('Indiquez la quantité livrée, par exemple 5000.');
    if (c !== null && invalide(c)) return setErreurFeuille('Le compteur doit être un nombre de litres.');
    const lignes = [];
    if (c !== null && cuve.compteur != null && c > cuve.compteur) {
      const d = await sortiesDejaSaisies();
      lignes.push({ type: 'sortie', litres: Math.max(0, c - cuve.compteur - d), compteur_l: c });
    }
    lignes.push({ type: 'livraison', litres: q, compteur_l: c });
    await inserer(lignes, 'Livraison enregistrée · niveau mis à jour');
  }

  async function enregistrerReleve(e) {
    e.preventDefault();
    const c = nombre(f.compteur ?? '');
    if (invalide(c)) return setErreurFeuille('Indiquez le compteur général lu, en litres.');
    if (cuve.compteur == null) return await inserer([{ type: 'sortie', litres: 0, compteur_l: c }], 'Premier relevé noté : le calcul démarre');
    if (c < cuve.compteur) return setErreurFeuille(`Le compteur (${L(c)}) est inférieur au dernier relevé (${L(cuve.compteur)}).`);
    if (c === cuve.compteur) return setErreurFeuille('C’est le même compteur que le dernier relevé : rien à enregistrer.');
    const d = await sortiesDejaSaisies();
    await inserer([{ type: 'sortie', litres: Math.max(0, c - cuve.compteur - d), compteur_l: c }], 'Relevé enregistré · niveau recalculé');
  }

  async function enregistrerRecalage(e) {
    e.preventDefault();
    const m = nombre(f.mesure ?? '');
    const c = nombre(f.compteur ?? '');
    if (invalide(m)) return setErreurFeuille('Indiquez le volume réel mesuré, en litres.');
    if (c !== null && invalide(c)) return setErreurFeuille('Le compteur doit être un nombre de litres.');
    await inserer([{ type: 'recalage', litres: m, compteur_l: c ?? cuve.compteur }], `Niveau recalé à ${L(m)}`);
  }

  async function enregistrerCuve(e) {
    e.preventDefault();
    const cap = nombre(f.cap ?? '');
    const seuil = nombre(f.seuil ?? '');
    const liv = nombre(f.liv ?? '');
    if (!f.nom.trim()) return setErreurFeuille('Indiquez le nom de la cuve.');
    if ([cap, seuil, liv].some((n) => n !== null && invalide(n))) return setErreurFeuille('Capacité, seuil et livraison habituelle doivent être des nombres de litres.');
    setEnvoi(true);
    const { error } = await supabase.from('cuves').update({ nom: f.nom.trim(), capacite_l: cap, seuil_l: seuil, livraison_l: liv }).eq('id', cuve.id);
    setEnvoi(false);
    if (error) return setErreurFeuille(messageBase(error));
    await rafraichir('Cuve modifiée');
  }

  async function supprimerMouvement(m) {
    if (!window.confirm('Supprimer cette ligne de l’historique ?\n\nLe niveau de la cuve sera recalculé. Cette action est définitive.')) return;
    const { data, error } = await supabase.from('mouvements_cuve').delete().eq('id', m.id).select('id');
    if (error) return setErreur(messageBase(error));
    if (!data?.length) return setErreur('Suppression refusée.');
    await rafraichir('Ligne supprimée');
  }

  if (cuves === null) return <p className="chargement">{erreur || 'Chargement…'}</p>;

  const bas = cuve && cuve.niveau != null && cuve.seuil_l != null && cuve.niveau < Number(cuve.seuil_l);
  const seuil = cuve?.seuil_l != null ? Number(cuve.seuil_l) : null;
  const echelle = cuve ? (cuve.capacite_l ? Number(cuve.capacite_l) : Math.max(cuve.niveau ?? 0, (seuil ?? 1000) * 3)) : 1;
  const pct = cuve?.niveau != null ? Math.max(2, Math.min(100, (cuve.niveau / echelle) * 100)) : 0;
  const seuilPct = seuil != null ? Math.min(100, (seuil / echelle) * 100) : null;

  // Aperçus dans les feuilles
  const cLiv = nombre(f.compteur ?? '');
  const sortiAvant = feuille === 'liv' && cLiv !== null && !Number.isNaN(cLiv) && cuve?.compteur != null && cLiv > cuve.compteur ? Math.max(0, cLiv - cuve.compteur - deja) : 0;
  const qLiv = nombre(f.qte ?? '') || 0;
  const cRel = nombre(f.compteur ?? '');
  const auCompteur = feuille === 'rel' && cRel !== null && !Number.isNaN(cRel) && cuve?.compteur != null ? Math.max(0, cRel - cuve.compteur) : 0;
  const utilise = Math.max(0, auCompteur - deja);
  const mesure = nombre(f.mesure ?? '');

  return (
    <>
      <header className="entete parcelle-entete">
        <Link to="/entretien" className="retour" aria-label="Retour à l’entretien">
          <Icone nom="retour" />
        </Link>
        <div className="parcelle-titres">
          <h1>Gasoil &amp; AdBlue</h1>
        </div>
      </header>

      {erreur && (
        <p className="erreur bandeau" role="alert">
          {erreur}
        </p>
      )}

      <div className="puces defile" role="tablist" aria-label="Cuve">
        {cuves.map((c) => {
          const basse = c.niveau != null && c.seuil_l != null && c.niveau < Number(c.seuil_l);
          return (
            <button key={c.id} role="tab" aria-selected={c.id === selection} className={'puce haute' + (c.id === selection ? ' choisie' : '')} onClick={() => setSelection(c.id)}>
              {c.nom}
              {basse && <span className="point-rouge" aria-label="sous le seuil" />}
            </button>
          );
        })}
      </div>

      {cuves.length === 0 && !erreur && (
        <div className="carte vide">
          <span className="carte-titre">Aucune cuve</span>
          <span className="aide">Les cuves sont créées par le script de départ du guide (étape 3).</span>
        </div>
      )}

      {cuve && (
        <>
          <div className={'cuve-carte' + (bas ? ' basse' : '')}>
            <span className="cuve-nom">
              {carburant(cuve)} · {cuve.nom}
            </span>
            <span className={'cuve-niveau' + (bas ? ' basse' : '')}>{cuve.niveau != null ? L(cuve.niveau) : '—'}</span>
            <div className="cuve-jauge">
              <div className={bas ? 'bas' : ''} style={{ width: `${pct}%` }} />
              {seuilPct != null && <span className="cuve-seuil" style={{ left: `${seuilPct}%` }} />}
            </div>
            <div className="cuve-legende">
              <span>Seuil d’alerte {seuil != null ? L(seuil) : 'à définir'}</span>
              <span>Capacité {cuve.capacite_l ? L(Number(cuve.capacite_l)) : 'à définir'}</span>
            </div>
            {cuve.niveau == null ? (
              <p className="note-info">Le niveau n’est pas encore connu. Mesurez ce qu’il y a dans la cuve (jauge, bâton) puis touchez « Recaler le niveau » : le calcul démarre à partir de là.</p>
            ) : bas ? (
              <p className="alerte-cuve">Sous le seuil : un besoin de {cuve.livraison_l ? L(Number(cuve.livraison_l)) : 'livraison'} est affiché dans Besoins.</p>
            ) : (
              <p className="ok-cuve">
                <Icone nom="coche" taille={20} epaisseur={2.2} />
                Niveau au-dessus du seuil.
              </p>
            )}
            <span className="aide">Compteur général au dernier relevé : {cuve.compteur != null ? L(cuve.compteur) : '—'}</span>
          </div>

          <h2 className="titre-section">Livraison reçue</h2>
          <div className="deux-colonnes">
            <button className="bouton principal grand" onClick={() => ouvrir('liv')}>
              {cuve.livraison_l ? `+ ${L(Number(cuve.livraison_l))}` : 'Livraison'}
            </button>
            <button className="bouton contour grand" onClick={() => ouvrir('liv') || setF((x) => ({ ...x, qte: '' }))}>
              Autre quantité
            </button>
          </div>

          <h2 className="titre-section">Sorties</h2>
          <p className="aide">Plein d’un tracteur : touchez la quantité, elle est retirée du niveau tout de suite.</p>
          <div className="sorties-rapides">
            {rapidesDe(cuve).map((q) => (
              <button key={q} className="bouton principal grand" onClick={() => sortieRapide(q)}>
                − {L(q)}
              </button>
            ))}
            <button className="bouton contour grand" onClick={() => ouvrir('sor')}>
              Autre
            </button>
          </div>
          <button className="tache" onClick={() => ouvrir('rel')}>
            <strong>Relever le compteur</strong>
            <span>Le niveau restant est recalculé</span>
          </button>
          <button className="bouton pointille grand" onClick={() => ouvrir('rec')}>
            Recaler le niveau (mesure réelle)
          </button>

          <h2 className="titre-section">Historique</h2>
          <div className="liste-lignes">
            {mouvements.map((m) => (
              <div key={m.id} className="ligne-hist sans-bouton">
                <span className="hist-haut">
                  <strong className="hist-texte">{m.type === 'livraison' ? 'Livraison' : m.type === 'sortie' ? (m.compteur_l == null ? 'Sortie (plein)' : 'Relevé du compteur') : 'Recalage du niveau'}</strong>
                  <span className={'hist-valeur' + (m.type === 'livraison' ? ' plus' : '')}>
                    {m.type === 'livraison' ? `+ ${L(Number(m.litres))}` : m.type === 'sortie' ? `− ${L(Number(m.litres))}` : `= ${L(Number(m.litres))}`}
                  </span>
                  <button className="icone-bouton petit" aria-label="Supprimer cette ligne" onClick={() => supprimerMouvement(m)}>
                    <Icone nom="corbeille" taille={18} />
                  </button>
                </span>
                <span className="hist-qui">
                  {dateLongue(m.date)}
                  {m.profiles?.nom ? ` · ${m.profiles.nom}` : ''}
                </span>
              </div>
            ))}
            {mouvements.length === 0 && <p className="aide">Aucun mouvement noté pour cette cuve.</p>}
          </div>

          <button className="bouton grand" onClick={() => ouvrir('edit')}>
            Modifier la cuve
          </button>
        </>
      )}

      {feuille && cuve && (
        <>
          <button className="voile sombre" aria-label="Fermer" onClick={() => setFeuille(null)} />
          <form
            className="feuille"
            role="dialog"
            aria-label={cuve.nom}
            onSubmit={{ sor: enregistrerSortie, liv: enregistrerLivraison, rel: enregistrerReleve, rec: enregistrerRecalage, edit: enregistrerCuve }[feuille]}
          >
            <div className="feuille-entete">
              <h2 className="feuille-titre">
                {{ sor: 'Sortie de carburant', liv: 'Livraison reçue', rel: 'Relevé du compteur', rec: 'Recaler le niveau', edit: 'Modifier la cuve' }[feuille]}
              </h2>
              <span className="aide">{cuve.nom}</span>
            </div>

            {feuille === 'liv' && (
              <>
                <label className="champ">
                  Quantité livrée (L)
                  <input inputMode="decimal" value={f.qte ?? ''} onChange={(e) => setF({ ...f, qte: e.target.value })} placeholder="Ex. : 4200" autoComplete="off" />
                </label>
                <label className="champ">
                  Compteur général au départ (L)
                  <input inputMode="decimal" value={f.compteur ?? ''} onChange={(e) => setF({ ...f, compteur: e.target.value })} autoComplete="off" />
                  <span className="aide">Facultatif. Il sert à retirer ce qui a été sorti avant la livraison.</span>
                </label>
                <div className="pv-rappel">
                  <span>
                    Volume après livraison
                    {sortiAvant > 0 && <small> (dont − {L(sortiAvant)} sortis avant)</small>}
                  </span>
                  <strong>{cuve.niveau != null ? L(Math.max(0, cuve.niveau - sortiAvant) + qLiv) : '—'}</strong>
                </div>
                {cuve.capacite_l && cuve.niveau != null && Math.max(0, cuve.niveau - sortiAvant) + qLiv > Number(cuve.capacite_l) && (
                  <p className="alerte-cuve">Cela dépasse la capacité de la cuve ({L(Number(cuve.capacite_l))}).</p>
                )}
              </>
            )}

            {feuille === 'sor' && (
              <>
                <label className="champ">
                  Quantité sortie (L)
                  <input inputMode="decimal" value={f.qte ?? ''} onChange={(e) => setF({ ...f, qte: e.target.value })} placeholder={cuve.produit === 'AdBlue' ? 'Ex. : 15' : 'Ex. : 150'} autoComplete="off" autoFocus />
                </label>
                {cuve.niveau != null && (
                  <div className="pv-rappel">
                    <span>Reste dans la cuve</span>
                    <strong>{L(Math.max(0, cuve.niveau - (nombre(f.qte ?? '') || 0)))}</strong>
                  </div>
                )}
              </>
            )}

            {feuille === 'rel' && (
              <>
                <label className="champ">
                  Compteur général (L)
                  <input inputMode="decimal" value={f.compteur ?? ''} onChange={(e) => setF({ ...f, compteur: e.target.value })} onFocus={(e) => e.target.select()} autoComplete="off" />
                  <span className="aide">Dernier relevé : {cuve.compteur != null ? L(cuve.compteur) : 'aucun'}</span>
                </label>
                {cuve.compteur != null && (
                  <div className="bloc-stock">
                    {deja > 0 && (
                      <div className="pv-rappel">
                        <span>Déjà saisi avec les boutons</span>
                        <strong>{L(deja)}</strong>
                      </div>
                    )}
                    <div className="pv-rappel">
                      <span>{deja > 0 ? 'Reste à retirer au compteur' : 'Sorti depuis le dernier relevé'}</span>
                      <strong>− {L(utilise)}</strong>
                    </div>
                    <div className="pv-rappel">
                      <span>Reste dans la cuve</span>
                      <strong>{cuve.niveau != null ? L(Math.max(0, cuve.niveau - utilise)) : '—'}</strong>
                    </div>
                  </div>
                )}
                {cuve.compteur == null && <p className="note-info">C’est le premier relevé : il sert de point de départ. Les sorties seront calculées à partir du suivant.</p>}
              </>
            )}

            {feuille === 'rec' && (
              <>
                <p className="aide">À utiliser de temps en temps, si le niveau calculé s’éloigne du niveau réel (jauge, bâton, cuve vidée), et pour démarrer le suivi.</p>
                <label className="champ">
                  Volume réel mesuré (L)
                  <input inputMode="decimal" value={f.mesure ?? ''} onChange={(e) => setF({ ...f, mesure: e.target.value })} autoComplete="off" />
                </label>
                <label className="champ">
                  Compteur général à cet instant (L)
                  <input inputMode="decimal" value={f.compteur ?? ''} onChange={(e) => setF({ ...f, compteur: e.target.value })} autoComplete="off" />
                  <span className="aide">Facultatif, mais utile pour le premier calage.</span>
                </label>
                {cuve.niveau != null && mesure !== null && !Number.isNaN(mesure) && (
                  <div className="pv-rappel">
                    <span>Niveau calculé : {L(cuve.niveau)} · écart</span>
                    <strong>
                      {mesure - cuve.niveau > 0 ? '+ ' : mesure - cuve.niveau < 0 ? '− ' : ''}
                      {L(Math.abs(mesure - cuve.niveau))}
                    </strong>
                  </div>
                )}
              </>
            )}

            {feuille === 'edit' && (
              <>
                <label className="champ">
                  Nom
                  <input value={f.nom ?? ''} onChange={(e) => setF({ ...f, nom: e.target.value })} autoComplete="off" />
                </label>
                <div className="deux-colonnes">
                  <label className="champ">
                    Capacité (L)
                    <input inputMode="decimal" value={f.cap ?? ''} onChange={(e) => setF({ ...f, cap: e.target.value })} autoComplete="off" />
                  </label>
                  <label className="champ">
                    Seuil d’alerte (L)
                    <input inputMode="decimal" value={f.seuil ?? ''} onChange={(e) => setF({ ...f, seuil: e.target.value })} autoComplete="off" />
                  </label>
                </div>
                <label className="champ">
                  Livraison habituelle (L)
                  <input inputMode="decimal" value={f.liv ?? ''} onChange={(e) => setF({ ...f, liv: e.target.value })} autoComplete="off" />
                  <span className="aide">Quantité proposée par défaut, et inscrite dans Besoins quand le niveau passe sous le seuil.</span>
                </label>
              </>
            )}

            {erreurFeuille && (
              <p className="erreur" role="alert">
                {erreurFeuille}
              </p>
            )}
            <div className="boutons colonne">
              <button className="bouton principal grand" disabled={envoi}>
                {envoi ? 'Enregistrement…' : feuille === 'sor' ? 'Enregistrer la sortie' : feuille === 'liv' ? 'Enregistrer la livraison' : feuille === 'rel' ? 'Enregistrer le relevé' : feuille === 'rec' ? 'Mettre à jour le niveau' : 'Enregistrer'}
              </button>
              <button type="button" className="bouton grand" onClick={() => setFeuille(null)}>
                Annuler
              </button>
            </div>
          </form>
        </>
      )}

      {annulable && (
        <div className="toast avec-action" role="status">
          <span>− {L(annulable.litres)} enregistré</span>
          <button onClick={annulerSortie}>Annuler</button>
        </div>
      )}

      {message && !annulable && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </>
  );
}
