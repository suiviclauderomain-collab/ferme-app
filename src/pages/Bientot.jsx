import { useLocation } from 'react-router-dom';

const TITRES = {
  '/saisie': 'Enregistrement des interventions',
  '/pannes': 'Pannes & observations',
  '/besoins': 'Besoins',
  '/entretien/gasoil': 'Gasoil & AdBlue',
  '/entretien': 'Entretien',
  '/recap': 'Récap & exports',
};

export default function Bientot() {
  const { pathname } = useLocation();
  return (
    <>
      <header className="entete">
        <h1>{TITRES[pathname] || 'Bientôt'}</h1>
      </header>
      <div className="carte vide">
        <span className="carte-titre">Cet écran arrive bientôt</span>
        <span className="aide">
          Il est dessiné dans la maquette et sera ajouté dans une prochaine étape. En attendant, l’assolement est
          disponible.
        </span>
      </div>
    </>
  );
}
