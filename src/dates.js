import { aujourdhui } from './interventions';

const JOUR = 86400000;

export const parseIso = (iso) => {
  const [a, m, j] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, j));
};
const versIso = (d) => d.toISOString().slice(0, 10);

export function ajouterJours(iso, n) {
  const d = parseIso(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return versIso(d);
}

export function ajouterMois(iso, n) {
  const d = parseIso(iso);
  const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const dernier = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(d.getUTCDate(), dernier));
  return versIso(r);
}

export const joursAvant = (iso, depuis = aujourdhui()) => Math.round((parseIso(iso) - parseIso(depuis)) / JOUR);

export function dans(jours) {
  if (jours < 0) return `en retard de ${-jours} jour${-jours > 1 ? 's' : ''}`;
  if (jours === 0) return 'aujourd’hui';
  if (jours === 1) return 'demain';
  if (jours > 60) return `dans ${Math.round(jours / 30.4)} mois`;
  return `dans ${jours} jours`;
}
