import { diffusionHtml } from './diffusion.js';
import { estErreurReseau, mettreEnAttente } from './hors-ligne.js';
// ============================================================
// MODULE CATALOGUE — extrait de index.html (Kdramatrics)
// Formulaire de création/édition de drama, casting, import TMDB,
// liste/grille du catalogue, vue tendances, wishlist "à voir",
// modale fiche personne.
// Dépend de main.js pour l'état global et les helpers partagés,
// et de social.js/auth.js pour quelques actions croisées.
// ============================================================

import { state, setState, esc, showToast, showToastAction, sb, isLoggedIn, currentUserId, render, BADGE_CHEF, findPersonPhoto, splitPeople, formatDateFr, castingLinksHtml, computeTrends, enrichirDramasAvecPersonnes, fmtNote, chargerMesVisionnages, chargerMesAVoir, chargerDramaPersonnes, emptyAVoirDraft, emptyDraft, entriesPourFichesPersonnes, findCollabsFor, findPersonneId, findProfile, getNombreVus, getNoteReference, loadData, personLinkHtml, uploadImage, resizeImageFile, roleLabel, reliabilityBadge, FLOWER_MOTIF_SVG } from './main.js';
import { autresDramasHtml, rangeesPersonneHtml } from './filmo-tmdb.js';
import { ouvrirFusionDrama } from './fusion-drama.js';
import { getValeurSureCommentCount, getValeurSureLikeCount, hasLikedValeurSure, openProfilPublic, ouvrirCommentairesEntry, afficheMini } from './social.js';
import { loadProfilCourant } from './auth.js';
import { celebrerChefDoeuvre } from './eventail.js';
import { BUCKET_AVATARS, cheminAvatar, valeurAvatar } from './avatars.js';
import { idsSuivis, nouveauxMessagesConversation } from './communaute.js';
import { progressionsAmiesHtml, reactionsHtml, boutonRecapHtml } from './ensemble.js';
import { tendancesPlusHtml, queRegarderHtml, evolutionHtml, humeursTendancesHtml, faceAmieHtml, ecartAvecAmies } from './tendances-plus.js';
import { sommaireTendancesHtml, positionFicheHtml } from './nav-plus.js';
import { fleursHtml, humeursHtml, cetteSemaineHtml } from './carnet-plus.js';
import { banniereBilanHtml } from './bilan.js';
import { journalHtml, proposerImpression, rappelImpressionsHtml, estSpoiler } from './impressions.js';
import { EVENTAIL_MINI } from './icones.js';
import { ouvrirAjoutRapide } from './ux.js';
import { lienDrama } from './navigation.js';
import { tmdb, trouverSerie, nomLatinTmdb, nomAffiche, castingFicheHtml, visagesCarteHtml, PRUNIER_SVG, LUMIERE_SOIR_SVG, visagesPreferesHtml, filmographie, chiffresPersonneHtml, filmographieHtml, collegues, colleguesHtml, avatarMedaillonHtml } from './casting.js';

// ============== STAMP / AVATAR HELPERS ==============
export function stampHtml(note, mini) {
  const has = note !== null && note !== undefined && note !== "";
  return `<div class="stamp ${has ? "" : "empty"} ${mini ? "mini" : ""}">
    <svg viewBox="0 0 60 60" width="100%" height="100%"><circle cx="30" cy="30" r="27"/><circle cx="30" cy="30" r="22"/></svg>
    <span class="stamp-text">${has ? esc(note) : "–"}</span>
  </div>`;
}

// ============== CRUD ==============
// ---- liens plateformes (où regarder) ----
const PLATEFORMES = [
  [/viki\.com/i, "Viki"], [/netflix\.com/i, "Netflix"], [/disneyplus\.com|disney\.com/i, "Disney+"],
  [/crunchyroll\.com/i, "Crunchyroll"], [/wavve\.com/i, "Wavve"], [/tving\.com/i, "TVING"],
  [/kocowa\.com/i, "Kocowa"], [/hulu\.com/i, "Hulu"], [/viu\.com/i, "Viu"], [/kissasian/i, "KissAsian"],
  [/youtube\.com|youtu\.be/i, "YouTube"], [/primevideo\.com|amazon\./i, "Prime Video"], [/appletv\.com|tv\.apple\.com/i, "Apple TV+"],
];
export function nomPlateforme(url) {
  const trouve = PLATEFORMES.find(([re]) => re.test(url));
  if (trouve) return trouve[1];
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "Lien"; }
}
function liensPlateformesEditHtml(liens) {
  return `<div class="field-label-wrap">
    <span class="field-label">Où regarder</span>
    ${liens.length ? `<div class="liens-plateformes-liste">${liens.map((l, i) => `<span class="lien-plateforme-chip">${esc(nomPlateforme(l))}<button type="button" class="lien-plateforme-retirer" data-retirer-lien="${i}" aria-label="Retirer ce lien">✕</button></span>`).join("")}</div>` : ""}
    <div class="lien-plateforme-ajout">
      <input type="url" id="f-nouveau-lien" placeholder="https://www.viki.com/tv/…" inputmode="url">
      <button type="button" class="ghost-btn" id="fAjouterLien">+ Ajouter</button>
    </div>
  </div>`;
}

export function openNew() {
  setState({ draft: { ...emptyDraft(), type: state.carnetType === "film" ? "film" : "serie" }, editingId: null, showForm: true, confirmDuplicateAdd: false, castingSearchQuery: { acteur: "", actrice: "", scenariste: "", realisateur: "" } });
}
// Construit castingSelection à partir de personnes_liees (ajouté par
// enrichirDramasAvecPersonnes en étape 1), trié par ordre de saisie.
export function castingSelectionDepuisDrama(d) {
  const liens = (d.personnes_liees || []).slice().sort((a, b) => a.ordre - b.ordre);
  const parRole = (role) => liens.filter((l) => l.role === role).map((l) => ({ id: l.id, nom: l.nom, principal: l.principal !== false }));
  return {
    acteur: parRole("acteur"),
    actrice: parRole("actrice"),
    scenariste: parRole("scenariste"),
    realisateur: parRole("realisateur"),
  };
}
// Convertit le casting texte renvoyé par TMDB (chargerDetailsTmdb,
// un nom pour acteur/actrice, plusieurs noms séparés par virgule pour
// scenariste/realisateur) en castingSelection structuré, en
// retrouvant l'id existant dans state.people si le nom correspond
// déjà à une personne connue (id null sinon, créée à l'enregistrement
// du drama — voir synchroniserCastingDrama).
export function castingSelectionDepuisTexteTmdb(details) {
  const resoudre = (nom, role) => {
    const existante = state.people.find((p) => p.role === role && p.nom.toLowerCase() === nom.toLowerCase());
    // Si une correspondance existe déjà en base, on garde SON nom
    // (casse/orthographe potentiellement déjà corrigée via la fiche
    // personne) plutôt que la graphie brute renvoyée par TMDB.
    return existante ? { id: existante.id, nom: existante.nom } : { id: null, nom };
  };
  return {
    // Films : jusqu'à 3 acteurs et 3 actrices en tête d'affiche, pour que leurs fiches comptent bien le film.
    acteur: details.acteurs_film?.length ? details.acteurs_film.map((n) => resoudre(n, "acteur")) : details.acteur ? [resoudre(details.acteur, "acteur")] : [],
    actrice: details.actrices_film?.length ? details.actrices_film.map((n) => resoudre(n, "actrice")) : details.actrice ? [resoudre(details.actrice, "actrice")] : [],
    scenariste: splitPeople(details.scenariste).map((n) => resoudre(n, "scenariste")),
    realisateur: splitPeople(details.realisateur).map((n) => resoudre(n, "realisateur")),
  };
}
export function openEdit(d, { avis = false } = {}) {
  const monAvis = (state.avis || []).find((a) => a.drama_id === d.id && a.user_id === currentUserId());
  setState({
    draft: {
      modeAvis: avis, avisTexte: monAvis?.commentaire || "", avisExiste: !!monAvis,
      id: d.id, visionnage_id: d.visionnage_id || null, titre: d.titre || "", titre_kr: d.titre_kr || "", annee: d.annee ?? "",
      scenariste: d.scenariste || "", realisateur: d.realisateur || "", acteur: d.acteur || "", actrice: d.actrice || "",
      note: d.note ?? "", episodes: d.episodes ?? "", duree: d.duree ?? "", poster_url: d.poster_url || "", type: d.type === "film" ? "film" : "serie",
      date_visionnage: d.date_visionnage || "", chef_doeuvre: !!d.chef_doeuvre, humeurs: d.humeurs || [],
      liens_plateformes: Array.isArray(d.liens_plateformes) ? d.liens_plateformes : [],
      castingSelection: castingSelectionDepuisDrama(d),
    },
    editingId: d.id, showForm: true, confirmDuplicateAdd: false, castingSearchQuery: { acteur: "", actrice: "", scenariste: "", realisateur: "" },
  });
}
export function closeForm() {
  setState({ showForm: false, editingId: null, confirmDuplicateAdd: false });
}
export function updateDraft(patch) {
  setState({ draft: { ...state.draft, ...patch } });
}

// ---- sélecteur de casting (personnes liées à un drama, par rôle) ----

// Ajoute une personne (existante : {id, nom}, ou nouvelle : {id: null,
// nom}) au rôle donné dans le brouillon en cours, et vide la recherche
// de ce rôle. Empêche les doublons dans la même sélection.
export function ajouterPersonneAuCasting(role, personne) {
  const liste = state.draft.castingSelection[role] || [];
  const dejaPresent = personne.id
    ? liste.some((p) => p.id === personne.id)
    : liste.some((p) => p.nom.toLowerCase() === personne.nom.toLowerCase());
  if (dejaPresent) {
    setState({ castingSearchQuery: { ...state.castingSearchQuery, [role]: "" } });
    return;
  }
  setState({
    draft: { ...state.draft, castingSelection: { ...state.draft.castingSelection, [role]: [...liste, personne] } },
    castingSearchQuery: { ...state.castingSearchQuery, [role]: "" },
  });
}

export function retirerPersonneDuCasting(role, index) {
  const liste = state.draft.castingSelection[role] || [];
  setState({
    draft: { ...state.draft, castingSelection: { ...state.draft.castingSelection, [role]: liste.filter((_, i) => i !== index) } },
  });
}

// Attache les listeners click sur les boutons de résultats/création
// d'un sélecteur de casting donné, après une mise à jour en DOM direct
// (sans passer par render()/attachListeners() global, pour ne pas
// perdre le focus du champ de recherche en cours de frappe — voir
// l'appel dans attachListeners()).
export function attachCastingResultListeners(wrapper) {
  wrapper.querySelectorAll("[data-casting-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ajouterPersonneAuCasting(btn.dataset.castingPick, { id: btn.dataset.castingPickId, nom: btn.dataset.castingPickNom });
    });
  });
  wrapper.querySelectorAll("[data-casting-create]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nom = (btn.dataset.castingCreateNom || "").trim();
      if (!nom) return;
      ajouterPersonneAuCasting(btn.dataset.castingCreate, { id: null, nom });
    });
  });
}

// Rend un sélecteur de casting pour un rôle donné : puces déjà
// sélectionnées + champ de recherche parmi les personnes existantes de
// CE rôle uniquement (voir le choix fait pour l'étape 3 : pas de
// recherche cross-rôle, plus simple, au prix d'un risque mineur de
// doublon si la même personne réelle a plusieurs rôles).
export function renderCastingSelector(role, label) {
  const selection = state.draft.castingSelection[role] || [];
  const q = (state.castingSearchQuery[role] || "").trim().toLowerCase();
  const selectedIds = new Set(selection.filter((p) => p.id).map((p) => p.id));
  const resultats = q.length === 0
    ? []
    : state.people
        .filter((p) => p.role === role && !selectedIds.has(p.id) && p.nom.toLowerCase().includes(q))
        .slice(0, 6);
  const existeDejaExact = state.people.some((p) => p.role === role && p.nom.toLowerCase() === q);

  return `<div class="field-label-wrap casting-selector" data-casting-role="${role}" data-casting-label="${esc(label)}">
    <span class="field-label">${esc(label)}</span>
    ${selection.length > 0 ? `<div class="casting-chips">
      ${selection.map((p, i) => `<span class="casting-chip">${esc(nomAffiche(p.nom))}${p.principal === false ? " <em>(second rôle)</em>" : ""}${!p.id ? ` <em>(nouveau)</em>` : ""}<button type="button" data-casting-remove="${role}:${i}" aria-label="Retirer">✕</button></span>`).join("")}
    </div>` : ""}
    <input class="casting-search-input" data-casting-search="${role}" value="${esc(state.castingSearchQuery[role] || "")}" placeholder="Chercher ou ajouter ${esc(label.toLowerCase())}...">
    ${q.length > 0 ? `<div class="casting-results">
      ${resultats.map((p) => `<button type="button" class="casting-result" data-casting-pick="${role}" data-casting-pick-id="${esc(p.id)}" data-casting-pick-nom="${esc(p.nom)}">${esc(p.nom)}</button>`).join("")}
      ${!existeDejaExact ? `<button type="button" class="casting-result casting-result-create" data-casting-create="${role}" data-casting-create-nom="${esc(state.castingSearchQuery[role])}">+ Créer "${esc(state.castingSearchQuery[role])}"</button>` : ""}
    </div>` : ""}
  </div>`;
}
export async function handlePosterUpload(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) { showToast("Choisis un fichier image."); return; }
  setState({ imageProcessing: true });
  try {
    const url = await uploadImage(file, "posters");
    updateDraft({ poster_url: url });
  } catch (e) {
    console.error(e);
    showToast("Échec de l'upload de l'image.");
  } finally {
    setState({ imageProcessing: false });
  }
}
export function removePoster() { updateDraft({ poster_url: "" }); }

// Synchronise drama_personnes avec castingSelection du brouillon en
// cours : crée les personnes nouvelles (id null) si besoin, puis
// remplace entièrement les liens existants de ce drama par la
// sélection actuelle (plus simple et plus sûr qu'un diff incrémental).
export async function synchroniserCastingDrama(dramaId, castingSelection) {
  const roles = ["acteur", "actrice", "scenariste", "realisateur"];

  // 1) Créer les personnes qui n'ont pas encore d'id (nouvelles,
  // ajoutées via "+ Créer ..."). onConflict: "nom,role" couvre le cas
  // rare où la même personne aurait été créée entre-temps ailleurs.
  for (const role of roles) {
    const liste = castingSelection[role] || [];
    for (let i = 0; i < liste.length; i++) {
      const p = liste[i];
      if (p.id) continue;
      const { data: créée, error } = await sb
        .from("personnes")
        .upsert({ nom: p.nom.trim(), role }, { onConflict: "nom,role" })
        .select()
        .single();
      if (error) throw error;
      liste[i] = { id: créée.id, nom: créée.nom };
    }
  }

  // 2) Met les liens de ce drama en accord avec la sélection, par différence :
  // on ajoute ce qui manque, on retire ce qui n'est plus sélectionné.
  // Règle de la base : tout membre peut AJOUTER des liens au catalogue commun,
  // seule l'administration peut en RETIRER (évite qu'un membre vide le catalogue).
  const lignes = [];
  roles.forEach((role) => {
    (castingSelection[role] || []).forEach((p, ordre) => {
      if (p.id) lignes.push({ drama_id: dramaId, personne_id: p.id, role, ordre, principal: p.principal !== false });
    });
  });
  const { data: existants, error: errLecture } = await sb
    .from("drama_personnes").select("id, personne_id, role, ordre, principal").eq("drama_id", dramaId);
  if (errLecture) throw errLecture;
  const cle = (l) => `${l.personne_id}|${l.role}`;
  const voulus = new Set(lignes.map(cle));
  const presents = new Set((existants || []).map(cle));

  const nouveaux = lignes.filter((l) => !presents.has(cle(l)));
  if (nouveaux.length > 0) {
    const { error: errInsert } = await sb.from("drama_personnes").insert(nouveaux);
    if (errInsert) throw errInsert;
  }

  // Rôle principal / second rôle et ordre changés sur une personne déjà présente (réservé à l'administration).
  for (const l of lignes) {
    const e = (existants || []).find((x) => cle(x) === cle(l));
    if (e && (e.principal !== l.principal || e.ordre !== l.ordre)) {
      await sb.from("drama_personnes").update({ principal: l.principal, ordre: l.ordre }).eq("id", e.id);
    }
  }

  const aRetirer = (existants || []).filter((e) => !voulus.has(cle(e))).map((e) => e.id);
  if (aRetirer.length > 0) {
    const { data: retires, error: errDelete } = await sb
      .from("drama_personnes").delete().in("id", aRetirer).select("id");
    if (errDelete) throw errDelete;
    if ((retires || []).length < aRetirer.length) {
      showToast("Ajouts enregistrés. Seule l'administration peut retirer une personne du casting.");
    }
  }
}

export async function saveDraft() {
  if (!isLoggedIn()) { showToast("Connecte-toi pour ajouter un drama à ta liste."); return; }
  const d = state.draft;
  if (!d.titre.trim()) { showToast("Le titre est obligatoire."); return; }

  if (!state.editingId && !state.confirmDuplicateAdd) {
    const normalized = d.titre.trim().toLowerCase();
    const duplicate = state.entries.find((e) => e.titre.trim().toLowerCase() === normalized);
    if (duplicate) {
      state.confirmDuplicateAdd = true;
      showToast(`"${duplicate.titre}" existe déjà dans le catalogue — touche "Ajouter" à nouveau pour confirmer et l'ajouter à ta liste quand même.`);
      return;
    }
  }

  // Métadonnées factuelles : vivent dans le catalogue commun `dramas`.
  // Les colonnes texte acteur/actrice/scenariste/realisateur ne sont
  // PLUS écrites ici : le casting est désormais géré exclusivement via
  // castingSelection -> drama_personnes (synchroniserCastingDrama, ci-
  // dessous). Ces colonnes restent en base, gelées à leur dernière
  // valeur connue, comme filet de sécurité temporaire.
  const metadonnees = {
    titre: d.titre.trim(),
    titre_kr: d.titre_kr.trim() || null,
    annee: d.annee === "" ? null : Number(d.annee),
    episodes: d.episodes === "" ? null : Number(d.episodes),
    duree: d.duree === "" ? null : Number(d.duree),
    poster_url: d.poster_url || null,
    liens_plateformes: Array.isArray(d.liens_plateformes) ? d.liens_plateformes : [],
    type: d.type === "film" ? "film" : "serie",
  };
  if (metadonnees.type === "film") metadonnees.episodes = null;
  // Données personnelles : vivent dans `mes_visionnages`.
  const noteValue = d.note === "" ? null : Number(d.note);
  const dateValue = d.date_visionnage || null;

  try {
    let dramaId = state.editingId;
    let ficheReutilisee = null;

    if (dramaId) {
      // Le drama existe déjà dans le catalogue : on met à jour ses métadonnées.
      const { error } = await sb.from("dramas").update(metadonnees).eq("id", dramaId);
      if (error) throw error;
    } else {
      // Le titre existe peut-être déjà dans le catalogue commun (ajouté par une amie) :
      // on réutilise sa fiche, sinon nos deux notes ne se retrouveraient jamais.
      const memeFiche = (state.entries || []).find((e) => memeTitre(e.titre, metadonnees.titre));
      if (memeFiche) {
        dramaId = memeFiche.id;
        ficheReutilisee = memeFiche;
      } else {
        const { data: inserted, error } = await sb.from("dramas").insert([metadonnees]).select().single();
        if (error && (error.code === "23505" || String(error.message || "").includes("duplicate"))) {
          // La fiche existe déjà (ex. un premier essai a créé la fiche puis échoué plus loin) :
          // on la retrouve et on continue avec elle au lieu d'afficher une erreur.
          const { data: dejaLa } = await sb.from("dramas").select("*").ilike("titre", metadonnees.titre).limit(1).maybeSingle();
          if (!dejaLa) throw error;
          dramaId = dejaLa.id;
        } else {
          if (error) throw error;
          dramaId = inserted.id;
        }
      }
    }

    // Fiche d'une amie réutilisée : on ne remplace pas son casting, sauf s'il est vide.
    const castingExistant = ficheReutilisee && [ficheReutilisee.acteur, ficheReutilisee.actrice, ficheReutilisee.scenariste, ficheReutilisee.realisateur].some((x) => x && String(x).trim());
    if (!castingExistant) await synchroniserCastingDrama(dramaId, d.castingSelection);

    // Modes « Je le regarde » / « À voir » (uniquement pour un nouvel ajout) :
    // on ne note pas un visionnage terminé, on place le drama dans le
    // catalogue `a_voir` (séparé de `mes_visionnages`), avec l'épisode en
    // cours seulement s'il a déjà commencé.
    if (!state.editingId && ((d.mode || "vu") === "regarde" || (d.mode || "vu") === "avoir")) {
      const memeAVoir = (state.aVoirCatalogue || []).find((a) => memeTitre(a.titre, metadonnees.titre));
      let aVoirId;
      if (memeAVoir) {
        aVoirId = memeAVoir.id;
      } else {
        const { data: insertedAVoir, error: errAVoir } = await sb.from("a_voir").insert([{
          titre: metadonnees.titre, titre_kr: metadonnees.titre_kr, annee: metadonnees.annee, poster_url: metadonnees.poster_url,
        }]).select().single();
        if (errAVoir) throw errAVoir;
        aVoirId = insertedAVoir.id;
      }
      const enCours = d.mode === "regarde";
      // Pas d'upsert « qui met à jour » ici : la base n'autorise à modifier que l'épisode
      // (pas user_id ni a_voir_id), donc un upsert complet était refusé (erreur 403).
      // On crée le lien s'il manque, puis on met à jour seulement l'épisode.
      const episodes = {
        episode_en_cours: enCours ? Math.max(1, Number(d.episode) || 1) : null, episodes_total: metadonnees.episodes || null,
      };
      const { error: errLien } = await sb.from("mes_a_voir").upsert({
        user_id: currentUserId(), a_voir_id: aVoirId, ...episodes,
      }, { onConflict: "user_id,a_voir_id", ignoreDuplicates: true });
      if (errLien) throw errLien;
      const { error: errEpisode } = await sb.from("mes_a_voir").update(episodes)
        .eq("user_id", currentUserId()).eq("a_voir_id", aVoirId);
      if (errEpisode) throw errEpisode;
      showToast(enCours ? `▶ ${metadonnees.titre} : épisode ${Math.max(1, Number(d.episode) || 1)}, dans « En cours ».` : `📌 ${metadonnees.titre} ajouté à ta liste à voir.`, 3500);
      await loadData();
      closeForm();
      return;
    }

    // Mon visionnage personnel : upsert sur (user_id, drama_id).
    const { error: errVisionnage } = await sb.from("mes_visionnages").upsert({
      user_id: currentUserId(),
      drama_id: dramaId,
      note: noteValue,
      date_visionnage: dateValue,
      chef_doeuvre: !!d.chef_doeuvre,
      humeurs: Array.isArray(d.humeurs) ? d.humeurs : [],
    }, { onConflict: "user_id,drama_id" });
    if (errVisionnage) throw errVisionnage;

    // « Mon avis » : le texte écrit part dans les avis, visibles par les amies dans le fil.
    if (d.modeAvis && ((d.avisTexte || "").trim() || d.avisExiste)) {
      const { data: avisData, error: errAvis } = await sb.from("avis")
        .upsert({ user_id: currentUserId(), drama_id: dramaId, note: noteValue, commentaire: (d.avisTexte || "").trim() || null }, { onConflict: "user_id,drama_id" })
        .select("*, profils(pseudo, avatar_url), dramas(titre, titre_kr, poster_url, annee)").single();
      if (errAvis) throw errAvis;
      state.avis = [avisData, ...(state.avis || []).filter((a) => !(a.user_id === currentUserId() && a.drama_id === dramaId))];
    }

    const etaitChef = [...(state.mesEntries || []), ...(state.entries || [])].some((e) => e.id === dramaId && e.chef_doeuvre);
    showToast(state.editingId ? "Modifications enregistrées." : "Drama ajouté à ta liste.");
    await loadData();
    closeForm();
    if (d.chef_doeuvre && !etaitChef) celebrerChefDoeuvre(metadonnees.titre);
  } catch (e) {
    console.error(e);
    showToast("Sauvegarde impossible : vérifie ta connexion, puis réessaie.");
  }
}

export function searchPosterOnline(titre) {
  if (!titre || !titre.trim()) {
    showToast("Indique d'abord un titre.");
    return;
  }
  const query = encodeURIComponent(`${titre} kdrama poster`);
  window.open(`https://www.google.com/search?tbm=isch&q=${query}`, "_blank", "noopener");
}

export function searchPersonPhotoOnline(nom) {
  if (!nom || !nom.trim()) return;
  const query = encodeURIComponent(`${nom} actor korean`);
  window.open(`https://www.google.com/search?tbm=isch&q=${query}`, "_blank", "noopener");
}

/* ============================================================
   MODULE TMDB — recherche de casting + import en masse de k-dramas
   ------------------------------------------------------------
   TMDB (The Movie Database) a une API gratuite avec clé personnelle.
   Contrairement à Deezer, le preflight CORS de TMDB renvoie
   Access-Control-Allow-Origin: * pour les requêtes simples — vérifié
   via la documentation publique, mais PAS testé directement par moi
   en conditions réelles (mon environnement de développement n'a pas
   accès à api.themoviedb.org). Si vous rencontrez une erreur CORS au
   premier essai, ce point précis est à vérifier en priorité.

   La clé API TMDB est personnelle et gratuite : créez un compte sur
   themoviedb.org puis Paramètres → API → demander une clé (v3).
   Elle est stockée uniquement dans le navigateur (localStorage), pas
   en base de données — elle n'est donc jamais partagée entre
   utilisateurs ni exposée publiquement.
   ============================================================ */

const TMDB_KEY_STORAGE = "kdrama_tmdb_api_key";

export function getTmdbApiKey() {
  return localStorage.getItem(TMDB_KEY_STORAGE) || "";
}
export function setTmdbApiKey(key) {
  if (key) localStorage.setItem(TMDB_KEY_STORAGE, key);
  else localStorage.removeItem(TMDB_KEY_STORAGE);
}

export function demanderCleTmdbSiAbsente() {
  if (getTmdbApiKey()) return true;
  setState({ showTmdbKeyModal: true });
  return false;
}

// ---- recherche TMDB pour pré-remplir le formulaire d'un drama ----
export async function rechercherSurTmdb(titre) {
  if (!titre || !titre.trim()) { showToast("Indique d'abord un titre."); return; }
  if (!demanderCleTmdbSiAbsente()) return;
  const apiKey = getTmdbApiKey();

  setState({ tmdbSearchLoading: true });
  try {
    const film = (state.showForm && state.draft?.type === "film") || (state.showAVoirForm && state.aVoirDraft?.type === "film");
    const url = `https://api.themoviedb.org/3/search/${film ? "movie" : "tv"}?api_key=${apiKey}&query=${encodeURIComponent(titre.trim())}&language=en-US`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.results || data.results.length === 0) {
      showToast("Aucun résultat TMDB pour ce titre.");
      setState({ tmdbSearchLoading: false });
      return;
    }
    setState({ tmdbSearchResults: data.results.slice(0, 5), tmdbSearchLoading: false });
  } catch (e) {
    console.error(e);
    showToast("Recherche TMDB impossible (clé invalide, ou problème CORS — voir commentaire dans le code).");
    setState({ tmdbSearchLoading: false });
  }
}

// ---- récupère casting + réalisateur pour une série TMDB précise ----
// Un film TMDB : titre, année, durée, affiche, réalisateur, scénariste, acteur et actrice principaux.
export async function chargerDetailsFilmTmdb(movieId) {
  try {
    const data = await tmdb(`/movie/${movieId}`, { language: "en-US", append_to_response: "credits" });
    const cast = ((data.credits || {}).cast || []).slice().sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    const crew = (data.credits || {}).crew || [];
    let acteurPick = cast.find((c) => c.gender === 2);
    let actricePick = cast.find((c) => c.gender === 1 && c !== acteurPick);
    const latin = (p) => (p ? nomLatinTmdb(p.id, p.name) : "");
    const latins = async (liste) => (await Promise.all(liste.slice(0, 3).map(latin))).join(", ");
    return {
      tmdbId: movieId, type: "film",
      titre: data.title,
      titre_kr: data.original_title !== data.title ? data.original_title : "",
      annee: data.release_date ? Number(data.release_date.slice(0, 4)) : "",
      acteur: await latin(acteurPick), actrice: await latin(actricePick),
      acteurs_film: (await Promise.all(cast.filter((c) => c.gender === 2 && (c.order ?? 99) < 8).slice(0, 3).map(latin))).filter(Boolean),
      actrices_film: (await Promise.all(cast.filter((c) => c.gender === 1 && (c.order ?? 99) < 8).slice(0, 3).map(latin))).filter(Boolean),
      realisateur: await latins(crew.filter((c) => c.job === "Director")),
      scenariste: await latins(crew.filter((c) => ["Screenplay", "Writer", "Story"].includes(c.job))),
      episodes: "", duree: data.runtime || "",
      poster_url: data.poster_path ? `https://image.tmdb.org/t/p/w500${data.poster_path}` : "",
      synopsis: (data.overview || "").trim(),
    };
  } catch (e) {
    console.error(e);
    showToast("Détails TMDB impossibles à charger.");
    return null;
  }
}

export async function chargerDetailsTmdb(tvId) {
  const apiKey = getTmdbApiKey();
  try {
    const url = `https://api.themoviedb.org/3/tv/${tvId}?api_key=${apiKey}&language=en-US&append_to_response=aggregate_credits`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const credits = data.aggregate_credits || { cast: [], crew: [] };
    // Le champ `gender` de TMDB (1 = femme, 2 = homme, 0 = inconnu) est
    // fiable pour la grande majorité des fiches et évite le bug où deux
    // rôles principaux du même genre se retrouvaient répartis à tort
    // dans les champs acteur/actrice. On prend l'homme et la femme les
    // mieux crédités ; si le genre est inconnu pour l'un des deux rôles
    // principaux, on complète avec l'ordre de billing (ancien
    // comportement) plutôt que de laisser un champ vide.
    const cast = (credits.cast || []).slice().sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    let acteurPick = cast.find((c) => c.gender === 2);
    let actricePick = cast.find((c) => c.gender === 1 && c !== acteurPick);
    if (!acteurPick) acteurPick = cast.find((c) => c !== actricePick);
    if (!actricePick) actricePick = cast.find((c) => c !== acteurPick);
    const realisateurs = (credits.crew || []).filter((c) => (c.jobs || []).some((j) => j.job === "Director" || j.job === "Series Directing"));
    const scenaristes = (credits.crew || []).filter((c) => (c.jobs || []).some((j) => j.job === "Writer" || j.job === "Screenplay" || j.job === "Story"));

    // Noms en alphabet latin (TMDB garde parfois le nom coréen d'origine).
    const latin = (p) => (p ? nomLatinTmdb(p.id, p.name) : "");
    const latins = async (liste) => (await Promise.all(liste.slice(0, 3).map(latin))).join(", ");
    return {
      tmdbId: tvId,
      titre: data.name,
      titre_kr: data.original_name !== data.name ? data.original_name : "",
      annee: data.first_air_date ? Number(data.first_air_date.slice(0, 4)) : "",
      acteur: await latin(acteurPick),
      actrice: await latin(actricePick),
      realisateur: await latins(realisateurs),
      scenariste: await latins(scenaristes),
      episodes: data.number_of_episodes || "",
      poster_url: data.poster_path ? `https://image.tmdb.org/t/p/w500${data.poster_path}` : "",
    };
  } catch (e) {
    console.error(e);
    showToast("Détails TMDB impossibles à charger.");
    return null;
  }
}

export async function appliquerResultatTmdb(tvId, cible) {
  showToast("Récupération du casting…");
  const film = (cible === "drama" && state.draft?.type === "film") || (cible === "avoir" && state.aVoirDraft?.type === "film");
  const details = film ? await chargerDetailsFilmTmdb(tvId) : await chargerDetailsTmdb(tvId);
  if (!details) return;

  if (cible === "drama") {
    // Le formulaire drama n'utilise plus les champs texte
    // acteur/actrice/scenariste/realisateur (remplacés par
    // castingSelection, voir l'étape 3 de la refonte personnes) — on
    // alimente donc castingSelection, en plus des autres champs
    // (titre, année, poster...) qui restent du texte simple.
    const { acteur, actrice, scenariste, realisateur, tmdbId, synopsis, ...autresChamps } = details;
    state.tmdbIdBrouillon = tmdbId;
    updateDraft({ ...autresChamps, castingSelection: castingSelectionDepuisTexteTmdb(details) });
  } else if (cible === "avoir") {
    const { tmdbId, synopsis, ...champs } = details;
    updateAVoirDraft({ ...champs, resume: state.aVoirDraft.resume });
  }
  setState({ tmdbSearchResults: [] });
  showToast("Casting récupéré depuis TMDB — vérifie et corrige si besoin.");
}

// ---- affiches en anglais ----
// Les dramas importés au départ en français ont une affiche française (« COMME UN RAT » sous le titre « Mousetrap »).
// Une fois, avec la clé TMDB de l'appareil, on les remplace par l'affiche anglaise (ou sans texte, ou coréenne).
const CLE_AFFICHES_EN = "kdrama_affiches_en_v1";
export async function corrigerAffichesFr() {
  if (!isLoggedIn() || !getTmdbApiKey()) return false;
  try { if (localStorage.getItem(CLE_AFFICHES_EN)) return false; } catch (e) { return false; }
  const cibles = (state.entries || []).filter((d) => d.titre_fr && (!d.poster_url || d.poster_url.includes("image.tmdb.org")));
  let change = false, erreur = false;
  for (const d of cibles) {
    try {
      const r = await tmdb("/search/tv", { query: d.titre_kr || d.titre, language: "en-US" });
      const res = r.results || [];
      const an = (x) => Number(String(x.first_air_date || "").slice(0, 4));
      const serie = res.find((x) => d.annee && Math.abs(an(x) - d.annee) <= 1) || res[0];
      if (!serie) continue;
      const im = await tmdb(`/tv/${serie.id}/images`, { include_image_language: "en,null,ko" });
      const rang = { en: 0, null: 1, ko: 2 };
      const affiche = (im.posters || []).slice().sort((a, b) => (rang[a.iso_639_1] ?? 3) - (rang[b.iso_639_1] ?? 3) || (b.vote_average || 0) - (a.vote_average || 0))[0];
      if (!affiche) continue;
      const url = `https://image.tmdb.org/t/p/w500${affiche.file_path}`;
      if (url === d.poster_url) continue;
      const { error } = await sb.from("dramas").update({ poster_url: url }).eq("id", d.id);
      if (error) throw error;
      [...(state.entries || []), ...(state.mesEntries || [])].filter((x) => x.id === d.id).forEach((x) => { x.poster_url = url; });
      change = true;
    } catch (e) { console.warn("Affiche anglaise", d.titre, e); erreur = true; }
  }
  if (!erreur) { try { localStorage.setItem(CLE_AFFICHES_EN, "1"); } catch (e) { /* tant pis */ } }
  return change;
}

// ---- import en masse depuis TMDB (catalogue de départ) ----
// S'exécute dans VOTRE navigateur (pas depuis mon environnement de
// développement, qui n'a pas accès à api.themoviedb.org) : vous voyez
// directement si la clé et le réseau fonctionnent.
export async function importerCatalogueTmdb(nombrePages) {
  if (!demanderCleTmdbSiAbsente()) return;
  if (!isLoggedIn()) { showToast("Connecte-toi pour importer dans le catalogue."); return; }
  const apiKey = getTmdbApiKey();
  nombrePages = nombrePages || 2;

  setState({ tmdbImportEnCours: true, tmdbImportProgress: 0, tmdbImportTotal: 0 });
  try {
    let tousLesResultats = [];
    for (let page = 1; page <= nombrePages; page++) {
      const url = `https://api.themoviedb.org/3/discover/tv?api_key=${apiKey}&language=en-US&sort_by=popularity.desc&with_origin_country=KR&with_original_language=ko&page=${page}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      tousLesResultats = tousLesResultats.concat(data.results || []);
    }

    // Évite de réimporter un titre déjà présent dans le catalogue.
    const titresExistants = new Set(state.entries.map((d) => d.titre.trim().toLowerCase()));
    const nouveaux = tousLesResultats.filter((r) => !titresExistants.has((r.name || "").trim().toLowerCase()));

    setState({ tmdbImportTotal: nouveaux.length });
    let importes = 0;
    for (const serie of nouveaux) {
      const details = await chargerDetailsTmdb(serie.id);
      if (details && details.titre) {
        try {
          // Métadonnées factuelles seules dans "dramas" — le casting
          // est désormais géré via drama_personnes (synchroniserCastingDrama),
          // pas via les colonnes texte acteur/actrice/scenariste/realisateur
          // (gelées, voir l'étape 3 de la refonte personnes).
          const { data: inserted, error } = await sb.from("dramas").insert([{
            titre: details.titre,
            titre_kr: details.titre_kr || null,
            annee: details.annee || null,
            episodes: details.episodes || null,
            poster_url: details.poster_url || null,
          }]).select().single();
          if (error) throw error;
          await synchroniserCastingDrama(inserted.id, castingSelectionDepuisTexteTmdb(details));
          importes++;
        } catch (e) {
          console.error("Erreur import", serie.name, e);
        }
      }
      setState({ tmdbImportProgress: importes });
    }
    showToast(`${importes} dramas importés depuis TMDB.`);
    await loadData();
  } catch (e) {
    console.error(e);
    showToast("Import TMDB impossible (clé invalide, ou problème réseau/CORS).");
  } finally {
    setState({ tmdbImportEnCours: false });
  }
}

export function renderTmdbKeyModal() {
  if (!state.showTmdbKeyModal) return "";
  return `<div class="modal-overlay" id="tmdbKeyModalOverlay">
    <div class="modal-sheet" id="tmdbKeyModalSheet">
      <div class="modal-handle"></div>
      <div class="modal-header" style="padding:0 18px;">
        <div style="flex:1;"><h3 style="font-family:'Press Start 2P',cursive; font-size:13px; margin:0; color:var(--blue-deep);">Clé API TMDB</h3></div>
        <button class="icon-btn" id="tmdbKeyModalClose">✕</button>
      </div>
      <div class="modal-body">
        <p class="tr-note">Pour récupérer le casting automatiquement, il faut une clé API TMDB gratuite et personnelle.</p>
        <p class="tr-note">Crée un compte sur <b>themoviedb.org</b>, puis Paramètres → API → demander une clé (v3). Colle-la ici, elle reste uniquement dans ce navigateur.</p>
        <label style="display:flex; flex-direction:column; gap:5px; font-size:12px; color:var(--ink-soft); font-weight:500; margin-top:10px;">
          Clé API TMDB (v3)
          <input id="tmdb-key-input" value="${esc(getTmdbApiKey())}" placeholder="ex. 0123456789abcdef0123456789abcdef">
        </label>
      </div>
      <div class="modal-footer">
        <button class="primary-btn" id="tmdbKeySaveBtn">Enregistrer</button>
      </div>
    </div>
  </div>`;
}

export function renderTmdbSearchResults(cible) {
  if (state.tmdbSearchLoading) return `<p class="tr-note">Recherche TMDB…</p>`;
  if (!state.tmdbSearchResults || state.tmdbSearchResults.length === 0) return "";
  return `<div class="field-label-wrap">
    <span class="field-label">Résultats TMDB — choisis le bon titre</span>
    ${state.tmdbSearchResults.map((r) => `
      <div class="tr-person-row" data-tmdb-pick="${r.id}" data-tmdb-cible="${cible}">
        ${r.poster_path ? `<img src="https://image.tmdb.org/t/p/w92${r.poster_path}" class="tr-person-avatar" style="width:38px;height:54px;border-radius:2px;object-fit:cover;">` : `<span class="tr-rank">🎬</span>`}
        <div class="tr-person-info"><p class="tr-person-name">${esc(r.name || r.title)}</p><p class="tr-person-sub">${esc((r.first_air_date || r.release_date || "").slice(0, 4))}${r.title ? " · film" : ""}</p></div>
      </div>`).join("")}
  </div>`;
}

export function shareDrama(d) {
  const lines = [
    `🎬 ${d.titre}${d.annee ? ` (${d.annee})` : ""}`,
    d.titre_kr ? d.titre_kr : null,
    d.note !== null && d.note !== undefined ? `Note : ${fmtNote(d.note)}/10` : null,
    [d.acteur, d.actrice].filter(Boolean).length ? `Avec ${[d.acteur, d.actrice].filter(Boolean).join(" et ")}` : null,
    d.episodes ? `${d.episodes} épisodes${d.duree ? ` · ${d.duree} min` : ""}` : null,
  ].filter(Boolean);
  // Le lien ouvre directement la fiche du drama dans l'appli.
  const url = lienDrama(d);
  const text = `${lines.join("\n")}\n${url}`;
  if (navigator.share) {
    navigator.share({ title: d.titre, text: lines.join("\n"), url }).catch(() => {});
    return;
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showToast("Lien copié : il ouvre la fiche du drama."),
      () => showToast(text)
    );
  } else {
    showToast(text);
  }
}

export async function deleteEntry(id) {
  // `id` est l'id du DRAMA (catalogue). On retire seulement MON
  // visionnage personnel — le titre reste dans le catalogue commun
  // pour les autres utilisateurs qui l'auraient aussi vu.
  if (!isLoggedIn()) return;
  try {
    const { error } = await sb.from("mes_visionnages").delete().eq("user_id", currentUserId()).eq("drama_id", id);
    if (error) throw error;
    setState({ confirmDeleteId: null, expandedId: state.expandedId === id ? null : state.expandedId });
    await loadData();
    showToast("Retiré de ta liste.");
  } catch (e) {
    console.error(e);
    showToast("Suppression impossible : vérifie ta connexion, puis réessaie.");
  }
}

// ============== A VOIR (WISHLIST) CRUD ==============
export function openNewAVoir() {
  setState({ aVoirDraft: emptyAVoirDraft(), editingAVoirId: null, showAVoirForm: true });
}
export function openEditAVoir(d) {
  setState({
    aVoirDraft: {
      id: d.id, mes_a_voir_id: d.mes_a_voir_id || null, titre: d.titre || "", titre_kr: d.titre_kr || "", annee: d.annee ?? "",
      scenariste: d.scenariste || "", realisateur: d.realisateur || "", acteur: d.acteur || "", actrice: d.actrice || "",
      resume: d.resume || "", poster_url: d.poster_url || "",
    },
    editingAVoirId: d.id, showAVoirForm: true,
  });
}
export function closeAVoirForm() {
  setState({ showAVoirForm: false, editingAVoirId: null });
}
export function updateAVoirDraft(patch) {
  setState({ aVoirDraft: { ...state.aVoirDraft, ...patch } });
}
export async function handleAVoirPosterUpload(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) { showToast("Choisis un fichier image."); return; }
  setState({ imageProcessing: true });
  try {
    const url = await uploadImage(file, "posters");
    updateAVoirDraft({ poster_url: url });
  } catch (e) {
    console.error(e);
    showToast("Échec de l'upload de l'image.");
  } finally {
    setState({ imageProcessing: false });
  }
}
export function removeAVoirPoster() { updateAVoirDraft({ poster_url: "" }); }

export async function saveAVoirDraft() {
  if (!isLoggedIn()) { showToast("Connecte-toi pour ajouter un drama à ta liste à voir."); return; }
  const d = state.aVoirDraft;
  if (!d.titre.trim()) { showToast("Le titre est obligatoire."); return; }
  const metadonnees = {
    titre: d.titre.trim(),
    titre_kr: d.titre_kr.trim() || null,
    annee: d.annee === "" ? null : Number(d.annee),
    scenariste: d.scenariste.trim() || null,
    realisateur: d.realisateur.trim() || null,
    acteur: d.acteur.trim() || null,
    actrice: d.actrice.trim() || null,
    resume: d.resume.trim() || null,
    poster_url: d.poster_url || null,
  };
  try {
    let aVoirId = state.editingAVoirId;

    if (aVoirId) {
      const { error } = await sb.from("a_voir").update(metadonnees).eq("id", aVoirId);
      if (error) throw error;
    } else {
      // Évite de dupliquer une suggestion déjà présente dans le
      // catalogue commun sous le même titre.
      const normalized = d.titre.trim().toLowerCase();
      const existant = state.aVoirCatalogue.find((a) => a.titre.trim().toLowerCase() === normalized);
      if (existant) {
        aVoirId = existant.id;
      } else {
        const { data: inserted, error } = await sb.from("a_voir").insert([metadonnees]).select().single();
        if (error) throw error;
        aVoirId = inserted.id;
      }
      // Le titre doit aussi exister dans le catalogue commun `dramas` :
      // sinon il reste introuvable dans la recherche et sa fiche ne s'ouvre pas.
      if (!(state.entries || []).some((e) => memeTitre(e.titre, metadonnees.titre))) {
        const { resume, ...pourDramas } = metadonnees;
        const { error: errDrama } = await sb.from("dramas").insert([pourDramas]);
        if (errDrama) console.error("Fiche catalogue non créée", errDrama);
      }
    }

    // Lien personnel : upsert sur (user_id, a_voir_id).
    const { error: errLien } = await sb.from("mes_a_voir").upsert({
      user_id: currentUserId(),
      a_voir_id: aVoirId,
    }, { onConflict: "user_id,a_voir_id", ignoreDuplicates: true });
    if (errLien) throw errLien;

    showToast(state.editingAVoirId ? "Modifications enregistrées." : "Ajouté à ta liste à voir.");
    await loadData();
    closeAVoirForm();
  } catch (e) {
    console.error(e);
    showToast("Sauvegarde impossible : vérifie ta connexion, puis réessaie.");
  }
}

export async function deleteAVoirEntry(id) {
  // `id` est l'id de l'entrée `a_voir` (catalogue). On retire
  // seulement MON lien personnel — la suggestion reste dans le
  // catalogue commun pour les autres utilisateurs.
  if (!isLoggedIn()) return;
  try {
    const { error } = await sb.from("mes_a_voir").delete().eq("user_id", currentUserId()).eq("a_voir_id", id);
    if (error) throw error;
    setState({ confirmDeleteAVoirId: null, expandedAVoirId: state.expandedAVoirId === id ? null : state.expandedAVoirId });
    await loadData();
    showToast("Retiré de ta liste à voir.");
  } catch (e) {
    console.error(e);
    showToast("Suppression impossible : vérifie ta connexion, puis réessaie.");
  }
}

export function exportData() {
  const payload = {
    exported_at: new Date().toISOString(),
    mes_dramas_vus: state.mesEntries,
    ma_liste_a_voir: state.aVoir,
    personnes: state.people,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `mon-carnet-kdramas-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("Export téléchargé.");
}

export function surpriseMe() {
  if (state.aVoir.length === 0) return;
  const conseilles = state.aVoir.filter((a) => (scoreAmies(a) ?? 0) >= 7);
  const panier = conseilles.length ? conseilles : state.aVoir;
  const pick = panier[Math.floor(Math.random() * panier.length)];
  const meilleur = avisAmies(pick).vus.sort((a, b) => (b.note ?? 0) - (a.note ?? 0))[0];
  showToast(`🎲 Ce soir : ${pick.titre} !${meilleur && meilleur.note !== null ? ` (${meilleur.pseudo} l'a noté ${fmtNote(meilleur.note)})` : ""}`);
  setState({ expandedAVoirId: pick.id });
  // setState() restaure la position de scroll précédente par défaut
  // (voir son commentaire) pour éviter les sauts intempestifs ailleurs
  // dans l'app — mais ici, on VEUT justement amener la personne vers
  // la suggestion, surtout si elle est plus bas dans une longue liste.
  // On scrolle donc explicitement vers la carte juste après.
  const card = document.querySelector(`[data-avoir-card-id="${pick.id}"]`);
  if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
}

export async function markAsWatched(d, { noter = false } = {}) {
  if (!isLoggedIn()) { showToast("Connecte-toi pour marquer un drama comme vu."); return; }
  try {
    let dramaId = null;
    // Le titre existe-t-il déjà dans le catalogue commun `dramas` ?
    const normalized = d.titre.trim().toLowerCase();
    const existant = state.entries.find((e) => e.titre.trim().toLowerCase() === normalized);
    if (existant) {
      dramaId = existant.id;
    } else {
      const nouveauDrama = {
        titre: d.titre, titre_kr: d.titre_kr, annee: d.annee,
        scenariste: d.scenariste, realisateur: d.realisateur, acteur: d.acteur, actrice: d.actrice,
        poster_url: d.poster_url,
      };
      const { data: inserted, error: e1 } = await sb.from("dramas").insert([nouveauDrama]).select().single();
      if (e1) throw e1;
      dramaId = inserted.id;
    }

    // Mon visionnage personnel (sans note pour l'instant — à compléter).
    const { error: e2 } = await sb.from("mes_visionnages").upsert({
      user_id: currentUserId(),
      drama_id: dramaId,
    }, { onConflict: "user_id,drama_id" });
    if (e2) throw e2;

    // Retire seulement mon lien personnel à cette envie (le catalogue
    // commun `a_voir` garde la suggestion pour les autres).
    const { error: e3 } = await sb.from("mes_a_voir").delete().eq("user_id", currentUserId()).eq("a_voir_id", d.id);
    if (e3) throw e3;

    await loadData();
    const entree = noter ? (state.mesEntries || []).find((e) => e.id === dramaId) : null;
    if (entree) {
      showToast(`Bravo, tu as fini ${d.titre} ! Quelle note lui donnes-tu ?`);
      openEdit(entree, { avis: true });
    } else {
      showToast(`${d.titre} rangé dans tes Vus — pense à lui mettre une note !`);
    }
  } catch (e) {
    console.error(e);
    showToast("Échec du déplacement.");
  }
}

export async function uploadAvatar(file) {
  if (!file) return;
  const userId = currentUserId();
  if (!userId) return;
  setState({ imageProcessing: true });
  try {
    // Espace privé : chaque membre n'écrit que dans son propre dossier.
    const blob = await resizeImageFile(file);
    const chemin = `${userId}/${Date.now()}.jpg`;
    const { error: errUpload } = await sb.storage.from(BUCKET_AVATARS).upload(chemin, blob, { contentType: "image/jpeg" });
    if (errUpload) throw errUpload;
    const ancien = cheminAvatar(state.profil?.avatar_url);
    const { error } = await sb.from("profils").update({ avatar_url: valeurAvatar(chemin) }).eq("id", userId);
    if (error) throw error;
    // L'ancienne photo n'a plus d'usage : on l'efface.
    if (ancien) await sb.storage.from(BUCKET_AVATARS).remove([ancien]).catch(() => {});
    await loadProfilCourant();
    if (state.profilPublicId === userId) await openProfilPublic(userId);
    render();
    showToast("Photo de profil mise à jour.");
  } catch (e) {
    console.error(e);
    showToast("Échec de l'envoi de la photo.");
  } finally {
    setState({ imageProcessing: false });
  }
}

export async function uploadPersonPhoto(file, nom, role) {
  if (!file) return;
  setState({ imageProcessing: true });
  try {
    const url = await uploadImage(file, "personnes");
    // onConflict: "nom,role" — la contrainte unique de "personnes" est
    // désormais (nom, role), pas "nom" seul (migration table
    // drama_personnes), pour permettre qu'une même personne ait
    // plusieurs rôles.
    const { error } = await sb.from("personnes").upsert({ nom, role, photo_url: url }, { onConflict: "nom,role" });
    if (error) throw error;
    const { data } = await sb.from("personnes").select("*");
    state.people = data || [];
    render();
    showToast("Photo ajoutée.");
  } catch (e) {
    console.error(e);
    showToast("Échec de l'upload.");
  } finally {
    setState({ imageProcessing: false });
  }
}

// Bascule le statut "idole / chanteur·se" d'une personne (checkbox
// dans personModal). Simple flag sur "personnes", utilisé ensuite
// comme filtre catalogue ("K-dramas avec des idols").
export async function toggleEstIdole(personneId, valeur) {
  if (!personneId) return;
  try {
    const { error } = await sb.from("personnes").update({ est_idole_ou_chanteur: valeur }).eq("id", personneId);
    if (error) throw error;
    const p = state.people.find((pp) => pp.id === personneId);
    if (p) p.est_idole_ou_chanteur = valeur;
    render();
  } catch (e) {
    console.error("Erreur toggle idole", e);
    showToast("Échec de la mise à jour.");
  }
}

// Enregistre une correction de nom et/ou de rôle sur une fiche
// personne existante (identifiée par son id). Met à jour "personnes",
// puis "drama_personnes" (qui duplique le rôle pour faciliter les
// requêtes), et recharge les données pour que la correction se
// propage immédiatement partout dans l'app (fiche drama, tendances,
// quiz...) — c'est tout l'intérêt d'avoir un id stable plutôt que du
// texte dupliqué.
export async function enregistrerModificationPersonne() {
  const draft = state.editingPersonneDraft;
  if (!draft || !draft.id) return;
  const nom = (draft.nom || "").trim();
  if (!nom) {
    setState({ editingPersonneError: "Le nom ne peut pas être vide." });
    return;
  }
  // La bonne fiche existe déjà (même nom, même rôle) : on propose de fusionner les deux.
  const norm = (t) => String(t || "").trim().toLowerCase();
  const doublon = (state.people || []).find((p) => p.id !== draft.id && norm(p.nom) === norm(nom) && p.role === draft.role);
  if (doublon) {
    setState({ editingPersonneError: null, editingPersonneFusion: { cibleId: doublon.id, nom: doublon.nom, role: doublon.role } });
    return;
  }
  setState({ imageProcessing: true, editingPersonneError: null, editingPersonneFusion: null });
  try {
    const { error: e1 } = await sb.from("personnes").update({ nom, role: draft.role }).eq("id", draft.id);
    if (e1) {
      // Conflit probable : (nom, role) existe déjà pour une autre
      // personne (contrainte unique). On affiche un message clair
      // plutôt que de laisser planter silencieusement.
      if (String(e1.message || "").toLowerCase().includes("duplicate") || e1.code === "23505") {
        throw new Error(`Une personne nommée "${nom}" existe déjà avec le rôle "${roleLabel(draft.role)}".`);
      }
      throw e1;
    }
    // drama_personnes.role est redondant avec personnes.role (pour
    // simplifier certaines requêtes) : on le resynchronise si le rôle
    // a changé.
    const { error: e2 } = await sb.from("drama_personnes").update({ role: draft.role }).eq("personne_id", draft.id);
    if (e2) throw e2;

    await rechargerApresCorrectionPersonne();

    setState({
      editingPersonneDraft: null,
      editingPersonneError: null,
      imageProcessing: false,
      personModal: { nom, role: draft.role },
    });
    showToast("Fiche mise à jour.");
  } catch (e) {
    console.error("Erreur modification personne", e);
    setState({ editingPersonneError: e.message || "Échec de la modification.", imageProcessing: false });
  }
}

// Recharge les données nécessaires pour que la correction soit
// visible immédiatement, sans recharger toute la page.
export async function rechargerApresCorrectionPersonne() {
  const { data: people } = await sb.from("personnes").select("*");
  state.people = people || [];
  await chargerDramaPersonnes();
  const { data: dramasFraisData } = await sb.from("dramas").select("*").order("created_at", { ascending: true });
  state.entries = enrichirDramasAvecPersonnes(dramasFraisData || []);
  if (isLoggedIn()) await chargerMesVisionnages();
}

// Fusionne la fiche en cours de correction dans la bonne fiche déjà existante :
// ses dramas (et ses likes, collections…) passent sur la bonne fiche, puis le doublon disparaît.
export async function fusionnerPersonneEnDouble() {
  const draft = state.editingPersonneDraft;
  const f = state.editingPersonneFusion;
  if (!draft || !draft.id || !f) return;
  setState({ imageProcessing: true, editingPersonneError: null });
  try {
    const { error } = await sb.rpc("kdrama_fusionner_personnes", { source: draft.id, cible: f.cibleId });
    if (error) throw error;
    await rechargerApresCorrectionPersonne();
    setState({ editingPersonneDraft: null, editingPersonneFusion: null, imageProcessing: false, personModal: { nom: f.nom, role: f.role } });
    showToast("Fiches fusionnées : tout est rattaché à la bonne fiche.");
  } catch (e) {
    console.error("Erreur fusion personne", e);
    setState({ editingPersonneError: "La fusion n'a pas pu se faire. Réessaie dans un instant.", imageProcessing: false });
  }
}

// Ensemble des noms (acteur/actrice) marqués "idole / chanteur·se"
// dans la table "personnes", pour le filtre "K-dramas avec des idols".
function nomsIdoles() {
  return new Set((state.people || []).filter((p) => p.est_idole_ou_chanteur).map((p) => p.nom));
}

// ============== FILTER / SORT ==============
export function getFilteredEntries() {
  let list = isLoggedIn() ? state.mesEntries : state.entries;
  const q = state.query.trim().toLowerCase();
  if (q) {
    list = list.filter((d) => [d.titre, d.titre_kr, d.acteur, d.actrice, d.scenariste, d.realisateur].filter(Boolean).some((f) => String(f).toLowerCase().includes(q)));
  }
  if (state.filterDecade) {
    const decade = Number(state.filterDecade);
    list = list.filter((d) => d.annee && Number(d.annee) >= decade && Number(d.annee) < decade + 10);
  }
  if (state.filterMinNote) {
    const minN = Number(state.filterMinNote);
    list = list.filter((d) => d.note !== null && d.note !== undefined && Number(d.note) >= minN);
  }
  if (state.filterScenariste) {
    list = list.filter((d) => (d.scenariste || "").toLowerCase().includes(state.filterScenariste.toLowerCase()));
  }
  if (state.filterIdoles) {
    const noms = nomsIdoles();
    list = list.filter((d) => [...splitPeople(d.acteur), ...splitPeople(d.actrice)].some((n) => noms.has(n)));
  }
  const byNum = (a, b, key, dir) => {
    const av = a[key] === null || a[key] === undefined || a[key] === "" ? -Infinity : Number(a[key]);
    const bv = b[key] === null || b[key] === undefined || b[key] === "" ? -Infinity : Number(b[key]);
    return dir === "asc" ? av - bv : bv - av;
  };
  const sorted = [...list];
  switch (state.sortBy) {
    case "note-desc": sorted.sort((a, b) => byNum(a, b, "note", "desc")); break;
    case "note-asc": sorted.sort((a, b) => byNum(a, b, "note", "asc")); break;
    case "annee-desc": sorted.sort((a, b) => byNum(a, b, "annee", "desc")); break;
    case "annee-asc": sorted.sort((a, b) => byNum(a, b, "annee", "asc")); break;
    case "az": sorted.sort((a, b) => a.titre.localeCompare(b.titre)); break;
  }
  return sorted;
}

export function getAvailableDecades() {
  const source = isLoggedIn() ? state.mesEntries : state.entries;
  const years = source.map((d) => d.annee).filter(Boolean);
  const decades = new Set(years.map((y) => Math.floor(Number(y) / 10) * 10));
  return Array.from(decades).sort((a, b) => b - a);
}

export function getStats() {
  const source = isLoggedIn() ? state.mesEntries : state.entries;
  const rated = source.filter((d) => d.note !== null && d.note !== undefined && d.note !== "");
  const avg = rated.length ? rated.reduce((s, d) => s + Number(d.note), 0) / rated.length : 0;
  const totalMin = source.reduce((s, d) => s + (Number(d.episodes) || (d.type === "film" ? 1 : 0)) * (Number(d.duree) || 0), 0);
  return { count: source.length, avg, totalMin };
}

// ============== RENDER: LIST VIEW ==============
export function renderListView() {
  const filtered = getFilteredEntries();
  const decades = getAvailableDecades();
  const connecte = isLoggedIn();
  let html = `${!connecte ? `<div class="kt-controls" style="padding:14px 16px 0;">
    <div class="tr-insight" style="margin:0; flex:1;">📖 Tu consultes le catalogue commun en lecture seule (notes = moyenne de la communauté). <button class="text-btn" id="goToAuthFromListBtn" style="display:inline; color:var(--seal); font-weight:700; padding:0;">Connecte-toi</button> pour avoir ta propre liste et tes propres notes.</div>
  </div>` : ""}
  <div class="kt-controls">
    <div class="search-box">
      <span>🔍</span>
      <input id="searchInput" placeholder="Filtrer : titre, acteur…" value="${esc(state.query)}">
      ${state.query ? `<button class="clear-q" id="clearSearch">✕</button>` : ""}
    </div>
    <div class="sort-box">
      <select id="sortSelect">
        <option value="note-desc" ${state.sortBy === "note-desc" ? "selected" : ""}>Meilleure note</option>
        <option value="note-asc" ${state.sortBy === "note-asc" ? "selected" : ""}>Moins bonne note</option>
        <option value="annee-desc" ${state.sortBy === "annee-desc" ? "selected" : ""}>Plus récent</option>
        <option value="annee-asc" ${state.sortBy === "annee-asc" ? "selected" : ""}>Plus ancien</option>
        <option value="az" ${state.sortBy === "az" ? "selected" : ""}>A → Z</option>
      </select>
      <span class="sort-chevron">▾</span>
    </div>
    <button class="icon-btn" id="filterToggleBtn" aria-label="Filtres" style="${state.showFilters || state.filterDecade || state.filterMinNote || state.filterScenariste || state.filterIdoles ? `border-color:var(--seal); color:var(--seal);` : ""}">⚙</button>
    <button class="icon-btn" id="viewModeToggleBtn" aria-label="Changer de vue">${state.viewMode === "liste" ? "▦" : "☰"}</button>
  </div>
  ${state.showFilters ? `
  <div class="filters-panel">
    <div class="filter-row">
      <span class="filter-label">Décennie</span>
      <select id="filterDecadeSelect">
        <option value="">Toutes</option>
        ${decades.map((dec) => `<option value="${dec}" ${state.filterDecade === String(dec) ? "selected" : ""}>${dec}s</option>`).join("")}
      </select>
    </div>
    <div class="filter-row">
      <span class="filter-label">Note min.</span>
      <select id="filterNoteSelect">
        <option value="">Toutes</option>
        ${[9, 8, 7, 6, 5].map((n) => `<option value="${n}" ${state.filterMinNote === String(n) ? "selected" : ""}>${n}+</option>`).join("")}
      </select>
    </div>
    <div class="filter-row">
      <span class="filter-label">Scénariste</span>
      <input id="filterScenaristeInput" placeholder="Nom..." value="${esc(state.filterScenariste)}">
    </div>
    <div class="filter-row">
      <label class="filter-label" style="display:flex; align-items:center; gap:6px;">
        <input type="checkbox" id="filterIdolesCheckbox" ${state.filterIdoles ? "checked" : ""}>
        🎤 Avec idols
      </label>
    </div>
    ${(state.filterDecade || state.filterMinNote || state.filterScenariste || state.filterIdoles) ? `<button class="text-btn" id="clearFiltersBtn">✕ Réinitialiser les filtres</button>` : ""}
    ${connecte ? `<div style="border-top:1px solid var(--line); margin-top:6px; padding-top:10px;">
      <button class="ghost-btn" id="tmdbImportBtn" style="width:100%;" ${state.tmdbImportEnCours ? "disabled" : ""}>
        ${state.tmdbImportEnCours ? `Import en cours… (${state.tmdbImportProgress}/${state.tmdbImportTotal})` : "📥 Importer des k-dramas populaires depuis TMDB"}
      </button>
    </div>` : ""}
  </div>` : ""}
  <div id="listResults">${renderListResults(filtered)}</div>`;
  return html;
}

// Résultats de la liste isolés pour pouvoir être rafraîchis seuls
// (recherche en direct) sans reconstruire les contrôles ni le champ de
// saisie — voir updateSearchResults() dans main.js.
export function renderListResults(filtered) {
  const connecte = isLoggedIn();
  let html = `<main class="kt-list">`;


  if (filtered.length === 0) {
    html += connecte
      ? `<div class="empty-state"><p>Aucun résultat. Essaie un autre mot, ou ajoute ce drama toi-même.</p></div>`
      : `<div class="empty-state"><p>Aucun résultat dans le catalogue.</p></div>`;
    html += `</main>`;
    return html;
  }

  if (state.viewMode === "grille") {
    html += `</main>` + renderGridContent(filtered);
    return html;
  }

  filtered.forEach((d) => {
    // Note affichée : la mienne si connecté (déjà dans d.note via mesEntries),
    // sinon la note de référence moyenne du catalogue commun.
    const noteAffichee = connecte ? d.note : getNoteReference(d.id);
    html += `<article class="drama-card" data-card-id="${esc(d.id)}" data-card-titre="${esc(d.titre)}">
      <div class="card-row">
        ${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" class="poster-thumb" loading="lazy">` : stampHtml(noteAffichee, false)}
        <div class="card-main">
          <h2>${esc(d.titre)}</h2>
          ${connecte && d.chef_doeuvre ? BADGE_CHEF : ""}
          ${infosCarteHtml(d)}
          ${visagesCarteHtml(d) || `<p class="cast" data-stop-propagation="1">${[castingLinksHtml(d.acteur, "acteur"), castingLinksHtml(d.actrice, "actrice")].filter(Boolean).join("  ·  ") || "Casting non renseigné"}</p>`}
          ${connecte ? amiesSurCarteHtml(d) : ""}
        </div>
        ${d.poster_url ? stampHtml(noteAffichee, true) : ""}
        <span class="chevron" aria-hidden="true">›</span>
      </div>
    </article>`;
  });

  html += `</main>`;
  return html;
}

// Progression d'un drama en cours : un fil de soie rose, une perle de jade qui avance d'épisode en épisode,
// et le nœud maedeup rouge au bout (la fin).
function filSoieHtml(ep, total) {
  const x = 4 + Math.round((total ? Math.min(1, ep / total) : 0.5) * 150);
  return `<svg class="fil-soie" width="172" height="18" viewBox="0 0 172 18" aria-hidden="true">
    <line x1="4" y1="9" x2="156" y2="9" stroke="#c9d8ec" stroke-width="1.5" stroke-linecap="round"/>
    <line x1="4" y1="9" x2="${x}" y2="9" stroke="#e07a96" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="${x}" cy="9" r="6" fill="#6fb8b0"/><circle cx="${x - 2}" cy="7" r="1.8" fill="#e6f5f2"/>
    <path d="M156 9 l5 -4 l5 4 l-5 4 z" fill="none" stroke="#c8423a" stroke-width="1.4"/>
    <path d="M161 13 l-1.5 4 M161 13 l1.5 4" stroke="#c8423a" stroke-width="1.2"/>
  </svg>`;
}

// Sous le titre : année, nombre d'épisodes et, pour un drama en cours, une barre de progression.
function infosCarteHtml(d) {
  const envie = (state.aVoir || []).find((a) => memeTitre(a.titre, d.titre));
  const ep = envie && envie.episode_en_cours !== null && envie.episode_en_cours !== undefined ? Number(envie.episode_en_cours) : null;
  const total = Number(envie?.episodes_total || d.episodes) || null;
  const infos = [d.annee, d.episodes ? `${d.episodes} ép.` : null].filter(Boolean).map(esc).join(" · ");
  return `${infos ? `<p class="card-infos">${infos}</p>` : ""}
    ${ep ? `<div class="card-progression" aria-label="Épisode ${ep}${total ? ` sur ${total}` : ""}">
      ${filSoieHtml(ep, total)}
      <span class="card-progression-texte">Ép. ${esc(ep)}${total ? `/${esc(total)}` : ""}</span>
    </div>` : ""}`;
}

export function renderGridContent(filtered) {
  // Les rouleaux du Carnet (même présentation que le carnet d'une amie).
  const connecte = isLoggedIn();
  return `<div class="profil-grille carnet-grille">${filtered.map((d) => afficheMini({ ...d, note: connecte ? d.note : getNoteReference(d.id), chef_doeuvre: connecte && d.chef_doeuvre }, `data-grid-id="${esc(d.id)}"`)).join("")}</div>`;
}

export function renderYearDramaList(year, entries) {
  const list = entries || state.mesEntries;
  const dramasOfYear = list.filter((d) => Number(d.annee) === Number(year));
  if (dramasOfYear.length === 0) return "";
  return `<div class="tr-year-list" id="tr-year-list-${esc(year)}">
    <p class="tr-subhead">Titres de ${year}</p>
    ${dramasOfYear.map((d) => `
      <div class="tr-person-row" data-drama-titre="${esc(d.titre)}">
        ${d.poster_url ? `<img src="${esc(d.poster_url)}" class="tr-person-avatar">` : `<span class="tr-rank motif-flower" style="width:24px;height:24px;">${FLOWER_MOTIF_SVG}</span>`}
        <div class="tr-person-info">
          <p class="tr-person-name">${esc(d.titre)}</p>
          <p class="tr-person-sub" data-stop-propagation="1">${[castingLinksHtml(d.acteur, "acteur"), castingLinksHtml(d.actrice, "actrice")].filter(Boolean).join(" · ")}</p>
        </div>
        <span class="tr-person-score">${fmtNote(d.note)}</span>
      </div>`).join("")}
  </div>`;
}

// Dramas d'une note donnée (barre du graphique), des coups de cœur (≥ 9) ou des déceptions (≤ 4).
export function renderNoteDramaList(filtre, entries) {
  const liste = (entries || state.mesEntries || []).filter((d) => d.note !== null && d.note !== undefined && d.note !== "");
  const n = (d) => Number(d.note);
  const choix = filtre === "cdc" ? liste.filter((d) => n(d) >= 9) : filtre === "dec" ? liste.filter((d) => n(d) <= 4) : liste.filter((d) => Math.round(n(d)) === Number(filtre));
  if (!choix.length) return "";
  const titre = filtre === "cdc" ? "Tes coups de cœur" : filtre === "dec" ? "Tes déceptions" : `Autour de ${filtre}/10`;
  return `<div class="tr-year-list" id="tr-note-list">
    <p class="tr-subhead">${titre}</p>
    ${[...choix].sort((a, b) => n(b) - n(a)).map((d) => `
      <div class="tr-person-row" data-drama-titre="${esc(d.titre)}">
        ${d.poster_url ? `<img src="${esc(d.poster_url)}" class="tr-person-avatar">` : `<span class="tr-rank motif-flower" style="width:24px;height:24px;">${FLOWER_MOTIF_SVG}</span>`}
        <div class="tr-person-info"><p class="tr-person-name">${esc(d.titre)}</p><p class="tr-person-sub">${esc(d.annee || "")}</p></div>
        <span class="tr-person-score">${fmtNote(d.note)}</span>
      </div>`).join("")}
  </div>`;
}

// ============== RENDER: TRENDS VIEW ==============
const TRENDS_SECTIONS = [
  { id: "tr-sec-valeurs-sures", label: "Tes valeurs sûres" },
  { id: "tr-sec-reguliers", label: "Réguliers vs imprévisibles" },
  { id: "tr-sec-extremes", label: "Ton palmarès" },
  { id: "tr-sec-notation", label: "Tes notes" },
  { id: "tr-sec-duos", label: "Tes duos" },
  { id: "tr-sec-annees", label: "Année par année" },
  { id: "tr-plus-loin", label: "Pour aller plus loin" },
];

export function renderTrendsNavDrawer() {
  if (!isLoggedIn()) return "";
  const onMainTrends = state.activeTab === "tendances";
  const onProfilTrends = state.activeTab === "profil" && state.profilPublicData && state.profilPublicData.profilSubTab === "tendances";
  if (!onMainTrends && !onProfilTrends) return "";
  const trends = onMainTrends ? computeTrends(state.mesEntries) : state.profilPublicData.trendsDuProfil;
  if (!trends || !trends.records) return "";
  const topRecurring = trends.recurringCollabs[0] || null;
  const sectionsPresentes = TRENDS_SECTIONS.filter((s) => {
    if (s.id === "tr-sec-duos") return trends.actingDuos.length > 0 || !!topRecurring;
    return true;
  });
  return `
    <button class="trends-nav-tab" id="trendsNavTabBtn" aria-label="Ouvrir le sommaire des tendances">
      <span class="motif-flower" style="width:16px;height:16px;display:block;">${FLOWER_MOTIF_SVG}</span>
      <span>›</span>
    </button>
    ${state.trendsNavOpen ? `
    <div class="trends-nav-overlay" id="trendsNavOverlay">
      <nav class="trends-nav-drawer" id="trendsNavDrawer">
        <p class="trends-nav-title">Aller à…</p>
        ${sectionsPresentes.map((s) => `<button class="trends-nav-link" data-trends-nav-target="${s.id}">${esc(s.label)}</button>`).join("")}
      </nav>
    </div>` : ""}
  `;
}

// Écouteurs de Mon carnet : en cours, tri et démarrage dans « À voir », sections de tendances.
export function attachCarnetListeners() {
  const sur = (sel, fn) => document.querySelectorAll(sel).forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); fn(b); }));
  sur("[data-commencer-id]", (b) => commencerDrama(b.dataset.commencerId));
  sur("[data-reguliers-tout]", () => setState({ reguliersTout: !state.reguliersTout }));
  sur("[data-aller-section]", (b) => allerASection(b.dataset.allerSection));
  sur("[data-partager-portrait]", () => partagerPortrait());
  sur("[data-episode-suivant]", (b) => episodeSuivant(b.dataset.episodeSuivant));
  sur("[data-pas-ce-drama]", (b) => {
    const a = (state.aVoir || []).find((x) => String(x.id) === String(b.dataset.pasCeDrama));
    if (a) ouvrirAjoutRapide({ mode: "remplacer", remplace: a.id, episode: a.episode_en_cours || 1 });
  });
  sur("[data-terminer-id]", (b) => terminerDrama(b.dataset.terminerId));
  sur("[data-en-cours-total]", (b) => definirTotalEpisodes(b.dataset.enCoursTotal));
  sur("[data-avoir-tri]", (b) => setState({ aVoirTri: b.dataset.avoirTri }));
  // Fiche drama : agir sans quitter la fiche
  sur("[data-fiche-avoir]", (b) => ajouterAVoirDepuisCatalogue(b.dataset.ficheAvoir));
  sur("[data-fiche-commencer]", (b) => commencerDepuisCatalogue(b.dataset.ficheCommencer));
  sur("[data-fusion-drama]", (b) => ouvrirFusionDrama(b.dataset.fusionDrama));
  sur("[data-form-type]", (b) => { state.tmdbSearchResults = []; updateDraft({ type: b.dataset.formType, ...(b.dataset.formType === "film" && state.draft.mode === "regarde" ? { mode: "vu" } : {}) }); });
  sur("[data-affiche-pleine]", () => setState({ affichePleine: !state.affichePleine }));
  sur("[data-synopsis-toggle]", (b) => setState({ synopsisOuvert: state.synopsisOuvert === b.dataset.synopsisToggle ? null : b.dataset.synopsisToggle }));
  sur("[data-aller-fiche-amies]", () => document.querySelector("#dramaModalSheet .fiche-amies")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  sur("[data-fiche-revoir]", (b) => { b.disabled = true; regarderAEpisode(b.dataset.ficheRevoir, 1); });
  // État vide de la liste à voir : ajout d'un drama suggéré d'un geste
  sur("[data-avoir-start]", (b) => ajouterAVoirDepuisCatalogue(b.dataset.avoirStart));
  // Commentaire sur une série terminée (dans mon carnet)
  sur("[data-commenter-serie]", (b) => ouvrirCommentairesEntry("visionnage", b.dataset.commenterSerie, b.dataset.titre, b.dataset.ownerId));
  // Conversation partagée d'un drama (fiche, carnet, avatars des amies)
  document.querySelectorAll("[data-conversation-drama]").forEach((b) => {
    if (b.dataset.lie) return; b.dataset.lie = "1";
    b.addEventListener("click", (e) => { e.stopPropagation(); ouvrirCommentairesEntry("drama", b.dataset.conversationDrama, b.dataset.titre, null); });
  });
  sur("[data-fiche-vu]", (b) => setState({ dramaModal: null, modalStack: [], rechercheGlobale: null, personModal: null, ajoutRapide: { q: "", choisi: b.dataset.ficheVu, note: 8, chef: false } }));
  sur("[data-fiche-noter]", (b) => {
    const e = (state.mesEntries || []).find((x) => x.id === b.dataset.ficheNoter);
    if (!e) return;
    state.dramaModal = null; state.modalStack = [];
    openEdit(e, { avis: true });
  });
  document.querySelectorAll("details.tr-repli, details.tr-plus-loin, details.tr-classement").forEach((det) => det.addEventListener("toggle", () => {
    const ouvertes = new Set(state.tendancesOuvertes || []);
    det.open ? ouvertes.add(det.id) : ouvertes.delete(det.id);
    state.tendancesOuvertes = [...ouvertes];
  }));
}

export function attachTrendsNavDrawerListeners() {
  const tabBtn = document.getElementById("trendsNavTabBtn");
  if (tabBtn) tabBtn.addEventListener("click", () => setState({ trendsNavOpen: true }));

  const overlay = document.getElementById("trendsNavOverlay");
  if (overlay) overlay.addEventListener("click", (e) => { if (e.target === overlay) setState({ trendsNavOpen: false }); });

  document.querySelectorAll("[data-trends-nav-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.trendsNavTarget;
      // Section repliée : on l'ouvre avant d'y aller.
      if (!(state.tendancesOuvertes || []).includes(targetId)) state.tendancesOuvertes = [...(state.tendancesOuvertes || []), targetId];
      setState({ trendsNavOpen: false });
      requestAnimationFrame(() => {
        const el = document.getElementById(targetId);
        const header = document.querySelector(".app-header");
        if (!el) return;
        const headerH = header ? header.getBoundingClientRect().height : 0;
        const targetY = el.getBoundingClientRect().top + window.scrollY - headerH - 10;
        window.scrollTo({ top: Math.max(0, targetY), behavior: "smooth" });
      });
    });
  });
}

// Dans le carnet des films, les textes parlent de films (seulement le texte visible, pas les attributs).
export function enFilms(html) {
  if (state.carnetType !== "film") return html;
  return html.replace(/>([^<]+)</g, (m, t) => ">" + t.replace(/\bdramas\b/g, "films").replace(/\bDramas\b/g, "Films").replace(/\bdrama\b/g, "film").replace(/\bDrama\b/g, "Film").replace(/\bk-films\b/g, "films coréens") + "<");
}

export function renderTrendsView() { return enFilms(renderTrendsViewBrut()); }
function renderTrendsViewBrut() {
  if (!isLoggedIn()) {
    return `<div class="trends-wrap"><div class="empty-state scene-lanterne">
      <p>Connecte-toi pour voir tes tendances personnelles : tes records, tes valeurs sûres, tes habitudes de visionnage.</p>
      <button class="primary-btn" id="goToAuthFromTrendsBtn" style="margin-top:6px;">Se connecter / S'inscrire</button>
    </div></div>`;
  }
  const trends = computeTrends(state.mesEntries);
  if (!trends || !trends.records) {
    return `<div class="trends-wrap"><div class="empty-state scene-lanterne"><p>Note au moins un drama pour voir apparaître tes tendances.</p><button class="primary-btn" data-tab="liste">Noter un drama</button></div></div>`;
  }
  // Page « Mon carnet › Tendances » (refonte du 10/12/2026) : l'essentiel est visible d'emblée,
  // dans cet ordre — portrait, valeurs sûres, récaps, superlatifs, notes, duos, années —
  // puis « Pour aller plus loin » replié. Saisons, résumé, habitudes, formats et rendement ne sont plus affichés ici.
  const boite = document.createElement("div");
  boite.innerHTML = renderTrendsSections(trends, state.mesEntries);
  const phrase = [...boite.querySelectorAll(".tr-hc-detail")].map((p) => p.textContent.trim()).find((t) => t.startsWith("En quelques mots")) || "";
  const prendre = (id, titre) => {
    const sec = boite.querySelector(`#${id}`);
    if (!sec) return "";
    const h = sec.querySelector(":scope > h2.tr-title");
    if (h && titre) h.textContent = titre;
    return sec.outerHTML;
  };
  // Superlatifs : chaque carte reçoit l'affiche du drama.
  boite.querySelectorAll("#tr-sec-extremes .tr-record").forEach((c) => {
    const e = (state.mesEntries || []).find((x) => x.titre === c.dataset.dramaTitre);
    if (e?.poster_url) c.insertAdjacentHTML("afterbegin", `<img class="tr-rk-affiche" src="${esc(e.poster_url)}" alt="" loading="lazy">`);
    else c.insertAdjacentHTML("afterbegin", `<span class="tr-rk-affiche vide" aria-hidden="true"></span>`);
  });
  // Duos : une vignette du drama à côté de chaque duo.
  boite.querySelectorAll("#tr-sec-duos .tr-person-row").forEach((r) => {
    const titre = r.querySelector("[data-drama-titre]")?.dataset.dramaTitre;
    const e = titre && (state.mesEntries || []).find((x) => x.titre === titre);
    const score = r.querySelector(".tr-person-score");
    if (titre && score) score.insertAdjacentHTML("beforebegin", e?.poster_url
      ? `<img class="tr-duo-affiche" src="${esc(e.poster_url)}" alt="${esc(titre)}" data-drama-titre="${esc(titre)}" loading="lazy">`
      : `<span class="tr-duo-affiche vide" data-drama-titre="${esc(titre)}" aria-hidden="true"></span>`);
  });
  // Réguliers vs imprévisibles : trois personnes de chaque côté, le reste sur demande.
  const reg = boite.querySelector("#tr-sec-reguliers");
  if (reg && !state.reguliersTout) {
    let caches = 0, rang = 0;
    [...reg.children].forEach((el) => {
      if (el.classList.contains("tr-subhead")) { rang = 0; return; }
      if (el.classList.contains("tr-person-row")) { rang += 1; if (rang > 3) { el.remove(); caches += 1; } }
    });
    if (caches) reg.insertAdjacentHTML("beforeend", `<button type="button" class="tr-voir-plus" data-reguliers-tout>Voir plus (${caches})</button>`);
  } else if (reg) reg.insertAdjacentHTML("beforeend", `<button type="button" class="tr-voir-plus" data-reguliers-tout>Voir moins</button>`);
  // Tes notes : la comparaison avec tes amies.
  const ecart = ecartAvecAmies(state.mesEntries);
  const insight = boite.querySelector("#tr-sec-notation .tr-insight");
  if (ecart && insight) {
    const d = Math.round(Math.abs(ecart.ecart) * 10) / 10;
    const phraseAmies = d < 0.2 ? "tu notes comme tes amies"
      : `tu notes en moyenne ${fmtNote(d)} point${d >= 2 ? "s" : ""} plus ${ecart.ecart > 0 ? "haut" : "bas"} que tes amies`;
    insight.insertAdjacentHTML("afterend", `<button type="button" class="tr-amies-ecart" data-aller-section="tp-face">
      <span>Sur ${ecart.nb} note${ecart.nb > 1 ? "s" : ""} en commun, <b>${phraseAmies}</b>.</span><span aria-hidden="true">›</span></button>`);
  }
  // Duos : le tandem qui s'est reformé passe en tête, en doré.
  const collab = boite.querySelector("#tr-sec-collab-repetee .tr-highlight");
  const duos = boite.querySelector("#tr-sec-duos");
  if (collab) {
    collab.classList.add("tr-fidele");
    collab.insertAdjacentHTML("afterbegin", `<p class="tr-fidele-titre">Le tandem fidèle</p>`);
    if (duos) duos.querySelector(":scope > h2.tr-title")?.insertAdjacentElement("afterend", collab);
  }
  const duosHtml = duos ? prendre("tr-sec-duos", "Tes duos")
    : collab ? `<section class="tr-section" id="tr-sec-duos"><h2 class="tr-title">Tes duos</h2>${collab.outerHTML}</section>` : "";
  // Portrait : tes visages + la phrase qui te résume.
  const visages = visagesPreferesHtml(trends, findPersonPhoto);
  const portrait = (visages || phrase) ? `<section class="tr-section tr-portrait" id="tr-portrait">
      <h2 class="tr-title">Ton portrait</h2>
      ${visages ? visages.replace(/^\s*<section class="tr-section tr-visages">\s*<p class="profil-mini-titre">Tes visages<\/p>/, '<div class="tr-visages">').replace(/<\/section>\s*$/, "</div>") : ""}
      ${phrase ? `<p class="tr-portrait-phrase">${phraseAvecLiens(phrase.replace(/^En quelques mots : /, "").replace(/^./, (c) => c.toUpperCase()), trends.tasteProfile)}</p>` : ""}
      <button type="button" class="ghost-btn tr-partager-portrait" data-partager-portrait>Partager mon carnet en image</button>
    </section>` : "";
  // Les blocs « en petit titre » prennent le même grand titre que les autres sections.
  const grandTitre = (html) => html.replace(/<p class="profil-mini-titre">([^<]*)<\/p>/, '<h2 class="tr-title">$1</h2>');
  const faceAmie = isLoggedIn() ? grandTitre(faceAmieHtml(state.mesEntries)) : "";
  const plusLoin = isLoggedIn() ? grandTitre(evolutionHtml(state.mesEntries)) + grandTitre(humeursTendancesHtml(state.mesEntries)) : "";
  const recaps = isLoggedIn() && state.carnetType !== "film" ? `${banniereBilanHtml()}${boutonRecapHtml()}` : "";
  return `<div class="trends-wrap trends-refonte">
    ${recaps.trim() ? `<div class="tr-recaps" id="tr-recaps">${recaps}</div>` : ""}
    ${portrait}
    ${valeursSuresHtml(boite)}
    ${prendre("tr-sec-notation", "Tes notes")}
    ${prendre("tr-sec-extremes", "Ton palmarès")}
    ${duosHtml}
    ${prendre("tr-sec-reguliers")}
    ${faceAmie}
    ${prendre("tr-sec-annees", "Année par année")}
    ${plusLoin.trim() ? `<details class="tr-plus-loin" id="tr-plus-loin" ${(state.tendancesOuvertes || []).includes("tr-plus-loin") ? "open" : ""}>
      <summary>Pour aller plus loin</summary><div class="tr-plus-loin-corps">${plusLoin}</div></details>` : ""}
  </div>`;
}

// Saute à une section des tendances, sous l'en-tête (qui se replie en défilant : on corrige après coup).
export function allerASection(id) {
  const cible = document.getElementById(id);
  if (!cible) return;
  if (cible.tagName === "DETAILS") cible.open = true;
  const viser = () => {
    const h = document.querySelector(".app-header")?.getBoundingClientRect().height || 0;
    window.scrollTo({ top: Math.max(0, cible.getBoundingClientRect().top + window.scrollY - h - 10), behavior: "instant" });
  };
  viser(); requestAnimationFrame(() => requestAnimationFrame(viser));
}

// Carte « Mon portrait k-drama » à partager : visages, phrase et trois valeurs sûres.
async function partagerPortrait() {
  const vus = state.mesEntries || [];
  if (!vus.length) return;
  // Valeurs sûres : reprises du podium affiché (nom, nombre de titres, note).
  const podium = [...document.querySelectorAll("#tr-sec-valeurs-sures .tr-podium-place:not(.vide)")]
    .map((p) => ({ nom: p.querySelector("b")?.textContent || "", sous: p.querySelector("small")?.textContent || "", note: p.querySelector(".tr-podium-socle")?.textContent || "", rang: Number((p.className.match(/rang-(\d)/) || [])[1] || 9) }))
    .sort((a, b) => a.rang - b.rang).slice(0, 3);
  const notees = vus.filter((e) => e.note !== null && e.note !== undefined && e.note !== "" && Number(e.note) > 0);
  const moyenne = notees.length ? notees.reduce((t, e) => t + Number(e.note), 0) / notees.length : null;
  const heures = Math.round(vus.reduce((t, d) => t + (Number(d.episodes) || 0) * (Number(d.duree) || 0), 0) / 60);
  const affiche = (e) => e.poster_url || (state.entries || []).find((d) => d.id === e.id)?.poster_url || null;
  const top = notees.slice().sort((a, b) => (b.chef_doeuvre ? 1 : 0) - (a.chef_doeuvre ? 1 : 0) || Number(b.note) - Number(a.note) || String(b.date_visionnage || "").localeCompare(String(a.date_visionnage || ""))).slice(0, 3);
  const charger = (src) => new Promise((ok) => {
    if (!src) return ok(null);
    const i = new Image(); i.crossOrigin = "anonymous";
    i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src;
  });
  const MOIS = ["JANV.", "FÉVR.", "MARS", "AVRIL", "MAI", "JUIN", "JUIL.", "AOÛT", "SEPT.", "OCT.", "NOV.", "DÉC."];
  try {
    await (document.fonts?.ready || Promise.resolve());
    const images = await Promise.all(top.map((e) => charger(affiche(e))));
    const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d");
    const ENCRE = "#1f2d4a", DOUX = "#6a7a96", BLEU = "#3f5f96", ROSE = "#e07a96", TRAIT = "#c4d8ef";
    const M = 80;
    const rr = (X, Y, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); };
    const sceau = (cx, cy, r, texte) => {
      x.beginPath(); x.arc(cx, cy, r + 7, 0, Math.PI * 2); x.fillStyle = "#fff"; x.fill();
      x.lineWidth = 3; x.strokeStyle = ROSE; x.beginPath(); x.arc(cx, cy, r + 4, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.arc(cx, cy, r - 3, 0, Math.PI * 2); x.stroke();
      x.fillStyle = ROSE; x.font = `${texte.length > 3 ? 15 : 18}px 'Press Start 2P', monospace`; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillText(texte, cx, cy + 1); x.textBaseline = "alphabetic";
    };
    const coupe = (t, w) => { if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(t + "…").width > w) t = t.slice(0, -1); return t + "…"; };
    const etiquette = (t, X, Y) => { x.textAlign = "left"; x.fillStyle = BLEU; x.font = "700 24px Inter, sans-serif"; if ("letterSpacing" in x) x.letterSpacing = "4px"; x.fillText(t, X, Y); if ("letterSpacing" in x) x.letterSpacing = "0px"; };

    // Fond : papier clair, bandeau bleu pâle en haut.
    x.fillStyle = "#f7fafd"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#dceaf8"; x.fillRect(0, 0, W, 300);
    x.fillStyle = TRAIT; x.fillRect(0, 300, W, 3);

    // En-tête
    x.textAlign = "left"; x.fillStyle = BLEU; x.font = "20px 'Press Start 2P', monospace"; x.fillText("KDRAMATIC", M, 90);
    const d = new Date(); x.textAlign = "right"; x.font = "700 24px Inter, sans-serif"; if ("letterSpacing" in x) x.letterSpacing = "3px"; x.fillText(`${MOIS[d.getMonth()]} ${d.getFullYear()}`, W - M, 90); if ("letterSpacing" in x) x.letterSpacing = "0px";
    x.textAlign = "left"; x.fillStyle = ENCRE; x.font = "800 88px Inter, sans-serif"; x.fillText(coupe(state.profil?.pseudo || "Mon carnet", W - 2 * M), M, 200);
    x.fillStyle = DOUX; x.font = "500 32px Inter, sans-serif"; x.fillText("Mon carnet k-drama", M, 250);

    // Chiffres
    const stats = [[String(vus.length), "dramas vus"], [moyenne !== null ? fmtNote(Math.round(moyenne * 10) / 10) : "—", "de moyenne"], [String(heures), "heures"]];
    const col = (W - 2 * M) / 3;
    stats.forEach(([v, l], i) => {
      const X = M + i * col;
      if (i) { x.fillStyle = TRAIT; x.fillRect(X, 345, 2, 110); }
      const pad = i ? 36 : 0;
      x.textAlign = "left"; x.fillStyle = i === 0 ? ROSE : ENCRE; x.font = "46px 'Press Start 2P', monospace"; x.fillText(v, X + pad, 410);
      x.fillStyle = DOUX; x.font = "500 26px Inter, sans-serif"; x.fillText(l, X + pad, 452);
    });

    // Top 3
    let y = 540;
    if (top.length) {
      etiquette("MON TOP 3", M, y);
      const gap = 30, pw = (W - 2 * M - 2 * gap) / 3, ph = 320;
      top.forEach((e, i) => {
        const X = M + i * (pw + gap), Y = y + 34;
        x.save(); x.shadowColor = "rgba(30,50,90,.28)"; x.shadowBlur = 24; x.shadowOffsetY = 10; rr(X, Y, pw, ph, 18); x.fillStyle = "#dceaf8"; x.fill(); x.restore();
        x.save(); rr(X, Y, pw, ph, 18); x.clip();
        const im = images[i];
        if (im) { const s = Math.max(pw / im.width, ph / im.height); x.drawImage(im, X + (pw - im.width * s) / 2, Y + (ph - im.height * s) / 2, im.width * s, im.height * s); }
        else { const g = x.createLinearGradient(X, Y, X, Y + ph); g.addColorStop(0, "#dceaf8"); g.addColorStop(1, "#9fbde6"); x.fillStyle = g; x.fillRect(X, Y, pw, ph); }
        x.restore();
        x.fillStyle = "rgba(255,255,255,.94)"; rr(X + 14, Y + 14, 54, 44, 12); x.fill();
        x.fillStyle = BLEU; x.font = "20px 'Press Start 2P', monospace"; x.textAlign = "center"; x.fillText(String(i + 1), X + 41, Y + 46);
        sceau(X + pw - 42, Y + ph - 42, 30, e.chef_doeuvre ? "★" : fmtNote(Number(e.note)));
        x.textAlign = "left"; x.fillStyle = ENCRE; x.font = "700 28px Inter, sans-serif"; x.fillText(coupe(e.titre, pw), X, Y + ph + 44);
        x.fillStyle = DOUX; x.font = "500 22px Inter, sans-serif"; x.fillText(String(e.annee || ""), X, Y + ph + 76);
      });
      y += 34 + ph + 150;
    }

    // Valeurs sûres
    if (podium.length) {
      etiquette("MES VALEURS SÛRES", M, y);
      podium.forEach((p, i) => {
        const Y = y + 26 + i * 56;
        if (i) { x.fillStyle = TRAIT; x.fillRect(M, Y, W - 2 * M, 2); }
        x.textAlign = "left"; x.fillStyle = ENCRE; x.font = "700 30px Inter, sans-serif"; x.fillText(p.nom, M, Y + 42);
        const wn = x.measureText(p.nom).width;
        x.fillStyle = DOUX; x.font = "500 24px Inter, sans-serif"; x.fillText(coupe(p.sous, W - 2 * M - wn - 160), M + wn + 18, Y + 42);
        x.textAlign = "right"; x.fillStyle = ROSE; x.font = "24px 'Press Start 2P', monospace"; x.fillText(p.note, W - M, Y + 44);
      });
    }

    // Pied
    x.fillStyle = TRAIT; x.fillRect(M, H - 96, W - 2 * M, 2);
    x.textAlign = "left"; x.fillStyle = DOUX; x.font = "500 24px Inter, sans-serif"; x.fillText("KDRAMAtic · mon carnet de k-dramas", M, H - 50);

    let blob = null;
    try { blob = await new Promise((ok) => cv.toBlob(ok, "image/png")); } catch (e) { blob = null; }
    if (!blob) { showToast("Impossible de créer l'image."); return; }
    const f = new File([blob], "mon-portrait-kdrama.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: "Mon carnet k-drama" });
    else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); showToast("Image enregistrée 📥"); }
  } catch (e) { if (e && e.name !== "AbortError") showToast("Impossible de créer l'image."); }
}

// Les noms cités dans la phrase du portrait ouvrent la fiche de la personne.
function phraseAvecLiens(texte, gout) {
  let html = esc(texte);
  [[gout?.topActor, "acteur"], [gout?.topActress, "actrice"], [gout?.topScenariste, "scenariste"]].forEach(([p, role]) => {
    if (!p?.name) return;
    const nom = esc(p.name);
    const i = html.indexOf(nom);
    if (i >= 0) html = html.slice(0, i) + `<button type="button" class="tr-lien-personne" data-person-name="${nom}" data-person-role="${role}">${nom}</button>` + html.slice(i + nom.length);
  });
  return html;
}

// Valeurs sûres en vedette : podium des trois premiers, classement complet à la demande.
function valeursSuresHtml(boite) {
  const sec = boite.querySelector("#tr-sec-valeurs-sures");
  if (!sec) return "";
  const lignes = [...sec.querySelectorAll(".tr-person-row")];
  const toggle = sec.querySelector(".tr-role-toggle")?.outerHTML || "";
  if (!lignes.length) return `<section class="tr-section tr-vedette" id="tr-sec-valeurs-sures"><h2 class="tr-title">Tes valeurs sûres</h2>${toggle}<p class="tr-note">Pas encore 2 titres en commun pour cette catégorie.</p></section>`;
  const marche = (row, rang) => {
    if (!row) return `<div class="tr-podium-place vide"></div>`;
    const img = row.querySelector("img.tr-person-avatar");
    const nom = row.querySelector(".tr-person-name")?.textContent || "";
    const titres = row.querySelector(".tr-person-sub")?.textContent || "";
    const note = row.querySelector(".tr-person-score")?.textContent || "";
    const initiales = nom.split(/\s+/).map((m) => m[0] || "").join("").slice(0, 2);
    return `<button type="button" class="tr-podium-place rang-${rang}" data-person-name="${esc(row.dataset.personName)}" data-person-role="${esc(row.dataset.personRole)}">
      ${img ? `<img class="tr-podium-photo" src="${esc(img.getAttribute("src"))}" alt="">` : `<span class="tr-podium-photo">${esc(initiales)}</span>`}
      <b>${esc(nom)}</b><small>${esc(titres)}</small><span class="tr-podium-socle">${esc(note)}</span></button>`;
  };
  const reste = lignes.length > 3;
  return `<section class="tr-section tr-vedette" id="tr-sec-valeurs-sures">
    <h2 class="tr-title">Tes valeurs sûres</h2>
    ${toggle}
    <div class="tr-podium">${marche(lignes[1], 2)}${marche(lignes[0], 1)}${marche(lignes[2], 3)}</div>
    <p class="tr-note">Les personnes dont tu suis les dramas les yeux fermés : leur note moyenne, sur au moins 2 titres.</p>
    ${reste ? `<details class="tr-classement" id="tr-classement" ${(state.tendancesOuvertes || []).includes("tr-classement") ? "open" : ""}><summary>Voir le classement complet (${lignes.length})</summary>
      ${lignes.map((r, i) => { const c = r.cloneNode(true); const rk = c.querySelector(".tr-rank"); if (!rk && !c.querySelector("img")) c.insertAdjacentHTML("afterbegin", `<span class="tr-rank">${i + 1}</span>`); return c.outerHTML; }).join("")}</details>` : ""}
  </section>`;
}

function resumeTendancesHtml(phrase) {
  const entrees = state.mesEntries || [];
  const mois = new Date().toISOString().slice(0, 7);
  const ceMois = entrees.filter((e) => String(e.date_visionnage || "").startsWith(mois));
  const notesMois = ceMois.map((e) => Number(e.note)).filter((n) => !Number.isNaN(n) && n !== 0);
  const cle = (e) => e.date_visionnage || "";
  const coup = entrees.filter((e) => e.chef_doeuvre || Number(e.note) >= 9).sort((a, b) => cle(b).localeCompare(cle(a)))[0];
  return `<section class="tr-section tr-resume">
    <p class="profil-mini-titre">Ton résumé</p>
    <p class="tr-resume-ligne">✨ ${phrase ? esc(phrase) : "Note encore quelques dramas pour voir se dessiner ton profil de goûts."}</p>
    <p class="tr-resume-ligne">📅 Ce mois-ci : <b>${ceMois.length} drama${ceMois.length > 1 ? "s" : ""}</b>${notesMois.length ? `, ${fmtNote(notesMois.reduce((s, n) => s + n, 0) / notesMois.length)}/10 en moyenne` : ""}.</p>
    ${coup ? `<p class="tr-resume-ligne" data-drama-titre="${esc(coup.titre)}" style="cursor:pointer;">💘 Dernier coup de cœur : <b>${esc(coup.titre)}</b>${coup.chef_doeuvre ? " " + EVENTAIL_MINI : ` (${fmtNote(coup.note)}/10)`}</p>` : ""}
  </section>`;
}

// Corps commun des sections de tendances, factorisé pour être utilisé à
// la fois par l'onglet principal "Tendances" (tes propres données,
// state.mesEntries) et par le sous-onglet "Tendances" d'une fiche
// profil (les données du profil consulté, qu'il s'agisse du tien ou de
// celui de quelqu'un d'autre) — voir renderProfilPublicView(). `entries`
// doit correspondre exactement aux entrées ayant servi à calculer
// `trends` via computeTrends(), pour que "Année par année" pointe vers
// les bons titres.
export function renderTrendsSections(trends, entries, profilId) {
  const { records, distribution, coupsDeCoeur, deceptions, avgNote, peopleProfiles, allCollabs, recurringCollabs, yearStats, mostGenerousYear, mostSevereYear, efficiency, formats, totalPeople, actingDuos, tasteProfile, viewingStats } = trends;

  const ranked = peopleProfiles.filter((p) => p.role === state.trendsRole && p.count >= 2 && p.avg_note !== null).sort((a, b) => b.avg_note - a.avg_note).slice(0, 8);
  const topRecurring = recurringCollabs[0] || null;
  const distMax = Math.max(1, ...Object.values(distribution));
  const varianced = peopleProfiles.filter((p) => p.variance !== null);
  const sortedByVar = [...varianced].sort((a, b) => a.variance - b.variance);
  const mostConsistent = sortedByVar.slice(0, 5);
  const mostVariable = sortedByVar.slice(-5).reverse();

  const personRow = (p, tag) => {
    const photo = findPersonPhoto(p.name, p.role);
    // Médaillon : la photo, ou la branche de prunier.
    const avatarHtml = photo ? `<img src="${esc(photo)}" class="tr-person-avatar tr-medaillon" alt="">` : `<span class="tr-person-avatar tr-medaillon">${PRUNIER_SVG}</span>`;
    const scoreVal = tag ? p.variance.toFixed(1) : fmtNote(p.avg_note);
    const scoreColor = tag === "steady" ? "var(--celadon)" : tag === "variable" ? "var(--seal)" : "";
    return `<div class="tr-person-row" data-person-name="${esc(p.name)}" data-person-role="${esc(p.role)}">
      ${avatarHtml}
      <div class="tr-person-info">
        <p class="tr-person-name">${esc(nomAffiche(p.name))} ${tag ? `<span class="tr-role-tag">(${roleLabel(p.role)})</span>` : ""}</p>
        <p class="tr-person-sub">${esc(p.titles.map((t) => (tag ? fmtNote(t.note) : t.titre)).join(tag ? " · " : ", "))}</p>
      </div>
      <span class="tr-person-score" style="${scoreColor ? `color:${scoreColor}` : ""}">${scoreVal}</span>
    </div>`;
  };

 // Build a one-line personal taste sentence from available signals.
const tasteParts = [];
// Sur son propre carnet : « tu adores… » ; sur le profil d'une amie : « adore… ».
const autrui = profilId && profilId !== currentUserId();
const v = (toi, elle) => (autrui ? elle : toi);

if (tasteProfile.topActor && tasteProfile.topActor.count >= 3) {
  tasteParts.push(`${v("tu adores", "adore")} ${tasteProfile.topActor.name}`);
}
if (tasteProfile.topActress && tasteProfile.topActress.count >= 3) {
  tasteParts.push(`${v("tu suis", "suit")} ${tasteProfile.topActress.name} partout`);
}
if (tasteProfile.topScenariste) {
  tasteParts.push(`${v("tu aimes", "aime")} la plume de ${tasteProfile.topScenariste.name} (${fmtNote(tasteProfile.topScenariste.avg_note)}/10 en moyenne)`);
}
if (tasteProfile.formatLean) {
  if (state.carnetType !== "film") tasteParts.push(`${v("tu préfères", "préfère")} les formats ${tasteProfile.formatLean}`);
}

const tasteSentence = tasteParts.length ? `En quelques mots : ${tasteParts.join(", ")}.` : null;

  let html = `
    ${tasteSentence ? `
    <section class="tr-section">
      <div class="tr-highlight" style="background: linear-gradient(135deg, var(--paper-sunken), var(--seal-soft));">
        <p class="tr-hc-detail" style="font-size:13px;">${tasteSentence}</p>
      </div>
    </section>` : ""}
    <section class="tr-section" id="tr-sec-extremes">
      <h2 class="tr-title">Les extrêmes</h2>
      <div class="tr-records-grid">
        <div class="tr-record" data-drama-titre="${esc(records.best?.titre)}"><p class="tr-rk-label">Mieux noté</p><p class="tr-rk-title">${esc(records.best?.titre)}</p><p class="tr-rk-meta">${fmtNote(records.best?.note)}/10</p></div>
        <div class="tr-record" data-drama-titre="${esc(records.worst?.titre)}"><p class="tr-rk-label">Moins bien noté</p><p class="tr-rk-title">${esc(records.worst?.titre)}</p><p class="tr-rk-meta">${fmtNote(records.worst?.note)}/10</p></div>
        <div class="tr-record" data-drama-titre="${esc(records.oldest?.titre)}"><p class="tr-rk-label">Le plus ancien</p><p class="tr-rk-title">${esc(records.oldest?.titre)}</p><p class="tr-rk-meta">${esc(records.oldest?.annee)}</p></div>
        <div class="tr-record" data-drama-titre="${esc(records.newest?.titre)}"><p class="tr-rk-label">Le plus récent</p><p class="tr-rk-title">${esc(records.newest?.titre)}</p><p class="tr-rk-meta">${esc(records.newest?.annee)}</p></div>
        ${records.longest ? `<div class="tr-record" data-drama-titre="${esc(records.longest.titre)}"><p class="tr-rk-label">Le plus long</p><p class="tr-rk-title">${esc(records.longest.titre)}</p><p class="tr-rk-meta">${esc(records.longest.episodes)} ép.</p></div>` : ""}
        ${records.shortest ? `<div class="tr-record" data-drama-titre="${esc(records.shortest.titre)}"><p class="tr-rk-label">Le plus court</p><p class="tr-rk-title">${esc(records.shortest.titre)}</p><p class="tr-rk-meta">${esc(records.shortest.episodes)} ép.</p></div>` : ""}
      </div>
    </section>

    <section class="tr-section" id="tr-sec-notation">
      <h2 class="tr-title">La notation</h2>
      <div class="tr-card"><div class="tr-dist-chart">
        ${Object.keys(distribution).map((n) => {
          const count = distribution[n];
          const h = count ? Math.max(8, (count / distMax) * 100) : 4;
          const choisie = String(state.selectedNoteFiltre) === String(n);
          return `<div class="tr-dist-col ${count ? "cliquable" : ""} ${choisie ? "selected" : ""}" ${count ? `data-note-filtre="${n}" role="button" tabindex="0" aria-label="Voir les dramas notés ${n}"` : ""}><span class="tr-dist-num">${count || ""}</span><div class="tr-dist-bar ${Number(n) >= 9 ? "warm" : ""} ${count ? "" : "vide"}" style="height:${h}px"></div><span class="tr-dist-lbl">${n}</span></div>`;
        }).join("")}
      </div></div>
      <div class="tr-insight">${coupsDeCoeur ? `<button type="button" class="tr-lien-filtre ${state.selectedNoteFiltre === "cdc" ? "on" : ""}" data-note-filtre="cdc">${coupsDeCoeur} coups de cœur</button>` : "<b>0 coup de cœur</b>"} (note ≥ 9) contre ${deceptions ? `<button type="button" class="tr-lien-filtre ${state.selectedNoteFiltre === "dec" ? "on" : ""}" data-note-filtre="dec">${deceptions} déception${deceptions > 1 ? "s" : ""}</button>` : "<b>0 déception</b>"} (note ≤ 4). Note moyenne : <b>${fmtNote(avgNote)}/10</b>.</div>
      ${state.selectedNoteFiltre !== null && state.selectedNoteFiltre !== undefined ? renderNoteDramaList(state.selectedNoteFiltre, entries) : ""}
    </section>

    <section class="tr-section" id="tr-sec-valeurs-sures">
      <h2 class="tr-title">Les valeurs sûres</h2>
      <p class="tr-note">Sur ${totalPeople} personnes recensées, triées par note moyenne (minimum 2 titres).</p>
      <div class="tr-role-toggle">
        ${["acteur", "actrice", "scenariste", "realisateur"].map((r) => `<button class="${state.trendsRole === r ? "active" : ""}" data-trends-role="${r}">${roleLabel(r)}s</button>`).join("")}
      </div>
      ${ranked.length === 0 ? `<p class="tr-note">Pas encore 2 titres en commun pour cette catégorie.</p>` : ranked.map((p, i) => {
        const personneId = profilId ? findPersonneId(p.name, p.role) : null;
        const showActions = !!(profilId && personneId);
        const liked = showActions && hasLikedValeurSure(personneId);
        const likeCount = showActions ? getValeurSureLikeCount(personneId) : 0;
        const commentCount = showActions ? getValeurSureCommentCount(personneId) : 0;
        return `<div style="margin-bottom:${showActions ? "9px" : "0"};">
          <div class="tr-person-row" data-person-name="${esc(p.name)}" data-person-role="${esc(p.role)}" style="${showActions ? "margin-bottom:0; border-radius:12px 12px 0 0;" : ""}">
            ${findPersonPhoto(p.name, p.role) ? `<img src="${esc(findPersonPhoto(p.name, p.role))}" class="tr-person-avatar">` : `<span class="tr-rank">${i + 1}</span>`}
            <div class="tr-person-info"><p class="tr-person-name">${esc(p.name)}</p><p class="tr-person-sub">${esc(p.titles.map((t) => t.titre).join(", "))}</p></div>
            <span class="tr-person-score">${fmtNote(p.avg_note)}</span>
          </div>
          ${showActions ? `<div class="card-actions" style="background:var(--paper-raised); border:1px solid var(--line); border-top:none; border-radius:0 0 12px 12px; padding:8px 14px; margin-top:-1px;">
            <button class="text-btn" data-toggle-like-valeur-sure="${esc(personneId)}" data-owner-id="${esc(profilId)}" data-titre="${esc(p.name)}" style="${liked ? "color:var(--seal); font-weight:600;" : ""}">${liked ? "♥" : "♡"} ${likeCount > 0 ? likeCount : ""}</button>
            <button class="text-btn" data-open-comments-valeur-sure="${esc(personneId)}" data-owner-id="${esc(profilId)}" data-titre="${esc(p.name)}">💬 ${commentCount > 0 ? commentCount : ""}</button>
          </div>` : ""}
        </div>`;
      }).join("")}
    </section>

    ${topRecurring ? `
    <section class="tr-section" id="tr-sec-collab-repetee">
      <h2 class="tr-title">La seule collaboration qui s'est répétée</h2>
      <div class="tr-highlight">
        <p class="tr-hc-names">${personLinkHtml(topRecurring.p1, topRecurring.role1)} <span>(${roleLabel(topRecurring.role1)})</span> + ${personLinkHtml(topRecurring.p2, topRecurring.role2)} <span>(${roleLabel(topRecurring.role2)})</span></p>
        <p class="tr-hc-detail">${topRecurring.titles.map((t) => `<span class="tr-lien-titre" data-drama-titre="${esc(t.titre)}">${esc(t.titre)}</span> — ${fmtNote(t.note)}/10`).join(" · ")}<br><br>
        Sur ${allCollabs.length} paires recensées, c'est la seule à s'être reformée — la note dépend surtout du titre, pas du tandem.</p>
      </div>
    </section>` : ""}

    ${actingDuos.length > 0 ? `
    <section class="tr-section" id="tr-sec-duos">
      <h2 class="tr-title">Duos à l'écran</h2>
      <p class="tr-note">Paires acteur-actrice, classées par nombre de titres ensemble.</p>
      ${actingDuos.slice(0, 5).map((c, i) => {
        const photo1 = findPersonPhoto(c.p1, c.role1);
        const photo2 = findPersonPhoto(c.p2, c.role2);
        return `
        <div class="tr-person-row" style="cursor:default;">
          <div class="tr-duo-avatars">
            ${photo1 ? `<img src="${esc(photo1)}" class="tr-person-avatar">` : `<span class="tr-person-avatar tr-avatar-placeholder"></span>`}
            ${photo2 ? `<img src="${esc(photo2)}" class="tr-person-avatar">` : `<span class="tr-person-avatar tr-avatar-placeholder"></span>`}
          </div>
          <div class="tr-person-info">
            <p class="tr-person-name">${personLinkHtml(c.p1, c.role1)} + ${personLinkHtml(c.p2, c.role2)}</p>
            <p class="tr-person-sub">${c.titles.map((t) => `<span class="tr-lien-titre" data-drama-titre="${esc(t.titre)}">${esc(t.titre)}</span>`).join(", ")}</p>
          </div>
          <span class="tr-person-score">${fmtNote(c.avg_note)}</span>
        </div>`;
      }).join("")}
    </section>` : ""}

    <section class="tr-section" id="tr-sec-reguliers">
      <h2 class="tr-title">Réguliers vs imprévisibles</h2>
      <p class="tr-note">Écart entre le meilleur et le pire titre d'une même personne (min. 2 titres).</p>
      ${mostConsistent.length > 0 ? `<p class="tr-subhead">Les plus réguliers</p>${mostConsistent.map((p) => personRow(p, "steady")).join("")}` : ""}
      ${mostVariable.length > 0 ? `<p class="tr-subhead">Les plus imprévisibles</p>${mostVariable.map((p) => personRow(p, "variable")).join("")}` : ""}
    </section>

    <section class="tr-section" id="tr-sec-annees">
      <h2 class="tr-title">Année par année</h2>
      <p class="tr-note">Touche une année pour voir les titres correspondants.</p>
      <div class="tr-card"><div class="tr-year-chart">
        ${yearStats.map((y) => {
          // La hauteur reflète la note moyenne (sur 10), cohérente avec
          // le chiffre affiché au-dessus de la barre — avant cette
          // correction, la hauteur dépendait du nombre de titres vus,
          // ce qui ne correspondait pas du tout à la note affichée et
          // rendait le graphique trompeur.
          const h = y.avg_note !== null ? Math.max(16, (y.avg_note / 10) * 100) : 16;
          const isSelected = state.selectedYear === y.annee;
          return `<div class="tr-year-col ${isSelected ? "selected" : ""}" data-year="${y.annee}"><span class="tr-year-note">${y.avg_note !== null ? fmtNote(y.avg_note) : "—"}</span><div class="tr-year-bar" style="height:${h}px"></div><span class="tr-year-lbl">${y.annee}</span></div>`;
        }).join("")}
      </div></div>
      ${mostGenerousYear && mostSevereYear ? `<div class="tr-insight">Année la mieux notée : <b>${mostGenerousYear.annee}</b> (${fmtNote(mostGenerousYear.avg_note)}/10, ${mostGenerousYear.count} titre${mostGenerousYear.count > 1 ? "s" : ""}). Année la moins bien notée : <b>${mostSevereYear.annee}</b> (${fmtNote(mostSevereYear.avg_note)}/10${mostSevereYear.count === 1 ? " — un seul titre, donc peu représentatif" : `, ${mostSevereYear.count} titres`}).</div>` : ""}
      ${state.selectedYear ? renderYearDramaList(state.selectedYear, entries) : ""}
    </section>

    <section class="tr-section" id="tr-sec-formats">
      <h2 class="tr-title">Formats</h2>
      <div class="tr-records-grid" style="grid-template-columns:1fr 1fr">
        <div class="tr-record"><p class="tr-rk-label">Courts (≤12 ép.)</p><p class="tr-rk-title">${fmtNote(formats.short.avg)}/10</p><p class="tr-rk-meta">sur ${formats.short.count} titres</p></div>
        <div class="tr-record"><p class="tr-rk-label">Longs (&gt;12 ép.)</p><p class="tr-rk-title">${fmtNote(formats.long.avg)}/10</p><p class="tr-rk-meta">sur ${formats.long.count} titres</p></div>
      </div>
    </section>

    ${efficiency.length > 0 ? `
    <section class="tr-section" id="tr-sec-rendement">
      <h2 class="tr-title">Rendement note / temps</h2>
      <p class="tr-note">(note ÷ durée totale en minutes) × 1000. Séries uniquement (les films, à durée unique, ne sont pas comparables sur ce ratio).</p>
      ${efficiency.slice(0, 8).map((e, i) => `
        <div class="tr-eff-row" data-drama-titre="${esc(e.titre)}">
          ${e.poster_url ? `<img src="${esc(e.poster_url)}" class="tr-poster-thumb">` : `<span class="tr-rank">${i + 1}</span>`}
          <div class="tr-person-info"><p class="tr-person-name">${esc(e.titre)}</p><p class="tr-person-sub">${fmtNote(e.note)}/10 · ${e.total_min} min</p></div>
          <span class="tr-eff-score">${e.score.toFixed(1)}</span>
        </div>`).join("")}
    </section>` : ""}

    ${viewingStats && viewingStats.busiestMonthName ? `
    <section class="tr-section" id="tr-sec-habitudes">
      <h2 class="tr-title">Tes habitudes</h2>
      <div class="tr-insight">Sur ${viewingStats.totalWithDate} titres avec une date de visionnage renseignée, c'est en <b>${viewingStats.busiestMonthName}</b> que tu regardes le plus de dramas (${viewingStats.busiestMonthCount} titre${viewingStats.busiestMonthCount > 1 ? "s" : ""}).</div>
    </section>` : ""}
  `;

  return html;
}
// ============== RENDER: A VOIR (WISHLIST) VIEW ==============
export function renderAVoirView() {
  const connecte = isLoggedIn();
  const liste = connecte ? state.aVoir : state.aVoirCatalogue;

  let html = `<main class="kt-list">`;
  html += connecte
    ? `<p class="tr-note" style="padding:0 16px 4px;">Les dramas que tu veux regarder. Marque-les comme vus une fois terminés pour leur donner une note dans tes Vus.</p>`
    : `<div style="padding:0 16px 4px;"><div class="tr-insight" style="margin:0;">📖 Catalogue commun de suggestions. <button class="text-btn" id="goToAuthFromAVoirBtn" style="display:inline; color:var(--seal); font-weight:700; padding:0;">Connecte-toi</button> pour construire ta propre liste à voir.</div></div>`;

  if (connecte && liste.length > 0) {
    html += `<div style="padding:0 16px 10px;"><button class="primary-btn" id="surpriseMeBtn" style="width:100%;">🎲 Surprends-moi</button></div>`;
    html += `<div class="profil-segment" style="padding:0 16px;">
      <button class="${state.aVoirTri !== "amies" ? "active" : ""}" data-avoir-tri="recent">Ajout récent</button>
      <button class="${state.aVoirTri === "amies" ? "active" : ""}" data-avoir-tri="amies">Conseillé par mes amies</button>
    </div>`;
  }

  if (liste.length === 0) {
    html += `<div class="empty-state scene-montagnes"><p>${connecte ? "Ta liste à voir est vide. Ajoute un drama avec le sceau + en bas de l'écran, ou marque-le depuis le catalogue." : "Aucune suggestion dans le catalogue pour l'instant."}</p>${connecte ? `<button class="primary-btn" data-vide-ajout="1">Ajouter un drama à voir</button>` : ""}</div>`;
    const suggestions = (state.entries || []).slice(0, 3);
    if (connecte && suggestions.length) {
      html += `<section class="empty-suggest" style="padding:0 16px 12px;">
        <p class="tr-note" style="margin:0 0 8px;">Pour commencer, quelques dramas du catalogue :</p>
        ${suggestions.map((d) => `<div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:10px 0; border-bottom:1px solid var(--line, #d7e2f0);">
          <span><strong>${esc(d.titre)}</strong>${d.annee ? `<span class="year"> · ${esc(d.annee)}</span>` : ""}</span>
          <button class="text-btn" data-avoir-start="${esc(d.id)}" style="color:var(--seal); font-weight:700; white-space:nowrap;">+ Ajouter</button>
        </div>`).join("")}
      </section>`;
    }
  }

  // Les dramas en cours vivent dans Accueil (avec « +1 épisode ») : on ne les répète pas ici.
  const estEnCours = (a) => a.episode_en_cours !== null && a.episode_en_cours !== undefined;
  const nbEnCours = connecte ? liste.filter(estEnCours).length : 0;
  if (nbEnCours) html += `<div style="padding:0 16px 10px;"><button type="button" class="tr-amies-ecart" data-main-nav="accueil"><span>${nbEnCours} drama${nbEnCours > 1 ? "s" : ""} en cours : retrouve-${nbEnCours > 1 ? "les" : "le"} dans <b>Accueil</b>.</span><span aria-hidden="true">›</span></button></div>`;
  const aVoirSeuls = connecte ? liste.filter((a) => !estEnCours(a)) : liste;
  const listeTriee = connecte && state.aVoirTri === "amies"
    ? aVoirSeuls.slice().sort((a, b) => (scoreAmies(b) ?? -1) - (scoreAmies(a) ?? -1))
    : aVoirSeuls;
  listeTriee.forEach((d) => {
    const isOpen = state.expandedAVoirId === d.id;
    html += `<article class="drama-card ${isOpen ? "is-open" : ""}" data-avoir-card-id="${esc(d.id)}">
      <div class="card-row">
        ${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" class="poster-thumb">` : `<div class="stamp empty motif-flower">${FLOWER_MOTIF_SVG}</div>`}
        <div class="card-main">
          <h2>${esc(d.titre)}</h2>
          ${(() => {
            // Même présentation que les cartes du carnet : infos utiles, progression, visages (depuis la fiche du catalogue).
            const fiche = (state.entries || []).find((e) => memeTitre(e.titre, d.titre)) || d;
            return `${infosCarteHtml({ ...fiche, titre: d.titre, annee: d.annee || fiche.annee, episodes: fiche.episodes || d.episodes_total })}
              ${visagesCarteHtml(fiche) || `<p class="cast" data-stop-propagation="1">${[castingLinksHtml(d.acteur, "acteur"), castingLinksHtml(d.actrice, "actrice")].filter(Boolean).join("  ·  ") || "Casting non renseigné"}</p>`}`;
          })()}
          ${connecte ? avisAmiesHtml(d) : ""}
        </div>
        <span class="chevron ${isOpen ? "rot" : ""}">▾</span>
      </div>
      ${isOpen ? `
      <div class="card-detail" data-stop-propagation="1">
        ${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" class="poster-full">` : ""}
        ${d.resume ? `<p style="font-size:12.5px; color:var(--ink-soft); line-height:1.5; margin:0 0 12px;">${esc(d.resume)}</p>` : ""}
        <dl>
          <div><dt>Scénariste</dt><dd>${castingLinksHtml(d.scenariste, "scenariste") || "—"}</dd></div>
          <div><dt>Réalisateur</dt><dd>${castingLinksHtml(d.realisateur, "realisateur") || "—"}</dd></div>
        </dl>
        <div class="card-actions">
          ${connecte ? `
            ${d.type !== "film" && (d.episode_en_cours === null || d.episode_en_cours === undefined) ? `<button class="text-btn" data-commencer-id="${esc(d.id)}" style="color:var(--blue-deep); font-weight:600;">▶ Je commence</button>` : ""}
            <button class="text-btn" data-watched-id="${esc(d.id)}" style="color:var(--celadon); font-weight:600;">✓ Marquer comme vu</button>
            <button class="text-btn" data-edit-avoir-id="${esc(d.id)}">✎ Modifier</button>
            ${state.confirmDeleteAVoirId === d.id
              ? `<button class="text-btn danger confirm" data-confirm-delete-avoir-id="${esc(d.id)}">✓ Confirmer</button>`
              : `<button class="text-btn danger" data-ask-delete-avoir-id="${esc(d.id)}">🗑</button>`}
          ` : `
            <button class="text-btn" data-goto-auth-avoir="1" style="color:var(--seal); font-weight:600;">🔑 Connecte-toi pour l'ajouter à ta liste</button>
          `}
        </div>
      </div>` : ""}
    </article>`;
  });

  html += `</main>`;
  return html;
}

export function renderAVoirFormSheet() {
  if (!state.showAVoirForm) return "";
  const d = state.aVoirDraft;
  return `<div class="sheet-overlay" id="avoirFormOverlay">
    <div class="sheet" id="avoirFormSheet">
      <div class="sheet-handle"></div>
      <div class="sheet-header">
        <h3>${state.editingAVoirId ? "Modifier" : "Ajouter à la liste à voir"}</h3>
        <button class="icon-btn" id="avoirFormClose">✕</button>
      </div>
      <div class="sheet-body">
        <label>Titre *<input id="av-titre" value="${esc(d.titre)}" placeholder="ex. Twenty-Five Twenty-One" autofocus></label>
        <button type="button" class="text-btn" id="tmdbSearchAVoirBtn" style="color:var(--seal); font-weight:600;">🔎 Chercher le casting sur TMDB</button>
        ${renderTmdbSearchResults("avoir")}
        <label>Titre coréen<input id="av-titre_kr" value="${esc(d.titre_kr)}"></label>
        <div class="field-label-wrap">
          <span class="field-label">Affiche</span>
          <div class="poster-upload">
            ${d.poster_url
              ? `<div class="poster-preview"><img src="${esc(d.poster_url)}"><button type="button" class="poster-remove" id="avoirPosterRemove">✕</button></div>`
              : `<label class="poster-dropzone">📷<span>${state.imageProcessing ? "Traitement…" : "Choisir une photo"}</span><input type="file" accept="image/*" style="display:none" id="avoirPosterInput"></label>`}
          </div>
          ${!d.poster_url ? `<button type="button" class="text-btn" id="searchAVoirPosterBtn" style="margin-top:4px;">🔍 Chercher l'affiche en ligne</button>` : ""}
        </div>
        <label>Année<input id="av-annee" type="number" inputmode="numeric" value="${esc(d.annee)}"></label>
        <label>Acteur principal<input id="av-acteur" value="${esc(d.acteur)}"></label>
        <label>Actrice principale<input id="av-actrice" value="${esc(d.actrice)}"></label>
        <label>Scénariste<input id="av-scenariste" value="${esc(d.scenariste)}"></label>
        <label>Réalisateur<input id="av-realisateur" value="${esc(d.realisateur)}"></label>
        <label>Résumé<input id="av-resume" value="${esc(d.resume)}"></label>
      </div>
      <div class="sheet-footer">
        <button class="ghost-btn" id="avoirFormCancel">Annuler</button>
        <button class="primary-btn" id="avoirFormSave">${state.editingAVoirId ? "Enregistrer" : "Ajouter"}</button>
      </div>
    </div>
  </div>`;
}

// ============== RENDER: FORM SHEET ==============
export function renderFormSheet() {
  if (!state.showForm) return "";
  const d = state.draft;
  if (d.modeAvis) return renderAvisSheet(d);
  return `<div class="sheet-overlay" id="formOverlay">
    <div class="sheet" id="formSheet">
      <div class="sheet-handle"></div>
      <div class="sheet-header">
        <h3>${state.editingId ? (d.type === "film" ? "Modifier le film" : "Modifier le drama") : (d.type === "film" ? "Nouveau film" : "Nouveau drama")}</h3>
        <button class="icon-btn" id="formClose">✕</button>
      </div>
      <div class="sheet-body">
        <div class="carnet-type form-type" role="radiogroup" aria-label="Série ou film ?">
          <button type="button" class="${d.type === "film" ? "" : "on"}" data-form-type="serie">Série</button><button type="button" class="${d.type === "film" ? "on" : ""}" data-form-type="film">Film</button>
        </div>
        <label>Titre *<input id="f-titre" value="${esc(d.titre)}" placeholder="${d.type === "film" ? "ex. Decision to Leave" : "ex. Hospital Playlist"}" autofocus></label>
        <button type="button" class="text-btn" id="tmdbSearchBtn" style="color:var(--seal); font-weight:600;">🔎 Chercher le casting sur TMDB</button>
        ${renderTmdbSearchResults("drama")}
        ${!state.editingId ? `
        <div class="ar-modes" role="radiogroup" aria-label="Où en es-tu ?">
          ${(d.type === "film" ? [["vu", "✓ Je l'ai vu"], ["avoir", "📌 À voir"]] : [["regarde", "▶ Je le regarde"], ["vu", "✓ Je l'ai vu"], ["avoir", "📌 À voir"]]).map(([m, l]) =>
            `<button type="button" class="ar-mode ${(d.mode || "vu") === m ? "actif" : ""}" role="radio" aria-checked="${(d.mode || "vu") === m}" data-f-mode="${m}">${l}</button>`).join("")}
        </div>` : ""}
        <label>Titre coréen<input id="f-titre_kr" value="${esc(d.titre_kr)}" placeholder="슬기로운 의사생활"></label>
        <div class="field-label-wrap">
          <span class="field-label">Affiche</span>
          <div class="poster-upload">
            ${d.poster_url
              ? `<div class="poster-preview"><img src="${esc(d.poster_url)}"><button type="button" class="poster-remove" id="posterRemove">✕</button></div>`
              : `<label class="poster-dropzone">📷<span>${state.imageProcessing ? "Traitement…" : "Choisir une photo"}</span><input type="file" accept="image/*" style="display:none" id="posterInput"></label>`}
          </div>
          ${!d.poster_url ? `<button type="button" class="text-btn" id="searchPosterBtn" style="margin-top:4px;">🔍 Chercher l'affiche en ligne</button>` : ""}
        </div>
        <label>Année<input id="f-annee" type="number" inputmode="numeric" value="${esc(d.annee)}" placeholder="2024"></label>
        ${(!state.editingId && (d.mode || "vu") === "regarde") ? `
        <div class="ar-episode">
          <span>Je suis à l'épisode</span>
          <div class="ar-compteur">
            <button type="button" class="ar-pas" id="fEpisodeMoins" aria-label="Épisode précédent" ${(d.episode || 1) <= 1 ? "disabled" : ""}>–</button>
            <b id="f-episode-valeur">${esc(d.episode || 1)}</b>
            <button type="button" class="ar-pas" id="fEpisodePlus" aria-label="Épisode suivant" ${d.episodes && (d.episode || 1) >= Number(d.episodes) ? "disabled" : ""}>+</button>
          </div>
          ${d.episodes ? `<span class="ar-total">sur ${esc(d.episodes)}</span>` : ""}
        </div>` : ""}
        ${(!state.editingId && (d.mode || "vu") === "avoir") ? `<p class="tr-note">Il part direct dans ta liste à voir, sans note ni épisode — tu le commenceras quand tu voudras.</p>` : ""}
        ${(state.editingId || (d.mode || "vu") === "vu") ? `
        <div class="field-pair">
          <label>Note /10<input id="f-note" type="number" inputmode="decimal" step="0.5" min="0" max="10" value="${esc(d.note)}" placeholder="8 ou 8.5"></label>
        </div>
        ${fleursHtml("f-note", d.note)}
        ${humeursHtml(d.humeurs, "draft")}
        <label>Vu le<input id="f-date_visionnage" type="date" value="${esc(d.date_visionnage)}"></label>
        <label class="champ-chef"><input id="f-chef_doeuvre" type="checkbox" ${d.chef_doeuvre ? "checked" : ""}><span>${EVENTAIL_MINI} Chef-d'œuvre<small>Ta mention spéciale, visible sur ton profil</small></span></label>
        ${rappelImpressionsHtml(d.titre)}` : ""}
        ${liensPlateformesEditHtml(d.liens_plateformes || [])}
        <details class="form-plus-details" ${(state.editingId || (d.mode || "vu") === "vu") ? "open" : ""}>
          <summary>Plus de détails <small>(casting, durée)</small></summary>
          <button type="button" class="ghost-btn cc-ouvrir" id="ccOuvrirBrouillon">🎭 Choisir le casting avec les photos</button>
          ${renderCastingSelector("acteur", "Acteurs")}
          ${renderCastingSelector("actrice", "Actrices")}
          ${renderCastingSelector("scenariste", "Scénariste")}
          ${renderCastingSelector("realisateur", "Réalisateur")}
          ${d.type === "film" ? `<label>Durée (min)<input id="f-duree" type="number" inputmode="numeric" value="${esc(d.duree)}" placeholder="125"></label>` : `<div class="field-pair">
            <label>Épisodes<input id="f-episodes" type="number" inputmode="numeric" value="${esc(d.episodes)}" placeholder="16"></label>
            <label>Durée moy. (min)<input id="f-duree" type="number" inputmode="numeric" value="${esc(d.duree)}" placeholder="70"></label>
          </div>`}
        </details>
      </div>
      <div class="sheet-footer">
        <button class="ghost-btn" id="formCancel">Annuler</button>
        <button class="primary-btn" id="formSave">${state.editingId ? "Enregistrer" : (d.mode || "vu") === "regarde" ? "Ajouter à « En cours »" : (d.mode || "vu") === "avoir" ? "Ajouter à ma liste à voir" : "Ajouter à ma liste"}</button>
      </div>
    </div>
  </div>`;
}

// « Mon avis » : seulement ce qui est à moi (note, chef-d'œuvre, humeurs, date, mon texte), sans les infos du catalogue.
function renderAvisSheet(d) {
  const aNote = d.note !== "" && d.note !== null && d.note !== undefined;
  return `<div class="sheet-overlay" id="formOverlay">
    <div class="sheet avis-sheet" id="formSheet">
      <div class="sheet-handle"></div>
      <div class="avis-entete">
        ${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" class="avis-affiche">` : `<span class="avis-affiche vide"></span>`}
        <div class="avis-entete-txt"><p class="avis-sur">Mon avis sur</p><h3>${esc(d.titre)}</h3>${d.annee ? `<p class="avis-annee">${esc(d.annee)}</p>` : ""}</div>
        <button class="icon-btn" id="formClose" aria-label="Fermer">✕</button>
      </div>
      <div class="sheet-body">
        <div class="avis-note">
          <div class="avis-note-haut">
            <span class="fiche-sceau avis-sceau" id="avisSceau">${aNote ? esc(fmtNote(Number(d.note))) : "?"}</span>
            <div class="avis-note-txt"><b>Ta note</b><small>Touche ou glisse sur les fleurs</small></div>
            <span class="avis-note-saisie"><input id="f-note" type="number" inputmode="decimal" step="0.5" min="0" max="10" value="${esc(d.note)}" placeholder="8,5" aria-label="Note précise sur 10"><span>/10</span></span>
          </div>
          ${fleursHtml("f-note", d.note)}
        </div>
        <label class="champ-chef"><input id="f-chef_doeuvre" type="checkbox" ${d.chef_doeuvre ? "checked" : ""}><span>${EVENTAIL_MINI} Chef-d'œuvre<small>Ta mention spéciale, visible sur ton profil</small></span></label>
        ${humeursHtml(d.humeurs, "draft")}
        <label class="avis-texte-label">Ton avis <small>visible par tes amies dans le fil</small>
          <textarea id="f-avis" rows="4" maxlength="1000" placeholder="Ce que tu en as pensé, sans divulgâcher la fin…">${esc(d.avisTexte || "")}</textarea></label>
        <label>Vu le<input id="f-date_visionnage" type="date" value="${esc(d.date_visionnage)}"></label>
        ${rappelImpressionsHtml(d.titre)}
        <button type="button" class="text-btn avis-infos" id="avisVersInfos">✎ Modifier les infos du drama (titre, affiche, casting…)</button>
      </div>
      <div class="sheet-footer">
        <button class="ghost-btn" id="formCancel">Annuler</button>
        <button class="primary-btn" id="formSave">Enregistrer</button>
      </div>
    </div>
  </div>`;
}

// ============== RENDER: PERSON MODAL ==============
export function renderPersonModal() {
  if (!state.personModal) return "";
  const { nom, role } = state.personModal;
  const trends = computeTrends(entriesPourFichesPersonnes());
  const profile = findProfile(trends, nom, role);
  if (!profile) return "";
  const photo = findPersonPhoto(nom, role);
  const films = filmographie(profile.name, profile.role);
  const personneId = findPersonneId(profile.name, profile.role);
  const peutModifier = isLoggedIn() && personneId;
  const enEdition = peutModifier && state.editingPersonneDraft && state.editingPersonneDraft.id === personneId;
  const estIdole = (state.people || []).find((p) => p.id === personneId)?.est_idole_ou_chanteur === true;

  return `<div class="modal-overlay" id="personModalOverlay">
    <div class="modal-sheet" id="personModalSheet">
      <div class="modal-handle"></div>
      <div class="modal-header pf-entete-boutons">
        ${state.modalStack.length > 0 ? `<button class="retour-nomme" id="personModalBack" aria-label="Retour à ${esc(libelleRetour())}">‹ <span>${esc(libelleRetour())}</span></button>` : ""}
        <span style="flex:1;"></span>
        ${peutModifier ? `<button class="icon-btn" id="personModalEdit" aria-label="Modifier">✎</button>` : ""}
        <button class="icon-btn" id="personModalClose">✕</button>
      </div>
      <div class="pf-hero">
        ${LUMIERE_SOIR_SVG}
        ${photo ? `<img src="${esc(photo)}" alt="" class="pf-photo">` : `<span class="pf-photo pf-photo-vide">${PRUNIER_SVG}</span>`}
        <h3>${esc(nomAffiche(profile.name))}</h3>
        <p class="modal-role">${roleLabel(profile.role)}${estIdole ? ` · <span class="pf-badge-idole">🎤 Idol / Chanteur·se</span>` : ""}</p>
      </div>
      <div class="modal-body">
        ${peutModifier && !enEdition ? `<label class="pf-idole-toggle"><input type="checkbox" id="personModalToggleIdole" ${estIdole ? "checked" : ""}> Idol / Chanteur·se (K-pop ou autre)</label>` : ""}
        ${enEdition ? `
        <div class="field-label-wrap" style="margin-bottom:4px;">
          <span class="field-label">Nom</span>
          <input id="editingPersonneNom" value="${esc(state.editingPersonneDraft.nom)}" placeholder="Nom complet">
        </div>
        <div class="field-label-wrap">
          <span class="field-label">Rôle</span>
          <div class="tr-role-toggle">
            ${["acteur", "actrice", "scenariste", "realisateur"].map((r) => `<button data-editing-personne-role="${r}" class="${state.editingPersonneDraft.role === r ? "active" : ""}">${roleLabel(r)}</button>`).join("")}
          </div>
        </div>
        ${state.editingPersonneError ? `<p style="color:var(--seal); font-size:12.5px; margin-top:8px;">${esc(state.editingPersonneError)}</p>` : ""}
        ${state.editingPersonneFusion ? `<div class="pf-fusion">
          <p><b>${esc(state.editingPersonneFusion.nom)}</b> a déjà une fiche en tant que <b>${esc(roleLabel(state.editingPersonneFusion.role).toLowerCase())}</b> : celle-ci est un doublon.</p>
          <p class="tr-note">En fusionnant, ses dramas passent sur la bonne fiche, puis le doublon disparaît. Rien d'autre ne change.</p>
          <button class="primary-btn" id="personModalFusion" style="width:100%;">${state.imageProcessing ? "Fusion…" : "Fusionner les deux fiches"}</button>
        </div>` : ""}
        <p class="tr-note" style="margin-top:6px;">La correction du nom et/ou du rôle s'appliquera automatiquement à tous les dramas liés à cette personne.</p>
        <div class="sheet-footer" style="padding:14px 0 0; border-top:none;">
          <button class="ghost-btn" id="personModalEditCancel">Annuler</button>
          <button class="primary-btn" id="personModalEditSave">${state.imageProcessing ? "Enregistrement…" : "Enregistrer"}</button>
        </div>
        ` : `
        ${chiffresPersonneHtml(films)}
        ${rangeesPersonneHtml(profile.name, profile.role, films)}
        <p class="modal-section-h">A travaillé avec</p>
        ${colleguesHtml(collegues(profile.name, profile.role, films))}
        ${!photo ? `<div class="pf-ajout-photo">
          <label class="text-btn">📷 ${state.imageProcessing ? "Traitement…" : "Ajouter une photo"}<input type="file" accept="image/*" style="display:none" id="personPhotoInput"></label>
          <button type="button" class="text-btn" id="searchPersonPhotoBtn" data-search-name="${esc(profile.name)}">🔍 Chercher une photo en ligne</button>
        </div>` : ""}
        `}
      </div>
    </div>
  </div>`;
}

// ---- modale drama (accessible depuis la vue Tendances) ----
// Le bouton retour d'une fiche dit où il mène : le titre du drama ou le nom de la personne d'avant.
function libelleRetour() {
  const p = (state.modalStack || [])[state.modalStack.length - 1];
  if (!p) return "";
  return p.type === "drama" ? String(p.value) : nomAffiche((p.value && p.value.nom) || "");
}

export function renderDramaModal() {
  if (!state.dramaModal) return "";
  const d = state.entries.find((e) => e.titre === state.dramaModal);
  if (!d) return "";
  const peutModifier = isLoggedIn();

  return `<div class="modal-overlay" id="dramaModalOverlay">
    <div class="modal-sheet ${d.poster_url ? "fiche-immersive" : ""}" id="dramaModalSheet"${d.poster_url ? ` style="--affiche:url('${esc(d.poster_url).replace(/'/g, "%27")}')"` : ""}>
      ${d.poster_url ? `<span class="fiche-halo" aria-hidden="true"></span>` : ""}
      <div class="modal-handle"></div>
      <div class="modal-header">
        ${state.modalStack.length > 0 ? `<button class="retour-nomme" id="dramaModalBack" aria-label="Retour à ${esc(libelleRetour())}">‹ <span>${esc(libelleRetour())}</span></button>` : positionFicheHtml()}
        <div style="flex:1;">
          <h3>${esc(d.titre)}</h3>
          ${d.titre_kr ? `<p class="modal-role kr" style="color:var(--pink-deep); font-family:'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif;">${esc(d.titre_kr)}</p>` : ""}
        </div>
        ${peutModifier ? `<button class="icon-btn" id="dramaModalEdit" aria-label="Modifier">✎</button>` : ""}
        <button class="icon-btn" id="dramaModalClose">✕</button>
      </div>
      <div class="modal-body">
        ${ficheHeroHtml(d)}
        ${isLoggedIn() ? ficheAmiesHtml(d) : ""}
        ${state.affichePleine && d.poster_url ? `<button type="button" class="fiche-affiche-pleine" data-affiche-pleine aria-label="Réduire l'affiche"><img src="${esc(d.poster_url)}" alt="" class="poster-full"></button>` : ""}
        <p class="modal-section-h">Casting & équipe</p>
        ${castingFicheHtml(d) || `
        <div class="modal-title-row"><span>Acteur principal</span><span class="modal-note" style="color:var(--ink); font-family:'Inter',sans-serif; font-weight:600;">${castingLinksHtml(d.acteur, "acteur") || "—"}</span></div>
        <div class="modal-title-row"><span>Actrice principale</span><span class="modal-note" style="color:var(--ink); font-family:'Inter',sans-serif; font-weight:600;">${castingLinksHtml(d.actrice, "actrice") || "—"}</span></div>`}
        ${peutModifier ? `<button type="button" class="text-btn cc-ouvrir-fiche" id="ccOuvrirFiche" data-cc-drama="${esc(d.id)}">🎭 Choisir qui apparaît dans le casting</button>` : ""}
        <div class="modal-title-row"><span>Scénariste</span><span class="modal-note" style="color:var(--ink); font-family:'Inter',sans-serif; font-weight:600;">${castingLinksHtml(d.scenariste, "scenariste") || "—"}</span></div>
        <div class="modal-title-row"><span>Réalisateur</span><span class="modal-note" style="color:var(--ink); font-family:'Inter',sans-serif; font-weight:600;">${castingLinksHtml(d.realisateur, "realisateur") || "—"}</span></div>
        ${d.episodes && d.duree ? `<div class="modal-title-row"><span>Format</span><span class="modal-note" style="color:var(--ink); font-family:'Inter',sans-serif; font-weight:600;">${esc(d.episodes)} × ${esc(d.duree)} min</span></div>` : ""}
        ${isLoggedIn() ? `<p class="modal-section-h">Avec tes amies</p>
        <div class="fiche-tuiles fiche-tuiles-larges">
          <button type="button" class="fiche-tuile fiche-tuile-ligne" id="dramaModalEnsembleBtn" data-suggerer-titre="${esc(d.titre)}"><span class="fiche-tuile-ico" aria-hidden="true">${ICO_FICHE.ensemble}</span><span>Le regarder ensemble</span></button>
          <button type="button" class="fiche-tuile fiche-tuile-ligne" id="dramaModalSuggererBtn" data-suggerer-titre="${esc(d.titre)}"><span class="fiche-tuile-ico" aria-hidden="true">${ICO_FICHE.cadeau}</span><span>Suggérer à…</span></button>
        </div>` : ""}
        <div class="fiche-pied">
          ${peutModifier ? `<button class="text-btn" id="dramaModalEditBtn">✎ Modifier ce drama</button>` : ""}
          ${peutModifier ? `<button class="text-btn" data-fusion-drama="${esc(d.id)}">⧉ Fusionner un doublon</button>` : ""}
          ${ficheRetirerHtml(d)}
        </div>
      </div>
    </div>
  </div>`;
}


// ============== FICHE DRAMA : mon statut et l'avis de mes amies ==============
const memeTitre = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

// Icônes au trait, toutes du même dessin (2 px, bouts ronds) pour les tuiles de la fiche.
const ICO_FICHE = (() => {
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  return {
    avis: svg('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>'),
    parler: svg('<path d="M20 12a7 7 0 0 1-10.3 6.2L4 20l1.8-5A7 7 0 1 1 20 12z"/>'),
    revoir: svg('<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4h4"/><path d="M10 9.5v5l4-2.5z" fill="currentColor"/>'),
    lien: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    image: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 16l-5-5-9 8.5"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    mot: svg('<path d="M5 5h14v10H9l-4 4z"/><path d="M9 9.5h6M9 12h4"/>'),
    fini: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    regarder: svg('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'),
    avoir: svg('<path d="M7 4h10v16l-5-3.5L7 20z"/>'),
    ensemble: svg('<circle cx="8.5" cy="8.5" r="3"/><circle cx="16" cy="9.5" r="2.5"/><path d="M3 19c.6-3 2.8-5 5.5-5s4.9 2 5.5 5"/><path d="M14.5 14.3c.5-.2 1-.3 1.5-.3 2.3 0 4.2 1.7 4.7 4.5"/>'),
    cadeau: svg('<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11"/><path d="M12 9c-1.5-3-5-3.5-5-1.2S10 9 12 9c2 0 5 1.1 5-1.2S13.5 6 12 9z"/>'),
  };
})();

// En-tête de fiche : l'affiche, les infos clés, mon statut en sceau, et mes actions en tuiles.
function tuile(attrs, ico, libelle, cls = "") {
  return `<button type="button" class="fiche-tuile ${cls}" ${attrs}><span class="fiche-tuile-ico" aria-hidden="true">${ICO_FICHE[ico] || ico}</span><span>${libelle}</span></button>`;
}
// Synopsis : 3 lignes sur la fiche, la suite en touchant. Récupéré une fois sur TMDB puis gardé dans le catalogue.
const synopsisDemandes = new Set();
function synopsisHtml(d) {
  if (d.synopsis) {
    const ouvert = state.synopsisOuvert === d.id;
    return `<button type="button" class="fiche-synopsis ${ouvert ? "ouvert" : ""}" data-synopsis-toggle="${esc(d.id)}" aria-expanded="${ouvert}">${esc(d.synopsis)}</button>`;
  }
  if (getTmdbApiKey() && !synopsisDemandes.has(d.id)) { synopsisDemandes.add(d.id); chargerSynopsis(d); }
  return "";
}
async function chargerSynopsis(d) {
  try {
    const film = d.type === "film";
    let serie;
    if (film) {
      const r = await tmdb("/search/movie", { query: d.titre, language: "fr-FR" });
      const liste = (r.results || []).filter((x) => x.original_language === "ko");
      serie = (d.annee && liste.find((x) => String(x.release_date || "").startsWith(String(d.annee)))) || liste[0] || (r.results || [])[0];
    } else serie = await trouverSerie(d);
    if (!serie) return;
    let texte = (serie.overview || "").trim();
    if (!texte) {
      const en = await tmdb(`/${film ? "movie" : "tv"}/${serie.id}`, { language: "en-US" });
      texte = (en.overview || "").trim();
    }
    if (!texte) return;
    const e = (state.entries || []).find((x) => x.id === d.id);
    if (e) e.synopsis = texte;
    (state.mesEntries || []).forEach((x) => { if (x.id === d.id) x.synopsis = texte; });
    d.synopsis = texte;
    render();
    if (isLoggedIn()) await sb.from("dramas").update({ synopsis: texte }).eq("id", d.id).is("synopsis", null);
  } catch (err) { console.warn("Synopsis TMDB", err); }
}

function ficheHeroHtml(d) {
  const vu = isLoggedIn() ? (state.mesEntries || []).find((e) => e.id === d.id || memeTitre(e.titre, d.titre)) : null;
  const envie = isLoggedIn() ? (state.aVoir || []).find((a) => memeTitre(a.titre, d.titre)) : null;
  const enCours = envie && envie.episode_en_cours !== null && envie.episode_en_cours !== undefined;
  const film = d.type === "film";
  const real = film ? (d.personnes_liees || []).find((l) => l.role === "realisateur")?.nom || d.realisateur : null;
  const meta = film
    ? [d.annee, "Film", d.duree ? `${Math.floor(d.duree / 60)} h ${String(d.duree % 60).padStart(2, "0")}` : null].filter(Boolean).map(esc).join(" · ") + (real ? `<br><span class="fiche-real">Réalisé par <b>${esc(real)}</b></span>` : "")
    : [d.annee, d.episodes ? `${d.episodes} épisodes` : null, d.duree ? `${d.duree} min` : null].filter(Boolean).map(esc).join(" · ");
  const aNote = vu && vu.note !== null && vu.note !== undefined && vu.note !== "";
  let statut = "", tuiles = "";
  const nConv = nbMessagesConversation(d.id);
  const conv = tuile(`data-conversation-drama="${esc(d.id)}" data-titre="${esc(d.titre)}"`, "parler", `En parler${nConv ? ` · ${nConv}` : ""}`, "bouton-conversation");
  if (enCours) {
    const pct = envie.episodes_total ? Math.min(100, Math.round((envie.episode_en_cours / envie.episodes_total) * 100)) : null;
    statut = `<p class="fiche-hero-statut encours">▶ En cours · ép. ${esc(envie.episode_en_cours)}${envie.episodes_total ? ` / ${esc(envie.episodes_total)}` : ""}</p>${pct !== null ? `<div class="ac-barre"><span style="width:${pct}%"></span></div>` : ""}${vu ? `<p class="fiche-hero-deja">Déjà vu${aNote ? ` · ta note ${esc(fmtNote(vu.note))}` : ""}</p>` : ""}`;
    tuiles = tuile(`data-episode-suivant="${esc(envie.id)}"`, "plus", "1 épisode", "principale") + tuile(`data-ecrire-impression="${esc(envie.id)}"`, "mot", "Un mot") + tuile(`data-terminer-id="${esc(envie.id)}"`, "fini", "Terminé") + conv;
  } else if (vu) {
    statut = `<div class="fiche-hero-sceau ${vu.chef_doeuvre ? "chef" : ""}"><span class="fiche-sceau">${aNote ? esc(fmtNote(vu.note)) : "✓"}</span><span class="fiche-sceau-txt">${vu.chef_doeuvre ? `Chef-d'œuvre ${EVENTAIL_MINI}` : aNote ? "Ta note" : "Vu"}</span></div>
      ${(vu.humeurs || []).length ? `<p class="fiche-humeurs">${vu.humeurs.map((h) => `<span class="humeur actif">${esc(h)}</span>`).join("")}</p>` : ""}`;
    tuiles = tuile(`data-fiche-noter="${esc(vu.id)}"`, "avis", "Mon avis") + conv + (film ? "" : tuile(`data-fiche-revoir="${esc(d.id)}"`, "revoir", "Revoir")) + tuile(`data-share-id="${esc(vu.id)}"`, "lien", "Lien") + tuile(`data-carte-image="${esc(vu.id)}"`, "image", "Image");
  } else if (envie && film) {
    statut = `<p class="fiche-hero-statut">📌 Dans tes films à voir</p>`;
    tuiles = tuile(`data-fiche-vu="${esc(d.id)}"`, "fini", "Je l'ai vu", "principale") + conv;
  } else if (envie) {
    statut = `<p class="fiche-hero-statut">📌 Dans ta liste à voir</p>`;
    tuiles = tuile(`data-commencer-id="${esc(envie.id)}"`, "regarder", "Je commence", "principale") + tuile(`data-fiche-vu="${esc(d.id)}"`, "fini", "Je l'ai vu") + conv;
  } else if (isLoggedIn() && film) {
    statut = `<p class="fiche-hero-statut doux">Pas encore dans ton carnet des films</p>`;
    tuiles = tuile(`data-fiche-vu="${esc(d.id)}"`, "fini", "Je l'ai vu", "principale") + tuile(`data-fiche-avoir="${esc(d.id)}"`, "avoir", "À voir");
  } else if (isLoggedIn()) {
    statut = `<p class="fiche-hero-statut doux">Pas encore dans ton carnet</p>`;
    tuiles = tuile(`data-fiche-commencer="${esc(d.id)}"`, "regarder", "Je regarde", "principale") + tuile(`data-fiche-avoir="${esc(d.id)}"`, "avoir", "À voir") + tuile(`data-fiche-vu="${esc(d.id)}"`, "fini", "Je l'ai vu");
  }
  return `<section class="fiche-hero">
    <div class="fiche-hero-haut">
      ${d.poster_url ? `<button type="button" class="fiche-hero-affiche" data-affiche-pleine aria-label="${state.affichePleine ? "Réduire" : "Agrandir"} l'affiche"><img src="${esc(d.poster_url)}" alt=""></button>` : `<span class="fiche-hero-affiche vide motif-flower">${FLOWER_MOTIF_SVG}</span>`}
      <div class="fiche-hero-info">
        ${meta ? `<p class="fiche-hero-meta">${meta}</p>` : ""}
        ${statut}
        ${synopsisHtml(d)}
        ${pastilleAmies(d)}
        ${(d.liens_plateformes || []).length ? `<div class="fiche-hero-plateformes">${d.liens_plateformes.map((l) => `<a class="fiche-plateforme" href="${esc(l)}" target="_blank" rel="noopener noreferrer">${ICO_FICHE.regarder}${esc(nomPlateforme(l))}</a>`).join("")}</div>` : ""}
      </div>
    </div>
    ${tuiles ? `<div class="fiche-tuiles">${tuiles}</div>` : ""}
  </section>`;
}
// Moyenne des amies en une pastille ; un toucher descend vers leurs avis.
function pastilleAmies(d) {
  if (!isLoggedIn()) return "";
  const suivis = idsSuivis();
  const notes = (state.notesMembres || []).filter((n) => suivis.has(n.user_id) && n.drama_id === d.id);
  if (!notes.length) return "";
  const v = notes.map((n) => Number(n.note)).filter((x) => !Number.isNaN(x) && x > 0);
  const moy = v.length ? fmtNote(Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10) : null;
  return `<button type="button" class="fiche-pastille-amies" data-aller-fiche-amies>${ICO_FICHE.ensemble}<span>${notes.length} amie${notes.length > 1 ? "s" : ""}${moy ? ` · <b>${esc(moy)}</b>` : ""}</span></button>`;
}
// « Retirer de mes vus » : action rare, rangée en bas de la fiche.
function ficheRetirerHtml(d) {
  const vu = isLoggedIn() ? (state.mesEntries || []).find((e) => e.id === d.id || memeTitre(e.titre, d.titre)) : null;
  if (!vu) return "";
  return `<span class="fiche-retirer">${state.confirmDeleteId === vu.id
    ? `<button class="text-btn danger confirm" data-confirm-delete-id="${esc(vu.id)}">✓ Confirmer : retirer de mes vus</button>`
    : `<button class="text-btn danger" data-ask-delete-id="${esc(vu.id)}">🗑 Retirer de mes vus</button>`}</span>`;
}

function ficheStatutHtml(d) {
  const vu = (state.mesEntries || []).find((e) => e.id === d.id || memeTitre(e.titre, d.titre));
  const envie = (state.aVoir || []).find((a) => memeTitre(a.titre, d.titre));
  let corps;
  const enCoursFiche = envie && envie.episode_en_cours !== null && envie.episode_en_cours !== undefined;
  if (vu && !enCoursFiche) {
    corps = `<p class="fiche-statut-titre">✓ Vu${vu.note !== null && vu.note !== undefined && vu.note !== "" ? ` · ${esc(fmtNote(vu.note))}/10` : ""}${vu.chef_doeuvre ? " " + EVENTAIL_MINI : ""}</p>
      ${(vu.humeurs || []).length ? `<p class="fiche-humeurs">${vu.humeurs.map((h) => `<span class="humeur actif">${esc(h)}</span>`).join("")}</p>` : ""}
      <div class="fiche-actions"><button class="ghost-btn" data-fiche-noter="${esc(vu.id)}">✎ Ma note et mon avis</button>${boutonConversation(d)}<button class="ghost-btn" data-fiche-revoir="${esc(d.id)}">▶ Je le revois</button></div>
      <div class="fiche-actions fiche-actions-discretes">
        <button class="text-btn" data-share-id="${esc(vu.id)}">🔗 Partager</button>
        <button class="text-btn" data-carte-image="${esc(vu.id)}">🖼 Partager en image</button>
        ${state.confirmDeleteId === vu.id
          ? `<button class="text-btn danger confirm" data-confirm-delete-id="${esc(vu.id)}">✓ Confirmer : retirer de mes vus</button>`
          : `<button class="text-btn danger" data-ask-delete-id="${esc(vu.id)}">🗑 Retirer de mes vus</button>`}
      </div>`;
  } else if (envie && envie.episode_en_cours !== null && envie.episode_en_cours !== undefined) {
    corps = `<p class="fiche-statut-titre">▶ En cours · Ép. ${esc(envie.episode_en_cours)}${envie.episodes_total ? `/${esc(envie.episodes_total)}` : ""}</p>
      <div class="fiche-actions">
        <button class="ghost-btn" data-episode-suivant="${esc(envie.id)}">+1 épisode</button>
        <button class="ghost-btn" data-ecrire-impression="${esc(envie.id)}">✍️ Un mot ?</button>
        <button class="ghost-btn" data-terminer-id="${esc(envie.id)}">✓ Terminé</button>
      </div>`;
  } else if (envie) {
    corps = `<p class="fiche-statut-titre">📌 Dans ma liste à voir</p>
      <div class="fiche-actions">
        <button class="ghost-btn" data-commencer-id="${esc(envie.id)}">▶ Je commence</button>
        <button class="ghost-btn" data-fiche-vu="${esc(d.id)}">✓ Je l'ai vu</button>
      </div>`;
  } else {
    corps = `<p class="fiche-statut-titre">Pas encore dans ton carnet</p>
      <div class="fiche-actions">
        <button class="ghost-btn" data-fiche-commencer="${esc(d.id)}">▶ Je le regarde</button>
        <button class="ghost-btn" data-fiche-avoir="${esc(d.id)}">📌 À voir</button>
        <button class="ghost-btn" data-fiche-vu="${esc(d.id)}">✓ Je l'ai vu</button>
      </div>`;
  }
  return `<section class="fiche-statut"><p class="profil-mini-titre">Pour toi</p>${corps}</section>`;
}

// ============== AMIES : qui a vu ce drama, conversation partagée ==============
// Amies suivies qui ont vu ce drama, avec leur note.
export function amiesQuiOntVu(dramaId) {
  if (!isLoggedIn()) return [];
  const suivis = idsSuivis();
  const membres = new Map((state.membres || []).map((m) => [m.id, m]));
  return (state.notesMembres || [])
    .filter((n) => n.drama_id === dramaId && suivis.has(n.user_id))
    .map((n) => ({ ...n, pseudo: membres.get(n.user_id)?.pseudo || "Une amie", avatar_url: membres.get(n.user_id)?.avatar_url || null }));
}
// Nombre de messages visibles (les miens et ceux de mes amies) dans la conversation d'un drama.
export function nbMessagesConversation(dramaId) {
  const uid = currentUserId(); const suivis = idsSuivis();
  return (state.dramaComments || []).filter((c) => c.drama_id === dramaId && (c.user_id === uid || suivis.has(c.user_id))).length;
}
function boutonConversation(d, classe = "ghost-btn") {
  const n = nbMessagesConversation(d.id);
  return `<button class="${classe} bouton-conversation" data-conversation-drama="${esc(d.id)}" data-titre="${esc(d.titre)}">💬 En parler entre amies${n ? ` · ${n}` : ""}</button>`;
}
// Petits avatars des amies qui ont vu le drama, sur la carte du carnet ; un toucher ouvre la conversation.
function amiesSurCarteHtml(d) {
  const amies = amiesQuiOntVu(d.id);
  if (!amies.length) return "";
  const visibles = amies.slice(0, 3);
  const pastilles = visibles.map((a) => `<span class="amie-pastille" title="${esc(a.pseudo)}">${a.avatar_url
    ? `<img src="${esc(a.avatar_url)}" alt="">`
    : `<span class="amie-initiale">${esc(a.pseudo.charAt(0).toUpperCase())}</span>`}</span>`).join("");
  const resume = amies.length === 1
    ? `${esc(amies[0].pseudo)}${amies[0].note !== null && amies[0].note !== undefined ? ` · ${esc(fmtNote(amies[0].note))}` : ""}`
    : `${amies.length} amies l'ont vu`;
  return `<button class="amies-vu-par" data-stop-propagation="1" data-conversation-drama="${esc(d.id)}" data-titre="${esc(d.titre)}" aria-label="En parler avec les amies qui ont vu ${esc(d.titre)}">
    <span class="amies-pastilles">${pastilles}</span><span class="amies-resume">${resume}</span>${nouveauxMessagesConversation(d.id)
      ? `<span class="amies-nouveaux"><img src="./images/cerisier.svg" alt="" class="ornement-mini"><b>${nouveauxMessagesConversation(d.id)} nouveau${nouveauxMessagesConversation(d.id) > 1 ? "x" : ""}</b></span>`
      : `<span class="amies-bulle">💬${nbMessagesConversation(d.id) ? ` ${nbMessagesConversation(d.id)}` : ""}</span>`}
  </button>`;
}

const ANNEAUX_AMIES = ["#6fb8b0", "#e3b94f", "#e07a96", "#93a6c2", "#c4512e"];
const MOIS_FICHE = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
// Règle de 0 à 10 : la moyenne des amies (perle céladon) et ta note (perle rose).
function regleNotesSvg(moyAmies, maNote) {
  const x = (n) => 8 + (Math.max(0, Math.min(10, n)) / 10) * 310;
  const proches = moyAmies !== null && maNote !== null && Math.abs(x(moyAmies) - x(maNote)) < 70;
  return `<svg class="fiche-regle" viewBox="0 0 326 46" role="img" aria-label="${moyAmies !== null ? `Moyenne des amies ${esc(fmtNote(moyAmies))}` : ""}${maNote !== null ? `, ta note ${esc(fmtNote(maNote))}` : ""}">
    <path d="M8 22 H318" stroke="#aecbe8" stroke-width="3" stroke-linecap="round"/>
    <g font-size="9" fill="#93a6c2" font-family="Inter, sans-serif" text-anchor="middle"><text x="8" y="42">0</text><text x="163" y="42">5</text><text x="318" y="42">10</text></g>
    ${moyAmies !== null ? `<path d="M8 22 H${x(moyAmies)}" stroke="#6fb8b0" stroke-width="3" stroke-linecap="round"/><circle cx="${x(moyAmies)}" cy="22" r="8" fill="#6fb8b0" stroke="#fff" stroke-width="2.5"/>
    <text x="${proches && maNote >= moyAmies ? x(moyAmies) - 6 : x(moyAmies)}" y="10" text-anchor="${proches && maNote >= moyAmies ? "end" : "middle"}" font-size="11" font-weight="700" fill="#2f6f68" font-family="Inter, sans-serif">amies ${esc(fmtNote(moyAmies))}</text>` : ""}
    ${maNote !== null ? `<circle cx="${x(maNote)}" cy="22" r="8" fill="#e07a96" stroke="#fff" stroke-width="2.5"/>
    <text x="${proches && maNote >= moyAmies ? Math.min(x(maNote) + 6, 300) : x(maNote)}" y="10" text-anchor="${proches && maNote >= moyAmies ? "start" : "middle"}" font-size="11" font-weight="700" fill="#d96585" font-family="Inter, sans-serif">toi ${esc(fmtNote(maNote))}</text>` : ""}
  </svg>`;
}

function ficheAmiesHtml(d) {
  const suivis = idsSuivis();
  const pseudo = new Map((state.membres || []).map((m) => [m.id, m.pseudo]));
  const membres = new Map((state.membres || []).map((m) => [m.id, m]));
  const notes = (state.notesMembres || []).filter((n) => suivis.has(n.user_id) && n.drama_id === d.id);
  // En un coup d'œil : combien d'amies l'ont vu, leur moyenne, et la mienne à côté.
  const notees = notes.filter((n) => n.note !== null && n.note !== undefined).map((n) => Number(n.note)).filter((x) => !Number.isNaN(x) && x > 0);
  const moyAmies = notees.length ? Math.round((notees.reduce((s, x) => s + x, 0) / notees.length) * 10) / 10 : null;
  const maNoteBrute = (state.mesEntries || []).find((e) => e.id === d.id)?.note;
  const maNote = maNoteBrute !== null && maNoteBrute !== undefined && maNoteBrute !== "" && Number(maNoteBrute) > 0 ? Number(maNoteBrute) : null;
  const avis = (state.avis || []).filter((a) => suivis.has(a.user_id) && a.drama_id === d.id && a.commentaire);
  const impressions = (state.impressions || []).filter((i) => !i.prive && suivis.has(i.user_id) && memeTitre(i.a_voir?.titre, d.titre)).slice(0, 4);
  // Amies qui le regardent en ce moment (sans l'avoir encore fini).
  const titresEnvies = new Map((state.aVoirCatalogue || []).map((a) => [a.id, a.titre]));
  const enCours = (state.progressionsAmies || []).filter((p) => suivis.has(p.user_id) && !notes.some((n) => n.user_id === p.user_id)
    && memeTitre(titresEnvies.get(p.a_voir_id), d.titre));
  if (!notes.length && !avis.length && !impressions.length && !enCours.length) return "";
  const avisDe = new Map(avis.map((a) => [a.user_id, a]));
  const anneau = (i) => ANNEAUX_AMIES[i % ANNEAUX_AMIES.length];
  const total = notes.length + enCours.length;
  const ligneNote = (n, i) => {
    const a = avisDe.get(n.user_id);
    const quand = n.created_at ? ` <span class="fiche-amie-quand">· fini en ${MOIS_FICHE[new Date(n.created_at).getMonth()]}</span>` : "";
    return `<div class="fiche-amie">
      <span class="fiche-visage" style="--anneau:${anneau(i)}">${avatarMedaillonHtml(membres.get(n.user_id), n.user_id)}<span class="pf-sceau sceau-vu">${n.note === null ? "vu" : esc(fmtNote(n.note))}</span></span>
      <div class="fiche-amie-corps">
        <p class="fiche-amie-nom"><span class="fiche-note" data-open-profil="${esc(n.user_id)}">${esc(pseudo.get(n.user_id) || "Une amie")}</span>${n.chef_doeuvre ? ` ${EVENTAIL_MINI}<span class="fiche-chef">chef-d'œuvre</span>` : quand}</p>
        ${a ? `<p class="fiche-bulle">« ${esc(a.commentaire)} »</p>` : ""}
        ${reactionsHtml("visionnage", n.id, { compact: true })}
      </div>
    </div>`;
  };
  return `<section class="fiche-amies fiche-amies-riche">
    <div class="fiche-amies-bandeau"><p class="profil-mini-titre">Tes amies</p></div>
    <div class="fiche-amies-contenu">
    ${total ? `<p class="fiche-amies-resume">${total === 1 ? "1 amie" : `${total} amies`}${notes.length ? (notes.length === total ? (total === 1 ? " l'a vu" : " l'ont vu") : ` · ${notes.length} l'ont vu`) : " le regardent"}</p>` : ""}
    ${moyAmies !== null || (maNote !== null && notes.length) ? regleNotesSvg(moyAmies, maNote) : ""}
    ${total ? `<div class="fiche-amies-liste">${notes.map(ligneNote).join("")}${enCours.map((p, i) => `<div class="fiche-amie">
      <span class="fiche-visage" style="--anneau:#aecbe8">${avatarMedaillonHtml(membres.get(p.user_id), p.user_id)}</span>
      <div class="fiche-amie-corps"><p class="fiche-amie-nom"><span class="fiche-note" data-open-profil="${esc(p.user_id)}">${esc(pseudo.get(p.user_id) || "Une amie")}</span> <span class="fiche-amie-quand">· en cours${p.episode_en_cours ? `, ép. ${esc(p.episode_en_cours)}` : ""}</span></p></div>
    </div>`).join("")}</div>` : ""}
    ${notes.length && !(state.mesEntries || []).some((e) => e.id === d.id) ? `<div class="fiche-actions">${boutonConversation(d)}</div>` : ""}
    ${avis.filter((a) => !notes.some((n) => n.user_id === a.user_id)).map((a) => `<p class="fiche-citation"><b>${esc(a.profils?.pseudo || "Une amie")}</b> « ${esc(a.commentaire)} »</p>`).join("")}
    ${impressions.map((i) => estSpoiler(i)
      ? `<button class="fiche-citation fiche-spoiler" data-reveler-spoiler="${esc(i.id)}"><b>${esc(i.profils?.pseudo || "Une amie")}</b>${i.episode ? `, ép. ${esc(i.episode)}` : ""} — ⚠️ spoiler, toucher pour lire</button>`
      : `<p class="fiche-citation"><b>${esc(i.profils?.pseudo || "Une amie")}</b>${i.episode ? `, ép. ${esc(i.episode)}` : ""} « ${esc(i.contenu)} »</p>`).join("")}
    </div>
  </section>`;
}

export async function ajouterAVoirDepuisCatalogue(dramaId, { silencieux = false } = {}) {
  const d = (state.entries || []).find((e) => e.id === dramaId);
  if (!d) return;
  try {
    let aVoir = (state.aVoirCatalogue || []).find((a) => memeTitre(a.titre, d.titre));
    if (!aVoir) {
      const { data, error } = await sb.from("a_voir").insert([{
        titre: d.titre, titre_kr: d.titre_kr || null, annee: d.annee || null, scenariste: d.scenariste || null,
        realisateur: d.realisateur || null, acteur: d.acteur || null, actrice: d.actrice || null, poster_url: d.poster_url || null,
        type: d.type === "film" ? "film" : "serie",
      }]).select().single();
      if (error) throw error;
      aVoir = data;
      state.aVoirCatalogue = [...(state.aVoirCatalogue || []), data];
    }
    const { error } = await sb.from("mes_a_voir").upsert({ user_id: currentUserId(), a_voir_id: aVoir.id }, { onConflict: "user_id,a_voir_id", ignoreDuplicates: true });
    if (error) throw error;
    await chargerMesAVoir();
    if (!silencieux) { showToast(`📌 ${d.titre} ajouté à ta liste à voir.`); render(); }
    return true;
  } catch (e) {
    console.error(e);
    showToast("Ajout impossible : vérifie ta connexion, puis réessaie.");
    return false;
  }
}

// Depuis la fiche : « Je le regarde » ouvre le choix de l'épisode où l'on en est.
export function commencerDepuisCatalogue(dramaId) {
  setState({ dramaModal: null, modalStack: [] });
  ouvrirAjoutRapide({ choisi: dramaId, mode: "regarde" });
}
// Ajoute à ma liste et place directement à l'épisode indiqué, dans « En cours ».
export async function regarderAEpisode(dramaId, episode) {
  const d = (state.entries || []).find((e) => e.id === dramaId);
  if (!d) return false;
  const ok = await ajouterAVoirDepuisCatalogue(dramaId, { silencieux: true });
  if (!ok) return false;
  const envie = (state.aVoir || []).find((a) => memeTitre(a.titre, d.titre));
  if (!envie) return false;
  try {
    const n = Math.max(1, Number(episode) || 1);
    await majProgression(envie.id, { episode_en_cours: n, episodes_total: envie.episodes_total || d.episodes || null });
    noterActivite(envie.id);
    showToast(`▶ ${d.titre} : épisode ${n}, dans « En cours ».`, 3500);
    render();
    return true;
  } catch (e) {
    console.error(e);
    showToast("Ajout impossible : vérifie ta connexion, puis réessaie.");
    return false;
  }
}

// ============== EN COURS ==============
// « En cours » = un drama de ma liste à voir dont j'ai commencé les épisodes (mes_a_voir.episode_en_cours).
// Dernière activité sur une série en cours (sur ce téléphone) : la plus récente passe en tête.
const CLE_ACTIVITE = "kdrama_en_cours_activite";
function activites() { try { return JSON.parse(localStorage.getItem(CLE_ACTIVITE) || "{}") || {}; } catch (e) { return {}; } }
function noterActivite(aVoirId) {
  try { const a = activites(); a[aVoirId] = Date.now(); localStorage.setItem(CLE_ACTIVITE, JSON.stringify(a)); } catch (e) { /* ignoré */ }
}
export function enCoursHtml() {
  const act = activites();
  const enCours = (state.aVoir || []).filter((a) => a.episode_en_cours !== null && a.episode_en_cours !== undefined)
    .sort((x, y) => (act[y.id] || 0) - (act[x.id] || 0));
  if (!enCours.length) return "";
  return `<section class="en-cours">
    <p class="profil-mini-titre">▶ En cours</p>
    ${enCours.map((a) => {
      const pct = a.episodes_total ? Math.min(100, Math.round((a.episode_en_cours / a.episodes_total) * 100)) : null;
      return `<div class="en-cours-carte">
        <button type="button" class="en-cours-ouvrir" data-drama-titre="${esc(a.titre)}" aria-label="Ouvrir la fiche de ${esc(a.titre)}">${a.poster_url ? `<img src="${esc(a.poster_url)}" alt="" class="en-cours-affiche">` : `<div class="en-cours-affiche motif-flower">${FLOWER_MOTIF_SVG}</div>`}</button>
        <div class="en-cours-info">
          <button type="button" class="en-cours-titre en-cours-ouvrir" data-drama-titre="${esc(a.titre)}">${esc(a.titre)} <span aria-hidden="true">›</span></button>
          <button class="text-btn en-cours-ep" data-en-cours-total="${esc(a.id)}">Épisode ${esc(a.episode_en_cours)}${a.episodes_total ? ` / ${esc(a.episodes_total)}` : " / ?"}</button>
          ${pct !== null ? `<div class="en-cours-barre"><span style="width:${pct}%"></span></div>` : ""}
          ${diffusionHtml(a)}
          <div class="en-cours-actions">
            <button class="ghost-btn en-cours-plus" data-episode-suivant="${esc(a.id)}">+1 épisode</button>
            <button class="text-btn" data-terminer-id="${esc(a.id)}" style="color:var(--celadon); font-weight:700;">✓ Terminé</button>
          </div>
          <button class="text-btn en-cours-erreur" data-pas-ce-drama="${esc(a.id)}">↺ Ce n'est pas ce drama ?</button>
          ${progressionsAmiesHtml(a)}
          ${journalHtml(a)}
        </div>
      </div>`;
    }).join("")}
  </section>`;
}

async function majProgression(aVoirId, champs) {
  const a = (state.aVoir || []).find((x) => String(x.id) === String(aVoirId));
  if (!a) return null;
  const { error } = await sb.from("mes_a_voir").update(champs).eq("id", a.mes_a_voir_id);
  a._horsLigne = false;
  if (error) {
    // Pas de réseau : gardé sur le téléphone, envoyé au retour de la connexion.
    if (!estErreurReseau(error)) throw error;
    mettreEnAttente({ type: "progression", mesAVoirId: a.mes_a_voir_id, champs: { ...champs } });
    a._horsLigne = true;
  }
  Object.assign(a, champs);
  return a;
}

export async function commencerDrama(aVoirId) {
  try {
    const a = (state.aVoir || []).find((x) => String(x.id) === String(aVoirId));
    if (!a) return;
    const catalogue = (state.entries || []).find((e) => e.titre.trim().toLowerCase() === a.titre.trim().toLowerCase());
    await majProgression(aVoirId, { episode_en_cours: 1, episodes_total: a.episodes_total || catalogue?.episodes || null });
    noterActivite(aVoirId);
    showToast(`▶ ${a.titre} ajouté à « En cours » dans Accueil.`);
    render();
  } catch (e) {
    console.error(e);
    showToast("Impossible de commencer ce drama.");
  }
}

export async function episodeSuivant(aVoirId) {
  try {
    const a = (state.aVoir || []).find((x) => String(x.id) === String(aVoirId));
    if (!a) return;
    const suivant = (a.episode_en_cours || 0) + 1;
    if (a.episodes_total && suivant >= a.episodes_total) {
      await majProgression(aVoirId, { episode_en_cours: a.episodes_total });
      await markAsWatched(a, { noter: true });
      return;
    }
    await majProgression(aVoirId, { episode_en_cours: suivant });
    noterActivite(aVoirId);
    proposerImpression(a);
    const horsLigne = a._horsLigne ? " · envoi au retour du réseau" : "";
    showToastAction(`${a.titre} : épisode ${suivant} ✓${horsLigne}`, "Annuler", async () => {
      try {
        await majProgression(aVoirId, { episode_en_cours: suivant - 1 });
        state.bulleImpression = null;
        showToast(`Retour à l'épisode ${suivant - 1}.`);
      } catch (e) {
        console.error(e);
        showToast("Annulation impossible : vérifie ta connexion, puis réessaie.");
      }
    });
  } catch (e) {
    console.error(e);
    showToast("Mise à jour impossible : vérifie ta connexion, puis réessaie.");
  }
}

// « Ce n'est pas ce drama » : je me suis trompée de série en l'ajoutant.
// La bonne série prend sa place dans « En cours », au même épisode, et récupère tous mes mots.
// L'autre retourne dans « À voir » (avec un bouton pour la retirer de ma liste).
export async function remplacerDrama(ancienAVoirId, dramaId, episode) {
  const ancien = (state.aVoir || []).find((x) => String(x.id) === String(ancienAVoirId));
  const d = (state.entries || []).find((e) => e.id === dramaId);
  if (!ancien || !d) return false;
  if (memeTitre(ancien.titre, d.titre)) { showToast("C'est déjà ce drama-là."); return false; }
  const ok = await ajouterAVoirDepuisCatalogue(dramaId, { silencieux: true });
  if (!ok) return false;
  const bon = (state.aVoir || []).find((a) => memeTitre(a.titre, d.titre));
  if (!bon) return false;
  try {
    const n = Math.max(1, Number(episode) || ancien.episode_en_cours || 1);
    await majProgression(bon.id, { episode_en_cours: n, episodes_total: bon.episodes_total || d.episodes || null });
    const { error } = await sb.from("impressions").update({ a_voir_id: bon.id })
      .eq("user_id", currentUserId()).eq("a_voir_id", ancien.id);
    if (error) throw error;
    state.impressions = (state.impressions || []).map((i) => (i.user_id === currentUserId() && i.a_voir_id === ancien.id
      ? { ...i, a_voir_id: bon.id, a_voir: { id: bon.id, titre: bon.titre, poster_url: bon.poster_url } } : i));
    await majProgression(ancien.id, { episode_en_cours: null });
    noterActivite(bon.id);
    render();
    showToastAction(`▶ ${d.titre} à l'épisode ${n}, avec tes mots. ${ancien.titre} est revenu dans « À voir ».`, `Retirer ${ancien.titre}`, () => deleteAVoirEntry(ancien.id), 9000);
    return true;
  } catch (e) {
    console.error(e);
    showToast("Remplacement impossible : vérifie ta connexion, puis réessaie.");
    return false;
  }
}

export async function terminerDrama(aVoirId) {
  const a = (state.aVoir || []).find((x) => String(x.id) === String(aVoirId));
  if (a) await markAsWatched(a, { noter: true });
}

export async function definirTotalEpisodes(aVoirId) {
  const a = (state.aVoir || []).find((x) => String(x.id) === String(aVoirId));
  if (!a) return;
  const saisie = prompt(`${a.titre} : à quel épisode en es-tu, et combien y en a-t-il ? (ex. 7/16)`, `${a.episode_en_cours}/${a.episodes_total || ""}`);
  if (!saisie) return;
  const m = saisie.match(/^\s*(\d+)\s*(?:\/\s*(\d+))?\s*$/);
  if (!m) { showToast("Écris par exemple 7/16."); return; }
  const ep = Number(m[1]);
  const total = m[2] ? Number(m[2]) : a.episodes_total;
  if (total && ep > total) { showToast("L'épisode dépasse le total."); return; }
  try {
    await majProgression(aVoirId, { episode_en_cours: ep, episodes_total: total || null });
    render();
  } catch (e) {
    console.error(e);
    showToast("Mise à jour impossible : vérifie ta connexion, puis réessaie.");
  }
}

// ============== À VOIR : ce qu'en pensent mes amies ==============
// Amies = les personnes que je suis. « vus » : celles qui l'ont vu (note, chef-d'œuvre) ;
// « envies » : celles qui l'ont aussi dans leur liste à voir.
export function avisAmies(d) {
  const suivis = idsSuivis();
  const pseudo = new Map((state.membres || []).map((m) => [m.id, m.pseudo]));
  const titre = String(d.titre || "").trim().toLowerCase();
  const dramaIds = new Set((state.entries || []).filter((e) => e.titre.trim().toLowerCase() === titre).map((e) => e.id));
  const vus = (state.notesMembres || []).filter((n) => suivis.has(n.user_id) && dramaIds.has(n.drama_id))
    .map((n) => ({ pseudo: pseudo.get(n.user_id) || "Une amie", note: n.note === null ? null : Number(n.note), chef: !!n.chef_doeuvre }));
  const envies = [...new Set((state.activitesAVoir || []).filter((m) => suivis.has(m.user_id) && m.a_voir_id === d.id).map((m) => pseudo.get(m.user_id) || m.profils?.pseudo))].filter(Boolean);
  return { vus, envies };
}

export function scoreAmies(d) {
  const { vus } = avisAmies(d);
  const notes = vus.map((v) => (v.note ?? 7) + (v.chef ? 1 : 0));
  return notes.length ? notes.reduce((s, n) => s + n, 0) / notes.length : null;
}

function avisAmiesHtml(d) {
  const { vus, envies } = avisAmies(d);
  if (!vus.length && !envies.length) return "";
  const parts = [];
  if (vus.length) parts.push(vus.map((v) => `${esc(v.pseudo)}${v.note !== null ? ` ${esc(fmtNote(v.note))}` : " l'a vu"}${v.chef ? " " + EVENTAIL_MINI : ""}`).join(" · "));
  if (envies.length) parts.push(`${envies.map(esc).join(", ")} ${envies.length > 1 ? "veulent" : "veut"} aussi le voir`);
  return `<p class="avis-amies">👭 ${parts.join(" — ")}</p>`;
}
