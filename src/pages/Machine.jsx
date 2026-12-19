import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../supabase';
import { lireNombre, messageBase, nombreFr } from '../format';
import { aujourdhui, dateLongue } from '../interventions';
import { dans, joursAvant, ajouterJours } from '../dates';
import { etatProcedure, formatHeures } from '../alertes';
import FeuilleCompteurs from '../components/FeuilleCompteurs';
import { useData } from '../data';
import { lireMachine, tachesParDefaut } from '../machines';
import ControlePV from '../components/ControlePV';
import FeuilleRappel from '../components/FeuilleRappel';
import Icone from '../components/Icones';
import FeuilleMachine from '../components/FeuilleMachine';

function StatutProcedure({ e }) {
  if (e.etat === 'aucune') return null;
  if (e.etat === 'inconnue') return <span className="tache-proc">Tous les {formatHeures(e.intervalle)} · dernière fois à renseigner</span>;
  const classe = e.etat === 'retard' ? ' retard' : e.etat === 'bientot' ? ' bientot' : '';
  return (
    <span className={'tache-proc' + classe}>
      Tous les {formatHeures(e.intervalle)} · prochain à {formatHeures(e.prochain)}
      {e.etat === 'retard' ? ` · en retard de ${formatHeures(-e.reste)}` : ` · dans ${formatHeures(e.reste)}`}
    </span>
  );
}

export default function Machine() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { rechargerEntretien } = useData();
  const [rappels, setRappels] = useState([]);
  const [feuilleRappel, setFeuilleRappel] = useState(false);
  const [edition, setEdition] = useState(false);
  const [nouvelleTache, setNouvelleTache] = useState('');
  const [machine, setMachine] = useState(undefined); // undefined = chargement, null = introuvable
  const [historique, setHistorique] = useState([]);
  const [stock, setStock] = useState([]);
  const [modeles, setModeles] = useState({});
  const [procedures, setProcedures] = useState({});
  const [derniers, setDerniers] = useState({});
  const [compteur, setCompteur] = useState(false);
  const [erreur, setErreur] = useState('');
  const [feuilleMachine, setFeuilleMachine] = useState(false);
  const [saisie, setSaisie] = useState(null); // formulaire de validation
  const [envoi, setEnvoi] = useState(false);
  const [erreurFeuille, setErreurFeuille] = useState('');
  const [message, setMessage] = useState('');

  const charger = useCallback(async () => {
    const [m, h, s, mo0, ra, de] = await Promise.all([
      lireMachine(id),
      supabase
        .from('entretiens')
        .select('id, type, date, heures, commentaire, consommation, profiles(nom)')
        .eq('machine_id', id)
        .order('date', { ascending: false })
        .order('heures', { ascending: false, nullsFirst: false })
        .limit(30),
      supabase.from('stock_atelier').select('id, nom, quantite, seuil, unite').order('nom'),
      supabase.from('modeles_entretien').select('type, lignes, intervalle_h, derniere_h').eq('machine_id', id),
      supabase.from('rappels').select('id, titre, echeance').eq('machine_id', id).eq('fait', false).order('echeance'),
      supabase.from('derniers_entretiens').select('type, date, heures').eq('machine_id', id),
    ]);
    // Si le script « 6 sexies » n'est pas lancé, on relit les pièces retenues sans les intervalles
    const mo = mo0.error ? await supabase.from('modeles_entretien').select('type, lignes').eq('machine_id', id) : mo0;
    const err = m.error || h.error || s.error || mo.error || ra.error || mo0.error;
    if (err) setErreur(messageBase(err));
    else setErreur('');
    setMachine(m.data ?? null);
    setHistorique(h.data ?? []);
    setStock(s.data ?? []);
    setModeles(Object.fromEntries((mo.data ?? []).map((x) => [x.type, x.lignes])));
    setProcedures(Object.fromEntries((mo.data ?? []).map((x) => [x.type, x])));
    setDerniers(Object.fromEntries((de.error ? [] : (de.data ?? [])).map((x) => [x.type, x])));
    setRappels(ra.data ?? []);
  }, [id]);

  useEffect(() => {
    charger();
  }, [charger]);

  const parId = useMemo(() => Object.fromEntries(stock.map((p) => [p.id, p])), [stock]);
  const unite = (p) => (p?.unite ?? '').trim();

  function afficher(texte) {
    setMessage(texte);
    setTimeout(() => setMessage(''), 3500);
  }

  function resumeModele(type) {
    const l = (modeles[type] ?? []).filter((x) => parId[x.stock_id]);
    if (l.length === 0) return 'Pièces à choisir la première fois';
    return l.map((x) => `${nombreFr.format(x.quantite)}${unite(parId[x.stock_id]) ? ` ${unite(parId[x.stock_id])}` : ' ×'} ${parId[x.stock_id].nom}`).join(' + ');
  }

  function ouvrir(type, libre = false) {
    const lignes = (modeles[type] ?? [])
      .filter((x) => parId[x.stock_id])
      .map((x) => ({ stock_id: x.stock_id, quantite: String(x.quantite).replace('.', ',') }));
    setErreurFeuille('');
    setSaisie({
      type,
      libre,
      date: aujourdhui(),
      heures: machine.genre === 'Pulvérisateur' ? '' : String(machine.heures ?? '').replace('.', ','),
      prochain: '',
      ajouter: true,
      commentaire: '',
      lignes,
    });
  }

  const majLigne = (i, champ, valeur) =>
    setSaisie((s) => ({ ...s, lignes: s.lignes.map((l, k) => (k === i ? { ...l, [champ]: valeur } : l)) }));

  function lignesValides() {
    return saisie.lignes
      .map((l) => ({ ...l, n: lireNombre(l.quantite) }))
      .filter((l) => l.stock_id && l.quantite !== '' && !Number.isNaN(l.n) && l.n > 0);
  }

  async function valider(ev) {
    ev.preventDefault();
    setErreurFeuille('');
    const type = saisie.libre ? saisie.type.trim() : saisie.type;
    if (!type) return setErreurFeuille('Indiquez l’intitulé de l’entretien.');
    const h = saisie.heures.trim() === '' ? null : lireNombre(saisie.heures);
    if (h !== null && (Number.isNaN(h) || h < 0)) return setErreurFeuille('Le compteur doit être un nombre d’heures.');
    if (saisie.prochain.trim() !== '' && !(Number.isInteger(lireNombre(saisie.prochain)) && lireNombre(saisie.prochain) >= 1)) {
      return setErreurFeuille('Le prochain entretien se programme en nombre de jours entier, par exemple 250.');
    }
    const mauvaise = saisie.lignes.find((l) => l.quantite !== '' && (Number.isNaN(lireNombre(l.quantite)) || lireNombre(l.quantite) < 0));
    if (mauvaise) return setErreurFeuille('Une quantité n’est pas un nombre.');
    const lignes = lignesValides().map((l) => ({ stock_id: l.stock_id, nom: parId[l.stock_id]?.nom ?? '', quantite: l.n }));
    setEnvoi(true);
    const { error } = await supabase.rpc('valider_entretien', {
      p_machine: id,
      p_type: type,
      p_date: saisie.date,
      p_heures: h,
      p_commentaire: saisie.commentaire.trim() || null,
      p_lignes: lignes,
    });
    setEnvoi(false);
    if (error) return setErreurFeuille(messageBase(error));
    const jours = lireNombre(saisie.prochain || '');
    if (saisie.prochain.trim() !== '' && Number.isInteger(jours) && jours >= 1) {
      await supabase.from('rappels').insert({ machine_id: id, titre: type, echeance: ajouterJours(saisie.date, jours) });
    }
    if (saisie.libre && saisie.ajouter) {
      const actuelle = Array.isArray(machine.taches) ? machine.taches : tachesParDefaut(machine.genre);
      if (!actuelle.some((x) => x.toLowerCase() === type.toLowerCase())) {
        await supabase.from('machines').update({ taches: [...actuelle, type] }).eq('id', id);
      }
    }
    setSaisie(null);
    await charger();
    rechargerEntretien();
    afficher('Entretien enregistré · stock atelier mis à jour');
  }

  async function enregistrerTaches(liste) {
    setErreur('');
    const { data, error } = await supabase.from('machines').update({ taches: liste }).eq('id', id).select('id');
    if (error) return setErreur(messageBase(error));
    if (!data || data.length === 0) return setErreur('Modification refusée.');
    await charger();
  }

  async function supprimerHistorique(h) {
    const pieces = Array.isArray(h.consommation) && h.consommation.length > 0;
    if (
      !window.confirm(
        `Supprimer « ${h.type} » du ${dateLongue(h.date)} de l’historique ?\n\n` +
          (pieces ? 'Les pièces sorties du stock ne seront pas remises : corrigez le stock à la main si besoin.\n\n' : '') +
          'Cette action est définitive.',
      )
    )
      return;
    const { data, error } = await supabase.from('entretiens').delete().eq('id', h.id).select('id');
    if (error) return setErreur(messageBase(error));
    if (!data || data.length === 0) return setErreur('Suppression refusée.');
    await charger();
    rechargerEntretien();
    afficher('Ligne supprimée de l’historique');
  }

  async function terminerRappel(r) {
    const { error } = await supabase.from('rappels').update({ fait: true }).eq('id', r.id);
    if (error) return setErreur(messageBase(error));
    await charger();
    rechargerEntretien();
    afficher(`« ${r.titre} » marqué comme fait`);
  }

  async function supprimerRappel(r) {
    if (!window.confirm(`Supprimer le rappel « ${r.titre} » ?`)) return;
    const { error } = await supabase.from('rappels').delete().eq('id', r.id);
    if (error) return setErreur(messageBase(error));
    await charger();
    rechargerEntretien();
    afficher('Rappel supprimé');
  }

  if (machine === undefined) {
    return <p className="chargement">{erreur || 'Chargement…'}</p>;
  }
  if (machine === null) {
    return (
      <>
        <header className="entete">
          <h1>Machine introuvable</h1>
        </header>
        {erreur && <p className="erreur bandeau">{erreur}</p>}
        <Link to="/entretien" className="bouton principal">
          Retour à l’entretien
        </Link>
      </>
    );
  }

  const estPV = machine.genre === 'Pulvérisateur';
  const taches = Array.isArray(machine.taches) ? machine.taches : tachesParDefaut(machine.genre);
  const apercu = saisie
    ? saisie.lignes.map((l) => {
        const p = parId[l.stock_id];
        const n = lireNombre(l.quantite);
        const avant = p ? Number(p.quantite) : 0;
        const apres = p && !Number.isNaN(n) ? Math.max(avant - n, 0) : avant;
        return { p, avant, apres, bas: p && Number(p.seuil) > 0 && apres < Number(p.seuil) };
      })
    : [];
  const utilises = saisie ? saisie.lignes.map((l) => l.stock_id) : [];

  return (
    <>
      <header className="entete parcelle-entete">
        <Link to="/entretien" className="retour" aria-label="Retour aux machines">
          <Icone nom="retour" />
        </Link>
        <div className="parcelle-titres">
          <p className="sous-titre">
            {estPV ? 'Pulvérisateur · contrôle obligatoire' : `${machine.genre} · ${nombreFr.format(machine.heures)} h`}
          </p>
          <h1>{machine.nom}</h1>
        </div>
      </header>

      {erreur && (
        <p className="erreur bandeau" role="alert">
          {erreur}
        </p>
      )}

      {!estPV && (
        <button className="compteur-bouton" onClick={() => setCompteur(true)}>
          <span>
            <small>Compteur</small>
            <strong>{formatHeures(machine.heures)}</strong>
          </span>
          <span className="compteur-action">Mettre à jour</span>
        </button>
      )}

      {estPV && <ControlePV machine={machine} apres={async (msg) => { await charger(); rechargerEntretien(); afficher(msg); }} />}

      <h2 className="titre-section">À prévoir</h2>
      <div className="liste-lignes">
        {rappels.map((r) => {
          const j = joursAvant(r.echeance);
          return (
            <div key={r.id} className={'rappel' + (j <= 7 ? ' proche' : '')}>
              <span className="rappel-texte">
                <strong>{r.titre}</strong>
                <span>
                  {dateLongue(r.echeance)} · {dans(j)}
                </span>
              </span>
              <button className="bouton compact" onClick={() => terminerRappel(r)}>Fait</button>
              <button className="icone-bouton" aria-label="Supprimer ce rappel" onClick={() => supprimerRappel(r)}>
                <Icone nom="corbeille" taille={20} />
              </button>
            </div>
          );
        })}
        {rappels.length === 0 && <p className="aide">Aucun entretien programmé.</p>}
      </div>
      <button className="bouton pointille grand" onClick={() => setFeuilleRappel(true)}>
        <Icone nom="plus" taille={20} />
        Programmer un entretien
      </button>

      <div className="titre-ligne">
        <h2 className="titre-section">{estPV ? 'Entretien courant' : 'Qu’avez-vous fait ?'}</h2>
        <button className="bouton compact" onClick={() => { setEdition(!edition); setNouvelleTache(''); }}>
          {edition ? 'Terminé' : 'Modifier la liste'}
        </button>
      </div>
      <div className={estPV && !edition ? 'grille-taches' : 'liste-lignes'}>
        {edition && taches.map((t) => (
          <div key={t} className="tache-edition">
            <span>{t}</span>
            <button className="icone-bouton" aria-label={`Retirer « ${t} » de la liste`} onClick={() => enregistrerTaches(taches.filter((x) => x !== t))}>
              <Icone nom="corbeille" taille={20} />
            </button>
          </div>
        ))}
        {edition && (
          <form
            className="tache-ajout"
            onSubmit={(e) => {
              e.preventDefault();
              const nom = nouvelleTache.trim();
              if (!nom || taches.some((x) => x.toLowerCase() === nom.toLowerCase())) return setNouvelleTache('');
              setNouvelleTache('');
              enregistrerTaches([...taches, nom]);
            }}
          >
            <input value={nouvelleTache} onChange={(e) => setNouvelleTache(e.target.value)} placeholder="Nouveau type d’entretien" autoComplete="off" />
            <button className="bouton principal">Ajouter</button>
          </form>
        )}
        {edition && Array.isArray(machine.taches) && (
          <button className="lien-bouton centre" onClick={() => window.confirm('Revenir à la liste d’origine pour ce type de machine ?') && enregistrerTaches(null)}>
            Rétablir la liste d’origine
          </button>
        )}
        {!edition && taches.map((t) => (
          <button key={t} className="tache" onClick={() => ouvrir(t)}>
            <strong>{t}</strong>
            <span>{resumeModele(t)}</span>
            <StatutProcedure e={etatProcedure(machine, procedures[t], derniers[t])} />
          </button>
        ))}
        {!edition && (
          <button className="tache" onClick={() => ouvrir('', true)}>
            <strong>Autre entretien</strong>
            <span>Ponctuel : vous pouvez l’ajouter à la liste</span>
          </button>
        )}
        {!edition && taches.length === 0 && <p className="aide">Aucun type d’entretien : touchez « Modifier la liste » pour en ajouter.</p>}
      </div>

      <h2 className="titre-section">Historique</h2>
      <div className="liste-lignes">
        {historique.map((h) => (
          <div key={h.id} className="ligne-hist sans-bouton">
            <span className="hist-haut">
              <strong className="hist-texte">{h.type}</strong>
              <span className="hist-date">{h.heures != null && !estPV ? `${nombreFr.format(h.heures)} h` : ''}</span>
              <button className="icone-bouton petit" aria-label={`Supprimer « ${h.type} » de l’historique`} onClick={() => supprimerHistorique(h)}>
                <Icone nom="corbeille" taille={18} />
              </button>
            </span>
            <span className="hist-qui">
              {dateLongue(h.date)}
              {h.profiles?.nom ? ` · ${h.profiles.nom}` : ''}
            </span>
            {Array.isArray(h.consommation) && h.consommation.length > 0 && (
              <span className="hist-com">
                {h.consommation.map((c) => `${nombreFr.format(c.quantite)} ${c.nom}`).join(' · ')}
              </span>
            )}
            {h.commentaire && <span className="hist-com">{h.commentaire}</span>}
          </div>
        ))}
        {historique.length === 0 && <p className="aide">Aucun entretien noté pour cette machine.</p>}
      </div>

      {compteur && (
        <FeuilleCompteurs
          machines={[machine]}
          fermer={() => setCompteur(false)}
          apres={async (msg) => {
            setCompteur(false);
            await charger();
            rechargerEntretien();
            afficher(msg);
          }}
        />
      )}

      {feuilleRappel && (
        <FeuilleRappel
          machine={machine}
          propositions={taches}
          fermer={() => setFeuilleRappel(false)}
          apres={async (msg) => {
            setFeuilleRappel(false);
            await charger();
            rechargerEntretien();
            afficher(msg);
          }}
        />
      )}

      <button className="bouton grand" onClick={() => setFeuilleMachine(true)}>
        Modifier la machine
      </button>

      {feuilleMachine && (
        <FeuilleMachine
          machine={machine}
          fermer={() => setFeuilleMachine(false)}
          apres={async (msg, resultat) => {
            setFeuilleMachine(false);
            if (resultat === 'supprimee') return navigate('/entretien');
            await charger();
            afficher(msg);
          }}
        />
      )}

      {saisie && (
        <>
          <button className="voile sombre" aria-label="Fermer" onClick={() => setSaisie(null)} />
          <form className="feuille" role="dialog" aria-label="Valider l’entretien" onSubmit={valider}>
            <div className="feuille-entete">
              <h2 className="feuille-titre">{saisie.libre ? 'Autre entretien' : saisie.type}</h2>
              <span className="aide">{machine.nom}</span>
            </div>
            {saisie.libre && (
              <label className="champ">
                Intitulé
                <input
                  value={saisie.type}
                  onChange={(e) => setSaisie({ ...saisie, type: e.target.value })}
                  placeholder="Ex. : graissage, courroie…"
                  autoComplete="off"
                />
              </label>
            )}
            <div className={estPV ? '' : 'deux-colonnes'}>
              <label className="champ">
                Date
                <input type="date" value={saisie.date} onChange={(e) => setSaisie({ ...saisie, date: e.target.value })} required />
              </label>
              {!estPV && (
                <label className="champ">
                  Compteur (h)
                  <input inputMode="decimal" value={saisie.heures} onChange={(e) => setSaisie({ ...saisie, heures: e.target.value })} autoComplete="off" />
                </label>
              )}
            </div>

            <div className="bloc-stock">
              <span className="bloc-titre">Sorti automatiquement du stock atelier</span>
              {saisie.lignes.map((l, i) => (
                <div key={i} className="ligne-stock">
                  <div className="ligne-stock-haut">
                    <select value={l.stock_id} onChange={(e) => majLigne(i, 'stock_id', e.target.value)} aria-label="Pièce">
                      <option value="">Choisir une pièce…</option>
                      {stock.map((p) => (
                        <option key={p.id} value={p.id} disabled={utilises.includes(p.id) && p.id !== l.stock_id}>
                          {p.nom}
                        </option>
                      ))}
                    </select>
                    <input
                      className="quantite"
                      inputMode="decimal"
                      value={l.quantite}
                      onChange={(e) => majLigne(i, 'quantite', e.target.value)}
                      aria-label="Quantité"
                      placeholder="Qté"
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      className="icone-bouton"
                      aria-label="Retirer cette pièce"
                      onClick={() => setSaisie({ ...saisie, lignes: saisie.lignes.filter((_, k) => k !== i) })}
                    >
                      <Icone nom="corbeille" taille={20} />
                    </button>
                  </div>
                  {apercu[i]?.p && (
                    <span className={'ligne-stock-bas' + (apercu[i].bas ? ' alerte' : '')}>
                      En stock : {nombreFr.format(apercu[i].avant)}
                      {unite(apercu[i].p) ? ` ${unite(apercu[i].p)}` : ''} → {nombreFr.format(apercu[i].apres)}
                      {unite(apercu[i].p) ? ` ${unite(apercu[i].p)}` : ''}
                    </span>
                  )}
                </div>
              ))}
              {saisie.lignes.length === 0 && (
                <span className="aide">Aucune pièce : l’entretien sera noté sans sortie de stock.</span>
              )}
              <button
                type="button"
                className="bouton pointille"
                onClick={() => setSaisie({ ...saisie, lignes: [...saisie.lignes, { stock_id: '', quantite: '1' }] })}
                disabled={stock.length === 0}
              >
                <Icone nom="plus" taille={18} />
                Ajouter une pièce
              </button>
              {stock.length === 0 && (
                <span className="aide">
                  Le stock atelier est vide : <Link to="/entretien/stock">ajoutez d’abord vos pièces</Link>.
                </span>
              )}
            </div>

            {apercu.some((a) => a.bas) && (
              <p className="note-info">Stock sous le seuil : la pièce est ajoutée automatiquement dans Besoins.</p>
            )}

            {saisie.libre && (
              <label className="case-a-cocher">
                <input type="checkbox" checked={saisie.ajouter} onChange={(e) => setSaisie({ ...saisie, ajouter: e.target.checked })} />
                Ajouter ce type à la liste de cette machine
              </label>
            )}
            <label className="champ">
              Programmer le prochain dans … jours (facultatif)
              <input
                inputMode="numeric"
                value={saisie.prochain}
                onChange={(e) => setSaisie({ ...saisie, prochain: e.target.value })}
                placeholder="Ex. : 250"
                autoComplete="off"
              />
              {saisie.prochain.trim() !== '' && Number.isInteger(lireNombre(saisie.prochain)) && lireNombre(saisie.prochain) >= 1 && (
                <span className="aide">Rappel le {dateLongue(ajouterJours(saisie.date, lireNombre(saisie.prochain)))}.</span>
              )}
            </label>
            <label className="champ">
              Commentaire (facultatif)
              <textarea value={saisie.commentaire} onChange={(e) => setSaisie({ ...saisie, commentaire: e.target.value })} rows={2} />
            </label>
            {erreurFeuille && (
              <p className="erreur" role="alert">
                {erreurFeuille}
              </p>
            )}
            <div className="boutons colonne">
              <button className="bouton principal grand" disabled={envoi}>
                {envoi ? 'Enregistrement…' : 'Valider l’entretien'}
              </button>
              <button type="button" className="bouton grand" onClick={() => setSaisie(null)}>
                Annuler
              </button>
            </div>
          </form>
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
