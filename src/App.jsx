import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { DataProvider } from './data';
import Connexion from './pages/Connexion';
import NouveauMotDePasse from './pages/NouveauMotDePasse';
import Accueil from './pages/Accueil';
import Assolement from './pages/Assolement';
import Bientot from './pages/Bientot';
import SaisieVillages from './pages/SaisieVillages';
import SaisieCultures from './pages/SaisieCultures';
import SaisieParcelles from './pages/SaisieParcelles';
import SaisieParcelle from './pages/SaisieParcelle';
import Pannes from './pages/Pannes';
import Entretien from './pages/Entretien';
import Machine from './pages/Machine';
import Stock from './pages/Stock';
import Procedures from './pages/Procedures';
import Gasoil from './pages/Gasoil';
import Besoins from './pages/Besoins';
import Recap from './pages/Recap';
import Ventes from './pages/Ventes';
import VenteNouvelle from './pages/VenteNouvelle';
import VenteAVendre from './pages/VenteAVendre';
import PanneNouvelle from './pages/PanneNouvelle';
import BarreNavigation from './components/BarreNavigation';

function Racine() {
  const { session, chargement, recuperation } = useAuth();
  if (session && recuperation) return <NouveauMotDePasse />;
  if (chargement) return <p className="chargement">Chargement…</p>;
  if (!session) return <Connexion />;
  return (
    <DataProvider>
      <BrowserRouter>
        <div className="app">
          <main className="contenu">
            <Routes>
              <Route path="/" element={<Accueil />} />
              <Route path="/assolement" element={<Assolement />} />
              <Route path="/entretien" element={<Entretien />} />
              <Route path="/entretien/procedures" element={<Procedures />} />
              <Route path="/besoins" element={<Besoins />} />
              <Route path="/recap" element={<Recap />} />
              <Route path="/ventes" element={<Ventes />} />
              <Route path="/ventes/nouvelle" element={<VenteNouvelle />} />
              <Route path="/ventes/a-vendre" element={<VenteAVendre />} />
              <Route path="/ventes/:id" element={<VenteNouvelle />} />
              <Route path="/entretien/gasoil" element={<Gasoil />} />
              <Route path="/entretien/stock" element={<Stock />} />
              <Route path="/entretien/machine/:id" element={<Machine />} />
              <Route path="/pannes" element={<Pannes />} />
              <Route path="/pannes/nouveau" element={<PanneNouvelle />} />
              <Route path="/saisie" element={<SaisieVillages />} />
              <Route path="/saisie/parcelle/:id" element={<SaisieParcelle />} />
              <Route path="/saisie/:village" element={<SaisieCultures />} />
              <Route path="/saisie/:village/:culture" element={<SaisieParcelles />} />
              <Route path="*" element={<Bientot />} />
            </Routes>
          </main>
          <BarreNavigation />
        </div>
      </BrowserRouter>
    </DataProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Racine />
    </AuthProvider>
  );
}
