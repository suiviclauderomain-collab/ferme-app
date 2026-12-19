import { supabase } from './supabase';

const BASE = 'id, nom, genre, heures';
const ETENDU = `${BASE}, controle_dernier, controle_echeance, controle_rdv`;

// Si le script « 6 quater » n'est pas encore lancé, on lit quand même les machines
export async function lireMachines() {
  const r = await supabase.from('machines').select(ETENDU).order('nom');
  if (!r.error) return r;
  const b = await supabase.from('machines').select(BASE).order('nom');
  return { data: b.data, error: r.error };
}

export async function lireMachine(id) {
  const r = await supabase.from('machines').select(ETENDU).eq('id', id).maybeSingle();
  if (!r.error) return r;
  const b = await supabase.from('machines').select(BASE).eq('id', id).maybeSingle();
  return { data: b.data, error: r.error };
}
