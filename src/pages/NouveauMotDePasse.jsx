import { useState } from 'react';
import { supabase } from '../supabase';
import { useAuth } from '../auth';
import Icone from '../components/Icones';

// Affiché quand la personne arrive par le lien « mot de passe oublié » reçu par e-mail
export default function NouveauMotDePasse() {
  const { terminerRecuperation } = useAuth();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  async function valider(e) {
    e.preventDefault();
    setErreur('');
    if (a.length < 8) return setErreur('Le mot de passe doit faire au moins 8 caractères.');
    if (a !== b) return setErreur('Les deux mots de passe ne sont pas identiques.');
    setEnvoi(true);
    const { error } = await supabase.auth.updateUser({ password: a });
    setEnvoi(false);
    if (error) {
      setErreur(
        /same|different from the old/i.test(error.message)
          ? 'Choisissez un mot de passe différent de l’ancien.'
          : 'Modification impossible : ' + error.message,
      );
    } else terminerRecuperation();
  }

  return (
    <main className="connexion">
      <form onSubmit={valider} className="connexion-carte">
        <span className="logo">
          <Icone nom="cadenas" taille={34} />
        </span>
        <h1>Nouveau mot de passe</h1>
        <p className="aide">Choisissez un mot de passe d’au moins 8 caractères. Notez-le dans votre gestionnaire de mots de passe.</p>
        <label className="champ">
          Nouveau mot de passe
          <input type="password" autoComplete="new-password" required value={a} onChange={(e) => setA(e.target.value)} />
        </label>
        <label className="champ">
          Recopiez-le
          <input type="password" autoComplete="new-password" required value={b} onChange={(e) => setB(e.target.value)} />
        </label>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button className="bouton principal grand" disabled={envoi}>
          {envoi ? 'Enregistrement…' : 'Enregistrer et entrer'}
        </button>
      </form>
    </main>
  );
}
