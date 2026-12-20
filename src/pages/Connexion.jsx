import { useState } from 'react';
import { supabase } from '../supabase';
import Icone from '../components/Icones';

export default function Connexion() {
  const [email, setEmail] = useState('');
  const [mdp, setMdp] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [oubli, setOubli] = useState(false);
  const [envoye, setEnvoye] = useState(false);
  // lien de récupération expiré ou déjà utilisé : Supabase l'indique dans l'adresse
  const [info] = useState(() =>
    /error_code=otp_expired|error=access_denied/.test(window.location.hash)
      ? 'Ce lien n’est plus valide (il ne marche qu’une fois, pendant une heure). Demandez-en un nouveau ci-dessous.'
      : '',
  );

  async function envoyerLien(e) {
    e.preventDefault();
    setErreur('');
    setEnvoi(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
    setEnvoi(false);
    if (error) {
      setErreur(
        /rate limit|too many|seconds/i.test(error.message)
          ? 'Trop de demandes pour le moment. Attendez quelques minutes, ou demandez à Romain de réinitialiser votre mot de passe.'
          : 'Envoi impossible : ' + error.message,
      );
    } else setEnvoye(true);
  }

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

  if (oubli) {
    return (
      <main className="connexion">
        <form onSubmit={envoyerLien} className="connexion-carte">
          <span className="logo">
            <Icone nom="cadenas" taille={34} />
          </span>
          <h1>Mot de passe oublié</h1>
          {envoye ? (
            <>
              <p className="aide">
                Si cette adresse est connue, un e-mail vient d’être envoyé. Ouvrez-le (pensez à regarder dans les
                courriers indésirables) et touchez le lien pour choisir un nouveau mot de passe.
              </p>
              <button type="button" className="bouton principal grand" onClick={() => { setOubli(false); setEnvoye(false); }}>
                Retour à la connexion
              </button>
            </>
          ) : (
            <>
              <p className="aide">Indiquez votre adresse e-mail : nous vous envoyons un lien pour en choisir un nouveau.</p>
              <label className="champ">
                Adresse e-mail
                <input type="email" autoComplete="username" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              {erreur && <p className="erreur" role="alert">{erreur}</p>}
              <button className="bouton principal grand" disabled={envoi}>
                {envoi ? 'Envoi…' : 'Envoyer le lien'}
              </button>
              <button type="button" className="lien-discret" onClick={() => { setOubli(false); setErreur(''); }}>
                Retour à la connexion
              </button>
            </>
          )}
        </form>
      </main>
    );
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
        {info && <p className="erreur" role="alert">{info}</p>}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button className="bouton principal grand" disabled={envoi}>
          {envoi ? 'Connexion…' : 'Se connecter'}
        </button>
        <button type="button" className="lien-discret" onClick={() => { setOubli(true); setErreur(''); }}>
          Mot de passe oublié ?
        </button>
      </form>
    </main>
  );
}
