import { useState } from 'react';
import { supabase } from '../supabase';
import { messageBase } from '../format';
import { aujourdhui, dateLongue } from '../interventions';
import { ajouterMois, dans } from '../dates';
import { statutControle } from '../alertes';

const TEXTES = {
  inconnu: { badge: 'À RENSEIGNER', classe: 'inconnu' },
  ok: { badge: 'EN RÈGLE', classe: 'ok' },
  rappel: { badge: 'RAPPEL ACTIF', classe: 'rappel' },
  retard: { badge: 'CONTRÔLE DÉPASSÉ', classe: 'retard' },
  rdv: { badge: 'RENDEZ-VOUS PRIS', classe: 'ok' },
};

export default function ControlePV({ machine, apres }) {
  const s = statutControle(machine);
  const t = TEXTES[s.etat];
  const [feuille, setFeuille] = useState(null); // 'rdv' | 'fait'
  const [rdv, setRdv] = useState(aujourdhui());
  const [dateControle, setDateControle] = useState(aujourdhui());
  const [echeance, setEcheance] = useState('');
  const [echeanceModifiee, setEcheanceModifiee] = useState(false);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const echeanceProposee = echeanceModifiee ? echeance : ajouterMois(dateControle, 60);

  const texte = {
    inconnu: 'Renseignez la date du dernier contrôle : l’échéance et le rappel se calculent ensuite tout seuls.',
    ok: `Échéance ${dans(s.jours ?? 0)}. Le rappel démarrera le ${s.rappel ? dateLongue(s.rappel) : ''}.`,
    rappel: `Échéance ${dans(s.jours ?? 0)}. Prenez rendez-vous avec un organisme d’inspection agréé.`,
    retard: `Échéance ${dans(s.jours ?? 0)}. Le contrôle est à faire sans attendre.`,
    rdv: `Rendez-vous le ${machine.controle_rdv ? dateLongue(machine.controle_rdv) : ''}. Échéance ${dans(s.jours ?? 0)}.`,
  }[s.etat];

  async function enregistrerRdv(e) {
    e.preventDefault();
    setErreur('');
    if (!rdv) return setErreur('Indiquez la date du rendez-vous.');
    setEnvoi(true);
    const { data, error } = await supabase.from('machines').update({ controle_rdv: rdv }).eq('id', machine.id).select('id');
    if (!error && data?.length) {
      await supabase.from('entretiens').insert({ machine_id: machine.id, type: 'Rendez-vous de contrôle pris', commentaire: `Rendez-vous le ${dateLongue(rdv)}` });
    }
    setEnvoi(false);
    if (error) return setErreur(messageBase(error));
    if (!data?.length) return setErreur('Enregistrement refusé.');
    setFeuille(null);
    await apres('Rendez-vous noté : le rappel s’arrête');
  }

  async function enregistrerControle(e) {
    e.preventDefault();
    setErreur('');
    if (!dateControle || !echeanceProposee) return setErreur('Indiquez la date du contrôle et la nouvelle échéance.');
    if (echeanceProposee <= dateControle) return setErreur('La nouvelle échéance doit être après la date du contrôle.');
    setEnvoi(true);
    const { data, error } = await supabase
      .from('machines')
      .update({ controle_dernier: dateControle, controle_echeance: echeanceProposee, controle_rdv: null })
      .eq('id', machine.id)
      .select('id');
    if (!error && data?.length) {
      await supabase.from('entretiens').insert({
        machine_id: machine.id,
        type: 'Contrôle périodique effectué',
        date: dateControle,
        commentaire: `Échéance ${dateLongue(echeanceProposee)}`,
      });
    }
    setEnvoi(false);
    if (error) return setErreur(messageBase(error));
    if (!data?.length) return setErreur('Enregistrement refusé.');
    setFeuille(null);
    await apres(`Contrôle enregistré · prochain rappel le ${dateLongue(ajouterMois(echeanceProposee, -6))}`);
  }

  function ouvrir(quoi) {
    setErreur('');
    setRdv(aujourdhui());
    setDateControle(aujourdhui());
    setEcheanceModifiee(false);
    setEcheance('');
    setFeuille(quoi);
  }

  return (
    <>
      <div className={'pv-carte ' + t.classe}>
        <span className="pv-badge">{t.badge}</span>
        <span className="pv-titre">Contrôle périodique · échéance</span>
        <span className="pv-date">{machine.controle_echeance ? dateLongue(machine.controle_echeance) : '—'}</span>
        <span className="pv-texte">{texte}</span>
      </div>

      <div className="pv-lignes">
        <div>
          <span>Dernier contrôle</span>
          <strong>{machine.controle_dernier ? dateLongue(machine.controle_dernier) : '—'}</strong>
        </div>
        <div>
          <span>Rappel (6 mois avant)</span>
          <strong>{s.rappel ? dateLongue(s.rappel) : '—'}</strong>
        </div>
        <div>
          <span>Rendez-vous</span>
          <strong className={machine.controle_rdv ? '' : 'a-prendre'}>
            {machine.controle_rdv ? dateLongue(machine.controle_rdv) : 'À prendre'}
          </strong>
        </div>
      </div>

      <div className="boutons colonne">
        {!machine.controle_rdv && s.etat !== 'inconnu' && (
          <button className="bouton principal grand" onClick={() => ouvrir('rdv')}>
            J’ai pris rendez-vous
          </button>
        )}
        <button className={'bouton grand' + (machine.controle_rdv || s.etat === 'inconnu' ? ' principal' : ' contour')} onClick={() => ouvrir('fait')}>
          {s.etat === 'inconnu' ? 'Renseigner le dernier contrôle' : 'Contrôle effectué'}
        </button>
      </div>

      {feuille && (
        <>
          <button className="voile sombre" aria-label="Fermer" onClick={() => setFeuille(null)} />
          {feuille === 'rdv' ? (
            <form className="feuille" role="dialog" aria-label="Rendez-vous pris" onSubmit={enregistrerRdv}>
              <h2 className="feuille-titre">Rendez-vous pris</h2>
              <p className="aide">Le contrôle est réalisé par un organisme d’inspection agréé. Notez la date convenue : le rappel s’arrête.</p>
              <label className="champ">
                Date du rendez-vous
                <input type="date" value={rdv} onChange={(e) => setRdv(e.target.value)} required />
              </label>
              {erreur && <p className="erreur" role="alert">{erreur}</p>}
              <div className="boutons colonne">
                <button className="bouton principal grand" disabled={envoi}>{envoi ? 'Enregistrement…' : 'Enregistrer'}</button>
                <button type="button" className="bouton grand" onClick={() => setFeuille(null)}>Annuler</button>
              </div>
            </form>
          ) : (
            <form className="feuille" role="dialog" aria-label="Contrôle effectué" onSubmit={enregistrerControle}>
              <h2 className="feuille-titre">{s.etat === 'inconnu' ? 'Dernier contrôle' : 'Contrôle effectué'}</h2>
              <div className="deux-colonnes">
                <label className="champ">
                  Date du contrôle
                  <input type="date" value={dateControle} onChange={(e) => setDateControle(e.target.value)} required />
                </label>
                <label className="champ">
                  Nouvelle échéance
                  <input
                    type="date"
                    value={echeanceProposee}
                    onChange={(e) => {
                      setEcheance(e.target.value);
                      setEcheanceModifiee(true);
                    }}
                    required
                  />
                </label>
              </div>
              <span className="aide">L’échéance proposée (5 ans) est à vérifier : reprenez la date limite inscrite sur la vignette.</span>
              <div className="pv-rappel">
                <span>Prochain rappel</span>
                <strong>{echeanceProposee ? dateLongue(ajouterMois(echeanceProposee, -6)) : '—'}</strong>
              </div>
              {erreur && <p className="erreur" role="alert">{erreur}</p>}
              <div className="boutons colonne">
                <button className="bouton principal grand" disabled={envoi}>{envoi ? 'Enregistrement…' : 'Enregistrer le contrôle'}</button>
                <button type="button" className="bouton grand" onClick={() => setFeuille(null)}>Annuler</button>
              </div>
            </form>
          )}
        </>
      )}
    </>
  );
}
