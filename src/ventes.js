// Ventes de céréales : réservé à Romain (droits vérifiés aussi dans Supabase)
export const EXPLOITATIONS = ['Romain', 'LAHORS', 'APPLINCOURT'];
export const CULTURES_BASE = ['Blé', "Orge d'hiver", 'Orge de printemps', 'Colza'];
export const ACHETEURS = ['Cérésia', 'Asel', 'Compas'];

const t0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const e1 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
export const tonnes = (n) => `${t0.format(n ?? 0)} t`;
export const eurosTonne = (n) => (n == null ? '—' : `${e1.format(n)} €/t`);
export const kEuros = (n) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round((n ?? 0) / 1000))} k€`;

// « 2027-07-01 » → « juillet 2027 »
export function mois(iso) {
  if (!iso) return '';
  return new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}

export function periode(v) {
  const a = mois(v.livraison_debut);
  const b = mois(v.livraison_fin);
  if (!a && !b) return 'non précisée';
  if (!b || a === b) return a || b;
  if (!a) return b;
  return `${a} à ${b}`;
}

export const livree = (v) => Number(v.livre_t) >= Number(v.quantite_t);

// Totaux d'une liste de ventes
export function agreger(liste) {
  let q = 0;
  let ca = 0;
  let ql = 0;
  for (const v of liste) {
    const qv = Number(v.quantite_t) || 0;
    q += qv;
    ca += qv * (Number(v.prix_t) || 0);
    ql += Math.min(qv, Number(v.livre_t) || 0);
  }
  return { q, ca, ql, prix: q > 0 ? ca / q : null };
}

// Cultures proposées pour une récolte : les 4 de base, puis celles ajoutées
export function culturesDe(recolte, ajouts) {
  const extra = ajouts.filter((c) => c.recolte === recolte).map((c) => c.nom);
  return [...CULTURES_BASE, ...extra.filter((n) => !CULTURES_BASE.includes(n))];
}
