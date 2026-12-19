import { Link } from 'react-router-dom';
import { useData } from '../data';
import Icone from './Icones';

const ETAPES = ['Village', 'Culture', 'Parcelle', 'Intervention'];

// etape : numéro (0 à 3) de l'écran affiché ; retour : adresse de l'écran précédent
export default function EtapesSaisie({ etape, retour, titre, sousTitre }) {
  const { recolte } = useData();
  return (
    <header className="entete etapes-entete">
      <div className="ligne-entete">
        {retour ? (
          <Link to={retour} className="retour" aria-label="Retour">
            <Icone nom="retour" />
          </Link>
        ) : (
          <span />
        )}
        <span className="pastille-annee">Récolte {recolte}</span>
      </div>
      <div className="etapes">
        {ETAPES.map((e, i) => (
          <div key={e} className="etape">
            <span className={'barre' + (i <= etape ? ' faite' : '')} />
            <span className={'etape-nom' + (i === etape ? ' courante' : '')}>{e}</span>
          </div>
        ))}
      </div>
      <div>
        {sousTitre && <p className="sous-titre">{sousTitre}</p>}
        <h1>{titre}</h1>
      </div>
    </header>
  );
}
