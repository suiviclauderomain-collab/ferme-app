import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase } from '../supabase';
import { useData } from '../data';
import { ha, lireNombre } from '../format';
import {
  ENGRAIS, TRAVAUX_SOL, TYPES, TYPE_PAR_CLE, aujourdhui, dateLongue, estSemence, resume,
} from '../interventions';
import { SANS_CULTURE } from './SaisieCultures';
import Icone from '../components/Icones';

const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const rendementFmt = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function formulaireVide() {
  return {
    date: aujourdhui(), commentaire: '', dose: '', variete: '', tonnage: '',
    travail: TRAVAUX_SOL[0], engrais: ENGRAIS[0], precision: '', produit: '', intitule: '', semence: false,
  };
}

function formulaireDepuis(e) {
  const d = e.details || {};
  const txt = (v) => (v == null ? '' : String(v).replace('.', ','));
  return {
    ...formulaireVide(),
    date: e.date,
    commentaire: e.commentaire ?? '',
    dose: txt(d.dose_kg_ha ?? d.dose_l_ha),
    variete: d.variete ?? '',
    tonnage: txt(d.tonnage_t),
    travail: d.type_travail ?? TRAVAUX_SOL[0],
    engrais: d.engrais ?? ENGRAIS[0],
    precision: d.precision ?? '',
    produit: d.produit ?? '',
    intitule: d.intitule ?? '',
    semence: d.semence === true,
    traitee: d.semence_traitee === true,
  };
}

// Retourne { details } ou { erreur }
function construire(type, f) {
  const optionnel = (texte) => {
    if (texte.trim() === '') return { valeur: null };
    const n = lireNombre(texte);
    return Number.isNaN(n) || n < 0 ? { erreur: true } : { valeur: n };
  };
  if (!f.date) return { erreur: 'Indiquez la date.' };
  if (type === 'semis') {
    const dose = optionnel(f.dose);
    if (dose.erreur) return { erreur: 'La dose doit être un nombre, par exemple 160.' };
    return { details: { dose_kg_ha: dose.valeur, variete: f.variete.trim() || null } };
  }
  if (type === 'moisson') {
    const t = optionnel(f.tonnage);
    if (t.erreur || t.valeur == null) return { erreur: 'Indiquez le tonnage en tonnes, par exemple 112,4.' };
    return { details: { tonnage_t: t.valeur } };
  }
  if (type === 'travail_sol') return { details: { type_travail: f.travail } };
  if (type === 'fertilisation') {
    const dose = optionnel(f.dose);
    if (dose.erreur) return { erreur: 'La dose doit être un nombre, par exemple 180.' };
    const autre = f.engrais === 'Autre (préciser)';
    if (autre && !f.precision.trim()) return { erreur: 'Précisez le type d’engrais.' };
    return { details: { engrais: f.engrais, precision: autre ? f.precision.trim() : null, dose_kg_ha: dose.valeur } };
  }
  if (type === 'pulverisation') {
    const dose = optionnel(f.dose);
    if (dose.erreur) return { erreur: 'La dose doit être un nombre, par exemple 1,5.' };
    return { details: { produit: f.produit.trim() || null, dose_l_ha: dose.valeur } };
  }
  if (!f.intitule.trim()) return { erreur: 'Indiquez l’intitulé (roulage, épierrage…).' };
  return { details: { intitule: f.intitule.trim() } };
}

export default function SaisieParcelle() {
  const { id } = useParams();
  const { parcelles, chargement, rechargerInterventions, rechargerSemences } = useData();
  const parcelle = parcelles.find((p) => p.id === id);

  const [historique, setHistorique] = useState(null); // null = chargement
  const [type, setType] = useState('semis');
  const [editId, setEditId] = useState(null);
  const [f, setF] = useState(formulaireVide);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState('');
  const initialise = useRef(false);

  const maj = (champ) => (e) => setF((x) => ({ ...x, [champ]: e.target.value }));

  const chargerHistorique = useCallback(async () => {
    const { data, error } = await supabase
      .from('interventions')
      .select('id, type, date, details, commentaire, cree_le, saisi_par, profiles(nom)')
      .eq('parcelle_id', id)
      .order('date', { ascending: false })
      .order('cree_le', { ascending: false });
    if (error) {
      setErreur(error.message);
      setHistorique([]);
      return [];
    }
    setHistorique(data ?? []);
    return data ?? [];
  }, [id]);

  useEffect(() => {
    initialise.current = false;
    setHistorique(null);
    chargerHistorique();
  }, [chargerHistorique]);

  function choisirType(t, liste = historique) {
    setType(t);
    setErreur('');
    const existant = TYPE_PAR_CLE[t].unique ? (liste ?? []).find((e) => e.type === t) : null;
    setEditId(existant ? existant.id : null);
    setF(existant ? formulaireDepuis(existant) : formulaireVide());
  }

  useEffect(() => {
    if (historique && !initialise.current) {
      initialise.current = true;
      choisirType('semis', historique);
    }
  }, [historique]); // eslint-disable-line react-hooks/exhaustive-deps

  function ouvrir(e) {
    setType(e.type);
    setEditId(e.id);
    setF(formulaireDepuis(e));
    setErreur('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function afficher(texte) {
    setMessage(texte);
    setTimeout(() => setMessage(''), 3500);
  }

  async function enregistrer(ev) {
    ev.preventDefault();
    setErreur('');
    const { details: base, erreur: msg } = construire(type, f);
    if (msg) return setErreur(msg);
    let details = base;
    if (type === 'semis' && f.semence) details = { ...base, semence: true, ...(f.traitee ? { semence_traitee: true } : {}) };
    const champs = { type, date: f.date, details, commentaire: f.commentaire.trim() || null };
    setEnvoi(true);
    const requete = editId
      ? supabase.from('interventions').update(champs).eq('id', editId).select('id')
      : supabase.from('interventions').insert({ ...champs, parcelle_id: id }).select('id');
    const { data, error } = await requete;
    setEnvoi(false);
    if (error) return setErreur(error.message);
    if (!data || data.length === 0) return setErreur('Enregistrement refusé : vos droits ne le permettent pas.');
    const liste = await chargerHistorique();
    rechargerInterventions();
    if (type === 'semis') rechargerSemences();
    afficher(`${TYPE_PAR_CLE[type].libelle} ${editId ? 'modifié' : 'enregistré'}`);
    if (TYPE_PAR_CLE[type].unique) {
      const e = liste.find((x) => x.id === data[0].id);
      if (e) {
        setEditId(e.id);
        setF(formulaireDepuis(e));
      }
    } else {
      setEditId(null);
      setF(formulaireVide());
    }
  }

  async function supprimer() {
    if (!window.confirm(`Supprimer cette intervention (${TYPE_PAR_CLE[type].libelle}, ${dateLongue(f.date)}) ?\n\nCette action est définitive.`)) return;
    setEnvoi(true);
    const { data, error } = await supabase.from('interventions').delete().eq('id', editId).select('id');
    setEnvoi(false);
    if (error) return setErreur(error.message);
    if (!data || data.length === 0) return setErreur('Suppression refusée.');
    const liste = await chargerHistorique();
    rechargerInterventions();
    rechargerSemences();
    afficher('Intervention supprimée');
    choisirType(type, liste);
  }

  if (!parcelle) {
    return (
      <>
        <header className="entete">
          <h1>Parcelle introuvable</h1>
        </header>
        <p className="aide">
          {chargement ? 'Chargement…' : 'Cette parcelle n’existe plus, ou n’appartient pas à la récolte affichée.'}
        </p>
        <Link to="/saisie" className="bouton principal">
          Retour à la saisie
        </Link>
      </>
    );
  }

  const retour = `/saisie/${encodeURIComponent(parcelle.village)}/${encodeURIComponent(parcelle.culture || SANS_CULTURE)}`;
  const semis = (historique ?? []).find((e) => e.type === 'semis');
  const tonnage = lireNombre(f.tonnage);
  const rendement = type === 'moisson' && tonnage >= 0 && Number(parcelle.surface_ha) > 0 ? tonnage / Number(parcelle.surface_ha) : null;
  const def = TYPE_PAR_CLE[type];
  const enSemence = (historique ?? []).some(estSemence);
  const commentaires = (historique ?? []).filter((e) => e.commentaire);

  return (
    <>
      <header className="entete parcelle-entete">
        <Link to={retour} className="retour" aria-label="Retour aux parcelles">
          <Icone nom="retour" />
        </Link>
        <div className="parcelle-titres">
          <p className="sous-titre">
            {parcelle.village} · {parcelle.culture || 'Sans culture'} · {parcelle.surface_ha == null ? '—' : ha(parcelle.surface_ha)}
          </p>
          <h1>{parcelle.nom}</h1>
          {enSemence && <span className="etiquette semence">Semence</span>}
        </div>
        <span className="pastille-annee">{parcelle.recolte}</span>
      </header>

      <div className="puces defile" role="tablist" aria-label="Type d’intervention">
        {TYPES.map((t) => (
          <button
            key={t.cle}
            role="tab"
            aria-selected={t.cle === type}
            className={'puce haute' + (t.cle === type ? ' choisie' : '')}
            onClick={() => choisirType(t.cle)}
          >
            {t.libelle}
          </button>
        ))}
      </div>

      {historique === null ? (
        <p className="aide">Chargement…</p>
      ) : (
        <form className="formulaire" onSubmit={enregistrer}>
          {editId && !def.unique && <p className="bandeau-info">Vous modifiez une intervention déjà enregistrée.</p>}

          {type === 'moisson' && enSemence && (
            <div className="bandeau-semence" role="note">
              <strong>Parcelle en semence : récolte à isoler</strong>
              {commentaires.length > 0 ? (
                <details>
                  <summary>Ouvrir les commentaires de la parcelle ({commentaires.length})</summary>
                  <ul>
                    {commentaires.map((e) => (
                      <li key={e.id}>
                        <small>
                          {TYPE_PAR_CLE[e.type]?.libelle ?? e.type} · {dateLongue(e.date)}
                          {e.profiles?.nom ? ` · ${e.profiles.nom}` : ''}
                        </small>
                        {e.commentaire}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : (
                <small>Aucun commentaire saisi sur cette parcelle.</small>
              )}
            </div>
          )}

          {type === 'moisson' && (
            <div className="recap-semis">
              <span className="recap-titre">
                <Icone nom="lien" taille={18} />
                {semis ? 'Repris automatiquement du semis' : 'Aucun semis enregistré sur cette parcelle'}
              </span>
              {semis && (
                <>
                  <div className="recap-grille">
                    <span>
                      <small>Variété</small>
                      <strong>{semis.details?.variete || '—'}</strong>
                    </span>
                    <span>
                      <small>Semé le</small>
                      <strong>{dateLongue(semis.date)}</strong>
                    </span>
                    <span>
                      <small>Dose</small>
                      <strong>{semis.details?.dose_kg_ha != null ? `${nombre.format(semis.details.dose_kg_ha)} kg/ha` : '—'}</strong>
                    </span>
                  </div>
                  {semis.commentaire && <p className="recap-com">Commentaire du semis : « {semis.commentaire} »</p>}
                </>
              )}
            </div>
          )}

          <div className={type === 'semis' || type === 'moisson' || type === 'pulverisation' ? 'deux-colonnes' : ''}>
            <label className="champ">
              {type === 'moisson' ? 'Date de moisson' : 'Date'}
              <input type="date" value={f.date} onChange={maj('date')} required />
            </label>
            {type === 'semis' && (
              <label className="champ">
                Dose (kg/ha)
                <input inputMode="decimal" value={f.dose} onChange={maj('dose')} autoComplete="off" />
              </label>
            )}
            {type === 'moisson' && (
              <label className="champ">
                Tonnage (t)
                <input inputMode="decimal" value={f.tonnage} onChange={maj('tonnage')} autoComplete="off" />
              </label>
            )}
            {type === 'pulverisation' && (
              <label className="champ">
                Dose (l/ha)
                <input inputMode="decimal" value={f.dose} onChange={maj('dose')} autoComplete="off" />
              </label>
            )}
          </div>

          {type === 'semis' && (
            <label className="champ">
              Variété
              <input value={f.variete} onChange={maj('variete')} autoComplete="off" />
              <span className="aide">Sera reprise automatiquement dans la moisson.</span>
            </label>
          )}

          {type === 'moisson' && (
            <div className="rendement">
              <span>
                <strong>Rendement calculé</strong>
                <small>
                  {rendement == null
                    ? 'Indiquez le tonnage'
                    : `${nombre.format(tonnage)} t ÷ ${nombre.format(parcelle.surface_ha)} ha (surface de l’assolement)`}
                </small>
              </span>
              <span className="rendement-valeur">
                {rendement == null ? '—' : rendementFmt.format(rendement)} <small>t/ha</small>
              </span>
            </div>
          )}

          {type === 'travail_sol' && (
            <label className="champ">
              Type de travail du sol
              <select value={f.travail} onChange={maj('travail')}>
                {TRAVAUX_SOL.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          )}

          {type === 'fertilisation' && (
            <>
              <label className="champ">
                Type d’engrais
                <select value={f.engrais} onChange={maj('engrais')}>
                  {ENGRAIS.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              {f.engrais === 'Autre (préciser)' && (
                <label className="champ">
                  Précisez l’engrais
                  <input value={f.precision} onChange={maj('precision')} autoComplete="off" />
                </label>
              )}
              <label className="champ">
                Dose (kg/ha)
                <input inputMode="decimal" value={f.dose} onChange={maj('dose')} autoComplete="off" />
              </label>
            </>
          )}

          {type === 'pulverisation' && (
            <label className="champ">
              Produit
              <input value={f.produit} onChange={maj('produit')} placeholder="Nom du produit" autoComplete="off" />
            </label>
          )}

          {type === 'autre' && (
            <label className="champ">
              Intitulé
              <input value={f.intitule} onChange={maj('intitule')} placeholder="Ex. : roulage, épierrage…" autoComplete="off" />
            </label>
          )}

          <label className="champ">
            {type === 'moisson' ? 'Commentaires de moisson' : 'Commentaires'}
            <textarea
              value={f.commentaire}
              onChange={maj('commentaire')}
              rows={type === 'autre' ? 5 : 3}
              placeholder={
                type === 'moisson' ? 'Humidité, conditions, remarques…' : type === 'pulverisation' ? 'Cible, stade, conditions…' : ''
              }
            />
          </label>

          {type === 'semis' && (
          <label className="case-a-cocher semence">
            <input type="checkbox" checked={f.semence} onChange={(e) => setF((x) => ({ ...x, semence: e.target.checked }))} />
            Semence (récolte à isoler à la moisson)
          </label>
          )}

          {erreur && (
            <p className="erreur" role="alert">
              {erreur}
            </p>
          )}
          <button className="bouton principal grand" disabled={envoi}>
            {envoi ? 'Enregistrement…' : editId ? 'Enregistrer les modifications' : def.bouton}
          </button>
          {editId && (
            <button type="button" className="bouton danger" onClick={supprimer} disabled={envoi}>
              <Icone nom="corbeille" taille={18} />
              Supprimer cette intervention
            </button>
          )}
          {!editId && <p className="note-centre">Saisi par vous · la date du jour est proposée, modifiable</p>}
        </form>
      )}

      {historique && historique.length > 0 && (
        <section className="historique">
          <h2>Interventions de cette parcelle</h2>
          <div className="liste-lignes">
            {historique.map((e) => (
              <button key={e.id} className={'ligne-hist' + (e.id === editId ? ' courante' : '')} onClick={() => ouvrir(e)}>
                <span className="hist-haut">
                  <span className="etiquette annee">{TYPE_PAR_CLE[e.type]?.libelle ?? e.type}</span>
                  {estSemence(e) && <span className="etiquette semence">Semence</span>}
                  <span className="hist-date">{dateLongue(e.date)}</span>
                </span>
                <span className="hist-texte">{resume(e.type, e.details)}</span>
                {e.commentaire && <span className="hist-com">{e.commentaire}</span>}
                <span className="hist-qui">{e.profiles?.nom ? `Saisi par ${e.profiles.nom}` : ''}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </>
  );
}
