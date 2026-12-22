import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../supabase';
import { useAuth } from '../auth';
import { useData } from '../data';
import { lireNombre, messageBase } from '../format';
import { dateLongue } from '../interventions';
import { ACHETEURS, EXPLOITATIONS, agreger, culturesDe, eurosTonne, kEuros, livree, periode, tonnes } from '../ventes';
import Icone from '../components/Icones';

export function ReserveRomain() {
  return (
    <>
      <header className="entete">
        <h1>Ventes</h1>
      </header>
      <p className="note-info">Cet écran est réservé à Romain.</p>
      <Link to="/" className="bouton principal">
        Retour à l’accueil
      </Link>
    </>
  );
}

// Récoltes proposées : celle de l'accueil et les deux suivantes, plus celles qui ont déjà des ventes
export function useRecoltesVente(choisie) {
  const { recolte } = useData();
  return useMemo(() => [...new Set([recolte, recolte + 1, recolte + 2, choisie])].filter(Boolean).sort((a, b) => a - b), [recolte, choisie]);
}

const MODES = [
  ['culture', 'Espèce'],
  ['acheteur', 'Acheteur'],
  ['exploitation', 'Exploitation'],
];
const FILTRES = [
  ['tout', 'Toutes'],
  ['a-livrer', 'À livrer'],
  ['livre', 'Livrées'],
];

export default function Ventes() {
  const { estRomain } = useAuth();
  const { recolte: recolteAccueil } = useData();
  const [params, setParams] = useSearchParams();
  const recolte = Number(params.get('recolte')) || recolteAccueil;
  const recoltes = useRecoltesVente(recolte);
  const [mode, setMode] = useState('culture');
  const [filtre, setFiltre] = useState('tout');
  const [donnees, setDonnees] = useState(null); // { ventes, aVendre, cultures }
  const [erreur, setErreur] = useState('');
  const [partiel, setPartiel] = useState(null); // { id, texte }
  const [message, setMessage] = useState('');

  const charger = useCallback(async () => {
    const [v, a, c] = await Promise.all([
      supabase.from('ventes').select('*').eq('recolte', recolte).order('date_vente', { ascending: false }).order('cree_le', { ascending: false }),
      supabase.from('ventes_a_vendre').select('exploitation, culture, quantite_t').eq('recolte', recolte),
      supabase.from('ventes_cultures').select('recolte, nom').eq('recolte', recolte),
    ]);
    const err = v.error || a.error || c.error;
    if (err) {
      setErreur(/ventes/.test(err.message) && /exist|schema cache/.test(err.message) ? 'Le script « Étape 6 nonies » du guide n’a pas encore été lancé dans Supabase.' : messageBase(err));
      setDonnees({ ventes: [], aVendre: [], cultures: [] });
      return;
    }
    setErreur('');
    setDonnees({ ventes: v.data ?? [], aVendre: a.data ?? [], cultures: c.data ?? [] });
  }, [recolte]);

  useEffect(() => {
    if (estRomain) charger();
  }, [charger, estRomain]);

  function afficher(t) {
    setMessage(t);
    setTimeout(() => setMessage(''), 3500);
  }

  async function livrer(v, quantite) {
    setErreur('');
    const q = Math.max(0, Math.min(Number(v.quantite_t), quantite));
    const champs = { livre_t: q, livre_le: q > 0 ? new Date().toLocaleDateString('sv-SE') : null };
    const { data, error } = await supabase.from('ventes').update(champs).eq('id', v.id).select('id');
    if (error) return setErreur(messageBase(error));
    if (!data?.length) return setErreur('Modification refusée.');
    setPartiel(null);
    await charger();
    afficher(q === 0 ? 'Livraison annulée' : q >= Number(v.quantite_t) ? 'Vente marquée livrée' : `${tonnes(q)} livrées sur ${tonnes(Number(v.quantite_t))}`);
  }

  if (!estRomain) return <ReserveRomain />;

  const ventes = donnees?.ventes ?? [];
  const aVendre = donnees?.aVendre ?? [];
  const cultures = culturesDe(recolte, donnees?.cultures ?? []);
  const objectif = (f) => aVendre.filter(f).reduce((s, l) => s + Number(l.quantite_t || 0), 0);
  // Reste à vendre : pour chaque ligne « à vendre », ce qui n'est pas encore vendu
  const reste = (f) =>
    aVendre.filter(f).reduce((s, l) => s + Math.max(0, Number(l.quantite_t || 0) - agreger(ventes.filter((v) => v.exploitation === l.exploitation && v.culture === l.culture)).q), 0);
  const tot = agreger(ventes);
  const totObjectif = objectif(() => true);

  let groupes;
  if (mode === 'culture') {
    const noms = [...new Set([...cultures, ...ventes.map((v) => v.culture), ...aVendre.map((l) => l.culture)])];
    groupes = noms.map((nom) => ({
      nom,
      liste: ventes.filter((v) => v.culture === nom),
      objectif: objectif((l) => l.culture === nom),
      reste: reste((l) => l.culture === nom),
      detail: EXPLOITATIONS.map((e) => {
        const o = objectif((l) => l.culture === nom && l.exploitation === e);
        const a = agreger(ventes.filter((v) => v.culture === nom && v.exploitation === e));
        return o || a.q ? `${e} ${tonnes(a.q)}${o ? ` / ${tonnes(o)}` : ''}` : null;
      })
        .filter(Boolean)
        .join(' · '),
    }));
  } else if (mode === 'exploitation') {
    groupes = EXPLOITATIONS.map((e) => ({
      nom: e,
      liste: ventes.filter((v) => v.exploitation === e),
      objectif: objectif((l) => l.exploitation === e),
      reste: reste((l) => l.exploitation === e),
      detail: [...new Set([...cultures, ...ventes.map((v) => v.culture)])]
        .map((c) => {
          const o = objectif((l) => l.culture === c && l.exploitation === e);
          const a = agreger(ventes.filter((v) => v.culture === c && v.exploitation === e));
          return o || a.q ? `${c} ${tonnes(a.q)}${o ? ` / ${tonnes(o)}` : ''}` : null;
        })
        .filter(Boolean)
        .join(' · '),
    }));
  } else {
    const noms = [...new Set([...ACHETEURS, ...ventes.map((v) => v.acheteur)])];
    groupes = noms.map((nom) => ({
      nom,
      liste: ventes.filter((v) => v.acheteur === nom),
      objectif: null,
      detail: [...new Set(ventes.filter((v) => v.acheteur === nom).map((v) => v.culture))]
        .map((c) => `${c} ${tonnes(agreger(ventes.filter((v) => v.acheteur === nom && v.culture === c)).q)}`)
        .join(' · '),
    }));
  }
  groupes = groupes.filter((g) => g.liste.length > 0 || g.objectif);

  const visibles = ventes.filter((v) => filtre === 'tout' || (filtre === 'livre') === livree(v));

  return (
    <>
      <header className="entete parcelle-entete">
        <Link to="/" className="retour" aria-label="Retour à l’accueil">
          <Icone nom="retour" />
        </Link>
        <div className="parcelle-titres">
          <h1>Ventes</h1>
          <p className="sous-titre ventes-prive">
            <Icone nom="cadenas" taille={14} /> Visible par Romain seulement
          </p>
        </div>
        <Link to={`/ventes/nouvelle?recolte=${recolte}`} className="bouton principal petit-rond">
          <Icone nom="plus" taille={20} epaisseur={2.4} /> Vente
        </Link>
      </header>

      <div className="puces" role="tablist" aria-label="Récolte">
        {recoltes.map((a) => (
          <button key={a} role="tab" aria-selected={a === recolte} className={'puce haute' + (a === recolte ? ' choisie' : '')} onClick={() => setParams({ recolte: String(a) }, { replace: true })}>
            Récolte {a}
          </button>
        ))}
      </div>

      {erreur && (
        <p className="erreur bandeau" role="alert">
          {erreur}
        </p>
      )}

      {donnees === null ? (
        <p className="aide">Chargement…</p>
      ) : (
        <>
          <div className="recap-stats">
            <div>
              <span>Vendu</span>
              <strong>{tonnes(tot.q)}</strong>
            </div>
            <div>
              <span>dont livré · à livrer</span>
              <strong>
                {tonnes(tot.ql)} <small className="ventes-a-livrer">· {tonnes(tot.q - tot.ql)}</small>
              </strong>
            </div>
            <div>
              <span>Reste à vendre</span>
              <strong className="ventes-reste">{totObjectif ? tonnes(reste(() => true)) : '—'}</strong>
            </div>
            <div>
              <span>Chiffre · prix moyen</span>
              <strong>
                {kEuros(tot.ca)} <small>· {eurosTonne(tot.prix)}</small>
              </strong>
            </div>
          </div>

          <div className="ventes-titre">
            <h2 className="titre-section">Où j’en suis</h2>
            <Link to={`/ventes/a-vendre?recolte=${recolte}`}>Modifier ce qui est à vendre</Link>
          </div>

          <div className="segment" role="group" aria-label="Regrouper par">
            {MODES.map(([c, l]) => (
              <button key={c} aria-pressed={mode === c} className={mode === c ? 'choisi' : ''} onClick={() => setMode(c)}>
                {l}
              </button>
            ))}
          </div>

          <div className="liste-lignes">
            {groupes.map((g) => {
              const a = agreger(g.liste);
              const base = g.objectif || a.q || 1;
              return (
                <div key={g.nom} className="carte vente-groupe">
                  <span className="vente-groupe-haut">
                    <strong>{g.nom}</strong>
                    <span>
                      prix moyen <b>{eurosTonne(a.prix)}</b>
                    </span>
                  </span>
                  <span className="vente-barre" aria-hidden="true">
                    <span className="livre" style={{ width: `${Math.min(100, (a.ql / base) * 100)}%` }} />
                    <span className="a-livrer" style={{ width: `${Math.min(100, ((a.q - a.ql) / base) * 100)}%` }} />
                  </span>
                  <span className="vente-chiffres">
                    <span>
                      Vendu <b>{tonnes(a.q)}</b>
                    </span>
                    {g.objectif ? (
                      <span>
                        À vendre <b>{tonnes(g.objectif)}</b>
                      </span>
                    ) : (
                      <span>
                        Ventes <b>{g.liste.length}</b>
                      </span>
                    )}
                    <span>
                      Reste <b className="ventes-reste">{g.objectif ? tonnes(g.reste) : '—'}</b>
                    </span>
                  </span>
                  <span className="aide">
                    dont livré <b className="ventes-livre">{tonnes(a.ql)}</b> · à livrer <b className="ventes-a-livrer">{tonnes(a.q - a.ql)}</b>
                  </span>
                  {g.detail && <span className="aide">{g.detail}</span>}
                </div>
              );
            })}
            {groupes.length === 0 && (
              <p className="note-info">
                Rien pour la récolte {recolte}. Touchez « + Vente » pour saisir une vente, ou « Modifier ce qui est à vendre » pour indiquer les tonnes à vendre.
              </p>
            )}
          </div>

          <h2 className="titre-section">Ventes</h2>
          <div className="puces" role="group" aria-label="Filtrer">
            {FILTRES.map(([c, l]) => (
              <button key={c} aria-pressed={filtre === c} className={'puce' + (filtre === c ? ' choisie' : '')} onClick={() => setFiltre(c)}>
                {l}
              </button>
            ))}
          </div>

          <div className="liste-lignes">
            {visibles.map((v) => {
              const q = Number(v.quantite_t);
              const ql = Number(v.livre_t) || 0;
              const fini = ql >= q;
              const enCours = ql > 0 && !fini;
              return (
                <div key={v.id} className="carte vente">
                  <Link to={`/ventes/${v.id}`} className="vente-haut">
                    <span>
                      <strong>
                        {v.culture} · {tonnes(q)}
                      </strong>
                      <span className="aide">
                        {v.exploitation} → {v.acheteur} · vendu le {dateLongue(v.date_vente)} · livraison {periode(v)}
                      </span>
                    </span>
                    <strong>{eurosTonne(Number(v.prix_t))}</strong>
                  </Link>
                  <div className="vente-bas">
                    <span className={'badge-vente ' + (fini ? 'livre' : enCours ? 'partiel' : 'a-livrer')}>
                      {fini ? `LIVRÉ${v.livre_le ? ` LE ${dateLongue(v.livre_le)}` : ''}` : enCours ? `PARTIEL · ${tonnes(ql)} / ${tonnes(q)}` : 'VENDU · À LIVRER'}
                    </span>
                    <button className={'bouton ' + (fini ? '' : 'principal')} onClick={() => livrer(v, fini ? 0 : q)}>
                      {fini ? 'Annuler la livraison' : enCours ? 'Livrer le reste' : 'Marquer livré'}
                    </button>
                  </div>
                  {!fini && partiel?.id !== v.id && (
                    <button className="lien-discret" onClick={() => setPartiel({ id: v.id, texte: ql ? String(ql).replace('.', ',') : '' })}>
                      {enCours ? 'Modifier la quantité livrée' : 'Livraison partielle'}
                    </button>
                  )}
                  {partiel?.id === v.id && (
                    <form
                      className="vente-partiel"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const n = lireNombre(partiel.texte);
                        if (Number.isNaN(n) || n < 0) return setErreur('La quantité livrée doit être un nombre de tonnes.');
                        livrer(v, n);
                      }}
                    >
                      <label>
                        Livré
                        <input inputMode="decimal" autoFocus value={partiel.texte} onChange={(e) => setPartiel({ ...partiel, texte: e.target.value })} aria-label="Quantité livrée en tonnes" />
                      </label>
                      <span className="aide">t sur {tonnes(q)}</span>
                      <button className="bouton principal">Valider</button>
                      <button type="button" className="bouton" onClick={() => setPartiel(null)}>
                        Fermer
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
            {visibles.length === 0 && <p className="aide">Aucune vente dans ce filtre.</p>}
          </div>
        </>
      )}

      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </>
  );
}
