import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../data';
import { useAuth } from '../auth';
import { comparer, ha } from '../format';
import { TYPES, dateLongue } from '../interventions';
import { exporterCsv, exporterExcel, lireInterventions, statistiques } from '../recap';
import Icone from '../components/Icones';

const TOUS = '__tous__';
const nb = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

function Filtre({ id, titre, valeur, onChange, options, toutes }) {
  return (
    <label className="champ" htmlFor={id}>
      {titre}
      <select id={id} value={valeur} onChange={(e) => onChange(e.target.value)}>
        <option value={TOUS}>{toutes}</option>
        {options.map((o) => (
          <option key={o.valeur ?? o} value={o.valeur ?? o}>
            {o.libelle ?? o}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function Recap() {
  const { recolte: recolteGlobale, annees } = useData();
  const { profil } = useAuth();
  const [recolte, setRecolte] = useState(recolteGlobale);
  const [lignes, setLignes] = useState(null);
  const [erreur, setErreur] = useState('');
  const [village, setVillage] = useState(TOUS);
  const [culture, setCulture] = useState(TOUS);
  const [type, setType] = useState(TOUS);
  const [semence, setSemence] = useState(TOUS);
  const [exportEnCours, setExportEnCours] = useState(false);

  useEffect(() => {
    let annule = false;
    setLignes(null);
    lireInterventions(recolte)
      .then((l) => {
        if (annule) return;
        setErreur('');
        setLignes(l);
      })
      .catch((e) => {
        if (annule) return;
        setErreur(e.message);
        setLignes([]);
      });
    return () => {
      annule = true;
    };
  }, [recolte]);

  const villages = useMemo(() => [...new Set((lignes ?? []).map((l) => l.village).filter(Boolean))].sort(comparer), [lignes]);
  const cultures = useMemo(() => [...new Set((lignes ?? []).map((l) => l.culture).filter(Boolean))].sort(comparer), [lignes]);
  const listeAnnees = [...new Set([recolteGlobale, ...(annees ?? [])])].sort((a, b) => b - a);

  // Parcelles en semence : une de leurs interventions porte la case Semence
  const parcellesSemence = useMemo(() => new Set((lignes ?? []).filter((l) => l.semence).map((l) => l.cle)), [lignes]);
  const seulementSemence = semence !== TOUS;

  const affichees = useMemo(
    () =>
      (lignes ?? [])
        .filter(
          (l) =>
            (village === TOUS || l.village === village) &&
            (culture === TOUS || l.culture === culture) &&
            (type === TOUS || l.type === type) &&
            (!seulementSemence || parcellesSemence.has(l.cle)),
        )
        .sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1)),
    [lignes, village, culture, type, seulementSemence, parcellesSemence],
  );
  const stats = useMemo(() => statistiques(affichees), [affichees]);

  const resumeFiltres = [`Récolte ${recolte}`, village === TOUS ? 'Tous les villages' : village, culture === TOUS ? 'Toutes les cultures' : culture, type === TOUS ? 'Toutes les interventions' : TYPES.find((t) => t.cle === type)?.libelle, seulementSemence ? 'Parcelles en semence' : null].filter(Boolean).join(' · ');
  const nomFichier = (ext) => `interventions-${recolte}.${ext}`;

  async function excel() {
    setExportEnCours(true);
    try {
      await exporterExcel(nomFichier('xlsx'), affichees);
    } catch (e) {
      setErreur('Export Excel impossible : ' + e.message);
    }
    setExportEnCours(false);
  }

  const aujourdhui = new Date().toLocaleDateString('fr-FR');

  return (
    <div className="recap-page">
      <header className="entete parcelle-entete">
        <Link to="/" className="retour" aria-label="Retour à l’accueil">
          <Icone nom="retour" />
        </Link>
        <div className="parcelle-titres">
          <span className="pastille-annee">Récolte {recolte}</span>
          <h1 className="titre-ecran">Récap des interventions</h1>
        </div>
      </header>

      <div className="recap-impression-entete">
        <h1>Récapitulatif des interventions</h1>
        <p>
          {resumeFiltres}
          <br />
          Édité le {aujourdhui}
          {profil?.nom ? ` par ${profil.nom}` : ''}
        </p>
      </div>

      <div className="recap-filtres imprime-cache">
        <Filtre id="f-village" titre="Village" valeur={village} onChange={setVillage} options={villages} toutes="Tous" />
        <Filtre id="f-culture" titre="Culture" valeur={culture} onChange={setCulture} options={cultures} toutes="Toutes" />
        <Filtre id="f-inter" titre="Intervention" valeur={type} onChange={setType} options={TYPES.map((t) => ({ valeur: t.cle, libelle: t.libelle }))} toutes="Toutes" />
        <Filtre id="f-semence" titre="Semence" valeur={semence} onChange={setSemence} options={[{ valeur: 'oui', libelle: 'En semence' }]} toutes="Toutes" />
        <label className="champ" htmlFor="f-annee">
          Récolte
          <select id="f-annee" value={recolte} onChange={(e) => setRecolte(Number(e.target.value))}>
            {listeAnnees.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
      </div>

      {erreur && (
        <p className="erreur bandeau" role="alert">
          {erreur}
        </p>
      )}

      <div className="recap-stats">
        <div>
          <span>Parcelles</span>
          <strong>{lignes ? stats.parcelles : '…'}</strong>
        </div>
        <div>
          <span>Surface totale</span>
          <strong>{lignes ? ha(stats.surface) : '…'}</strong>
        </div>
        {type === 'moisson' ? (
          <div>
            <span>Tonnage total</span>
            <strong>{lignes ? `${nb.format(stats.tonnage)} t` : '…'}</strong>
          </div>
        ) : (
          <div>
            <span>Interventions</span>
            <strong>{lignes ? stats.interventions : '…'}</strong>
          </div>
        )}
        <div>
          <span>Rendement moyen</span>
          <strong>{stats.rendement != null ? `${nb.format(stats.rendement)} t/ha` : 'à venir'}</strong>
        </div>
      </div>

      <div className="recap-actions imprime-cache">
        <button className="bouton contour" onClick={() => window.print()} disabled={!affichees.length}>
          <Icone nom="imprimer" taille={18} /> Imprimer
        </button>
        <button className="bouton contour" onClick={() => exporterCsv(nomFichier('csv'), affichees)} disabled={!affichees.length}>
          <Icone nom="telecharger" taille={18} /> CSV
        </button>
        <button className="bouton contour" onClick={excel} disabled={!affichees.length || exportEnCours}>
          <Icone nom="telecharger" taille={18} /> {exportEnCours ? 'Création…' : 'Excel'}
        </button>
      </div>
      <p className="aide imprime-cache">Les exports et l’impression reprennent les filtres choisis.</p>

      <div className="recap-tableau">
        <table className="tableau-recap">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Village</th>
              <th scope="col">Parcelle</th>
              <th scope="col">Culture</th>
              <th scope="col">Intervention</th>
              <th scope="col">Détail</th>
              <th scope="col">Dose</th>
              <th scope="col">Saisi par</th>
            </tr>
          </thead>
          <tbody>
            {affichees.map((l) => (
              <tr key={l.id}>
                <td>{dateLongue(l.date)}</td>
                <td>{l.village}</td>
                <td>
                  {l.parcelle}
                  {parcellesSemence.has(l.cle) && <span className="etiquette semence recap-semence">Semence</span>}
                </td>
                <td>{l.culture}</td>
                <td>
                  <span className="etiquette-type">{l.intervention}</span>
                </td>
                <td>
                  {l.detail || '–'}
                  {seulementSemence && l.commentaire && <span className="recap-commentaire">« {l.commentaire} »</span>}
                </td>
                <td>{l.doseTexte}</td>
                <td>{l.par}</td>
              </tr>
            ))}
            {lignes && affichees.length === 0 && (
              <tr>
                <td colSpan={8} className="tableau-vide">
                  Aucune intervention ne correspond à ces filtres.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="recap-pied">
        {stats.interventions} intervention{stats.interventions > 1 ? 's' : ''} · {stats.parcelles} parcelle{stats.parcelles > 1 ? 's' : ''} · {ha(stats.surface)}
      </p>
    </div>
  );
}
