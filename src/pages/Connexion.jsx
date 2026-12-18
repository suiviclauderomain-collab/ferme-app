import { useState } from 'react';
import { supabase } from '../supabase';
import Icone from '../components/Icones';

export default function Connexion() {
  const [email, setEmail] = useState('');
  const [mdp, setMdp] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  async function valider(e) {
    e.preventDefault();
    setErreur('');
    setEnvoi(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: mdp });
    setEnvoi(false);
    if (error) {
      setErreur(
        /invalid login/i.test(error.message)
          ? 'Adresse e-mail ou mot de passe incorrect.'
          : 'Connexion impossible : ' + error.message,
      );
    }
  }

  return (
    <main className="connexion">
      <form onSubmit={valider} className="connexion-carte">
        <span className="logo">
          <Icone nom="plante" taille={34} />
        </span>
        <h1>Ferme</h1>
        <p className="aide">Connectez-vous avec l’adresse e-mail et le mot de passe donnés par Romain.</p>
        <label className="champ">
          Adresse e-mail
          <input
            type="email"
            autoComplete="username"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="champ">
          Mot de passe
          <input
            type="password"
            autoComplete="current-password"
            required
            value={mdp}
            onChange={(e) => setMdp(e.target.value)}
          />
        </label>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button className="bouton principal grand" disabled={envoi}>
          {envoi ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>
    </main>
  );
}
