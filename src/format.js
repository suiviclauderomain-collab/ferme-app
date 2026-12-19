const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

export function ha(valeur) {
  return nombre.format(Number(valeur) || 0) + '\u00a0ha';
}

export function parcelles(n) {
  return `${n} parcelle${n > 1 ? 's' : ''}`;
}

export function comparer(a, b) {
  return String(a ?? '').localeCompare(String(b ?? ''), 'fr', { sensitivity: 'base', numeric: true });
}

export function lireNombre(texte) {
  const n = Number(String(texte ?? '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}

export function dateDuJour() {
  const t = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  return t;
}

export function telechargerCsv(nomFichier, lignes) {
  const echapper = (v) => {
    const s = v == null ? '' : String(v);
    return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  // Separateur ";" et BOM : Excel en francais ouvre ainsi le fichier correctement.
  const texte = '\ufeff' + lignes.map((l) => l.map(echapper).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([texte], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nomFichier;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ilYa(iso) {
  const jours = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (Number.isNaN(jours) || jours <= 0) return "aujourd'hui";
  if (jours === 1) return 'hier';
  if (jours < 14) return `il y a ${jours} jours`;
  if (jours < 60) return `il y a ${Math.round(jours / 7)} semaines`;
  return `il y a ${Math.round(jours / 30)} mois`;
}

export const nombreFr = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

// Message lisible quand la base n'a pas reçu le dernier script SQL
export function messageBase(error) {
  if (/column|relation|function|schema cache|does not exist/i.test(error.message)) {
    return 'La base de données n’est pas à jour : exécutez les scripts SQL du guide (étapes 6 ter, 6 quater et 6 quinquies) dans Supabase, puis rechargez la page.';
  }
  return error.message;
}
