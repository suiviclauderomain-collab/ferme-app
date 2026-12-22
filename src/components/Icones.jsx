const CHEMINS = {
  accueil: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  saisie: 'M5 6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM9 4h6v3H9zM9 12h6M9 16h4',
  assolement: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  pannes: 'M12 3l10 18H2zM12 10v5M12 18v.5',
  plante: 'M12 21v-9M12 12C12 8 9 6 5 6c0 4 3 6 7 6zM12 14c0-3 2-5 6-5 0 3-2 5-6 5z',
  panier: 'M3 4h2.5l2.2 10.5h9.8L20 7H6.4',
  cle: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
  telecharger: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  plus: 'M12 5v14M5 12h14',
  chevron: 'M6 9l6 6 6-6',
  coche: 'M5 12.5l4.5 4.5L19 7.5',
  lieu: 'M12 21s-7-6.3-7-11a7 7 0 0 1 14 0c0 4.7-7 11-7 11z',
  cadenas: 'M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3',
  copie: 'M9 9h11v11H9zM5 15V6a2 2 0 0 1 2-2h9',
  fleche: 'M5 12h14M13 6l6 6-6 6',
  retour: 'M15 6l-6 6 6 6',
  lien: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  suivant: 'M9 6l6 6-6 6',
  loupe: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  photo: 'M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  imprimer: 'M7 9V3h10v6M4 9h16v9H4zM7 14h10v7H7z',
  ventes: 'M4 19V9M10 19V5M16 19v-7M2 19h20',
  corbeille: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
};

export default function Icone({ nom, taille = 22, epaisseur = 2 }) {
  return (
    <svg
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={epaisseur}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={CHEMINS[nom]} />
      {nom === 'panier' && (
        <>
          <circle cx="9" cy="19" r="1.5" />
          <circle cx="17" cy="19" r="1.5" />
        </>
      )}
      {nom === 'lieu' && <circle cx="12" cy="10" r="2.5" />}
    </svg>
  );
}
