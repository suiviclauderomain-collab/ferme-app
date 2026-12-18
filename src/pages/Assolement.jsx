import { useMemo, useState } from 'react';
import { useData } from '../data';
import { useAuth } from '../auth';
import { comparer, ha, parcelles as nbParcelles, telechargerCsv } from '../format';
import Icone from '../components/Icones';
import FeuilleParcelle from '../components/FeuilleParcelle';
import FeuilleRecopie from '../components/FeuilleRecopie';

export default function Assolement() {
  const { parcelles, recolte, setRecolte, annees, chargement, erreur, recharger } = useData();
  const { estRomain } = useAuth();
  const [village, setVillage] = useState('Tous');
  const [feuille, setFeuille] = useState(null); // { type: 'parcelle', parcelle? } ou { type: 'recopie' }
  const [message, setMessage] = useState('');

  const delAnnee = useMemo(() => parcelles.filter((p) => p.recolte === recolte), [parcelles, recolte]);
  const villages = useMemo(
    () => ['Tous', ...[...new Set(delAnnee.map((p) => p.village))].sort(comparer)],
    [delAnnee],
  );
  const villageActif = villages.includes(village) ? village : 'Tous';
  const lignes = useMemo(
    () =>
      delAnnee
        .filter((p) => villageActif === 'Tous' || p.village === villageActif)
        .sort((a, b) => comparer(a.village, b.village) || comparer(a.nom, b.nom)),
    [delAnnee, villageActif],
  );
  const surface = lignes.reduce((s, p) => s + Number(p.surface_ha || 0), 0);

  const parCulture = useMemo(() => {
    const m = new Map();
    for (const p of lignes) {
      const c = p.culture || 'Sans culture';
      const v = m.get(c) ?? { culture: c, n: 0, ha: 0 };
      v.n += 1;
      v.ha += Number(p.surface_ha || 0);
      m.set(c, v);
    }
    return [...m.values()].sort((a, b) => b.ha - a.ha);
  }, [lignes]);

  const anneePrecedente = [...new Set(parcelles.map((p) => p.recolte))].filter((a) => a < recolte).sort((a, b) => b - a)[0];
  const anneeSuivante = recolte + 1;
  const suivanteVide = !parcelles.some((p) => p.recolte === anneeSuivante);

  function afficherMessage(texte) {
    setMessage(texte);
    setTimeout(() => setMessage(''), 3500);
  }

  async function apresParcelle(texte) {
    setFeuille(null);
    await recharger();
    afficherMessage(texte);
  }

  async function apresRecopie(vers, texte) {
    setFeuille(null);
    await recharger();
    setRecolte(vers);
    afficherMessage(texte);
  }

  function exporter() {
    const tete = ['Récolte', 'Commune', 'Parcelle', 'Culture', 'Surface (ha)', 'Précédent'];
    const corps = delAnnee
      .slice()
      .sort((a, b) => comparer(a.village, b.village) || comparer(a.nom, b.nom))
      .map((p) => [
        p.recolte,
        p.village,
        p.nom,
        p.culture ?? '',
        p.surface_ha == null ? '' : String(p.surface_ha).replace('.', ','),
        p.precedent ?? '',
      ]);
    telechargerCsv(`assolement-${recolte}.csv`, [tete, ...corps]);
  }

  return (
    <>
      <header className="entete">
        <div className="ligne-entete">
          <h1>Assolement</h1>
          {estRomain && (
            <button className="bouton principal compact" onClick={() => setFeuille({ type: 'parcelle' })}>
              <Icone nom="plus" taille={20} epaisseur={2.4} />
              Parcelle
            </button>
          )}
        </div>
        {estRomain ? (
          <p className="aide">Base de données : alimente toutes les saisies. Vous seul (Romain) pouvez la modifier.</p>
        ) : (
          <p className="bandeau-info">
            <Icone nom="cadenas" taille={20} />
            Lecture seule. Seul Romain peut modifier l’assolement ou recopier les parcelles.
          </p>
        )}
      </header>

      <div className="puces">
        {annees.map((a) => (
          <button key={a} className={'puce' + (a === recolte ? ' choisie' : '')} aria-pressed={a === recolte} onClick={() => setRecolte(a)}>
            Récolte {a}
          </button>
        ))}
      </div>
      {villages.length > 2 && (
        <div className="puces defile">
          {villages.map((v) => (
            <button key={v} className={'puce' + (v === villageActif ? ' choisie' : '')} aria-pressed={v === villageActif} onClick={() => setVillage(v)}>
              {v}
            </button>
          ))}
        </div>
      )}

      {erreur && <p className="erreur bandeau">Les données ne se chargent pas : {erreur}</p>}
      {chargement && <p className="aide">Chargement des parcelles…</p>}

      {!chargement && delAnnee.length === 0 && (
        <div className="carte vide">
          <span className="carte-titre">Récolte {recolte} : aucune parcelle</span>
          {estRomain && anneePrecedente ? (
            <>
              <span className="aide">
                Recopiez les parcelles de la récolte {anneePrecedente}. Le nom, la commune et la surface sont repris. Vous
                choisirez ensuite la culture de chacune.
              </span>
              <button className="bouton principal grand" onClick={() => setFeuille({ type: 'recopie', de: anneePrecedente, vers: recolte })}>
                Recopier les parcelles de {anneePrecedente}
              </button>
            </>
          ) : (
            <span className="aide">
              {estRomain
                ? 'Ajoutez une première parcelle avec le bouton « Parcelle ».'
                : 'Romain n’a pas encore créé les parcelles de cette récolte. Elles apparaîtront ici dès qu’il les aura ajoutées.'}
            </span>
          )}
        </div>
      )}

      {delAnnee.length > 0 && (
        <>
          <p className="resume">
            {nbParcelles(lignes.length)} · {ha(surface)}
          </p>
          <div className="par-culture" aria-label="Surface par culture">
            {parCulture.map((c) => (
              <span key={c.culture} className="stat-culture">
                <strong>{c.culture}</strong>
                {nbParcelles(c.n)} · {ha(c.ha)}
              </span>
            ))}
          </div>
          <div className="liste-parcelles">
            {lignes.map((p) => {
              const contenu = (
                <>
                  <span className="parcelle-haut">
                    <span className="parcelle-nom">{p.nom}</span>
                    <span className="parcelle-ha">{p.surface_ha == null ? '—' : ha(p.surface_ha)}</span>
                  </span>
                  <span className="etiquettes">
                    <span className="etiquette lieu">
                      <Icone nom="lieu" taille={13} epaisseur={2.2} />
                      {p.village}
                    </span>
                    <span className={'etiquette culture' + (p.culture ? '' : ' a-choisir')}>{p.culture || 'Culture à choisir'}</span>
                    <span className="etiquette annee">{p.recolte}</span>
                  </span>
                  {p.precedent && <span className="precedent">Précédent : {p.precedent}</span>}
                </>
              );
              return estRomain ? (
                <button key={p.id} className="parcelle modifiable" onClick={() => setFeuille({ type: 'parcelle', parcelle: p })}>
                  {contenu}
                </button>
              ) : (
                <div key={p.id} className="parcelle">
                  {contenu}
                </div>
              );
            })}
          </div>
          {estRomain && suivanteVide && (
            <button className="bouton pointille" onClick={() => setFeuille({ type: 'recopie', de: recolte, vers: anneeSuivante })}>
              <Icone nom="copie" taille={18} />
              Recopier les parcelles vers {anneeSuivante}
            </button>
          )}
          <button className="bouton contour" onClick={exporter}>
            <Icone nom="telecharger" taille={18} />
            Exporter la liste (CSV, ouvrable dans Excel)
          </button>
        </>
      )}

      {feuille?.type === 'parcelle' && (
        <FeuilleParcelle parcelle={feuille.parcelle} recolte={recolte} parcelles={parcelles} fermer={() => setFeuille(null)} apres={apresParcelle} />
      )}
      {feuille?.type === 'recopie' && (
        <FeuilleRecopie de={feuille.de} vers={feuille.vers} parcelles={parcelles} fermer={() => setFeuille(null)} apres={apresRecopie} />
      )}
      {message && !feuille && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </>
  );
}
