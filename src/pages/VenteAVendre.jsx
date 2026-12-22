import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../supabase';
import { useAuth } from '../auth';
import { useData } from '../data';
import { lireNombre, messageBase } from '../format';
import { EXPLOITATIONS, agreger, culturesDe, eurosTonne, tonnes } from '../ventes';
import { ReserveRomain, useRecoltesVente } from './Ventes';
import Icone from '../components/Icones';

const txt = (v) => (v == null ? '' : String(v).replace('.', ','));

export default function VenteAVendre() {
  const { estRomain } = useAuth();
  const { recolte: recolteAccueil } = useData();
  const [params, setParams] = useSearchParams();
  const recolte = Number(params.get('recolte')) || recolteAccueil;
  const recoltes = useRecoltesVente(recolte);
  const [donnees, setDonnees] = useState(null);
  const [saisies, setSaisies] = useState({}); // clé « exploitation|culture » → texte
  const [ajout, setAjout] = useState(null);
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState('');

  const charger = useCallback(async () => {
    const [a, v, c] = await Promise.all([
      supabase.from('ventes_a_vendre').select('id, exploitation, culture, quantite_t').eq('recolte', recolte),
      supabase.from('ventes').select('exploitation, culture, quantite_t, prix_t, livre_t').eq('recolte', recolte),
      supabase.from('ventes_cultures').select('recolte, nom').eq('recolte', recolte),
    ]);
    const err = a.error || v.error || c.error;
    if (err) setErreur(messageBase(err));
    setDonnees({ aVendre: a.data ?? [], ventes: v.data ?? [], cultures: c.data ?? [] });
    setSaisies(Object.fromEntries((a.data ?? []).map((l) => [`${l.exploitation}|${l.culture}`, txt(l.quantite_t)])));
  }, [recolte]);

  useEffect(() => {
    if (estRomain) charger();
  }, [charger, estRomain]);

  if (!estRomain) return <ReserveRomain />;

  function afficher(t) {
    setMessage(t);
    setTimeout(() => setMessage(''), 2500);
  }

  // Enregistre une case quand on la quitte
  async function enregistrer(exploitation, culture) {
    const cle = `${exploitation}|${culture}`;
    const texte = (saisies[cle] ?? '').trim();
    const ancien = donnees.aVendre.find((l) => l.exploitation === exploitation && l.culture === culture);
    if (texte === (ancien ? txt(ancien.quantite_t) : '')) return;
    setErreur('');
    if (texte === '') {
      const { error } = await supabase.from('ventes_a_vendre').delete().eq('id', ancien.id);
      if (error) return setErreur(messageBase(error));
    } else {
      const n = lireNombre(texte);
      if (Number.isNaN(n) || n < 0) return setErreur(`${culture} · ${exploitation} : indiquez un nombre de tonnes.`);
      const { error } = await supabase.from('ventes_a_vendre').upsert({ recolte, exploitation, culture, quantite_t: n }, { onConflict: 'recolte,exploitation,culture' });
      if (error) return setErreur(messageBase(error));
    }
    await charger();
    afficher('Enregistré');
  }

  async function ajouterCulture(e) {
    e.preventDefault();
    const nom = (ajout ?? '').trim();
    if (!nom) return setErreur('Indiquez le nom de la culture.');
    const propre = nom.charAt(0).toUpperCase() + nom.slice(1);
    const { error } = await supabase.from('ventes_cultures').insert({ recolte, nom: propre });
    if (error && !/duplicate|unique/.test(error.message)) return setErreur(messageBase(error));
    setAjout(null);
    setErreur('');
    await charger();
  }

  const cultures = donnees ? culturesDe(recolte, donnees.cultures) : [];
  for (const l of donnees?.aVendre ?? []) if (!cultures.includes(l.culture)) cultures.push(l.culture);

  return (
    <>
      <header className="entete parcelle-entete">
        <Link to={`/ventes?recolte=${recolte}`} className="retour" aria-label="Retour aux ventes">
          <Icone nom="retour" />
        </Link>
        <div className="parcelle-titres">
          <h1>À vendre</h1>
          <p className="sous-titre">Tonnes à vendre, par exploitation et par culture</p>
        </div>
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

      {!donnees ? (
        <p className="aide">Chargement…</p>
      ) : (
        <>
          {EXPLOITATIONS.map((e) => {
            const ventesE = donnees.ventes.filter((v) => v.exploitation === e);
            const a = agreger(ventesE);
            const totAv = donnees.aVendre.filter((l) => l.exploitation === e).reduce((s, l) => s + Number(l.quantite_t || 0), 0);
            return (
              <section key={e} className="carte a-vendre">
                <div className="a-vendre-tete">
                  <h2>{e}</h2>
                  <span>
                    reste <b>{tonnes(Math.max(0, totAv - a.q))}</b> · {a.q ? `moy. ${eurosTonne(a.prix)}` : 'aucune vente'}
                  </span>
                </div>
                <div className="a-vendre-ligne entete-ligne">
                  <span>Culture</span>
                  <span>À vendre (t)</span>
                  <span>Vendu</span>
                  <span>Reste</span>
                </div>
                {cultures.map((c) => {
                  const cle = `${e}|${c}`;
                  const q = agreger(ventesE.filter((v) => v.culture === c)).q;
                  const av = lireNombre(saisies[cle] ?? '');
                  const avOk = Number.isNaN(av) ? 0 : av;
                  return (
                    <div key={c} className="a-vendre-ligne">
                      <span className="nom">{c}</span>
                      <span>
                        <input
                          inputMode="decimal"
                          aria-label={`Tonnes de ${c} à vendre pour ${e}`}
                          value={saisies[cle] ?? ''}
                          onChange={(ev) => setSaisies((s) => ({ ...s, [cle]: ev.target.value }))}
                          onBlur={() => enregistrer(e, c)}
                          onKeyDown={(ev) => ev.key === 'Enter' && ev.currentTarget.blur()}
                        />
                      </span>
                      <span>{q ? tonnes(q) : '—'}</span>
                      <b className={avOk && avOk - q <= 0 ? 'ventes-livre' : 'ventes-reste'}>{avOk ? tonnes(Math.max(0, avOk - q)) : '—'}</b>
                    </div>
                  );
                })}
              </section>
            );
          })}

          {ajout === null ? (
            <button className="bouton pointille grand" onClick={() => setAjout('')}>
              + Ajouter une culture pour la récolte {recolte}
            </button>
          ) : (
            <form className="carte encadre" onSubmit={ajouterCulture}>
              <label className="champ">
                Nouvelle culture pour la récolte {recolte}
                <input value={ajout} onChange={(e) => setAjout(e.target.value)} placeholder="Ex. : lentilles, pois, tournesol, maïs" autoFocus autoComplete="off" />
              </label>
              <div className="deux-colonnes">
                <button className="bouton principal">Ajouter</button>
                <button type="button" className="bouton" onClick={() => setAjout(null)}>
                  Annuler
                </button>
              </div>
            </form>
          )}
          <p className="aide">Chaque case est enregistrée dès que vous la quittez. Le vendu et le reste se mettent à jour à chaque vente saisie. Une case vide : cette culture n’est pas à vendre pour cette exploitation.</p>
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
