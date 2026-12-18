import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { DataProvider } from './data';
import Connexion from './pages/Connexion';
import Accueil from './pages/Accueil';
import Assolement from './pages/Assolement';
import Bientot from './pages/Bientot';
import BarreNavigation from './components/BarreNavigation';

function Racine() {
  const { session, chargement } = useAuth();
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
