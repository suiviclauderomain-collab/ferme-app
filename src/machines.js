import { supabase } from './supabase';

const BASE = 'id, nom, genre, heures';
const AVEC_CONTROLE = `${BASE}, controle_dernier, controle_echeance, controle_rdv`;
const COMPLET = `${AVEC_CONTROLE}, taches`;

// Types d'entretien proposés tant que la liste de la machine n'a pas été modifiée
const PAR_GENRE = {
  Tracteur: ['Vidange moteur', 'Vidange pont avant', 'Vidange vario', 'Filtre à air', 'Filtre à gasoil', 'Filtre AdBlue', 'Filtre vario', 'Graissage'],
  'Moissonneuse-batteuse': ['Vidange moteur', 'Filtre à air', 'Filtre à gasoil', 'Graissage', 'Révision'],
  Télescopique: ['Vidange moteur', 'Filtre à air', 'Filtre à gasoil', 'Graissage'],
  Pulvérisateur: ['Changement des buses', 'Vidange pompe', 'Graissage', 'Rinçage et nettoyage', 'Hivernage'],
  Remorque: ['Graissage', 'Contrôle des freins', 'Pneumatiques'],
};
export const tachesParDefaut = (genre) => PAR_GENRE[genre] ?? ['Graissage', 'Révision'];

// Si un script SQL n'est pas encore lancé, on lit quand même la machine avec les colonnes disponibles
async function lire(construire) {
  let erreur = null;
  for (const colonnes of [COMPLET, AVEC_CONTROLE, BASE]) {
    const r = await construire(colonnes);
    if (!r.error) return { data: r.data, error: erreur };
    erreur = erreur ?? r.error;
  }
  return { data: null, error: erreur };
}

export const lireMachines = () => lire((c) => supabase.from('machines').select(c).order('nom'));
export const lireMachine = (id) => lire((c) => supabase.from('machines').select(c).eq('id', id).maybeSingle());
