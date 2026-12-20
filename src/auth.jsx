import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined = en cours de chargement
  const [profil, setProfil] = useState(null);
  // true quand la personne arrive par le lien « mot de passe oublié » reçu par e-mail
  const [recuperation, setRecuperation] = useState(() => /type=recovery/.test(window.location.hash));

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null));
    const { data } = supabase.auth.onAuthStateChange((evenement, s) => {
      if (evenement === 'PASSWORD_RECOVERY') setRecuperation(true);
      setSession(s ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;
  useEffect(() => {
    if (!userId) {
      setProfil(null);
      return undefined;
    }
    let annule = false;
    supabase
      .from('profiles')
      .select('id, nom, role')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (annule) return;
        setProfil(data ?? { id: userId, nom: session.user.email, role: 'limite' });
      });
    return () => {
      annule = true;
    };
  }, [userId]);

  const valeur = {
    session,
    profil,
    chargement: session === undefined || (session && !profil),
    estRomain: profil?.role === 'complet',
    recuperation,
    terminerRecuperation: () => {
      setRecuperation(false);
      window.history.replaceState(null, '', window.location.pathname);
    },
    deconnexion: () => supabase.auth.signOut(),
  };
  return <AuthContext.Provider value={valeur}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
