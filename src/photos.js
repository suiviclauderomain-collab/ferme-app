import { supabase } from './supabase';

export const MAX_PHOTOS = 4;
const COTE_MAX = 1280; // pixels : suffisant pour voir un défaut, et léger pour le stockage gratuit
const BUCKET = 'pannes';

// Réduit une photo de téléphone (souvent 4 à 8 Mo) en un JPEG d'environ 200 Ko
export async function reduirePhoto(fichier) {
  const bitmap = await createImageBitmap(fichier, { imageOrientation: 'from-image' });
  const echelle = Math.min(1, COTE_MAX / Math.max(bitmap.width, bitmap.height));
  const largeur = Math.round(bitmap.width * echelle);
  const hauteur = Math.round(bitmap.height * echelle);
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  toile.getContext('2d').drawImage(bitmap, 0, 0, largeur, hauteur);
  bitmap.close?.();
  const blob = await new Promise((ok) => toile.toBlob(ok, 'image/jpeg', 0.8));
  if (!blob) throw new Error('Photo illisible');
  return blob;
}

// Envoie les photos (déjà réduites) et renvoie leurs chemins. En cas d'échec, retire celles déjà envoyées.
export async function envoyerPhotos(blobs) {
  const chemins = [];
  for (const blob of blobs) {
    const chemin = `${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from(BUCKET).upload(chemin, blob, { contentType: 'image/jpeg' });
    if (error) {
      if (chemins.length) await supabase.storage.from(BUCKET).remove(chemins);
      throw error;
    }
    chemins.push(chemin);
  }
  return chemins;
}

export async function retirerPhotos(chemins) {
  if (chemins.length) await supabase.storage.from(BUCKET).remove(chemins);
}

// Adresses temporaires (1 h) pour afficher des photos privées
export async function adressesPhotos(chemins) {
  if (!chemins?.length) return [];
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(chemins, 3600);
  if (error) return [];
  return (data ?? []).filter((x) => x.signedUrl).map((x) => ({ chemin: x.path, url: x.signedUrl }));
}

export function messagePhoto(error) {
  if (/bucket not found|not found/i.test(error?.message ?? '')) {
    return 'Le stockage des photos n’est pas prêt : exécutez le script SQL de l’étape 6 octies du guide dans Supabase, puis rechargez la page.';
  }
  if (/row-level security|policy|unauthorized|not allowed/i.test(error?.message ?? '')) {
    return 'Envoi de la photo refusé : exécutez le script SQL de l’étape 6 octies du guide dans Supabase.';
  }
  return 'Envoi de la photo impossible : ' + (error?.message ?? 'erreur inconnue');
}
