import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import { useAuth } from './auth';
import { calculerAlertes, calculerAlertesHeures, calculerAlertesCuves } from './alertes';

const DataContext = createContext(null);
const CLE_RECOLTE = 'ferme.recolte';

export function DataProvider({ children }) {
  const { session } = useAuth();
  const [parcelles, setParcelles] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [interventions, setInterventions] = useState([]);
  const [pannesSeules, setPannes] = useState([]);
  const [semences, setSemences] = useState([]);
  const [rappels, setRappels] = useState([]);
  const [controles, setControles] = useState([]);
  const [compteurs, setCompteurs] = useState({ machines: [], procedures: [], derniers: [] });
  const [cuvesData, setCuvesData] = useState({ cuves: [], niveaux: [] });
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
      .select('id, parcelle_id, type, date, semence:details->semence, parcelles!inner(recolte)')
      .eq('parcelles.recolte', recolte);
    if (error) setErreur(error.message);
    else setInterventions(data ?? []);
  }, [recolte]);

  // Parcelles semées en semence : alerte « récolte à isoler » à partir du 15 juin de leur récolte
  const rechargerSemences = useCallback(async () => {
    const { data, error } = await supabase
      .from('interventions')
      .select('id, date, details, commentaire, cree_le, parcelles!inner(id, recolte, village, nom, culture)')
      .eq('type', 'semis')
      .eq('details->>semence', 'true');
    if (error) return setErreur(error.message);
    setSemences(data ?? []);
  }, []);

  const rechargerPannes = useCallback(async () => {
    rechargerSemences();
    const lire = (colonnes) =>
      supabase.from('pannes').select(colonnes).eq('realise', false).order('cree_le', { ascending: false });
    let { data, error } = await lire('id, genre, niveau, titre, lieu, details, photos, cree_le, profiles(nom)');
    // script des photos pas encore lancé : on lit sans la colonne
    if (error) ({ data, error } = await lire('id, genre, niveau, titre, lieu, details, cree_le, profiles(nom)'));
    if (error) setErreur(error.message);
    else setPannes(data ?? []);
  }, []);

  // Rappels d'entretien et contrôle du pulvérisateur : en cas d'erreur (script SQL pas encore lancé), on ignore sans bruit
  const rechargerEntretien = useCallback(async () => {
    const [r, c, mh, pr, de, cu, ni] = await Promise.all([
      supabase.from('rappels').select('id, machine_id, titre, echeance, machines(nom)').eq('fait', false).order('echeance'),
      supabase.from('machines').select('id, nom, genre, controle_echeance, controle_rdv').eq('genre', 'Pulvérisateur'),
      supabase.from('machines').select('id, nom, genre, heures'),
      supabase.from('modeles_entretien').select('machine_id, type, intervalle_h, derniere_h').not('intervalle_h', 'is', null),
      supabase.from('derniers_entretiens').select('machine_id, type, date, heures'),
      supabase.from('cuves').select('id, nom, seuil_l'),
      supabase.from('niveaux_cuves').select('cuve_id, niveau'),
    ]);
    setCuvesData({ cuves: cu.error ? [] : (cu.data ?? []), niveaux: ni.error ? [] : (ni.data ?? []) });
    setCompteurs({ machines: mh.data ?? [], procedures: pr.error ? [] : (pr.data ?? []), derniers: de.error ? [] : (de.data ?? []) });
    if (!r.error) setRappels(r.data ?? []);
    if (!c.error) setControles(c.data ?? []);
  }, []);

  useEffect(() => {
    if (session) rechargerEntretien();
  }, [session, rechargerEntretien]);

  const alertesEntretien = useMemo(
    () => [...calculerAlertes({ controles, rappels }), ...calculerAlertesHeures(compteurs), ...calculerAlertesCuves(cuvesData)],
    [controles, rappels, compteurs, cuvesData],
  );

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

  // Les alertes semence sont mêlées aux pannes urgentes : même liste, même bouton « Réalisé »
  const pannes = useMemo(() => {
    const jour = new Date().toLocaleDateString('sv-SE');
    const alertes = semences
      .filter((s) => s.details?.semence === true && !s.details?.semence_traitee && jour >= `${s.parcelles.recolte}-06-15`)
      .map((s) => ({
        id: 'semence-' + s.id,
        source: 'semence',
        intervention: s,
        genre: 'semence',
        niveau: 'urgent',
        titre: `Semence : isoler la récolte de ${s.parcelles.nom}`,
        lieu: [s.parcelles.village, s.parcelles.culture].filter(Boolean).join(' · '),
        details: [s.details?.variete ? `Variété : ${s.details.variete}` : null, s.commentaire ? `Commentaire du semis : ${s.commentaire}` : null]
          .filter(Boolean)
          .join('\n'),
        cree_le: `${s.parcelles.recolte}-06-15T06:00:00`,
      }));
    return [...alertes, ...pannesSeules];
  }, [semences, pannesSeules]);

  const valeur = { rechargerSemences, parcelles, chargement, erreur, recharger, recolte, setRecolte, annees, interventions, rechargerInterventions, pannes, rechargerPannes, alertesEntretien, rechargerEntretien };
  return <DataContext.Provider value={valeur}>{children}</DataContext.Provider>;
}

export const useData = () => useContext(DataContext);
