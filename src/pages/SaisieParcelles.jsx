import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useData } from '../data';
import { comparer, ha } from '../format';
import { TYPE_PAR_CLE, TYPES_SUIVIS, dateCourte, estSemence } from '../interventions';
import { SANS_CULTURE } from './SaisieCultures';
import EtapesSaisie from '../components/EtapesSaisie';

export default function SaisieParcelles() {
  const { village, culture } = useParams();
  const { parcelles, recolte, interventions } = useData();
  const sansCulture = culture === SANS_CULTURE;

  const lignes = useMemo(
    () =>
      parcelles
        .filter((p) => p.recolte === recolte && p.village === village && (sansCulture ? !p.culture : p.culture === culture))
        .sort((a, b) => comparer(a.nom, b.nom)),
    [parcelles, recolte, village, culture, sansCulture],
  );

  const parParcelle = useMemo(() => {
    const m = new Map();
    for (const i of interventions) {
      const ligne = m.get(i.parcelle_id) ?? {};
      if (estSemence(i)) ligne.semence = true;
      const t = ligne[i.type] ?? { n: 0, derniere: '' };
      t.n += 1;
      if (i.date > t.derniere) t.derniere = i.date;
      ligne[i.type] = t;
      m.set(i.parcelle_id, ligne);
    }
    return m;
  }, [interventions]);

  return (
    <>
      <EtapesSaisie
        etape={2}
        retour={`/saisie/${encodeURIComponent(village)}`}
        titre="Choisissez la parcelle"
        sousTitre={`${village} · ${sansCulture ? 'Sans culture' : culture}`}
      />
      <div className="liste-lignes">
        {lignes.map((p) => {
          const faits = parParcelle.get(p.id) ?? {};
          return (
            <Link key={p.id} to={`/saisie/parcelle/${p.id}`} className="parcelle modifiable">
              <span className="parcelle-haut">
                <span className="parcelle-nom grand">{p.nom}</span>
                <span className="parcelle-ha">{p.surface_ha == null ? '—' : ha(p.surface_ha)}</span>
              </span>
              {p.precedent && <span className="precedent">Précédent : {p.precedent}</span>}
              <span className="etiquettes">
                {faits.semence && <span className="etiquette semence">Semence · récolte à isoler</span>}
                {TYPES_SUIVIS.map((cle) => {
                  const t = faits[cle];
                  const nom = TYPE_PAR_CLE[cle].court;
                  return (
                    <span key={cle} className={'etiquette ' + (t ? 'fait' : 'a-faire')}>
                      {t ? `${nom} · ${dateCourte(t.derniere)}${t.n > 1 ? ` (×${t.n})` : ''}` : `${nom} · à saisir`}
                    </span>
                  );
                })}
              </span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
