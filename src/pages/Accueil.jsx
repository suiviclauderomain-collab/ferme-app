import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { useData } from '../data';
import { useAuth } from '../auth';
import { dateDuJour, ha, parcelles as nbParcelles } from '../format';
import Icone from '../components/Icones';
import MenuUtilisateur from '../components/MenuUtilisateur';

export default function Accueil() {
  const { parcelles, recolte, setRecolte, annees, erreur, pannes, alertesEntretien } = useData();
  const urgentes = [
    ...pannes
      .filter((x) => x.niveau === 'urgent')
      .map((x) => ({ cle: x.id, titre: x.titre, detail: x.lieu || (x.genre === 'panne' ? 'Panne' : 'Observation'), vers: '/pannes' })),
    ...alertesEntretien,
  ];
  const { estRomain } = useAuth();
  const [menu, setMenu] = useState(false);
  const [nbBesoins, setNbBesoins] = useState(null);
  useEffect(() => {
    supabase
      .from('besoins')
      .select('id', { count: 'exact', head: true })
      .eq('achete', false)
      .then(({ count, error }) => setNbBesoins(error ? null : count ?? 0));
  }, []);
  const duneAnnee = parcelles.filter((p) => p.recolte === recolte);
  const surface = duneAnnee.reduce((s, p) => s + Number(p.surface_ha || 0), 0);

  return (
    <>
      <header className="entete">
        <div className="ligne-entete">
          <h1>Bonjour</h1>
          <MenuUtilisateur />
        </div>
        <div className="ligne-entete">
          <p className="date">{dateDuJour()}</p>
          <button className="chip-annee" onClick={() => setMenu(true)} aria-haspopup="listbox" aria-expanded={menu}>
            <Icone nom="assolement" taille={18} />
            Récolte {recolte}
            <Icone nom="chevron" taille={16} />
          </button>
        </div>
      </header>

      {menu && (
        <>
          <button className="voile" aria-label="Fermer" onClick={() => setMenu(false)} />
          <div className="menu-flottant annee" role="listbox" aria-label="Année de récolte">
            <span className="menu-titre">Année de récolte</span>
            {annees.map((a) => (
              <button
                key={a}
                role="option"
                aria-selected={a === recolte}
                className={'menu-ligne' + (a === recolte ? ' choisi' : '')}
                onClick={() => {
                  setRecolte(a);
                  setMenu(false);
                }}
              >
                Récolte {a}
                {a === recolte && <Icone nom="coche" taille={20} epaisseur={2.6} />}
              </button>
            ))}
            <span className="menu-titre note">L’année choisie sera reprise par défaut à la prochaine ouverture.</span>
          </div>
        </>
      )}

      {erreur && (
        <p className="erreur bandeau">
          Les données ne se chargent pas : {erreur}. Vérifiez votre connexion, ou envoyez ce message à Romain.
        </p>
      )}

      {urgentes.length > 0 && (
        <section className="urgences" aria-label="À traiter en urgence">
          <h2>
            <Icone nom="pannes" taille={20} />À traiter en urgence
            <span className="urgences-nb">{urgentes.length}</span>
          </h2>
          {urgentes.slice(0, 5).map((x) => (
            <Link key={x.cle} to={x.vers} className="urgence-ligne">
              <span className="urgence-titre">{x.titre}</span>
              <span className="urgence-lieu">{x.detail}</span>
            </Link>
          ))}
          {urgentes.length > 5 && (
            <Link to="/pannes" className="urgences-suite">
              Voir les {urgentes.length - 5} autres dans Pannes
            </Link>
          )}
        </section>
      )}

      <div className="grille-tuiles">
        <Link to="/saisie" className="tuile grande verte">
          <span className="tuile-icone">
            <Icone nom="plante" taille={26} />
          </span>
          <span className="tuile-titre">Enregistrement des interventions</span>
          <span className="tuile-sous">Semis, moisson, sol, engrais…</span>
        </Link>
        <Link to="/pannes" className="tuile grande">
          <span className="tuile-icone rouge">
            <Icone nom="pannes" taille={26} />
          </span>
          <span className="tuile-titre">Pannes &amp; observations</span>
          <span className="tuile-sous">
            {pannes.length === 0 ? 'Rien à traiter' : `${pannes.length} à traiter`}
          </span>
        </Link>
      </div>

      <div className="grille-tuiles">
        <Link to="/besoins" className="tuile petite">
          <span className="tuile-icone vert-clair">
            <Icone nom="panier" />
          </span>
          <span className="tuile-texte">
            <span className="tuile-titre petit">Besoins</span>
            <span className="tuile-sous">{nbBesoins === null ? 'Pièces, carburant' : nbBesoins === 0 ? 'Rien à acheter' : `${nbBesoins} à acheter`}</span>
          </span>
        </Link>
        <Link to="/entretien" className="tuile petite">
          <span className="tuile-icone bleu">
            <Icone nom="cle" />
          </span>
          <span className="tuile-texte">
            <span className="tuile-titre petit">Entretien</span>
            <span className="tuile-sous">
              {alertesEntretien.length > 0 ? `${alertesEntretien.length} à prévoir` : 'Machines, stock atelier'}
            </span>
          </span>
        </Link>
      </div>

      <Link to="/assolement" className="tuile ligne">
        <span className="tuile-icone bleu">
          <Icone nom="assolement" />
        </span>
        <span className="tuile-texte">
          <span className="tuile-titre petit">Assolement {recolte}</span>
          <span className="tuile-sous">
            {duneAnnee.length > 0 ? `${nbParcelles(duneAnnee.length)} · ${ha(surface)}` : 'Aucune parcelle pour cette récolte'}
          </span>
        </span>
      </Link>

      {estRomain && (
        <Link to="/ventes" className="tuile ligne">
          <span className="tuile-icone sable">
            <Icone nom="ventes" />
          </span>
          <span className="tuile-texte">
            <span className="tuile-titre petit">Ventes</span>
            <span className="tuile-sous">Vendu, livré, reste à vendre · Romain seulement</span>
          </span>
        </Link>
      )}

      <Link to="/recap" className="tuile ligne">
        <span className="tuile-icone vert-clair">
          <Icone nom="telecharger" />
        </span>
        <span className="tuile-texte">
          <span className="tuile-titre petit">Récap &amp; exports</span>
          <span className="tuile-sous">Interventions par parcelle · Excel, CSV, impression</span>
        </span>
      </Link>
    </>
  );
}
