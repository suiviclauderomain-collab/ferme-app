export const TYPES = [
  { cle: 'semis', libelle: 'Semis', court: 'Semis', unique: true, bouton: 'Enregistrer le semis' },
  { cle: 'moisson', libelle: 'Moisson', court: 'Moisson', unique: true, bouton: 'Enregistrer la moisson' },
  { cle: 'travail_sol', libelle: 'Travail du sol', court: 'Sol', bouton: 'Enregistrer le travail du sol' },
  { cle: 'fertilisation', libelle: 'Fertilisation', court: 'Engrais', bouton: 'Enregistrer la fertilisation' },
  { cle: 'pulverisation', libelle: 'Pulvérisation', court: 'Pulvé', bouton: 'Enregistrer la pulvérisation' },
  { cle: 'autre', libelle: 'Autres', court: 'Autre', bouton: 'Enregistrer' },
];

export const TYPE_PAR_CLE = Object.fromEntries(TYPES.map((t) => [t.cle, t]));
export const TRAVAUX_SOL = ['Labour', 'Déchaumage', 'Préparation du lit de semence', 'Décompactage'];
export const ENGRAIS = ['Ammonitrate 33,5', 'Solution azotée 39', 'Urée 46', "Sulfate d'ammoniaque", 'Autre (préciser)'];
// Types suivis sur la liste des parcelles (les "autres" interventions n'y figurent pas).
export const TYPES_SUIVIS = ['semis', 'travail_sol', 'fertilisation', 'pulverisation', 'moisson'];

const nb = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

export function aujourdhui() {
  return new Date().toLocaleDateString('sv-SE'); // AAAA-MM-JJ, à l'heure locale
}

export function dateCourte(iso) {
  if (!iso) return '';
  return new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
}

export function dateLongue(iso) {
  if (!iso) return '';
  return new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function resume(type, d = {}) {
  const dose = (v, u) => (v != null && v !== '' ? ` · ${nb.format(v)} ${u}` : '');
  switch (type) {
    case 'semis':
      return [d.variete, d.dose_kg_ha != null ? `${nb.format(d.dose_kg_ha)} kg/ha` : null].filter(Boolean).join(' · ') || 'Semis';
    case 'moisson':
      return d.tonnage_t != null ? `${nb.format(d.tonnage_t)} t` : 'Moisson';
    case 'travail_sol':
      return d.type_travail || 'Travail du sol';
    case 'fertilisation':
      return (d.engrais === 'Autre (préciser)' && d.precision ? d.precision : d.engrais || 'Engrais') + dose(d.dose_kg_ha, 'kg/ha');
    case 'pulverisation':
      return (d.produit || 'Pulvérisation') + dose(d.dose_l_ha, 'l/ha');
    default:
      return d.intitule || 'Autre intervention';
  }
}

// Une parcelle est « en semence » quand son semis porte la case Semence.
export function estSemence(i) {
  return i?.type === 'semis' && (i?.semence === true || i?.details?.semence === true);
}
