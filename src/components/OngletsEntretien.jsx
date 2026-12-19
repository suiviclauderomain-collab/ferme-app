import { NavLink } from 'react-router-dom';

export default function OngletsEntretien() {
  return (
    <div className="sous-onglets" role="tablist">
      <NavLink to="/entretien" end role="tab" className={({ isActive }) => 'sous-onglet' + (isActive ? ' actif' : '')}>
        Machines
      </NavLink>
      <NavLink to="/entretien/procedures" role="tab" className={({ isActive }) => 'sous-onglet' + (isActive ? ' actif' : '')}>
        Procédures
      </NavLink>
    </div>
  );
}
