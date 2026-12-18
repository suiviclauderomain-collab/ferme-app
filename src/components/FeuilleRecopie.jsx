import { useState } from 'react';
import { supabase } from '../supabase';
import { ha, parcelles as nbParcelles } from '../format';

export default function FeuilleRecopie({ de, vers, parcelles, fermer, apres }) {
  const source = parcelles.filter((p) => p.recolte === de);
  const surface = source.reduce((s, p) => s + Number(p.surface_ha || 0), 0);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  async function recopier() {
    setErreur('');
    setEnvoi(true);
    // Verification sur la base elle-meme : on ne recopie jamais par-dessus une recolte deja creee.
    const { count, error: e1 } = await supabase
      .from('parcelles')
      .select('id', { count: 'exact', head: true })
      .eq('recolte', vers);
    if (e1) {
      setEnvoi(false);
      return setErreur(e1.message);
    }
    if (count > 0) {
      setEnvoi(false);
      return setErreur(`La récolte ${vers} contient déjà des parcelles : rien n’a été recopié.`);
    }
    const lignes = source.map((p) => ({
      recolte: vers,
      village: p.village,
      nom: p.nom,
      surface_ha: p.surface_ha,
      culture: null,
      precedent: p.culture,
    }));
    const { error } = await supabase.from('parcelles').insert(lignes);
    setEnvoi(false);
    if (error) {
      return setErreur(
        /row-level security|permission denied/i.test(error.message)
          ? 'Refusé : seul Romain peut recopier les parcelles.'
          : error.message,
      );
    }
    await apres(vers, `${nbParcelles(lignes.length)} recopiée${lignes.length > 1 ? 's' : ''} dans la récolte ${vers}`);
  }

  return (
    <>
      <button className="voile sombre" aria-label="Fermer" onClick={fermer} />
      <div className="feuille" role="dialog" aria-label="Recopier les parcelles">
        <h2 className="feuille-titre">Recopier les parcelles</h2>
        <div className="de-vers">
          <span className="case">Récolte {de}</span>
          <span className="fleche">→</span>
          <span className="case verte">Récolte {vers}</span>
        </div>
        <div className="carte">
          <span className="carte-titre">
            {nbParcelles(source.length)} · {ha(surface)}
          </span>
          <span className="aide">
            <strong>Repris :</strong> le nom, la commune et la surface.
          </span>
          <span className="aide">
            <strong>À choisir :</strong> la culture {vers}. Celle de {de} devient le « précédent » de chaque parcelle.
          </span>
        </div>
        {erreur && (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        )}
        <div className="boutons">
          <button className="bouton principal" onClick={recopier} disabled={envoi}>
            {envoi ? 'Copie en cours…' : 'Recopier'}
          </button>
          <button className="bouton" onClick={fermer}>
            Annuler
          </button>
        </div>
      </div>
    </>
  );
}
