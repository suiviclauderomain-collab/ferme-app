import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import { useAuth } from './auth';

const DataContext = createContext(null);
const CLE_RECOLTE = 'ferme.recolte';

export function DataProvider({ children }) {
  const { session } = useAuth();
  const [parcelles, setParcelles] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [interventions, setInterventions] = useState([]);
  const [pannes, setPannes] = useState([]);
  const [erreur, setErreur] = useState('');
  const [recolte, setRecolteEtat] = useState(() => {
    try {
      return Number(localStorage.getItem(CLE_RECOLTE)) || 2027;
    } catch {
      return 2027;
    }
  });

  const setRecolte = useCallback((annee) => {
    setRecolteEtat(annee);
    try {
      localStorage.setItem(CLE_RECOLTE, String(annee));
    } catch {
      /* le navigateur refuse le stockage : pas grave */
    }
  }, []);

  const recharger = useCallback(async () => {
    const { data, error } = await supabase
      .from('parcelles')
      .select('id, recolte, village, nom, culture, surface_ha, precedent')
      .order('nom');
    if (error) {
      setErreur(error.message);
    } else {
      setErreur('');
      setParcelles(data ?? []);
    }
    setChargement(false);
  }, []);

  const rechargerInterventions = useCallback(async () => {
    // Une seule récolte à la fois : on reste très en dessous de la limite de 1000 lignes par requête.
    const { data, error } = await supabase
      .from('interventions')
      .select('id, parcelle_id, type, date, parcelles!inner(recolte)')
      .eq('parcelles.recolte', recolte);
    if (error) setErreur(error.message);
    else setInterventions(data ?? []);
  }, [recolte]);

  const rechargerPannes = useCallback(async () => {
    const { data, error } = await supabase
      .from('pannes')
      .select('id, genre, niveau, titre, lieu, details, cree_le, profiles(nom)')
      .eq('realise', false)
      .order('cree_le', { ascending: false });
    if (error) setErreur(error.message);
    else setPannes(data ?? []);
  }, []);

  useEffect(() => {
    if (session) rechargerPannes();
  }, [session, rechargerPannes]);

  useEffect(() => {
    if (session) recharger();
  }, [session, recharger]);

  useEffect(() => {
    if (session) rechargerInterventions();
  }, [session, rechargerInterventions]);

  const annees = useMemo(() => {
    const s = new Set(parcelles.map((p) => p.recolte));
    s.add(recolte);
    return [...s].sort((a, b) => a - b);
  }, [parcelles, recolte]);

  const valeur = { parcelles, chargement, erreur, recharger, recolte, setRecolte, annees, interventions, rechargerInterventions, pannes, rechargerPannes };
  return <DataContext.Provider value={valeur}>{children}</DataContext.Provider>;
}

export const useData = () => useContext(DataContext);
