import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useData } from '../data';
import { comparer, ha, parcelles as nbParcelles } from '../format';
import EtapesSaisie from '../components/EtapesSaisie';
import Icone from '../components/Icones';

export const SANS_CULTURE = '__aucune__';

export default function SaisieCultures() {
  const { village } = useParams();
  const { parcelles, recolte } = useData();

  const cultures = useMemo(() => {
    const m = new Map();
    for (const p of parcelles.filter((x) => x.recolte === recolte && x.village === village)) {
      const cle = p.culture || SANS_CULTURE;
      const c = m.get(cle) ?? { cle, nom: p.culture || 'Sans culture', n: 0, ha: 0 };
      c.n += 1;
      c.ha += Number(p.surface_ha || 0);
      m.set(cle, c);
    }
    return [...m.values()].sort((a, b) => comparer(a.nom, b.nom));
  }, [parcelles, recolte, village]);

  return (
    <>
      <EtapesSaisie etape={1} retour="/saisie" titre="Choisissez la culture" sousTitre={village} />
      <div className="liste-lignes">
        {cultures.length === 0 && <p className="aide">Aucune parcelle à {village} pour la récolte {recolte}.</p>}
        {cultures.map((c) => (
          <Link key={c.cle} to={`/saisie/${encodeURIComponent(village)}/${encodeURIComponent(c.cle)}`} className="ligne-lien">
            <span className="pastille-icone sable">
              <Icone nom="plante" taille={26} />
            </span>
            <span className="ligne-texte">
              <span className="ligne-titre">{c.nom}</span>
              <span className="ligne-sous">
                {nbParcelles(c.n)} · {ha(c.ha)}
              </span>
            </span>
            <Icone nom="suivant" />
          </Link>
        ))}
      </div>
      <p className="note-info">
        Les cultures et parcelles viennent de l’<Link to="/assolement">assolement</Link>. Pour en ajouter une, passez par cet onglet.
      </p>
    </>
  );
}
