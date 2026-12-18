import { NavLink } from 'react-router-dom';
import Icone from './Icones';

const ONGLETS = [
  { vers: '/', libelle: 'Accueil', icone: 'accueil', fin: true },
  { vers: '/saisie', libelle: 'Saisie', icone: 'saisie' },
  { vers: '/assolement', libelle: 'Assolement', icone: 'assolement' },
  { vers: '/pannes', libelle: 'Pannes', icone: 'pannes' },
];

export default function BarreNavigation() {
  return (
    <nav className="navbar" aria-label="Navigation principale">
      {ONGLETS.map((o) => (
        <NavLink key={o.vers} to={o.vers} end={o.fin} className={({ isActive }) => 'nav-item' + (isActive ? ' actif' : '')}>
          <span className="nav-pastille">
            <Icone nom={o.icone} />
          </span>
          {o.libelle}
        </NavLink>
      ))}
    </nav>
  );
}
