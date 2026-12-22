import { supabase } from './supabase';
import { TYPE_PAR_CLE, dateLongue } from './interventions';
import { telechargerCsv } from './format';

const nb = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const nbCsv = (v) => (v == null ? '' : String(v).replace('.', ','));

// Lit toutes les interventions d'une récolte, par paquets de 1000 (limite de Supabase)
export async function lireInterventions(recolte) {
  const tout = [];
  for (let debut = 0; ; debut += 1000) {
    const { data, error } = await supabase
      .from('interventions')
      .select('id, type, date, details, commentaire, profiles(nom), parcelles!inner(recolte, village, nom, culture, surface_ha)')
      .eq('parcelles.recolte', recolte)
      .order('date', { ascending: true })
      .order('cree_le', { ascending: true })
      .range(debut, debut + 999);
    if (error) throw error;
    tout.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return tout.map(versLigne);
}

// Détail, dose et unité d'une intervention
function detailDose(type, d = {}) {
  switch (type) {
    case 'semis':
      return { detail: d.variete || '', dose: d.dose_kg_ha ?? null, unite: 'kg/ha' };
    case 'moisson':
      return { detail: 'Moisson', dose: d.tonnage_t ?? null, unite: 't' };
    case 'travail_sol':
      return { detail: d.type_travail || '', dose: null, unite: '' };
    case 'fertilisation':
      return { detail: (d.engrais === 'Autre (préciser)' && d.precision ? d.precision : d.engrais) || '', dose: d.dose_kg_ha ?? null, unite: 'kg/ha' };
    case 'pulverisation':
      return { detail: d.produit || '', dose: d.dose_l_ha ?? null, unite: 'l/ha' };
    default:
      return { detail: d.intitule || '', dose: null, unite: '' };
  }
}

function versLigne(e) {
  const p = e.parcelles || {};
  const { detail, dose, unite } = detailDose(e.type, e.details || {});
  return {
    id: e.id,
    date: e.date,
    village: p.village ?? '',
    parcelle: p.nom ?? '',
    culture: p.culture ?? '',
    surface: p.surface_ha != null ? Number(p.surface_ha) : null,
    type: e.type,
    intervention: TYPE_PAR_CLE[e.type]?.libelle ?? e.type,
    detail,
    dose,
    unite,
    doseTexte: dose == null ? '–' : `${nb.format(dose)} ${unite}`,
    commentaire: e.commentaire ?? '',
    semence: e.type === 'semis' && e.details?.semence === true,
    par: e.profiles?.nom ?? '',
    cle: `${p.village}|${p.nom}|${p.culture}`,
  };
}

// Surface totale et rendement moyen (tonnage récolté / surface des parcelles moissonnées)
export function statistiques(lignes) {
  const parcelles = new Map();
  lignes.forEach((l) => parcelles.set(l.cle, l.surface ?? 0));
  const surface = [...parcelles.values()].reduce((a, b) => a + b, 0);
  const moissons = new Map();
  lignes.filter((l) => l.type === 'moisson' && l.dose != null).forEach((l) => {
    const m = moissons.get(l.cle) ?? { t: 0, ha: l.surface ?? 0 };
    m.t += l.dose;
    moissons.set(l.cle, m);
  });
  const t = [...moissons.values()].reduce((a, m) => a + m.t, 0);
  const ha = [...moissons.values()].reduce((a, m) => a + m.ha, 0);
  return { parcelles: parcelles.size, surface, interventions: lignes.length, tonnage: t, rendement: ha > 0 ? t / ha : null };
}

const ENTETES = ['Date', 'Village', 'Parcelle', 'Culture', 'Surface (ha)', 'Intervention', 'Détail', 'Dose', 'Unité', 'Commentaire', 'Saisi par'];

export function exporterCsv(nom, lignes) {
  const corps = lignes.map((l) => [dateLongue(l.date), l.village, l.parcelle, l.culture, nbCsv(l.surface), l.intervention, l.detail, nbCsv(l.dose), l.unite, l.commentaire, l.par]);
  telechargerCsv(nom, [ENTETES, ...corps]);
}

export async function exporterExcel(nom, lignes) {
  const { default: ecrire } = await import('write-excel-file/browser');
  const entete = ENTETES.map((value) => ({ value, fontWeight: 'bold', backgroundColor: '#EFEBDD' }));
  const corps = lignes.map((l) => [
    l.date ? { value: new Date(l.date + 'T12:00:00'), type: Date, format: 'dd/mm/yyyy' } : null,
    l.village || null,
    l.parcelle || null,
    l.culture || null,
    l.surface != null ? { value: l.surface, type: Number, format: '0.00' } : null,
    l.intervention || null,
    l.detail || null,
    l.dose != null ? { value: l.dose, type: Number } : null,
    l.unite || null,
    l.commentaire || null,
    l.par || null,
  ]);
  const largeurs = [12, 18, 22, 18, 12, 16, 26, 10, 8, 36, 12].map((width) => ({ width }));
  const fichier = await ecrire([entete, ...corps], { columns: largeurs, sheet: 'Interventions', stickyRowsCount: 1 }).toBlob();
  const url = URL.createObjectURL(fichier);
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
