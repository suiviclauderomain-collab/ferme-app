import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../data';
import { comparer, ha, parcelles as nbParcelles } from '../format';
import EtapesSaisie from '../components/EtapesSaisie';
import Icone from '../components/Icones';

export default function SaisieVillages() {
  const { parcelles, recolte, chargement } = useData();
  const [recherche, setRecherche] = useState('');
  const delAnnee = useMemo(() => parcelles.filter((p) => p.recolte === recolte), [parcelles, recolte]);

  const villages = useMemo(() => {
    const m = new Map();
    for (const p of delAnnee) {
      const v = m.get(p.village) ?? { nom: p.village, n: 0, ha: 0 };
      v.n += 1;
      v.ha += Number(p.surface_ha || 0);
      m.set(p.village, v);
    }
    return [...m.values()].sort((a, b) => comparer(a.nom, b.nom));
  }, [delAnnee]);

  const terme = recherche.trim().toLowerCase();
  const trouvees = terme
    ? delAnnee.filter((p) => p.nom.toLowerCase().includes(terme)).sort((a, b) => comparer(a.nom, b.nom)).slice(0, 12)
    : [];

  return (
    <>
      <EtapesSaisie etape={0} titre="Choisissez le village" sousTitre="Enregistrement des interventions" />

      <label className="recherche">
        <Icone nom="loupe" taille={20} />
        <input
          type="search"
          placeholder="Chercher une parcelle par son nom"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          autoComplete="off"
        />
      </label>

      {terme ? (
        <div className="liste-lignes">
          {trouvees.length === 0 && <p className="aide">Aucune parcelle ne porte ce nom.</p>}
          {trouvees.map((p) => (
            <Link key={p.id} to={`/saisie/parcelle/${p.id}`} className="ligne-lien">
              <span className="ligne-texte">
                <span className="ligne-titre">{p.nom}</span>
                <span className="ligne-sous">
                  {p.village} · {p.culture || 'Sans culture'} · {p.surface_ha == null ? '—' : ha(p.surface_ha)}
                </span>
              </span>
              <Icone nom="suivant" />
            </Link>
          ))}
        </div>
      ) : (
        <div className="liste-lignes">
          {!chargement && villages.length === 0 && (
            <div className="carte vide">
              <span className="carte-titre">Aucune parcelle pour la récolte {recolte}</span>
              <span className="aide">Les villages viennent de l’assolement : créez d’abord les parcelles dans l’onglet Assolement.</span>
            </div>
          )}
          {villages.map((v) => (
            <Link key={v.nom} to={`/saisie/${encodeURIComponent(v.nom)}`} className="ligne-lien">
              <span className="pastille-icone sable">
                <Icone nom="lieu" taille={26} />
              </span>
              <span className="ligne-texte">
                <span className="ligne-titre">{v.nom}</span>
                <span className="ligne-sous">
                  {nbParcelles(v.n)} · {ha(v.ha)}
                </span>
              </span>
              <Icone nom="suivant" />
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
