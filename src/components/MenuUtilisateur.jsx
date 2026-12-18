import { useState } from 'react';
import { supabase } from '../supabase';
import { useAuth } from '../auth';
import Icone from './Icones';

export default function MenuUtilisateur() {
  const { profil, estRomain, deconnexion } = useAuth();
  const [ouvert, setOuvert] = useState(false);
  const [mdp, setMdp] = useState(false);
  const nom = profil?.nom || '';
  const initiale = (nom[0] || '?').toUpperCase();

  return (
    <>
      <button className="chip-utilisateur" onClick={() => setOuvert(true)} aria-haspopup="menu" aria-expanded={ouvert}>
        <span className={'avatar' + (estRomain ? '' : ' limite')}>{initiale}</span>
        {nom.length > 14 ? nom.slice(0, 13) + '…' : nom}
        <Icone nom="chevron" taille={16} />
      </button>

      {ouvert && (
        <>
          <button className="voile" aria-label="Fermer le menu" onClick={() => setOuvert(false)} />
          <div className="menu-flottant" role="menu">
            <span className="menu-titre">
              {nom} · {estRomain ? 'accès complet' : 'accès limité'}
            </span>
            <button
              role="menuitem"
              className="menu-ligne"
              onClick={() => {
                setOuvert(false);
                setMdp(true);
              }}
            >
              Changer mon mot de passe
            </button>
            <button role="menuitem" className="menu-ligne" onClick={deconnexion}>
              Se déconnecter
            </button>
          </div>
        </>
      )}

      {mdp && <FeuilleMotDePasse fermer={() => setMdp(false)} />}
    </>
  );
}

function FeuilleMotDePasse({ fermer }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [erreur, setErreur] = useState('');
  const [fait, setFait] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  async function valider(e) {
    e.preventDefault();
    if (a.length < 8) return setErreur('Le mot de passe doit faire au moins 8 caractères.');
    if (a !== b) return setErreur('Les deux mots de passe ne sont pas identiques.');
    setEnvoi(true);
    const { error } = await supabase.auth.updateUser({ password: a });
    setEnvoi(false);
    if (error) setErreur(error.message);
    else setFait(true);
  }

  return (
    <>
      <button className="voile sombre" aria-label="Fermer" onClick={fermer} />
      <form className="feuille" role="dialog" aria-label="Changer mon mot de passe" onSubmit={valider}>
        <h2 className="feuille-titre">Changer mon mot de passe</h2>
        {fait ? (
          <>
            <p className="aide">Mot de passe modifié. Notez-le dans votre gestionnaire de mots de passe.</p>
            <button type="button" className="bouton principal" onClick={fermer}>
              Fermer
            </button>
          </>
        ) : (
          <>
            <label className="champ">
              Nouveau mot de passe (8 caractères minimum)
              <input type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} />
            </label>
            <label className="champ">
              Recopiez-le
              <input type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} />
            </label>
            {erreur && <p className="erreur">{erreur}</p>}
            <div className="boutons">
              <button className="bouton principal" disabled={envoi}>
                {envoi ? 'Enregistrement…' : 'Enregistrer'}
              </button>
              <button type="button" className="bouton" onClick={fermer}>
                Annuler
              </button>
            </div>
          </>
        )}
      </form>
    </>
  );
}
