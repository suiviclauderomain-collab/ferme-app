import { aujourdhui, dateLongue } from './interventions';
import { ajouterMois, dans, joursAvant } from './dates';

// Situation du contrôle périodique du pulvérisateur
export function statutControle(m, auj = aujourdhui()) {
  if (!m?.controle_echeance) return { etat: 'inconnu' };
  const jours = joursAvant(m.controle_echeance, auj);
  const rappel = ajouterMois(m.controle_echeance, -6);
  if (jours < 0) return { etat: 'retard', jours, rappel };
  if (m.controle_rdv) return { etat: 'rdv', jours, rappel };
  if (auj >= rappel) return { etat: 'rappel', jours, rappel };
  return { etat: 'ok', jours, rappel };
}

// Ce qui doit apparaître dans « À traiter en urgence » sur l'accueil
export function calculerAlertes({ controles, rappels }, auj = aujourdhui()) {
  const liste = [];
  controles.forEach((m) => {
    const s = statutControle(m, auj);
    if (s.etat === 'retard') {
      liste.push({ cle: `pv-${m.id}`, titre: 'Contrôle du pulvérisateur dépassé', detail: `Échéance du ${dateLongue(m.controle_echeance)}`, vers: `/entretien/machine/${m.id}` });
    } else if (s.etat === 'rappel') {
      liste.push({ cle: `pv-${m.id}`, titre: 'Contrôle du pulvérisateur à prévoir', detail: `Échéance ${dans(s.jours)} · prenez rendez-vous`, vers: `/entretien/machine/${m.id}` });
    }
  });
  rappels.forEach((r) => {
    const jours = joursAvant(r.echeance, auj);
    if (jours <= 7) {
      liste.push({ cle: `rappel-${r.id}`, titre: r.titre, detail: `${r.machines?.nom ?? 'Entretien'} · ${dans(jours)}`, vers: `/entretien/machine/${r.machine_id}` });
    }
  });
  return liste;
}

// Situation d'une procédure d'entretien (intervalle en heures) pour une machine
export function etatProcedure(machine, proc, dernier) {
  if (!proc || proc.intervalle_h == null) return { etat: 'aucune' };
  const intervalle = Number(proc.intervalle_h);
  const connus = [dernier?.heures, proc.derniere_h].filter((v) => v != null).map(Number);
  if (connus.length === 0) return { etat: 'inconnue', intervalle };
  const base = Math.max(...connus);
  const prochain = base + intervalle;
  const reste = prochain - Number(machine.heures);
  const seuil = Math.max(10, intervalle * 0.1); // on prévient pendant les derniers 10 % de l'intervalle
  return { etat: reste < 0 ? 'retard' : reste <= seuil ? 'bientot' : 'ok', intervalle, base, prochain, reste, seuil };
}

const heuresFr = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
export const formatHeures = (h) => `${heuresFr.format(h)} h`;

export function calculerAlertesHeures({ machines, procedures, derniers }) {
  const liste = [];
  procedures.forEach((p) => {
    const m = machines.find((x) => x.id === p.machine_id);
    if (!m) return;
    const dernier = derniers.find((d) => d.machine_id === p.machine_id && d.type === p.type);
    const e = etatProcedure(m, p, dernier);
    if (e.etat === 'retard' || e.etat === 'bientot') {
      liste.push({
        cle: `heures-${p.machine_id}-${p.type}`,
        titre: `${p.type} · ${m.nom}`,
        detail: e.etat === 'retard' ? `En retard de ${formatHeures(-e.reste)} (prévu à ${formatHeures(e.prochain)})` : `Dans ${formatHeures(e.reste)} (à ${formatHeures(e.prochain)})`,
        vers: `/entretien/machine/${p.machine_id}`,
      });
    }
  });
  return liste;
}

// Cuves de gasoil et AdBlue sous leur seuil
export function calculerAlertesCuves({ cuves, niveaux }) {
  const liste = [];
  cuves.forEach((c) => {
    const n = niveaux.find((x) => x.cuve_id === c.id);
    if (n?.niveau != null && c.seuil_l != null && Number(n.niveau) < Number(c.seuil_l)) {
      liste.push({
        cle: `cuve-${c.id}`,
        titre: `${c.nom} sous le seuil`,
        detail: `${new Intl.NumberFormat('fr-FR').format(Number(n.niveau))} L restants · livraison à prévoir`,
        vers: '/entretien/gasoil',
      });
    }
  });
  return liste;
}
