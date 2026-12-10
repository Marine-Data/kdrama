// Icônes dessinées dans l'esprit Joseon (traits fins à l'encre, touche de rose ou de rouge),
// à la place des emojis génériques. Le trait suit la couleur du texte (currentColor).

const ico = (corps, vb = "0 0 24 24") =>
  `<svg class="ico" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corps}</svg>`;

// Menu principal
// Cahier relié à la coréenne : cinq points de couture sur le dos, étiquette de titre verticale.
export const ICONE_CARNET = ico(`
  <rect x="4.5" y="3" width="15" height="18" rx="1.2"/>
  <path d="M8 3v18"/>
  <g fill="currentColor" stroke="none"><circle cx="6.2" cy="5.6" r=".75"/><circle cx="6.2" cy="9" r=".75"/><circle cx="6.2" cy="12.4" r=".75"/><circle cx="6.2" cy="15.8" r=".75"/><circle cx="6.2" cy="19" r=".75"/></g>
  <rect class="ico-acc" x="11.5" y="6" width="4.6" height="8.4" rx=".6"/>
  <path class="ico-acc" d="M13.8 8v4.4" stroke-width="1"/>`);

// Accueil : une maison de hanok, toit relevé, porte au centre.
export const ICONE_ACCUEIL = ico(`
  <path d="M3 11.5 12 5l9 6.5"/>
  <path d="M2 12.2c3-.3 5-1.6 6.2-3.2M22 12.2c-3-.3-5-1.6-6.2-3.2"/>
  <path d="M5.5 11v8.5h13V11"/>
  <path class="ico-acc" d="M10 19.5v-5h4v5"/>`);

// Deux maisons de hanok côte à côte, toits relevés aux extrémités.
export const ICONE_COMMUNAUTE = ico(`
  <path d="M11.6 9.6c1.6.1 3.1-.9 4.4-3.1 1.3 2.2 2.8 3.2 4.6 3.1"/>
  <path d="M12.9 10.4V18h6.3v-7.6"/>
  <path d="M2.4 12.4c2 .1 3.8-1 5.4-3.6 1.6 2.6 3.4 3.7 5.4 3.6"/>
  <path d="M4.2 13.2V19h7.2v-5.8"/>
  <path class="ico-acc" d="M6.9 19v-3.2h1.8V19"/>
  <path class="ico-acc" d="M15.2 18v-2.6h1.6V18"/>
  <path d="M1.8 19.2h20.4"/>`);

// Cerf-volant coréen (bangpae-yeon) : rectangle percé d'un rond, baguettes croisées, deux queues.
export const ICONE_JEUX = ico(`
  <rect x="5" y="2.5" width="14" height="15" rx=".8"/>
  <circle cx="12" cy="10.4" r="2.6"/>
  <path d="M5.4 2.9l4.7 5.6M13.9 12.3l4.7 4.8M18.6 2.9l-4.7 5.6M10.1 12.3l-4.7 4.8M12 2.5v5.3M12 13v4.5" stroke-width="1"/>
  <path class="ico-acc" d="M9.6 4.4a2.6 2.6 0 0 1 4.8 0" stroke-width="1.6"/>
  <path class="ico-acc" d="M7.6 17.5c-.8 1.6.6 2.4-.2 4.2M16.4 17.5c.8 1.6-.6 2.4.2 4.2" stroke-width="1.1"/>`);

// Jeux
// Rouleau déplié et pinceau.
export const ICONE_QUIZ = ico(`
  <path d="M4 5.5h10M4 18.5h10"/>
  <rect x="4.6" y="5.5" width="8.8" height="13" rx=".4"/>
  <path d="M7 9h4M7 11.6h4M7 14.2h2.6" stroke-width="1"/>
  <path d="M20.4 3.4l-5.2 11.4" stroke="#9a7552" stroke-width="1.6"/>
  <path class="ico-acc-plein" d="M15.2 14.8c-.9.4-1.6 1.6-1.6 3.4 1.5-.5 2.5-1.3 2.8-2.6z" stroke="none"/>`);

// Cithare gayageum : longue caisse de bois, cordes et chevalets.
export const ICONE_OST = ico(`
  <g transform="rotate(-14 12 12)">
    <path d="M2.6 9.4h16.2c1.7 0 2.6 1.2 2.6 2.6s-.9 2.6-2.6 2.6H2.6z"/>
    <path d="M2.6 9.4c-.6.9-.6 4.3 0 5.2" stroke-width="1"/>
    <path d="M4 10.8h15.4M4 12h15.4M4 13.2h15.4" stroke-width=".7"/>
    <path class="ico-acc" d="M7.4 14l.9-3 .9 3M11.6 14l.9-3 .9 3M15.8 14l.9-3 .9 3" stroke-width="1"/>
  </g>`);

// Trois rangs, chacun ouvert par un petit sceau : le classement.
export const ICONE_TIERLIST = ico(`
  <rect class="ico-acc-plein" x="3" y="4" width="4" height="4" rx=".6" stroke="none"/>
  <path d="M9.5 6h11.5"/>
  <rect x="3" y="10" width="4" height="4" rx=".6"/>
  <path d="M9.5 12h8.5"/>
  <rect x="3" y="16" width="4" height="4" rx=".6"/>
  <path d="M9.5 18h5.5"/>`);

// Pendentif norigae : nœud, pierre de jade, pompon.
export const ICONE_COLLECTION = ico(`
  <path d="M12 2.5v2.2"/>
  <path class="ico-acc" d="M12 4.7l2 2-2 2-2-2z"/>
  <circle cx="12" cy="11.6" r="2.6"/>
  <path d="M12 14.2v1.6"/>
  <path class="ico-acc" d="M10.6 15.8h2.8"/>
  <path class="ico-acc" d="M10.8 15.8l-.8 5.6M12 15.8v6M13.2 15.8l.8 5.6"/>`);

// Tambour janggu en sablier, cordages en zigzag.
export const ICONE_MUSIQUE = ico(`
  <ellipse cx="4.6" cy="12" rx="1.8" ry="5.4"/>
  <ellipse cx="19.4" cy="12" rx="1.8" ry="5.4"/>
  <path d="M4.6 6.6c3.4 1.2 5.2 3.4 6.4 5.4 1.2-2 3-4.2 8.4-5.4M4.6 17.4c3.4-1.2 5.2-3.4 6.4-5.4 1.2 2 3 4.2 8.4 5.4"/>
  <path class="ico-acc" d="M5.6 7.4l3 9.2 3-9.4 3 9.4 3-9.2" stroke-width=".8"/>`);

// Petit éventail ouvert : la mention chef-d'œuvre (même éventail que celui qui se déplie).
export const EVENTAIL_MINI = `<svg class="eventail-mini" viewBox="0 0 22 13" aria-label="Chef-d'œuvre" role="img">
  <path d="M1.2 12A9.8 9.8 0 0 1 20.8 12h-6.6a3.2 3.2 0 0 0-6.4 0z" fill="#fbf3e2" stroke="#c9a24a" stroke-width=".8"/>
  <path d="M11 12L2.9 6.6M11 12L5.6 3.6M11 12L8.9 2.4M11 12l2.1-9.6M11 12l5.4-8.4M11 12l8.1-5.4" stroke="#d8c39a" stroke-width=".45"/>
  <circle cx="15.6" cy="5.6" r="1.6" fill="#d9574a"/>
  <path d="M4.8 9.2c2-1.6 4-2.6 6.6-3.2" stroke="#4a3a32" stroke-width=".55" fill="none"/>
  <circle cx="6.6" cy="7.8" r="1" fill="#f2a9ba"/><circle cx="9.4" cy="6.4" r=".9" fill="#f2a9ba"/>
  <circle cx="11" cy="12" r="1.1" fill="#c8423a"/>
</svg>`;

// Bouton d'ajout : sceau de pierre rouge, croix gravée.
export const SCEAU_AJOUT = `<svg class="sceau-ajout" viewBox="0 0 56 56" aria-hidden="true">
  <g transform="rotate(-4 28 28)">
    <path d="M9.5 8.8c6.2-.9 30.4-1 37.2-.2 1.1.9 1.6 32.6.7 38.6-6.8 1.1-31.4 1-37.6.3-1-1.2-1.4-33.4-.3-38.7z" fill="#c8423a"/>
    <path d="M13 12.4c5.4-.6 25-.7 30.4-.1.6 1 .8 26.2.3 31.4-5.6.7-25.2.6-30.6.1-.6-1-.8-26.4-.1-31.4z" fill="none" stroke="#f3b3a8" stroke-width="1.4" opacity=".85"/>
    <rect x="25.8" y="17.4" width="4.4" height="21.2" rx="1.4" fill="#fbeee8"/>
    <rect x="17.4" y="25.8" width="21.2" height="4.4" rx="1.4" fill="#fbeee8"/>
    <g fill="#a8302a" opacity=".5"><circle cx="17" cy="40" r=".9"/><circle cx="40.6" cy="16.4" r=".7"/><circle cx="38" cy="41.4" r=".6"/></g>
  </g>
</svg>`;

// Barre du bas : loupe ronde au manche de bois, verre cerclé de rose.
export const ICONE_LOUPE = ico(`
  <circle cx="10.5" cy="10.5" r="6"/>
  <circle class="ico-acc" cx="10.5" cy="10.5" r="3.6" stroke-width="1"/>
  <path d="M15 15l5 5"/>`);
