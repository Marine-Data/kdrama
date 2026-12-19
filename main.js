import { renderNouveautes, attachNouveautesListeners } from './nouveautes.js';
import { actualiserDiffusions } from './diffusion.js';
import { installerHorsLigne, envoyerEnAttente } from './hors-ligne.js';
import { accueilDejaVu, renderAccueil } from "./onboarding.js";
import { installerEcouteursTendances } from "./tendances-plus.js";
import { lireInvitationDepuisURL, installerEcouteursEnsemble, renderRecap, maProgression, estSpoilerPourMoi, etiquetteAvancement, reactionsHtml } from "./ensemble.js";
lireInvitationDepuisURL();
installerEcouteursEnsemble();
installerEcouteursTendances();
import { renderDeezerMiniPlayer, loadOstLeaderboard, attachDeezerListeners, renderOstView, attachOstListeners, toggleDeezerMiniPlayer } from './ost.js';
import { surveillerAvatars } from './avatars.js';
import { renderImpressionComposer, renderBulleImpression, attachImpressionListeners } from './impressions.js';
import { installerEcransVides } from './ambiances.js';
import { renderAvis, installerAvis } from './avis.js';
import { installerNavPlus, renderActionsRapides, nouveautesFil, quizAFaire, marquerFilVu } from './nav-plus.js';
import { installerCarnetPlus, renderImport, boutonModeSoirHtml, basculerModeSoir } from './carnet-plus.js';
import { installerBilan, renderBilan, renderInvitationBilan, proposerBilan } from './bilan.js';
import { renderAllumer, installerAllumer } from './allumer.js';
import { suivreNavigation, installerNavigation, installerGlisserPourFermer, memoriserPositions, positionOnglet } from './navigation.js';
import { renderRechercheGlobale, attachRechercheGlobaleListeners } from './recherche.js';
import { renderChoixCasting, attachChoixCastingListeners, ouvrirChoixCasting, nomAffiche } from './casting.js';
import { renderMenuModeration, renderSignalements, attachModerationListeners, boutonModeration, estBloque } from './moderation.js';
import { chargerMesJoursQuiz } from './jeux.js';
import { renderPremierPas, renderAjoutRapide, ouvrirAjoutRapide, renderNotifications, memoriserNonLues, suivreDefilement, attachUxListeners } from './ux.js';
import { initAuth, renderAuthModal, attachAuthModalListeners, loadProfilCourant, renderPushPromptBanner } from './auth.js';
import { renderTierlistViewerModal, attachTierlistViewerListeners, loadTierlists, getTierlistLikeCount, renderTierlistsView, renderTierlistBuilder, renderTierlistFormSheet, attachTierlistListeners } from './tierlist.js';
import { loadQuizDuJour, loadLeaderboardQuiz, renderQuizView, renderHistoriqueQuizModal, attachQuizListeners } from './quiz.js';
import { ouvrirCadeau, fermerCadeau, ouvrirCollection, ouvrirRechercheProfil, loadCommunaute, chargerMaCollectionActeurs, chargerNotificationsSuggestions, chargerNotificationsAbonnements, chargerNotificationsInteractions, renderCommunauteView, renderAbonnementsView, renderJeuxView, renderProfilPublicView, renderComposerSheet, renderRechercheProfilModal, attachCommunauteListeners, ajouterDepuisSuggestion, envoyerSuggestion, fermerCollection, fermerNotifSuggestions, fermerRechercheProfil, fermerSuggererA, getNotificationsNonLues, lancerRechercheProfilDebounced, marquerAbonnementsVus, marquerInteractionsVues, marquerSuggestionsVues, openComposer, openProfilPublic, ouvrirNotifSuggestions, ouvrirSuggererA, ouvrirCommentairesEntry, carnetEnteteHtml, carnetOngletsHtml, renderCarnetAvisView, reglagesHtml } from './social.js';
import { openNew, openEdit, closeForm, updateDraft, attachCastingResultListeners, renderCastingSelector, handlePosterUpload, removePoster, saveDraft, searchPosterOnline, searchPersonPhotoOnline, getTmdbApiKey, setTmdbApiKey, demanderCleTmdbSiAbsente, rechercherSurTmdb, appliquerResultatTmdb, importerCatalogueTmdb, renderTmdbKeyModal, renderTmdbSearchResults, shareDrama, deleteEntry, openNewAVoir, openEditAVoir, closeAVoirForm, updateAVoirDraft, handleAVoirPosterUpload, removeAVoirPoster, saveAVoirDraft, deleteAVoirEntry, exportData, surpriseMe, markAsWatched, uploadAvatar, uploadPersonPhoto, enregistrerModificationPersonne, fusionnerPersonneEnDouble, toggleEstIdole, getFilteredEntries, getAvailableDecades, getStats, renderListView, renderListResults, renderGridContent, renderYearDramaList, renderTrendsNavDrawer, attachTrendsNavDrawerListeners, attachCarnetListeners, renderTrendsView, enFilms, renderTrendsSections, renderAVoirView, renderAVoirFormSheet, renderFormSheet, renderPersonModal, ajouterPersonneAuCasting, retirerPersonneDuCasting, renderDramaModal } from './catalogue.js';
import { attachAutresDramasListeners } from './filmo-tmdb.js';
import { renderFusionDrama, attachFusionDramaListeners } from './fusion-drama.js';
import { renderFilmsPreferes, attachFilmsPreferesListeners } from './films-preferes.js';
import { renderAccueilView, attachAccueilListeners } from './accueil.js';
import { ICONE_ACCUEIL, ICONE_CARNET, ICONE_COMMUNAUTE, ICONE_JEUX, ICONE_QUIZ, ICONE_OST, ICONE_TIERLIST, EVENTAIL_MINI, SCEAU_AJOUT, ICONE_LOUPE } from './icones.js';

// ============== CONFIG ==============
const SUPABASE_URL = "https://osqyczwawbbwjwaubtvc.supabase.co";
const SUPABASE_KEY = "sb_publishable_Z4ykq9R8uYhtrAks301TPA_ujR1K2VB";
export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const BUCKET = "kdrama-images";

const SEED = JSON.parse(`[{"titre": "The 1st Shop of Coffee Prince", "titre_kr": "커피프린스 1호점", "annee": 2007, "scenariste": "Lee Jung-ah, Jang Hyun-joo", "realisateur": "Lee Yoon-jung", "acteur": "Gong Yoo", "actrice": "Yoon Eun-hye", "note": 7, "episodes": 17, "duree": 60}, {"titre": "Reply 1988", "titre_kr": "응답하라 1988", "annee": 2015, "scenariste": "Lee Woo-jung", "realisateur": "Shin Won-ho", "acteur": "Park Bo-gum", "actrice": "Hyeri, Ra Mi-ran", "note": 4, "episodes": null, "duree": null}, {"titre": "Descendants of the Sun", "titre_kr": "태양의 후예", "annee": 2016, "scenariste": "Kim Eun-sook, Kim Won-seok", "realisateur": "Lee Eung-bok, Baek Sang-hoon", "acteur": "Song Joong-ki", "actrice": "Song Hye-kyo", "note": 4, "episodes": 16, "duree": 60}, {"titre": "Strong Girl Bong-soon", "titre_kr": "힘쎈여자 도봉순", "annee": 2017, "scenariste": "Baek Mi-kyeong", "realisateur": "Lee Hyung-min", "acteur": "Park Hyung-sik", "actrice": "Park Bo-young", "note": 7, "episodes": 16, "duree": 65}, {"titre": "Fight for My Way", "titre_kr": "쌈 마이웨이", "annee": 2017, "scenariste": "Im Sang-choon", "realisateur": "Lee Na-jeong", "acteur": "Park Seo-joon", "actrice": "Kim Ji-won", "note": 10, "episodes": 16, "duree": 60}, {"titre": "Because This Is My First Life", "titre_kr": "이번 생은 처음이라", "annee": 2017, "scenariste": "Yoon Nan-joong", "realisateur": "Park Joon-hwa", "acteur": "Lee Min-ki", "actrice": "Jung So-min", "note": 6, "episodes": 16, "duree": 60}, {"titre": "Suspicious Partner", "titre_kr": "수상한 파트너", "annee": 2017, "scenariste": "Kwon Ki-young", "realisateur": "Park Sun-ho", "acteur": "Ji Chang-wook", "actrice": "Nam Ji-hyun", "note": 7, "episodes": 20, "duree": 70}, {"titre": "What's Wrong with Secretary Kim", "titre_kr": "김비서가 왜 그럴까", "annee": 2018, "scenariste": "Jung Eun-young", "realisateur": "Park Joon-hwa", "acteur": "Park Seo-joon", "actrice": "Park Min-young", "note": 7, "episodes": 16, "duree": 65}, {"titre": "Clean With Passion for Now", "titre_kr": "일단 뜨겁게 청소하라", "annee": 2018, "scenariste": "Han Hee-jung", "realisateur": "No Jong-chan", "acteur": "Yoon Kyun-sang", "actrice": "Kim Yoo-jung", "note": 6, "episodes": 16, "duree": 60}, {"titre": "100 days my prince", "titre_kr": "백일의 낭군님", "annee": 2018, "scenariste": "No Ji-sul", "realisateur": "Lee Jong-jae, Nam Sung-woo", "acteur": "Kim Seon-ho", "actrice": null, "note": 5, "episodes": 16, "duree": 75}, {"titre": "Her Private Life", "titre_kr": "그녀의 사생활", "annee": 2019, "scenariste": "Kim Hye-young", "realisateur": "Hong Jong-chan", "acteur": "Kim Jae-wook", "actrice": "Park Min-young", "note": 6, "episodes": 16, "duree": 60}, {"titre": "Crash Landing on You", "titre_kr": "사랑의 불시착", "annee": 2019, "scenariste": "Park Ji-eun", "realisateur": "Lee Jung-hyo", "acteur": "Hyun Bin", "actrice": "Son Ye-jin", "note": 10, "episodes": 16, "duree": 70}, {"titre": "Backstreet Rookie", "titre_kr": "편의점 샛별이", "annee": 2020, "scenariste": "Son Geun-joo", "realisateur": "Lee Myung-woo", "acteur": "Ji Chang-wook", "actrice": "Kim Yoo-jung", "note": 10, "episodes": 16, "duree": 60}, {"titre": "True Beauty", "titre_kr": "여신강림", "annee": 2020, "scenariste": "Lee Si-eun", "realisateur": "Kim Sang-hyeop", "acteur": "Cha Eun-woo", "actrice": "Moon Ga-young", "note": 10, "episodes": 16, "duree": 60}, {"titre": "Itaewon Class", "titre_kr": "이태원 클라쓰", "annee": 2020, "scenariste": "Jo Gwang-jin", "realisateur": "Kim Sung-yoon", "acteur": "Park Seo-joon", "actrice": "Kim Da-mi", "note": 9, "episodes": 16, "duree": 70}, {"titre": "Record of Youth", "titre_kr": "청춘기록", "annee": 2020, "scenariste": "Ha Myung-hee", "realisateur": "Ahn Gil-ho", "acteur": "Park Bo-gum", "actrice": "Park So-dam", "note": 5, "episodes": 16, "duree": 70}, {"titre": "Lovestruck in the city", "titre_kr": "도시남녀의 사랑법", "annee": 2020, "scenariste": "Jung Hyun-jung, Jung Da-yun", "realisateur": "Park Shin-woo", "acteur": "Ji Chang-wook", "actrice": "Kim Ji-won", "note": 10, "episodes": 17, "duree": 30}, {"titre": "Start-up", "titre_kr": "스타트업", "annee": 2020, "scenariste": "Park Hye-ryun", "realisateur": "Oh Chung-hwan", "acteur": "Kim Seon-ho", "actrice": "Bae Suzy", "note": 4, "episodes": 16, "duree": 80}, {"titre": "Vincenzo", "titre_kr": "빈센조", "annee": 2021, "scenariste": "Park Jae-bum", "realisateur": "Kim Hee-won", "acteur": "Song Joong-ki", "actrice": "Jeon Yeo-been", "note": 7, "episodes": 20, "duree": 75}, {"titre": "Hometown Cha-Cha-Cha", "titre_kr": "갯마을 차차차", "annee": 2021, "scenariste": "Shin Ha-eun", "realisateur": "Yoo Je-won", "acteur": "Kim Seon-ho", "actrice": "Shin Min-a", "note": 10, "episodes": 16, "duree": 75}, {"titre": "Doom at Your Service", "titre_kr": "어느 날 우리 집 현관으로 멸망이 들어왔다", "annee": 2021, "scenariste": "Im Me-a-ri", "realisateur": "Kwon Young-il", "acteur": "Seo In-guk", "actrice": "Park Bo-young", "note": 3, "episodes": 16, "duree": 60}, {"titre": "Taxi Driver", "titre_kr": "모범택시", "annee": 2021, "scenariste": "Oh Sang-ho, Lee Ji-hyun", "realisateur": "Park Joon-woo", "acteur": "Lee Je-hoon", "actrice": "Pyo Ye-jin", "note": 5, "episodes": 16, "duree": 60}, {"titre": "My Liberation Notes", "titre_kr": "나의 해방일지", "annee": 2022, "scenariste": "Park Hae-young", "realisateur": "Kim Seok-yoon", "acteur": "Son Suk-ku", "actrice": "Kim Ji-won", "note": 8, "episodes": 16, "duree": 70}, {"titre": "The Glory", "titre_kr": "더 글로리", "annee": 2022, "scenariste": "Kim Eun-sook", "realisateur": "Ahn Gil-ho", "acteur": "Lee Do-hyun", "actrice": "Song Hye-kyo", "note": 10, "episodes": 16, "duree": 60}, {"titre": "Juvenile Justice", "titre_kr": "소년 심판", "annee": 2022, "scenariste": "Kim Min-seok", "realisateur": "Hong Jong-chan", "acteur": "Kim Mu-yeol", "actrice": "Kim Hye-soo", "note": 4, "episodes": 10, "duree": 60}, {"titre": "Café Minamdang", "titre_kr": "미남당", "annee": 2022, "scenariste": "Park Hye-jin", "realisateur": "Go Jae-hyun", "acteur": "Seo In-guk", "actrice": "Oh Yeon-seo", "note": 2, "episodes": 18, "duree": 70}, {"titre": "A Good Day to Be a Dog", "titre_kr": "오늘도 사랑스럽개", "annee": 2023, "scenariste": "Baek In-ah", "realisateur": "Kim Dae-woong", "acteur": "Cha Eun-woo", "actrice": "Park Gyu-young", "note": 6, "episodes": 14, "duree": 45}, {"titre": "Delivery Man", "titre_kr": "딜리버리맨", "annee": 2023, "scenariste": "Joo Hyo-jin", "realisateur": "Kang Sol", "acteur": "Yoon Chan-young", "actrice": "Bang Min-ah", "note": 3, "episodes": 12, "duree": 60}, {"titre": "Dream", "titre_kr": "드림", "annee": 2023, "scenariste": "Lee Byeong-heon", "realisateur": "Lee Byeong-heon", "acteur": "Park Seo-joon", "actrice": "IU (Lee Ji-eun)", "note": 6, "episodes": 1, "duree": 125}, {"titre": "Welcome to Samdal-ri", "titre_kr": "웰컴투 삼달리", "annee": 2023, "scenariste": "Kwon Hye-joo", "realisateur": "Cha Young-hoon", "acteur": "Ji Chang-wook", "actrice": "Shin Hae-sun", "note": 9, "episodes": 16, "duree": 69}, {"titre": "Crash course in romance", "titre_kr": "일타 스캔들", "annee": 2023, "scenariste": "Yang Hee-seung", "realisateur": "Yoo Je-won", "acteur": "Jeong Kyeong-ho", "actrice": "Jeon Do-yeon", "note": 7, "episodes": 16, "duree": 70}, {"titre": "Wonderland", "titre_kr": "원더랜드", "annee": 2024, "scenariste": "Kim Tae-yong", "realisateur": "Kim Tae-yong", "acteur": "Gong Yoo", "actrice": "Tang Wei / Bae Suzy", "note": 8, "episodes": 1, "duree": 115}, {"titre": "Officers Black Belt", "titre_kr": "오피서 블랙 벨트", "annee": 2024, "scenariste": "Jason Kim", "realisateur": "Jason Kim", "acteur": "Kim Woo-bin", "actrice": null, "note": 6, "episodes": 1, "duree": 120}, {"titre": "Study Group", "titre_kr": "스터디 그룹", "annee": 2024, "scenariste": "Jang Ho-jin", "realisateur": "Lee Jang-hoon", "acteur": "Hwang Min-hyun", "actrice": "Han Ji-won", "note": 5, "episodes": 8, "duree": 50}, {"titre": "Queen of tears", "titre_kr": "눈물의 여왕", "annee": 2024, "scenariste": "Park Ji-eun", "realisateur": "Kim Hee-won, Jang Young-woo", "acteur": "Kim Soo-hyun", "actrice": "Kim Ji-won", "note": 8, "episodes": 16, "duree": 75}, {"titre": "Lovely Runner", "titre_kr": "선재 업고 튀어", "annee": 2024, "scenariste": "Lee Si-eun", "realisateur": "Yoon Jong-ho", "acteur": "Byeon Woo-seok", "actrice": "Kim Hye-yoon", "note": 8, "episodes": 16, "duree": 70}, {"titre": "Life Gives You Tangerines", "titre_kr": "라이프 기브스 유 탄제린", "annee": 2025, "scenariste": "Im Sang-choon", "realisateur": "Kim Won-seok", "acteur": "Park Bo-gum", "actrice": "IU (Lee Ji-eun)", "note": 10, "episodes": 12, "duree": 60}, {"titre": "Our unwritten Seoul", "titre_kr": "미지의 서울", "annee": 2025, "scenariste": "Lee Kang", "realisateur": "Park Shin-woo", "acteur": "Park Jin-young", "actrice": "Park Bo-young", "note": 5, "episodes": 12, "duree": 70}, {"titre": "The winning try", "titre_kr": "트라이: 우리는 기적이 된다", "annee": 2025, "scenariste": "Lim Jin-ah", "realisateur": "Jang Yeong-seok", "acteur": "Yoon Kye-sang", "actrice": "Im Se-mi", "note": null, "episodes": 12, "duree": 70}, {"titre": "La Vie rêvée de M. Kim", "titre_kr": "서울 자가에 대기업 다니는 김 부장 이야기", "annee": 2025, "scenariste": "Kim Hong-ki, Yoon Hye-sung", "realisateur": "Jo Hyun-tak", "acteur": "Ryoo Seung-ryong", "actrice": "Myung Se-bin", "note": 10, "episodes": 12, "duree": 61}, {"titre": "Boyfriend on Demand", "titre_kr": "월간남친", "annee": 2026, "scenariste": "Namgung Do-young", "realisateur": "Kim Jung-sik", "acteur": "Seo In-guk", "actrice": "Jisoo", "note": 5, "episodes": 10, "duree": 60}, {"titre": "Perfect Crown", "titre_kr": "21세기 대군부인", "annee": 2026, "scenariste": "Yoo Ji-won", "realisateur": "Park Joon-hwa, Bae Hee-young", "acteur": "Byeon Woo-seok", "actrice": "IU", "note": 6, "episodes": 12, "duree": 72}, {"titre": "We are all trying here", "titre_kr": "모두가 자신의 무가치함과 싸우고 있다", "annee": 2026, "scenariste": "Park Hae-young", "realisateur": "Cha Young-hoon", "acteur": "Koo Kyo-hwan", "actrice": "Go Youn-jung", "note": 7, "episodes": 12, "duree": 70}, {"titre": "Can this love be translated ?", "titre_kr": "이 사랑 통역 되나요?", "annee": 2026, "scenariste": "Hong Jung-eun, Hong Mi-ran", "realisateur": "Yoo Young-eun", "acteur": "Kim Seon-ho", "actrice": "Go Youn-jung", "note": 7, "episodes": 12, "duree": 65}]`);

// ============== STATE ==============
export let state = {
  loading: true,
  entries: [],       // CATALOGUE COMMUN (table `dramas`, métadonnées factuelles)
  mesVisionnages: [],   // lignes brutes `mes_visionnages` de l'utilisateur courant
  mesEntries: [],        // jointure visionnages+catalogue, même format que l'ancien `entries` (pour computeTrends/getStats)
  mesVisionnagesTous: [], // tous les visionnages (tous users), pour la note de référence du catalogue
  aVoirCatalogue: [],      // CATALOGUE COMMUN d'envies suggérées (table `a_voir`)
  mesAVoirIds: [],          // ids `a_voir` que l'utilisateur courant a dans sa liste perso
  people: [],
  // Index drama_id -> [{id, nom, role, ordre, photo_url}], peuplé par
  // chargerDramaPersonnes() ; voir enrichirDramasAvecPersonnes().
  dramaPersonnesMap: {},
  aVoir: [],
  activeTab: "accueil", // on ouvre sur ce qui bouge aujourd'hui : en cours, diffusions, récaps
  trendsNavOpen: false,
  query: "",
  sortBy: "note-desc",
  expandedId: null,
  showForm: false,
  editingId: null,
  draft: emptyDraft(),
  // Texte tapé dans chaque champ de recherche du sélecteur de casting
  // (un par rôle), et personne en cours de création (nom déjà tapé
  // mais pas encore confirmé) — voir renderCastingSelector().
  castingSearchQuery: { acteur: "", actrice: "", scenariste: "", realisateur: "" },
  confirmDeleteId: null,
  imageProcessing: false,
  toastMsg: null,
  trendsRole: "acteur",
  personModal: null,
  // Formulaire d'édition de la fiche personne (nom + rôle) : null
  // quand fermé, sinon { id, nom, role } (brouillon en cours d'édition).
  editingPersonneDraft: null,
  editingPersonneError: null,
  editingPersonneFusion: null,
  // Pile de navigation entre fiche drama <-> fiche personne : quand on
  // ouvre une fiche depuis une autre (ex. clic sur un acteur depuis la
  // fiche drama), on empile ici l'état qu'on quitte ({type, value}),
  // pour pouvoir y revenir avec un bouton "retour" plutôt que de la
  // perdre. Vidée quand on ferme complètement (bouton ✕).
  modalStack: [],
  expandedAVoirId: null,
  showAVoirForm: false,
  editingAVoirId: null,
  aVoirDraft: emptyAVoirDraft(),
  confirmDeleteAVoirId: null,
  dramaModal: null,
  selectedYear: null,
  selectedNoteFiltre: null,
  searchHadFocus: false,
  viewMode: "grille", // "grille" (rouleaux) | "liste"
  filterDecade: "",
  filterMinNote: "",
  filterScenariste: "",
  filterIdoles: false,
  showFilters: false,
  confirmDuplicateAdd: false,

  // ---- Auth ----
  session: null,
  profil: null,
  // Sur un téléphone où personne ne s'est jamais connecté, on ouvre directement l'inscription.
  authScreen: (() => {
    try {
      const deja = localStorage.getItem("kdrama_deja_connecte") || Object.keys(localStorage).some((k) => k.startsWith("sb-") && k.endsWith("-auth-token"));
      return deja ? "login" : "signup";
    } catch (e) { return "login"; }
  })(),
  authForm: { email: "", password: "", pseudo: "" },
  authError: null,
  authLoading: false,
  showAuthModal: false,

  // ---- Communauté ----
  avis: [],
  activitesAVoir: [],
  avisLikes: [],
  cadeauxLikes: [],
  cadeauxComments: [],
  abonnements: [],
  // Les 20 derniers profils créés, utilisés pour afficher une carte
  // "X a rejoint le carnet" dans le fil communauté — sans ça, un
  // compte qui vient d'être créé et n'a encore aucune activité
  // (avis, tierlist...) est invisible nulle part dans le fil.
  nouveauxInscrits: [],
  // Cadeaux gagnés récemment par tout le monde (catalogue commun),
  // pour la carte "X a gagné [acteur]" dans le fil — voir loadCommunaute().
  activitesCadeaux: [],
  feedFilter: "suivis",
  // Système de cadeaux (acteurs gagnés en terminant une tierlist ou
  // un quiz) : ma collection (chargée au démarrage), et le cadeau en
  // cours d'ouverture (null tant que personne n'en a gagné un dans
  // cette session).
  maCollectionActeurs: [],
  cadeauEnCours: null, // { personne: {id, nom, role, photo_url}, ouvert: bool }
  collectionModalOpen: false,
  // Modale de commentaires sur une entrée "vu" ou "à voir" d'un profil
  // (likes/commentaires des autres) : null tant que fermée, sinon
  // { kind: "visionnage"|"a_voir", targetId, titre, ownerId, draft }.
  entryCommentModal: null,
  // Notifications "quelqu'un a aimé/commenté ton vu ou ton à voir",
  // même principe que notifAbonnementsData / notifSuggestionsData.
  notifInteractionsData: [],
  // Modale "Envies de mes abonnés" (piocher dans leur liste à voir) :
  // null tant que fermée, sinon tableau d'items {a_voir item, pseudo, avatar_url, user_id}.
  enviesAbonnesOpen: false,
  enviesAbonnesData: null,
  enviesAbonnesLoading: false,
  // Sélecteur "Suggérer à..." ouvert depuis une fiche drama : null
  // fermé, sinon { sourceType: "drama"|"avoir", drama } en cours de
  // suggestion à un abonné.
  suggererADraft: null,
  // Cloche de notifications (suggestions reçues + nouveaux abonnés) :
  // compteur non lu + liste complète, chargés au démarrage et
  // rafraîchis périodiquement. Les deux types sont fusionnés dans la
  // même cloche/modale (notifSuggestionsData garde son nom historique
  // mais ne contient plus que les suggestions ; notifAbonnementsData
  // contient les nouveaux abonnés, et les deux sont combinés à
  // l'affichage — voir getNotificationsNonLues()/renderNotifSuggestionsModal()).
  notifSuggestionsOpen: false,
  notifSuggestionsData: [],
  notifAbonnementsData: [],
  // Modale "Chercher un profil" (par pseudo) : permet de trouver et
  // s'abonner à quelqu'un qui n'a encore aucune activité visible dans
  // le fil (ex. un compte qui vient d'être créé).
  rechercheProfilOpen: false,
  rechercheProfilQuery: "",
  rechercheProfilResultats: [],
  rechercheProfilLoading: false,
  // Modale liste "Abonnés"/"Abonnements" d'un profil : null fermée,
  // sinon { mode: "abonnes"|"abonnements", profils: [...], loading }.
  listeAbonnesModal: null,
  composerOpen: false,
  composerDramaId: "",
  composerNote: "",
  composerCommentaire: "",
  profilPublicId: null,
  profilPublicData: null,
  profilRetourTab: "communaute", // onglet vers lequel revenir avec le bouton ← Retour de la fiche profil
  // "default" (jamais demandé) | "granted" | "denied" | "unsupported"
  pushPermissionStatus: ("Notification" in window) ? Notification.permission : "unsupported",

  // ---- Tierlists ----
  tierlists: [],
  tierlistLikes: [],
  showTierlistForm: false,
  tierlistFormStep: "choix",
  tierlistDraft: { id: null, titre: "", theme: "", description: "", est_publique: false, sourceType: "drama", niveaux: null },
  editingTierlistId: null,
  editingTierlistNiveaux: null,
  builderItems: [],
  builderPool: [],
  builderSearchQuery: "",
  builderSearchHadFocus: false,
  tierlistsSort: "populaires",
  tierlistViewerOpen: false,
  tierlistViewerHtml: "",
  tierlistViewerId: null,
  tierlistComments: [],
  tierlistCommentLikes: [],
  tierlistCommentDraft: "",
  tierlistCommentNote: "",

  // ---- Quiz quotidien ----
  questionsAujourdhui: [],
  quizEnCours: false,
  quizIndex: 0,
  quizReponses: [],
  quizChoixActuel: null,
  quizTermine: false,
  quizScoreDuJour: null,
  quizReponsesDuJour: null,
  quizRecapVisible: false,
  leaderboardQuiz: [],
  leaderboardPeriode: "jour",
  // Modale "Mes quiz passés" : null fermée, sinon { loading, quizPasses: [{date, score, detailVisible, questions: [...]}] }.
  historiqueQuizModal: null,

  // ---- OST Challenge ----
  ostMode: "ecoute", // "ecoute" | "correspondance"
  widgetSimplePlaylistId: null,
  showChangerPlaylistOst: false,
  playlistLienInput: "",
  ostRoundsTotal: 6,
  ostEnCours: false,
  ostIndex: 0,
  // ---- Mini-lecteur Deezer flottant (persistant, hors de #app) ----
  // miniPlayerOpen ne déclenche QUE renderDeezerMiniPlayer(), jamais
  // render() global — voir le commentaire sur #deezer-mini-player.
  miniPlayerOpen: false,
  miniPlayerPlaylistId: null, // null => OST_PLAYLIST_DEFAUT
  miniPlayerShowChange: false,
  miniPlayerLienInput: "",
  miniPlayerError: null,
  ostScore: 0,
  ostQuestions: [],
  ostTermine: false,
  ostLeaderboard: [],
  ostError: null,

  // ---- TMDB ----
  showTmdbKeyModal: false,
  tmdbSearchLoading: false,
  tmdbSearchResults: [],
  tmdbImportEnCours: false,
  tmdbImportProgress: 0,
  tmdbImportTotal: 0,
};

// Mention « chef-d'œuvre », choisie librement par chaque membre sur ses dramas vus.
export const BADGE_CHEF = `<span class="badge-chef">${EVENTAIL_MINI} Chef-d'œuvre</span>`;

export function emptyDraft() {
  return {
    id: null, visionnage_id: null, titre: "", titre_kr: "", annee: "", scenariste: "", realisateur: "", acteur: "", actrice: "",
    note: "", episodes: "", duree: "", poster_url: "", date_visionnage: "", chef_doeuvre: false, mode: "vu", episode: 1, liens_plateformes: [],
    // Casting structuré pour le nouveau sélecteur de personnes : un
    // tableau {id, nom} par rôle (id null = personne pas encore créée
    // en base, sera créée à l'enregistrement). Les champs texte
    // ci-dessus (scenariste, realisateur, acteur, actrice) restent
    // remplis par TMDB pour compatibilité, mais ne sont plus la
    // source d'enregistrement — voir saveDraft().
    castingSelection: { acteur: [], actrice: [], scenariste: [], realisateur: [] },
  };
}

export function emptyAVoirDraft() {
  return { id: null, mes_a_voir_id: null, titre: "", titre_kr: "", annee: "", scenariste: "", realisateur: "", acteur: "", actrice: "", resume: "", poster_url: "" };
}

// Remet une position de défilement sans animation. La page a
// `scroll-behavior: smooth` (style.css) : un simple scrollTo faisait glisser
// toute la page à chaque rendu ou changement d'onglet, et si le header se
// repliait pendant la glissade, on atterrissait ailleurs.
function remettreDefilement(x, y) {
  if (Math.round(window.scrollX) === Math.round(x) && Math.round(window.scrollY) === Math.round(y)) return;
  window.scrollTo({ left: x, top: y, behavior: "instant" });
}

export function setState(patch) {
  const avant = state;
  state = { ...state, ...patch };
  // Fiche ouverte depuis « Chercher » : en la fermant, on retrouve la recherche
  // telle qu'on l'avait laissée (texte, filtres) plutôt que la page dessous.
  // Si on part ailleurs (autre onglet, formulaire…), on oublie ce retour.
  if (state.retourRecherche) {
    const ficheFermee = (avant.dramaModal || avant.personModal) && !state.dramaModal && !state.personModal;
    if (state.activeTab !== avant.activeTab || state.rechercheGlobale) state.retourRecherche = null;
    else if (ficheFermee) {
      const autreFenetre = state.showForm || state.showAVoirForm || state.ajoutRapide || state.showAuthModal || state.importListe;
      if (!autreFenetre) state.rechercheGlobale = { ...state.retourRecherche };
      state.retourRecherche = null;
    }
  }
  // render() reconstruit tout le DOM via innerHTML, ce qui fait perdre
  // la position de scroll (la page "saute" en haut à chaque frappe,
  // par ex. dans la recherche du réservoir de tierlist). On mémorise
  // la position avant le re-render et on la restaure juste après.
  const scrollX = window.scrollX;
  const scrollY = window.scrollY;
  const ongletAvant = ongletAffiche;
  render();
  // Changement d'onglet : on retrouve la position où on avait laissé ce nouvel onglet.
  if (state.activeTab !== ongletAvant) {
    // Le header est replié quand on a quitté l'onglet plus bas : on le replie
    // AVANT de restaurer la position, sinon il se replie juste après et décale
    // tout de sa hauteur (on retombait deux cartes plus haut).
    const cible = positionOnglet(state.activeTab);
    const header = document.querySelector(".app-header");
    if (header && cible > ecartHeader() + 60 && !header.classList.contains("compact")) { headerScrolledState = true; header.classList.add("scrolled"); }
    remettreDefilement(0, cible);
  }
  else remettreDefilement(scrollX, scrollY);
}

let ongletAffiche = null;
let toastTimer = null;
let actionToast = null;
export function showToast(msg, duree = 2600) {
  actionToast = null;
  setState({ toastMsg: msg, toastAction: null });
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => setState({ toastMsg: null, toastAction: null }), duree);
}
// Message avec un bouton (ex. « Annuler ») qui reste quelques secondes.
export function showToastAction(msg, libelle, action, duree = 6000) {
  actionToast = action;
  setState({ toastMsg: msg, toastAction: libelle });
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { actionToast = null; setState({ toastMsg: null, toastAction: null }); }, duree);
}
export async function declencherActionToast() {
  const f = actionToast;
  actionToast = null;
  if (toastTimer) clearTimeout(toastTimer);
  setState({ toastMsg: null, toastAction: null });
  if (f) await f();
}

// Désactive un bouton et change son texte pendant l'exécution d'une
// action asynchrone (évite les doubles clics — double tierlist créée,
// double avis publié, etc.), puis le restaure systématiquement à la
// fin (succès ou échec), y compris si l'action lève une exception.
// N'agit que sur le DOM directement (pas setState), pour rester léger
// et ne provoquer aucun re-render parasite.
export async function avecBoutonDesactive(boutonId, texteEnCours, action) {
  const btn = document.getElementById(boutonId);
  const texteOriginal = btn ? btn.textContent : null;
  if (btn) { btn.disabled = true; btn.textContent = texteEnCours; }
  try {
    await action();
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = texteOriginal; }
  }
}

// ============== DATA LOADING ==============

// Reconstruit, pour chaque drama, les champs texte historiques
// (acteur, actrice, scenariste, realisateur) à partir de la nouvelle
// table de liaison drama_personnes + personnes, plutôt que depuis les
// colonnes texte brutes de "dramas" (qui restent en base comme filet
// de sécurité mais ne sont plus la source de vérité). Cela permet à
// tout le code existant qui lit d.acteur / d.actrice / etc. de
// continuer à fonctionner sans modification, tout en bénéficiant de
// la correction d'un nom propagée partout via la fiche personne.
//
// Attache aussi `personnes_liees` (tableau {id, nom, role, ordre})
// sur chaque drama, pour les futurs usages qui ont besoin de l'id
// (fiche personne modifiable, formulaire de saisie par sélection).
//
// state.dramaPersonnesMap doit être peuplée au préalable par
// chargerDramaPersonnes().
export function enrichirDramasAvecPersonnes(dramasList) {
  if (!Array.isArray(dramasList)) return dramasList;
  const map = state.dramaPersonnesMap || {};
  return dramasList.map((d) => {
    const liens = (map[d.id] || []).slice().sort((a, b) => a.ordre - b.ordre);
    if (liens.length === 0) {
      // Aucun lien structuré pour ce drama (ex. créé avant la
      // migration, ou jamais rechargé) : on garde les colonnes texte
      // telles quelles, sans rien casser.
      return { ...d, personnes_liees: [] };
    }
    const parRole = (role) => liens.filter((l) => l.role === role);
    const texteParRole = (role) => parRole(role).map((l) => l.nom).join(", ") || null;
    // Cartes et listes : les rôles principaux seulement (les seconds rôles sont sur la fiche).
    const principaux = (role) => { const l = parRole(role); const p = l.filter((x) => x.principal !== false); return p.length ? p : l; };
    const acteurs = principaux("acteur");
    return {
      ...d,
      acteur: acteurs.length > 0 ? acteurs[0].nom : null, // historiquement un seul nom dans ce champ
      actrice: principaux("actrice").map((l) => l.nom).join(", ") || null,
      scenariste: texteParRole("scenariste"),
      realisateur: texteParRole("realisateur"),
      personnes_liees: liens,
    };
  });
}

// Charge tous les liens drama<->personne en une fois (catalogue
// commun, peu de lignes), et les indexe par drama_id pour un accès
// rapide dans enrichirDramasAvecPersonnes().
export async function chargerDramaPersonnes() {
  try {
    const { data, error } = await sb
      .from("drama_personnes")
      .select("drama_id, role, ordre, principal, personnes(id, nom, role, photo_url)");
    if (error) throw error;
    const map = {};
    (data || []).forEach((row) => {
      if (!row.personnes) return;
      if (!map[row.drama_id]) map[row.drama_id] = [];
      map[row.drama_id].push({
        id: row.personnes.id,
        nom: row.personnes.nom,
        role: row.role,
        ordre: row.ordre,
        principal: row.principal !== false,
        photo_url: row.personnes.photo_url,
      });
    });
    state.dramaPersonnesMap = map;
  } catch (e) {
    console.error("Erreur chargement drama_personnes", e);
    state.dramaPersonnesMap = {};
  }
}


export async function loadData() {
  // 1. Le carnet d'abord : catalogue et données personnelles, chargés en parallèle.
  //    (dramaPersonnesMap doit être prêt avant d'enrichir les dramas, d'où l'enrichissement après coup.)
  const lire = async (requete, defaut = []) => {
    try { const { data, error } = await requete; if (error) throw error; return data || defaut; }
    catch (e) { console.error("Erreur de chargement", e); return defaut; }
  };
  const [, dramas, people, avoir] = await Promise.all([
    chargerDramaPersonnes(),
    lire(sb.from("dramas").select("*").order("created_at", { ascending: true })),
    lire(sb.from("personnes").select("*")),
    lire(sb.from("a_voir").select("*").order("created_at", { ascending: true })),
  ]);
  state.entries = enrichirDramasAvecPersonnes(dramas); // CATALOGUE COMMUN
  state.people = people;
  state.aVoirCatalogue = avoir; // CATALOGUE COMMUN d'envies suggérées
  await Promise.all([chargerMesVisionnages(), chargerMesAVoir(), chargerTousLesVisionnages()]);

  // Le carnet s'affiche dès maintenant.
  state.loading = false;
  state.chargementSocial = true;
  render();

  // 2. Le reste (communauté, jeux, notifications) en arrière-plan. Chaque chargement est
  //    indépendant et ne doit pas faire échouer les autres en cas d'erreur réseau ponctuelle.
  await Promise.allSettled([
    loadCommunaute(),
    loadTierlists(),
    loadQuizDuJour(),
    loadLeaderboardQuiz(),
    loadOstLeaderboard(),
    chargerNotificationsSuggestions(),
    chargerNotificationsAbonnements(),
    chargerNotificationsInteractions(),
    chargerMaCollectionActeurs(),
    chargerMesJoursQuiz(),
  ]);
  state.chargementSocial = false;
  render();
  import('./catalogue.js').then((m) => m.corrigerAffichesFr()).then((change) => { if (change) render(); }).catch(() => {});
  setTimeout(proposerBilan, 1200);
}

// ---- couche personnelle : visionnages (Modèle B) ----
// Produit un tableau dans le MÊME FORMAT que l'ancien state.entries
// (mêmes clés : titre, acteur, actrice, note, episodes, duree...), où
// `note` et `date_visionnage` viennent de `mes_visionnages` (perso) et
// le reste vient du catalogue `dramas` (factuel, partagé). Ainsi
// computeTrends(), getStats() et le reste du moteur de Tendances
// continuent de fonctionner sans aucune modification : on change
// seulement CE QU'ON LEUR PASSE en argument.
export async function chargerMesVisionnages() {
  if (!isLoggedIn()) { state.mesVisionnages = []; state.mesEntries = []; return; }
  try {
    const { data, error } = await sb
      .from("mes_visionnages")
      .select("*, dramas(*)")
      .eq("user_id", currentUserId());
    if (error) throw error;
    state.mesVisionnages = data || [];
    const brut = (data || [])
      .filter((v) => v.dramas) // ignore les visionnages dont le drama aurait été supprimé du catalogue
      .map((v) => ({ ...v.dramas, note: v.note, date_visionnage: v.date_visionnage, visionnage_id: v.id, chef_doeuvre: !!v.chef_doeuvre, humeurs: v.humeurs || [] }));
    state.mesEntries = enrichirDramasAvecPersonnes(brut);
  } catch (e) {
    console.error("Erreur chargement visionnages", e);
    state.mesVisionnages = [];
    state.mesEntries = [];
  }
}

// ---- couche personnelle : à voir (Modèle B) ----
export async function chargerMesAVoir() {
  if (!isLoggedIn()) { state.mesAVoirIds = []; state.aVoir = []; return; }
  try {
    const { data, error } = await sb
      .from("mes_a_voir")
      .select("*, a_voir(*)")
      .eq("user_id", currentUserId());
    if (error) throw error;
    state.mesAVoirIds = (data || []).map((m) => m.a_voir_id);
    state.aVoir = (data || [])
      .filter((m) => m.a_voir)
      .map((m) => ({ ...m.a_voir, mes_a_voir_id: m.id, episode_en_cours: m.episode_en_cours, episodes_total: m.episodes_total }));
  } catch (e) {
    console.error("Erreur chargement a-voir perso", e);
    state.mesAVoirIds = [];
    state.aVoir = [];
  }
}

// Tous les visionnages de tous les utilisateurs (lecture publique,
// RLS l'autorise), utilisés uniquement pour calculer les notes de
// référence agrégées du catalogue. Distinct de state.mesVisionnages
// (qui ne contient que ceux de l'utilisateur courant).
async function chargerTousLesVisionnages() {
  try {
    const { data, error } = await sb.from("mes_visionnages").select("drama_id, note");
    if (error) throw error;
    state.mesVisionnagesTous = data || [];
  } catch (e) {
    console.error("Erreur chargement visionnages globaux", e);
    state.mesVisionnagesTous = [];
  }
}

// Note de référence affichée dans le catalogue commun (recherche,
// tierlists, fiche détail) : moyenne de toutes les notes personnelles
// enregistrées par les utilisateurs ayant vu ce drama. `null` si
// personne n'a encore noté.
export function getNoteReference(dramaId) {
  const notes = (state.mesVisionnagesTous || [])
    .filter((v) => v.drama_id === dramaId && v.note !== null && v.note !== undefined)
    .map((v) => Number(v.note));
  if (notes.length === 0) return null;
  return notes.reduce((s, n) => s + n, 0) / notes.length;
}
export function getNombreVus(dramaId) {
  return (state.mesVisionnagesTous || []).filter((v) => v.drama_id === dramaId).length;
}

export function findPersonPhoto(nom, role) {
  if (!nom) return null;
  const p = state.people.find((pp) => pp.nom === nom && (!role || pp.role === role));
  return p ? p.photo_url : null;
}

// Retrouve l'id (uuid) d'une personne dans la table "personnes" à
// partir de son nom+rôle. Utilisé pour permettre l'édition depuis
// personModal, qui n'a souvent que {nom, role} au moment de
// l'ouverture (cas hérité du code existant). (nom, role) est unique
// en base, donc cette correspondance est fiable.
export function findPersonneId(nom, role) {
  if (!nom) return null;
  const p = state.people.find((pp) => pp.nom === nom && pp.role === role);
  return p ? p.id : null;
}

// ============== IMAGE UPLOAD ==============
export function resizeImageFile(file, maxDim, quality) {
  maxDim = maxDim || 480;
  quality = quality || 0.8;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Lecture impossible."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Image illisible."));
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadImage(file, pathPrefix) {
  const blob = await resizeImageFile(file);
  const fileName = `${pathPrefix}/${Date.now()}.jpg`;
  const { error } = await sb.storage.from(BUCKET).upload(fileName, blob, { contentType: "image/jpeg", upsert: true });
  if (error) throw error;
  const { data } = sb.storage.from(BUCKET).getPublicUrl(fileName);
  return data.publicUrl;
}

// ============== TRENDS CALCULATIONS ==============
export function splitPeople(s) {
  if (!s) return [];
  return String(s).replace(/ et /g, ",").split(",").map((p) => p.trim()).filter(Boolean);
}

export function computeTrends(entries) {
  if (!entries || entries.length === 0) return null;

  const titles = entries.map((d) => {
    const people = [];
    if (d.acteur) people.push([d.acteur.trim(), "acteur"]);
    splitPeople(d.actrice).forEach((n) => people.push([n, "actrice"]));
    splitPeople(d.scenariste).forEach((n) => people.push([n, "scenariste"]));
    splitPeople(d.realisateur).forEach((n) => people.push([n, "realisateur"]));
    const note = d.note === null || d.note === undefined || d.note === "" ? null : Number(d.note);
    return { ...d, note, people };
  });

  const rated = titles.filter((t) => t.note !== null);
  const withEp = titles.filter((t) => t.episodes && Number(t.episodes) >= 2);

  const KNOWN_RELEASE_DATES = {
    "Boyfriend on Demand": 20260306,
    "Can this love be translated ?": 20260116,
    "Perfect Crown": 20260410,
    "We are all trying here": 20260418,
  };
  const sortKey = (t) => KNOWN_RELEASE_DATES[t.titre] || (t.annee ? t.annee * 10000 : 0);

  const records = rated.length
    ? {
        best: rated.reduce((a, b) => (b.note > a.note ? b : a)),
        worst: rated.reduce((a, b) => (b.note < a.note ? b : a)),
        oldest: titles.reduce((a, b) => (b.annee && (!a.annee || sortKey(b) < sortKey(a)) ? b : a)),
        newest: titles.reduce((a, b) => (b.annee && (!a.annee || sortKey(b) > sortKey(a)) ? b : a)),
        longest: withEp.length ? withEp.reduce((a, b) => (Number(b.episodes) > Number(a.episodes) ? b : a)) : null,
        shortest: withEp.length ? withEp.reduce((a, b) => (Number(b.episodes) < Number(a.episodes) ? b : a)) : null,
      }
    : null;

  const distribution = {};
  for (let n = 0; n <= 10; n++) distribution[n] = 0;
  rated.forEach((t) => { const r = Math.round(t.note); distribution[r] = (distribution[r] || 0) + 1; });
  const coupsDeCoeur = rated.filter((t) => t.note >= 9).length;
  const deceptions = rated.filter((t) => t.note <= 4).length;
  const avgNote = rated.length ? rated.reduce((s, t) => s + t.note, 0) / rated.length : null;

  const profileMap = new Map();
  titles.forEach((t) => {
    t.people.forEach(([name, role]) => {
      const key = name + "||" + role;
      if (!profileMap.has(key)) profileMap.set(key, { name, role, titles: [] });
      profileMap.get(key).titles.push({ titre: t.titre, note: t.note, annee: t.annee });
    });
  });
  const peopleProfiles = Array.from(profileMap.values()).map((p) => {
    const notes = p.titles.map((t) => t.note).filter((n) => n !== null);
    const avg_note = notes.length ? notes.reduce((s, n) => s + n, 0) / notes.length : null;
    let variance = null;
    if (notes.length >= 2) {
      const m = avg_note;
      variance = Math.sqrt(notes.reduce((s, n) => s + (n - m) * (n - m), 0) / notes.length);
    }
    return { ...p, count: p.titles.length, avg_note, variance };
  });

  const collabMap = new Map();
  titles.forEach((t) => {
    const ppl = t.people;
    for (let i = 0; i < ppl.length; i++) {
      for (let j = i + 1; j < ppl.length; j++) {
        const [n1, r1] = ppl[i], [n2, r2] = ppl[j];
        const pair = [{ name: n1, role: r1 }, { name: n2, role: r2 }].sort((a, b) => (a.name + a.role).localeCompare(b.name + b.role));
        const key = pair.map((p) => p.name + "||" + p.role).join("::");
        if (!collabMap.has(key)) collabMap.set(key, { p1: pair[0].name, role1: pair[0].role, p2: pair[1].name, role2: pair[1].role, titles: [] });
        collabMap.get(key).titles.push({ titre: t.titre, note: t.note });
      }
    }
  });
  const allCollabs = Array.from(collabMap.values()).map((c) => {
    const notes = c.titles.map((t) => t.note).filter((n) => n !== null);
    const avg_note = notes.length ? notes.reduce((s, n) => s + n, 0) / notes.length : null;
    return { ...c, count: c.titles.length, avg_note };
  });
  const recurringCollabs = allCollabs.filter((c) => c.count >= 2).sort((a, b) => b.count - a.count);

  const byYear = new Map();
  titles.forEach((t) => {
    if (!t.annee) return;
    if (!byYear.has(t.annee)) byYear.set(t.annee, []);
    byYear.get(t.annee).push(t);
  });
  const yearStats = Array.from(byYear.entries())
    .map(([annee, list]) => {
      const notes = list.map((t) => t.note).filter((n) => n !== null);
      return { annee, count: list.length, avg_note: notes.length ? notes.reduce((s, n) => s + n, 0) / notes.length : null };
    })
    .sort((a, b) => a.annee - b.annee);
  const yearsWithNotes = yearStats.filter((y) => y.avg_note !== null);
  const mostGenerousYear = yearsWithNotes.length ? yearsWithNotes.reduce((a, b) => (b.avg_note > a.avg_note ? b : a)) : null;
  const mostSevereYear = yearsWithNotes.length ? yearsWithNotes.reduce((a, b) => (b.avg_note < a.avg_note ? b : a)) : null;

  const efficiency = titles
    .filter((t) => t.note !== null && t.episodes && t.duree && Number(t.episodes) >= 2)
    .map((t) => {
      const totalMin = Number(t.episodes) * Number(t.duree);
      return { titre: t.titre, note: t.note, total_min: totalMin, score: (t.note / totalMin) * 1000, poster_url: t.poster_url };
    })
    .sort((a, b) => b.score - a.score);

  const withFormat = titles.filter((t) => t.note !== null && t.episodes && t.duree);
  const shortFormat = withFormat.filter((t) => Number(t.episodes) <= 12);
  const longFormat = withFormat.filter((t) => Number(t.episodes) > 12);
  const avgOf = (arr) => (arr.length ? arr.reduce((s, t) => s + t.note, 0) / arr.length : null);

  // Acting duos only (acteur + actrice pairs), separate from writer/director collaborations.
  const actingDuos = allCollabs
    .filter((c) => (c.role1 === "acteur" && c.role2 === "actrice") || (c.role1 === "actrice" && c.role2 === "acteur"))
    .sort((a, b) => b.count - a.count || (b.avg_note || 0) - (a.avg_note || 0));

  // Personal taste profile: dominant actor/actress, favorite scenariste, format leaning.
  const topActor = peopleProfiles.filter((p) => p.role === "acteur").sort((a, b) => b.count - a.count)[0] || null;
  const topActress = peopleProfiles.filter((p) => p.role === "actrice").sort((a, b) => b.count - a.count)[0] || null;
  const topScenariste = peopleProfiles.filter((p) => p.role === "scenariste" && p.count >= 2 && p.avg_note !== null).sort((a, b) => b.avg_note - a.avg_note)[0] || null;
  const formatLean = (shortFormat.length || 0) >= (longFormat.length || 0) ? "courts" : "longs";

  // Viewing history based on date_visionnage (when available).
  const withViewDate = titles.filter((t) => t.date_visionnage);
  const monthCounts = {};
  const moisNoms = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  withViewDate.forEach((t) => {
    const m = Number(t.date_visionnage.split("-")[1]) - 1;
    monthCounts[m] = (monthCounts[m] || 0) + 1;
  });
  let busiestMonth = null;
  Object.keys(monthCounts).forEach((m) => {
    if (!busiestMonth || monthCounts[m] > monthCounts[busiestMonth]) busiestMonth = m;
  });
  const viewingStats = withViewDate.length >= 2
    ? { busiestMonthName: busiestMonth !== null ? moisNoms[busiestMonth] : null, busiestMonthCount: busiestMonth !== null ? monthCounts[busiestMonth] : 0, totalWithDate: withViewDate.length }
    : null;

  return {
    records, distribution, coupsDeCoeur, deceptions, avgNote, peopleProfiles, allCollabs, recurringCollabs,
    yearStats, mostGenerousYear, mostSevereYear, efficiency,
    formats: { short: { avg: avgOf(shortFormat), count: shortFormat.length }, long: { avg: avgOf(longFormat), count: longFormat.length } },
    totalPeople: peopleProfiles.length,
    actingDuos,
    tasteProfile: { topActor, topActress, topScenariste, formatLean },
    viewingStats,
  };
}

export function findProfile(trends, name, role) {
  return trends ? trends.peopleProfiles.find((p) => p.name === name && p.role === role) || null : null;
}

// ---- dramas "tous confondus", pour les fiches acteur/actrice ----
// Une fiche personne (clic sur un nom dans le casting) doit s'ouvrir
// peu importe d'où vient le clic : un drama déjà vu (mesEntries), un
// drama "à voir" (aVoir), ou un drama du catalogue commun pas encore
// ajouté (entries). Sans cette fusion, computeTrends(state.mesEntries)
// ne "connaît" que les dramas vus, et la fiche d'un acteur/actrice
// présent seulement dans "à voir" ou le catalogue reste vide (aucun
// profil trouvé) : le clic semble alors ne rien faire. On fusionne
// donc les trois sources, en dédupliquant par titre — en gardant la
// version "mesEntries" (note/date perso) en priorité si un même titre
// existe dans plusieurs listes à la fois.
export function entriesPourFichesPersonnes() {
  const parTitre = new Map();
  (state.entries || []).forEach((d) => parTitre.set(d.titre, d));
  (state.aVoir || []).forEach((d) => parTitre.set(d.titre, d));
  (state.mesEntries || []).forEach((d) => parTitre.set(d.titre, d));
  return Array.from(parTitre.values());
}
export function findCollabsFor(trends, name, role) {
  if (!trends) return [];
  return trends.allCollabs.filter((c) => (c.p1 === name && c.role1 === role) || (c.p2 === name && c.role2 === role)).sort((a, b) => b.count - a.count);
}

// Revient à la fiche (drama ou personne) précédente dans modalStack,
// utilisé par le bouton "←" des fiches drama/personne quand on y est
// arrivé en cliquant depuis une autre fiche.
function goBackModalStack() {
  const stack = state.modalStack.slice();
  const previous = stack.pop();
  if (!previous) return;
  if (previous.type === "drama") {
    setState({ dramaModal: previous.value, personModal: null, modalStack: stack });
  } else if (previous.type === "person") {
    setState({ personModal: previous.value, dramaModal: null, modalStack: stack });
  }
}

// Traditional Korean blue-and-white porcelain-style floral motif, used as placeholder when no image is set.
// EXPORTÉE car utilisée aussi dans catalogue.js, social.js et tierlist.js
// (avant la restructuration en modules, elle était visible partout
// automatiquement ; il fallait l'exporter explicitement après le découpage).
export const FLOWER_MOTIF_SVG = `<svg viewBox="0 0 60 60" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
  <circle cx="30" cy="30" r="27" fill="none" stroke="currentColor" stroke-width="1.6"/>
  <g fill="currentColor" opacity="0.9">
    <ellipse cx="30" cy="18" rx="5" ry="9"/>
    <ellipse cx="30" cy="42" rx="5" ry="9"/>
    <ellipse cx="18" cy="30" rx="9" ry="5"/>
    <ellipse cx="42" cy="30" rx="9" ry="5"/>
    <ellipse cx="21" cy="21" rx="5" ry="8" transform="rotate(-45 21 21)"/>
    <ellipse cx="39" cy="39" rx="5" ry="8" transform="rotate(-45 39 39)"/>
    <ellipse cx="39" cy="21" rx="5" ry="8" transform="rotate(45 39 21)"/>
    <ellipse cx="21" cy="39" rx="5" ry="8" transform="rotate(45 21 39)"/>
  </g>
  <circle cx="30" cy="30" r="4.5" fill="none" stroke="currentColor" stroke-width="1.4"/>
</svg>`;

export const fmtNote = (n) => (n === null || n === undefined ? "—" : Number.isInteger(n) ? String(n) : n.toFixed(1));
export const roleLabel = (r) => ({ acteur: "Acteur", actrice: "Actrice", scenariste: "Scénariste", realisateur: "Réalisateur" }[r] || r);
export const reliabilityBadge = (count) => {
  if (count >= 3) return { label: `Tendance · ${count} titres`, cls: "b3" };
  if (count === 2) return { label: "À confirmer · 2 titres", cls: "b2" };
  return { label: "Anecdotique · 1 titre", cls: "b1" };
};
export function esc(s) {
  if (s === null || s === undefined) return "";
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ---- liens cliquables vers une fiche personne ----
// `splitPeople` (déjà défini plus bas, gère "X, Y" et "X et Y") est
// utilisé ici pour transformer un champ multi-noms en plusieurs liens
// distincts. `data-stop-propagation` empêche le clic de se propager à
// une carte parente cliquable (ouverture/fermeture de détail), comme
// déjà utilisé pour `.card-detail`.
export function personLinkHtml(nom, role) {
  if (!nom) return "";
  return `<span data-stop-propagation="1" data-person-name="${esc(nom)}" data-person-role="${esc(role)}" style="cursor:pointer; color:var(--blue-deep); font-weight:600;">${esc(nomAffiche(nom))}</span>`;
}
export function castingLinksHtml(champ, role, separateur) {
  if (!champ) return "";
  const noms = splitPeople(champ);
  return noms.map((n) => personLinkHtml(n, role)).join(separateur || ", ");
}


// ============================================================
// === DEBUT DES NOUVEAUX MODULES SOCIAUX (Auth, Communaute,
// === Tierlists, Quiz, OST Challenge) ===
// ============================================================

export function isLoggedIn() {
  return !!state.session;
}

export function currentUserId() {
  return state.session ? state.session.user.id : null;
}


// ---- modale "envies de mes abonnés" ----
function renderEnviesAbonnesModal() {
  if (!state.enviesAbonnesOpen) return "";
  const items = state.enviesAbonnesData;
  return `<div class="modal-overlay" id="enviesAbonnesOverlay">
    <div class="modal-sheet" id="enviesAbonnesSheet">
      <div class="modal-handle"></div>
      <div class="modal-header">
        <div style="flex:1;"><h3>Envies de tes abonnements</h3></div>
        <button class="icon-btn" id="enviesAbonnesClose">✕</button>
      </div>
      <div class="modal-body">
        ${state.enviesAbonnesLoading ? `<p class="tr-note">Chargement…</p>` : !items ? "" : items.length === 0 ? `
          <p class="tr-note">Aucune envie à piocher pour l'instant — soit tu ne suis personne, soit tes abonnements n'ont rien dans leur liste à voir que tu n'aies pas déjà.</p>
        ` : items.map((item) => `
          <article class="drama-card" style="cursor:default;">
            <div class="card-row">
              ${item.poster_url ? `<img src="${esc(item.poster_url)}" alt="" class="poster-thumb">` : `<div class="stamp empty motif-flower">${FLOWER_MOTIF_SVG}</div>`}
              <div class="card-main">
                <h2>${esc(item.titre)}${item.annee ? `<span class="year"> · ${esc(item.annee)}</span>` : ""}</h2>
                <p class="cast">${[castingLinksHtml(item.acteur, "acteur"), castingLinksHtml(item.actrice, "actrice")].filter(Boolean).join("  ·  ") || "Casting non renseigné"}</p>
                ${item.suggere_par ? `<p class="cast" style="margin-top:4px;">Envie de <b style="color:var(--blue-deep); cursor:pointer;" data-open-profil="${esc(item.suggere_par.id)}">${esc(item.suggere_par.pseudo)}</b></p>` : ""}
              </div>
            </div>
            <div class="card-actions" style="margin-top:8px;">
              <button class="text-btn" data-piocher-envie="${esc(item.id)}">➕ Ajouter à ma liste à voir</button>
            </div>
          </article>`).join("")}
      </div>
    </div>
  </div>`;
}

// ---- modale notifications (suggestions reçues) ----
// ---- sélecteur "Suggérer à..." depuis une fiche drama ----
function renderSuggererAModal() {
  const draft = state.suggererADraft;
  if (!draft) return "";
  const abonnementsProfils = draft.abonnementsProfils || [];
  return `<div class="modal-overlay" id="suggererAOverlay">
    <div class="modal-sheet" id="suggererASheet">
      <div class="modal-handle"></div>
      <div class="modal-header">
        <div style="flex:1;"><h3>${draft.ensemble ? `Regarder "${esc(draft.drama.titre)}" ensemble` : `Suggérer "${esc(draft.drama.titre)}"`}</h3></div>
        <button class="icon-btn" id="suggererAClose">✕</button>
      </div>
      <div class="modal-body">
        <p class="tr-note">${draft.ensemble ? "Choisis avec qui le regarder. Il passe dans tes « En cours », et vous verrez où chacune en est." : "Choisis à qui envoyer cette suggestion."}</p>
        ${abonnementsProfils.length === 0 ? `<p class="tr-note">Chargement de tes abonnements…</p>` : abonnementsProfils.map((p) => `
          <div class="tr-person-row" data-envoyer-suggestion="${esc(p.id)}">
            ${p.avatar_url ? `<img src="${esc(p.avatar_url)}" class="tr-person-avatar">` : `<span class="tr-rank motif-flower" style="width:24px;height:24px;">${FLOWER_MOTIF_SVG}</span>`}
            <div class="tr-person-info"><p class="tr-person-name">${esc(p.pseudo)}</p></div>
          </div>`).join("")}
      </div>
    </div>
  </div>`;
}

// ---- modale "Chercher un profil" (par pseudo) ----

// ---- modale "liste des abonnés / abonnements" ----
function renderListeAbonnesModal() {
  const m = state.listeAbonnesModal;
  if (!m) return "";
  const titre = m.mode === "abonnes" ? "Abonnés" : "Abonnements";
  return `<div class="modal-overlay" id="listeAbonnesOverlay">
    <div class="modal-sheet" id="listeAbonnesSheet">
      <div class="modal-handle"></div>
      <div class="modal-header">
        <div style="flex:1;"><h3>${esc(titre)}</h3></div>
        <button class="icon-btn" id="listeAbonnesClose">✕</button>
      </div>
      <div class="modal-body">
        ${m.loading ? `<p class="tr-note">Chargement…</p>` : m.profils.length === 0 ? `
          <p class="tr-note">${m.mode === "abonnes" ? "Personne ne suit ce profil pour l'instant." : "Ce profil ne suit personne pour l'instant."}</p>
        ` : m.profils.map((p) => `
          <div class="tr-person-row" data-open-profil-liste="${esc(p.id)}">
            ${p.avatar_url ? `<img src="${esc(p.avatar_url)}" class="tr-person-avatar">` : `<span class="tr-rank motif-flower" style="width:24px;height:24px;">${FLOWER_MOTIF_SVG}</span>`}
            <div class="tr-person-info"><p class="tr-person-name">${esc(p.pseudo)}</p></div>
          </div>`).join("")}
      </div>
    </div>
  </div>`;
}

// ---- modale commentaires sur une entrée "vu" / "à voir" ----
function renderEntryCommentModal() {
  const m = state.entryCommentModal;
  if (!m) return "";
  const comments = (m.comments || []).filter((c) => !estBloque(c.user_id));
  if (m.kind === "drama") return renderConversationDrama(m, comments);
  return `<div class="modal-overlay" id="entryCommentOverlay">
    <div class="modal-sheet" id="entryCommentSheet">
      <div class="modal-handle"></div>
      <div class="modal-header">
        <div style="flex:1;"><h3>${esc(m.titre)}</h3></div>
        <button class="icon-btn" id="entryCommentClose">✕</button>
      </div>
      <div class="modal-body">
        ${isLoggedIn() ? `
        <div style="display:flex; gap:8px; margin-bottom:14px;">
          <input id="entry-comment-input" value="${esc(m.draft)}" placeholder="${m.kind === "drama" ? "Écrire à tes amies…" : "Écrire un commentaire…"}" style="flex:1; border:1px solid var(--line); background:var(--paper-raised); border-radius:3px; border-width:2px; padding:10px 11px; font-size:14px; font-family:inherit;">
          <button class="primary-btn" id="entryCommentSubmitBtn" style="flex:0 0 auto;">Publier</button>
        </div>` : `<p class="tr-note">Connecte-toi pour commenter.</p>`}
        ${m.loadingComments ? `<p class="tr-note">Chargement…</p>` : comments.length === 0 ? `<p class="tr-note">${m.kind === "drama" ? "Pas encore de message : lance la conversation, tes amies qui l'ont vu seront prévenues." : "Aucun commentaire pour l'instant."}</p>` : comments.map((c) => `
          <div class="tr-person-row" style="cursor:default;">
            ${c.profils && c.profils.avatar_url ? `<img src="${esc(c.profils.avatar_url)}" class="tr-person-avatar">` : `<span class="tr-rank">💬</span>`}
            <div class="tr-person-info">
              <p class="tr-person-name">${esc(c.profils ? c.profils.pseudo : "Quelqu'un")}</p>
              <p class="tr-person-sub">${esc(c.contenu)}</p>
            </div>
            ${boutonModeration(`commentaire:${m.kind}`, c.id, c.user_id, c.contenu)}
          </div>`).join("")}
      </div>
    </div>
  </div>`;
}

// ---- conversation partagée d'un drama : le toit et la première neige ----
const FLOCONS = [[34,8,5,.2,14],[78,0,3,1.4,8],[112,20,6,.7,18],[150,4,4,2.3,6],[196,14,3,.1,12],[232,2,5,1.9,16],
  [268,22,4,3.1,10],[300,6,6,1,20],[338,16,3,2.7,7],[362,0,4,.5,12],[58,30,4,3.6,9],[250,34,5,4.2,15]];
function renderConversationDrama(m, comments) {
  const uid = currentUserId();
  const vide = !m.loadingComments && comments.length === 0;
  const fmt = (v) => (v === null || v === undefined || v === "" ? null : fmtNote(v));
  const moi = (state.mesEntries || []).find((e) => e.id === m.targetId);
  const suivis = new Set((state.abonnements || []).filter((a) => a.follower_id === uid).map((a) => a.followed_id));
  const pseudos = new Map((state.membres || []).map((p) => [p.id, p.pseudo]));
  const amies = (state.notesMembres || []).filter((n) => n.drama_id === m.targetId && suivis.has(n.user_id));
  const vuPar = [
    ...(moi ? [`toi${fmt(moi.note) ? ` (${esc(fmt(moi.note))})` : ""}`] : []),
    ...amies.map((n) => `${esc(pseudos.get(n.user_id) || "une amie")}${fmt(n.note) ? ` (${esc(fmt(n.note))})` : ""}`),
  ];
  const quand = (d) => {
    if (!d) return "";
    const date = new Date(d);
    const jours = Math.floor((Date.now() - date.getTime()) / 864e5);
    if (jours < 1 && new Date().toDateString() === date.toDateString()) return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    if (jours < 2) return "hier";
    return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  };
  const messages = comments.slice().reverse(); // les plus anciens en haut, comme une conversation
  const moiProg = maProgression(m.targetId, m.titre);
  const flocons = FLOCONS.map(([x, y, t, delai, derive]) =>
    `<span class="flocon ${vide ? "tombe" : ""}" style="left:${x}px; top:${vide ? y : y + 30 + (x % 50)}px; width:${t}px; height:${t}px; animation-delay:${delai}s; --derive:${derive}px;"></span>`).join("");
  return `<div class="modal-overlay" id="entryCommentOverlay">
    <div class="modal-sheet conversation-sheet" id="entryCommentSheet">
      <div class="conversation-ciel ${vide ? "" : "compact"}" aria-hidden="true">
        <img src="./images/conversation-toit.svg" alt="">
        ${flocons}
        <div class="modal-handle"></div>
      </div>
      <button class="icon-btn conversation-fermer" id="entryCommentClose" aria-label="Fermer">✕</button>
      <div class="conversation-titre">
        <p class="conversation-surtitre">Entre amies</p>
        <h3>${esc(m.titre)}</h3>
        ${vuPar.length ? `<p class="conversation-vu">Vu par ${vuPar.join(", ").replace(/, ([^,]*)$/, " et $1")}</p>` : ""}
      </div>
      <div class="modal-body conversation-corps">
        ${m.loadingComments ? `<p class="tr-note">Chargement…</p>` : vide ? `<div class="conversation-vide">
          <p class="conversation-vide-titre">La première neige tombe.</p>
          <p>Personne n'a encore écrit. Lance la conversation : tes amies qui l'ont vu seront prévenues.</p>
        </div>` : messages.map((c) => {
          const mien = c.user_id === uid;
          const nom = mien ? "Toi" : esc(c.profils ? c.profils.pseudo : "Quelqu'un");
          const avancement = etiquetteAvancement(c);
          const cache = estSpoilerPourMoi(c, moiProg);
          return `<div class="bulle-ligne ${mien ? "mienne" : ""}">
            ${mien ? "" : c.profils && c.profils.avatar_url ? `<img src="${esc(c.profils.avatar_url)}" class="bulle-avatar" alt="">` : `<span class="bulle-avatar bulle-initiale">${esc((c.profils?.pseudo || "?").charAt(0).toUpperCase())}</span>`}
            <div class="bulle-bloc">
              <span class="bulle-auteur">${nom}${avancement ? ` · ${esc(avancement)}` : ""}${c.created_at ? ` · ${esc(quand(c.created_at))}` : ""}</span>
              ${cache
                ? `<button type="button" class="bulle bulle-spoiler" data-reveler-message="${esc(c.id)}">🙈 ${c.fini ? "Elle a fini le drama" : `Écrit à l'épisode ${esc(c.episode)}`} et toi pas encore. Toucher pour lire quand même.</button>`
                : `<p class="bulle">${esc(c.contenu)}</p>`}
              ${cache ? "" : reactionsHtml("drama_comment", c.id, { compact: true, lecture: mien })}
            </div>
            ${mien ? "" : boutonModeration(`commentaire:${m.kind}`, c.id, c.user_id, c.contenu)}
          </div>`;
        }).join("")}
      </div>
      ${isLoggedIn() ? `<p class="conversation-avancement">${moiProg.fini ? "Tu as fini ce drama : tes messages seront cachés à celles qui ne l'ont pas fini." : moiProg.episode ? `Tu en es à l'épisode ${esc(moiProg.episode)} : tes messages seront cachés à celles qui en sont avant.` : "Les messages de tes amies plus avancées restent cachés tant que tu n'en es pas là."}</p>
      <div class="conversation-saisie">
        <label for="entry-comment-input" class="sr-only">Message</label>
        <input id="entry-comment-input" value="${esc(m.draft)}" placeholder="Écrire à tes amies…" maxlength="1000">
        <button class="primary-btn conversation-envoyer" id="entryCommentSubmitBtn">Envoyer</button>
      </div>` : `<p class="tr-note" style="padding:0 18px 18px;">Connecte-toi pour écrire.</p>`}
    </div>
  </div>`;
}

// ---- popup cadeau (acteur gagné) ----
function renderCadeauModal() {
  const c = state.cadeauEnCours;
  if (!c) return "";
  const p = c.personne;
  return `<div class="modal-overlay" id="cadeauOverlay">
    <div class="cadeau-box">
      ${!c.ouvert ? `
        <button class="cadeau-emballage" id="cadeauOuvrirBtn" aria-label="Ouvrir le cadeau">
          <span class="cadeau-emoji">🎁</span>
          <span class="cadeau-texte">Tu as gagné un cadeau !<br>Touche pour l'ouvrir</span>
        </button>
      ` : `
        <div class="cadeau-reveal">
          <span class="cadeau-coeur">💓</span>
          <img src="${esc(p.photo_url)}" class="cadeau-photo" alt="${esc(p.nom)}">
          <h3 class="cadeau-nom">${esc(p.nom)}</h3>
          <p class="cadeau-role">${esc(roleLabel(p.role))} ajouté à ta collection !</p>
          <button class="primary-btn" id="cadeauFermerBtn" style="width:100%; margin-top:10px;">Super !</button>
        </div>
      `}
    </div>
  </div>`;
}

// ---- modale "Ma collection" ----
function renderCollectionModal() {
  if (!state.collectionModalOpen) return "";
  const collection = state.maCollectionActeurs || [];
  return `<div class="modal-overlay" id="collectionOverlay">
    <div class="modal-sheet" id="collectionSheet">
      <div class="modal-handle"></div>
      <div class="modal-header">
        <div style="flex:1;"><h3>Ma collection (${collection.length})</h3></div>
        <button class="icon-btn" id="collectionClose">✕</button>
      </div>
      <div class="modal-body">
        ${collection.length === 0 ? `<p class="tr-note">Termine une tierlist ou un quiz pour gagner ton premier acteur !</p>` : `
        <div class="collection-grid">
          ${collection.map((c) => `
            <div class="collection-item" data-person-name="${esc(c.personnes.nom)}" data-person-role="${esc(c.personnes.role)}">
              <img src="${esc(c.personnes.photo_url)}" alt="${esc(c.personnes.nom)}">
              <p>${esc(c.personnes.nom)}</p>
            </div>`).join("")}
        </div>`}
      </div>
    </div>
  </div>`;
}



// ============================================================
// === FIN DES NOUVEAUX MODULES SOCIAUX ===
// ============================================================


export function formatDateFr(isoDate) {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-");
  const mois = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  return `${Number(d)} ${mois[Number(m) - 1]} ${y}`;
}


// ============== MAIN RENDER ==============
// Bouton d'ajout flottant (FAB) : toujours accessible au pouce en bas
// à droite de l'écran, peu importe le défilement — remplace l'ancien
// bouton "+" ancré en haut du header, difficile à atteindre sur
// mobile une fois qu'on a fait défiler la liste.
// Barre de navigation en bas de l'écran, à portée du pouce.
// Sous-onglets mémorisables par groupe de la barre du bas (les pages
// passagères — profil d'une amie, création de tierlist — n'en font pas partie).
const SOUS_ONGLETS = [["carnet", ["liste", "avoir", "tendances", "carnet-avis"]], ["communaute", ["communaute", "abonnements"]], ["jeux", ["jeux", "quiz", "ost", "tierlists"]]];
function navGroupe() {
  if (state.activeTab === "accueil") return "accueil";
  return ["tendances", "liste", "avoir", "carnet-avis"].includes(state.activeTab) ? "carnet"
    : ["communaute", "profil", "abonnements"].includes(state.activeTab) ? "communaute"
    : ["jeux", "quiz", "ost", "tierlists", "tierlist-builder"].includes(state.activeTab) ? "jeux" : "";
}
// Éventail plissé qui s'ouvre derrière l'onglet actif, avec son pompon norigae.
const EVENTAIL_NAV = `<svg class="barre-eventail" viewBox="0 0 100 56" aria-hidden="true"><path class="ev-a" d="M50 48L4.0 48.0A46 46 0 0 1 5.9 35.0Z"/><path class="ev-b" d="M50 48L5.9 35.0A46 46 0 0 1 11.3 23.1Z"/><path class="ev-a" d="M50 48L11.3 23.1A46 46 0 0 1 19.9 13.2Z"/><path class="ev-b" d="M50 48L19.9 13.2A46 46 0 0 1 30.9 6.2Z"/><path class="ev-a" d="M50 48L30.9 6.2A46 46 0 0 1 43.5 2.5Z"/><path class="ev-b" d="M50 48L43.5 2.5A46 46 0 0 1 56.5 2.5Z"/><path class="ev-a" d="M50 48L56.5 2.5A46 46 0 0 1 69.1 6.2Z"/><path class="ev-b" d="M50 48L69.1 6.2A46 46 0 0 1 80.1 13.2Z"/><path class="ev-a" d="M50 48L80.1 13.2A46 46 0 0 1 88.7 23.1Z"/><path class="ev-b" d="M50 48L88.7 23.1A46 46 0 0 1 94.1 35.0Z"/><path class="ev-a" d="M50 48L94.1 35.0A46 46 0 0 1 96.0 48.0Z"/><path d="M50 48L4.0 48.0M50 48L5.9 35.0M50 48L11.3 23.1M50 48L19.9 13.2M50 48L30.9 6.2M50 48L43.5 2.5M50 48L56.5 2.5M50 48L69.1 6.2M50 48L80.1 13.2M50 48L88.7 23.1M50 48L94.1 35.0M50 48L96.0 48.0" stroke="#a3714a" stroke-width=".7" opacity=".55" fill="none"/><path d="M4 48A46 46 0 0 1 96 48" fill="none" stroke="#c9607d" stroke-width="2.4"/><path d="M22 48A28 28 0 0 1 78 48" fill="none" stroke="#e3a857" stroke-width=".8" stroke-dasharray="2 2"/><circle cx="50" cy="48" r="3.4" fill="#e3a857" stroke="#a3714a" stroke-width=".8"/></svg><svg class="barre-pompon" viewBox="0 0 18 22" aria-hidden="true"><path d="M5 1h8l-1.5 4h-5z" fill="#e3a857" stroke="#b07a3a" stroke-width=".6"/><g stroke="#e07a96" stroke-width="1.3" stroke-linecap="round"><path d="M6.5 5l-1 15M8.2 5l-.4 16M9.8 5l.4 16M11.5 5l1 15"/></g></svg>`;
let dernierGroupeNav = null;
function renderBarreNav() {
  const groupe = navGroupe();
  const ouvre = dernierGroupeNav !== null && dernierGroupeNav !== groupe;
  dernierGroupeNav = groupe;
  const pastille = (n) => (n ? `<span class="barre-nav-pastille" aria-hidden="true">${n > 9 ? "9+" : n}</span>` : "");
  const point = (oui) => (oui ? `<span class="barre-nav-point" aria-hidden="true"></span>` : "");
  const bouton = (cle, attr, icone, libelle, extra = "", aria = "") => `<button type="button" class="barre-nav-btn ${groupe === cle ? "active" : ""} ${groupe === cle && ouvre ? "ouvre" : ""}" ${attr} ${groupe === cle ? 'aria-current="page"' : ""} ${aria}>
      <span class="barre-nav-ico">${groupe === cle ? EVENTAIL_NAV : ""}${icone}${extra}</span><span>${libelle}</span></button>`;
  const nFil = groupe === "communaute" ? 0 : nouveautesFil();
  const nNotifs = getNotificationsNonLues();
  const avatar = isLoggedIn() && state.profil && state.profil.avatar_url
    ? `<img src="${esc(state.profil.avatar_url)}" alt="" class="barre-nav-avatar">` : `<span class="barre-nav-avatar vide">${isLoggedIn() ? esc(((state.profil && state.profil.pseudo) || "?").charAt(0).toUpperCase()) : "🔑"}</span>`;
  return `<nav class="barre-nav" aria-label="Navigation principale">
    ${bouton("accueil", 'data-main-nav="accueil"', ICONE_ACCUEIL, "Accueil")}
    ${bouton("communaute", 'data-main-nav="communaute"', ICONE_COMMUNAUTE, "Communauté", pastille(nFil), nFil ? `aria-label="Communauté, ${nFil} nouveauté${nFil > 1 ? "s" : ""}"` : "")}
    ${bouton("recherche", 'id="rechercheGlobaleBtn" aria-label="Chercher un drama, une actrice, une amie"', ICONE_LOUPE, "Chercher")}
    ${bouton("jeux", 'data-main-nav="jeux"', ICONE_JEUX, "Jeux", point(quizAFaire()), quizAFaire() ? 'aria-label="Jeux, quiz du jour à faire"' : "")}
    ${bouton("carnet", 'data-main-nav="carnet"', avatar, isLoggedIn() ? "Carnet" : "Connexion", point(nNotifs > 0), nNotifs ? `aria-label="Carnet, ${nNotifs} notification${nNotifs > 1 ? "s" : ""}"` : 'aria-label="Mon carnet"')}
  </nav>`;
}

function renderFabAddBtn() {
  if (state.activeTab === "liste" || state.activeTab === "avoir" || (state.activeTab === "accueil" && isLoggedIn())) {
    return `<button class="fab-add-btn ${state.fabCache ? "fab-cache" : ""}" id="openNewBtn" aria-label="Ajouter">${SCEAU_AJOUT}</button>`;
  }
  if (state.activeTab === "tierlists") {
    return `<button class="fab-add-btn ${state.fabCache ? "fab-cache" : ""}" id="openNewTierlistBtn" aria-label="Nouvelle tierlist">＋</button>`;
  }
  if (state.activeTab === "communaute") {
    return `<button class="fab-add-btn ${state.fabCache ? "fab-cache" : ""}" id="openComposerBtn" aria-label="Nouvel avis">＋</button>`;
  }
  return "";
}

// Écouteurs des éléments de liste (cartes, cellules grille, boutons
// modifier/partager/supprimer), extraits pour être ré-attachés seuls
// après un rafraîchissement partiel des résultats (recherche en direct).
function attachListItemListeners() {
  document.querySelectorAll("[data-grid-id]").forEach((cell) => {
    cell.addEventListener("click", () => {
      const source = isLoggedIn() ? state.mesEntries : state.entries;
      const d = source.find((x) => String(x.id) === cell.dataset.gridId);
      if (d) setState({ dramaModal: d.titre });
    });
  });
  document.querySelectorAll("[data-share-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const source = isLoggedIn() ? state.mesEntries : state.entries;
      const d = source.find((x) => String(x.id) === btn.dataset.shareId);
      if (d) shareDrama(d);
    });
  });

  document.querySelectorAll("[data-card-id]").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest("[data-stop-propagation]")) return;
      // La carte ouvre la fiche complète du drama (un seul endroit pour tout voir et tout faire).
      setState({ dramaModal: card.dataset.cardTitre, personModal: null, modalStack: [] });
    });
  });
  document.querySelectorAll("[data-edit-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const d = state.mesEntries.find((x) => String(x.id) === btn.dataset.editId);
      if (d) openEdit(d);
    });
  });
  document.querySelectorAll("[data-ask-delete-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => { e.stopPropagation(); setState({ confirmDeleteId: btn.dataset.askDeleteId }); });
  });
  document.querySelectorAll("[data-confirm-delete-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => { e.stopPropagation(); deleteEntry(btn.dataset.confirmDeleteId); });
  });
  document.querySelectorAll("[data-goto-auth-card]").forEach((btn) => {
    btn.addEventListener("click", (e) => { e.stopPropagation(); setState({ showAuthModal: true }); });
  });
}

// Recherche en direct : met à jour l'état et ne reconstruit QUE la liste
// des résultats, sans toucher au champ de saisie (clavier et curseur ne
// bougent plus, l'app ne "saute" plus). Toute erreur retombe sur le rendu
// complet classique — jamais de blocage.
function updateSearchResults(value) {
  try {
    state.query = value;
    const container = document.getElementById("listResults");
    if (!container) { setState({ query: value }); return; }
    container.innerHTML = dansCarnetCourant() ? dansUnCarnet(() => enFilms(renderListResults(getFilteredEntries()))) : renderListResults(getFilteredEntries());
    const searchBox = document.querySelector(".search-box");
    if (searchBox) {
      let clear = document.getElementById("clearSearch");
      if (value && !clear) {
        clear = document.createElement("button");
        clear.className = "clear-q"; clear.id = "clearSearch"; clear.textContent = "✕";
        clear.addEventListener("click", () => setState({ query: "" }));
        searchBox.appendChild(clear);
      } else if (!value && clear) { clear.remove(); }
    }
    attachListItemListeners();
  } catch (e) {
    console.error("Recherche en direct impossible, rendu complet de secours", e);
    setState({ query: value });
  }
}

// Lanterne de papier sur son poteau (bouton des notifications) : elle s'allume quand il y a du nouveau.
export const LANTERNE_SVG = `<svg class="lanterne" viewBox="0 0 24 34" aria-hidden="true">
  <path d="M7.6 2.4 H16.4" stroke="#b07a52" stroke-width="1.1" stroke-linecap="round"/>
  <path d="M9.2 2.6 L12 6.2 L14.8 2.6" stroke="#8a5a3c" stroke-width=".9" fill="none" stroke-linejoin="round"/>
  <rect x="4.8" y="6.2" width="14.4" height="2.2" rx=".7" fill="#5a3a28"/>
  <rect x="5.6" y="8.2" width="12.8" height="15.8" fill="#5a3a28"/>
  <g class="carreaux"><rect class="carreau" x="6.60" y="9.10" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="6.60" y="11.90" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="6.60" y="14.70" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="6.60" y="17.50" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="6.60" y="20.30" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="8.22" y="9.10" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="8.22" y="11.90" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="8.22" y="14.70" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="8.22" y="17.50" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="8.22" y="20.30" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="9.84" y="9.10" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="9.84" y="11.90" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="9.84" y="14.70" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="9.84" y="17.50" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="9.84" y="20.30" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="12.60" y="9.10" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="12.60" y="11.90" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="12.60" y="14.70" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="12.60" y="17.50" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="12.60" y="20.30" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="14.22" y="9.10" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="14.22" y="11.90" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="14.22" y="14.70" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="14.22" y="17.50" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="14.22" y="20.30" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="15.84" y="9.10" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="15.84" y="11.90" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="15.84" y="14.70" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="15.84" y="17.50" width="1.32" height="2.45" rx=".2"/><rect class="carreau" x="15.84" y="20.30" width="1.32" height="2.45" rx=".2"/></g>
  <rect x="4.8" y="23.6" width="14.4" height="1.8" rx=".6" fill="#5a3a28"/>
  <rect x="10.5" y="25.4" width="3" height="8.6" rx=".6" fill="#8a6248"/>
  <path d="M10.5 27.2 h3 M10.5 28.2 h3 M10.5 29.2 h3" stroke="#c9a27a" stroke-width=".45"/>
</svg>`;
// Écran d'ouverture : la balançoire le jour, la barque sous la lune le soir (de 20 h à 6 h).
const estLaNuit = () => { const h = new Date().getHours(); return h >= 20 || h < 6; };
const sceneChargement = () => estLaNuit()
  ? '<img class="chargement-scene nuit" src="./images/nuit-lac.svg" alt="">'
  : '<img class="chargement-scene" src="./images/balancoire.svg" alt="">';

// ---- Stabilité des fenêtres entre deux rendus ----
// render() reconstruit tout le DOM : une fenêtre déjà ouverte était recréée
// à chaque setState (clic sur une humeur, un mode, un toast qui apparaît…),
// ce qui rejouait son animation d'ouverture (la fenêtre « tremblait ») et
// remettait son défilement interne en haut. On repère les fenêtres ouvertes
// avant le rendu et, si elles sont toujours là après, on coupe l'animation
// et on restaure leur défilement (si leur titre n'a pas changé).
const SELECTEUR_FEUILLES = ".modal-sheet, .sheet, .bulle-impression";
function cleFeuille(f) {
  return f.id || f.getAttribute("aria-label") || (f.parentElement && f.parentElement.id) || f.className.replace(/\s*sans-animation/, "");
}
function titreFeuille(f) {
  const t = f.querySelector("h1, h2, h3");
  return t ? t.textContent.trim() : "";
}
function cleDefilement(el, i) { return `${el.id || el.tagName + "." + (el.className || "").toString()}#${i}`; }
function capturerFeuilles() {
  const avant = new Map();
  document.querySelectorAll(SELECTEUR_FEUILLES).forEach((f) => {
    const defilements = [];
    [f, ...f.querySelectorAll("*")].forEach((el, i) => { if (el.scrollTop > 0) defilements.push([cleDefilement(el, i), el.scrollTop]); });
    avant.set(cleFeuille(f), { titre: titreFeuille(f), defilements });
  });
  return avant;
}
function restaurerFeuilles(avant) {
  if (!avant.size) return;
  document.querySelectorAll(SELECTEUR_FEUILLES).forEach((f) => {
    const info = avant.get(cleFeuille(f));
    if (!info) return;
    f.classList.add("sans-animation");
    if (!info.defilements.length || info.titre !== titreFeuille(f)) return;
    const parCle = new Map(info.defilements);
    [f, ...f.querySelectorAll("*")].forEach((el, i) => {
      const y = parCle.get(cleDefilement(el, i));
      if (y) el.scrollTop = y;
    });
  });
}

// Deux carnets distincts : séries et films. Chaque carnet ne voit que ses titres,
// donc ses chiffres, classements et tendances ne mélangent jamais les deux.
export const estFilm = (d) => d && d.type === "film";
// Les séries seules : c'est sur elles que portent les chiffres et classements « séries » (Accueil, récaps, amies…).
export const mesSeries = () => (state.mesEntries || []).filter((d) => !estFilm(d));
function dansCarnetCourant() { return ["tendances", "liste", "avoir", "carnet-avis"].includes(state.activeTab) && isLoggedIn(); }
function dansUnCarnet(fn) {
  const films = state.carnetType === "film";
  const garde = (d) => (films ? estFilm(d) : !estFilm(d));
  const tout = { mes: state.mesEntries, avoir: state.aVoir };
  state.mesEntries = (tout.mes || []).filter(garde);
  state.aVoir = (tout.avoir || []).filter((a) => garde((state.entries || []).find((d) => String(d.titre).toLowerCase() === String(a.titre).toLowerCase()) || { type: a.type }));
  try { return fn(); } finally { state.mesEntries = tout.mes; state.aVoir = tout.avoir; }
}
export function carnetTypeHtml() {
  const f = state.carnetType === "film";
  return `<div class="carnet-type" role="tablist" aria-label="Quel carnet ?">
    <button class="${f ? "" : "on"}" data-carnet-type="serie">Séries</button><button class="${f ? "on" : ""}" data-carnet-type="film">Films</button></div>${f && isLoggedIn() ? `<button class="fp-lanceur" data-films-preferes>🎬 Les films de tes acteurs préférés <span>›</span></button>` : ""}`;
}

export function render() {
  const feuillesAvant = capturerFeuilles();
  try { renderInterne(); } finally { restaurerFeuilles(feuillesAvant); }
}

function renderInterne() {
  const root = document.getElementById("app");
  root.classList.remove("searching");
  if (state.loading) {
    root.innerHTML = `<div class="loading-screen squelette-ecran">
      ${sceneChargement()}
      <p>Ouverture du carnet…</p>
      <div class="squelette-liste">${'<div class="squelette-carte"><span class="squelette-affiche"></span><span class="squelette-lignes"><i></i><i></i></span></div>'.repeat(4)}</div>
    </div>`;
    return;
  }
  if (!accueilDejaVu()) {
    renderAccueil(root);
    return;
  }

  try {
  const stats = getStats();
  // Ton propre profil, c'est ton Carnet.
  if (state.activeTab === "profil" && state.profilPublicId && state.profilPublicId === currentUserId()) { state.activeTab = "liste"; state.profilPublicId = null; }
  const estCarnet = false;
  const dansCarnet = ["tendances", "liste", "avoir", "carnet-avis"].includes(state.activeTab) && isLoggedIn();
  if (state.activeTab !== "profil") state.dernierOnglet = state.activeTab;
  // Chaque bouton de la barre du bas retrouve le sous-onglet qu'on y avait
  // laissé (À voir, Amies, Tierlists…) au lieu de toujours repartir du premier.
  const groupeCourant = SOUS_ONGLETS.find(([, liste]) => liste.includes(state.activeTab));
  if (groupeCourant) state.sousOngletParGroupe = { ...(state.sousOngletParGroupe || {}), [groupeCourant[0]]: state.activeTab };
  if (state.activeTab === "communaute") marquerFilVu();
  root.innerHTML = `
    <header class="app-header ${estCarnet ? "" : "compact"}">
      <div class="app-header-brand">
        <div class="app-seal motif-flower">${FLOWER_MOTIF_SVG}</div>
        <p class="app-eyebrow">내 드라마 일지</p>
        <h1>Mon carnet de k-dramas</h1>
      </div>
      ${boutonModeSoirHtml()}
      ${isLoggedIn() ? `<button class="icon-btn btn-lanterne ${getNotificationsNonLues() > 0 ? "allumee" : ""}" id="notifBellBtn" style="position:absolute; top:16px; right:16px;" aria-label="Notifications${getNotificationsNonLues() > 0 ? ` (${getNotificationsNonLues()} nouvelles)` : ""}">
        ${LANTERNE_SVG}${getNotificationsNonLues() > 0 ? `<span class="notif-badge">${getNotificationsNonLues()}</span>` : ""}
      </button>` : ""}
      ${estCarnet ? `<div class="hero-stats">
        <div class="hero-stat"><span class="num">${stats.count}</span><span class="lbl">vus</span></div>
        <div class="hero-stat"><span class="num">${stats.avg ? stats.avg.toFixed(1) : "–"}</span><span class="lbl">note moy.</span></div>
        <div class="hero-stat"><span class="num">${Math.round(stats.totalMin / 60)}</span><span class="lbl">heures</span></div>
      </div>` : ""}
      ${!isLoggedIn() && ["tendances","liste","avoir"].includes(state.activeTab) ? `
      <div class="tabbar">
        <button class="tab-btn ${state.activeTab === "liste" ? "active" : ""}" data-tab="liste">Catalogue</button>
        <button class="tab-btn ${state.activeTab === "avoir" ? "active" : ""}" data-tab="avoir">Suggestions</button>
      </div>` : ""}
      ${state.activeTab === "tendances" && isLoggedIn() ? `<nav class="tr-sommaire-collant" aria-label="Aller à une section">${SOMMAIRE_TENDANCES.map(([id, nom]) => `<button type="button" data-aller-section="${id}">${nom}</button>`).join("")}</nav>` : ""}
      ${["communaute","abonnements"].includes(state.activeTab) || (state.activeTab === "profil" && state.profilPublicId !== currentUserId()) ? `
      <div class="subnav subnav-grid subnav-2">
        <button class="${state.activeTab === "communaute" ? "active" : ""}" data-tab="communaute">Fil d'actualité</button>
        <button class="${state.activeTab === "abonnements" ? "active" : ""}" data-tab="abonnements">Amies</button>
      </div>` : ""}
      ${["jeux","quiz","ost","tierlists","tierlist-builder"].includes(state.activeTab) ? `
      <div class="subnav subnav-grid subnav-4">
        <button class="${state.activeTab === "jeux" ? "active" : ""}" data-tab="jeux">${ICONE_JEUX} Tous</button>
        <button class="${state.activeTab === "quiz" ? "active" : ""}" data-tab="quiz">${ICONE_QUIZ} Quiz</button>
        <button class="${state.activeTab === "ost" ? "active" : ""}" data-tab="ost">${ICONE_OST} OST</button>
        <button class="${["tierlists","tierlist-builder"].includes(state.activeTab) ? "active" : ""}" data-tab="tierlists">${ICONE_TIERLIST} Tierlists</button>
      </div>` : ""}
    </header>
    ${renderPushPromptBanner()}
    ${state.activeTab === "accueil" ? renderAccueilView()
      : dansCarnet ? dansUnCarnet(() => `<div class="carnet-page">${carnetEnteteHtml()}<div class="carnet-onglets-zone">${carnetTypeHtml()}${carnetOngletsHtml()}</div>${
          state.activeTab === "liste" ? enFilms(renderListView())
          : state.activeTab === "avoir" ? enFilms(renderAVoirView())
          : state.activeTab === "tendances" ? renderTrendsView()
          : renderCarnetAvisView()}<div class="carnet-reglages-zone">${reglagesHtml()}</div></div>`)
      : state.activeTab === "liste" ? renderListView()
      : state.activeTab === "avoir" ? renderAVoirView()
      : state.activeTab === "tendances" ? renderTrendsView()
      : state.activeTab === "communaute" ? renderCommunauteView()
      : state.activeTab === "abonnements" ? renderAbonnementsView()
      : state.activeTab === "jeux" ? renderJeuxView()
      : state.activeTab === "tierlists" ? renderTierlistsView()
      : state.activeTab === "tierlist-builder" ? renderTierlistBuilder()
      : state.activeTab === "profil" ? renderProfilPublicView()
      : state.activeTab === "quiz" ? renderQuizView()
      : state.activeTab === "ost" ? renderOstView()
      : renderTrendsView()}
    ${renderFormSheet()}
    ${renderAVoirFormSheet()}
    ${renderPersonModal()}
    ${renderDramaModal()}
    ${renderComposerSheet()}
    ${renderTierlistFormSheet()}
    ${state.tierlistViewerOpen ? renderTierlistViewerModal() : ""}
    ${renderEnviesAbonnesModal()}
    ${renderNotifications()}
    ${renderSuggererAModal()}
    ${renderRechercheProfilModal()}
    ${renderListeAbonnesModal()}
    ${renderEntryCommentModal()}
    ${renderRecap()}
    ${renderImpressionComposer()}
    ${renderChoixCasting()}
    ${renderAjoutRapide()}
    ${renderSignalements()}
    ${renderAvis()}
    ${renderActionsRapides()}
    ${renderImport()}
    ${renderBilan()}
    ${renderInvitationBilan()}
    ${renderAllumer()}
    ${renderMenuModeration()}
    ${renderPremierPas()}
    ${renderBulleImpression()}
    ${renderCollectionModal()}
    ${renderCadeauModal()}
    ${renderHistoriqueQuizModal()}
    ${(state.showAuthModal && (!isLoggedIn() || state.authScreen === "nouveau")) ? renderAuthModal() : ""}
    ${renderTmdbKeyModal()}
    ${renderFusionDrama()}
    ${renderFilmsPreferes()}
    ${renderFabAddBtn()}
    ${renderRechercheGlobale()}
    ${renderNouveautes()}
    ${renderBarreNav()}
    ${state.toastMsg ? `<div class="toast ${state.toastAction ? "avec-action" : ""}" role="status">${esc(state.toastMsg)}${state.toastAction ? ` <button type="button" class="toast-action" id="toastActionBtn">${esc(state.toastAction)}</button>` : ""}</div>` : ""}
  `;
  } catch (e) {
    // Sécurité : si une fonction render*() lève une erreur pendant la
    // construction de l'écran, on n'affiche PLUS un écran figé et muet.
    // On remplace le contenu par un message lisible (visible sur
    // téléphone, sans console) plutôt que de rester bloqué.
    console.error("Erreur pendant le rendu de l'écran", e);
    const msg = String((e && e.message) ? e.message : e).replace(/[<>&]/g, " ");
    root.innerHTML = `<div class="loading-screen" style="padding:24px; text-align:center;">
      <div class="app-seal motif-flower">${FLOWER_MOTIF_SVG}</div>
      <p style="font-size:13px; line-height:1.6; word-break:break-word;">
        Une erreur est survenue pendant l'affichage du carnet.<br><br>
        <span style="font-family:monospace; font-size:11px; color:#a33;">${msg}</span><br><br>
        Recharge la page. Si le problème persiste, fais une capture de cet écran.
      </p>
    </div>`;
    return;
  }

  try {
  attachListeners();
  attachCommunauteListeners();
  attachCarnetListeners();
  attachAccueilListeners();
  majSommaireTendances();
  { const h = document.querySelector(".app-header"); if (h) document.documentElement.style.setProperty("--carnet-onglets-top", `${Math.round(h.getBoundingClientRect().height)}px`); }
  attachImpressionListeners(ouvrirCommentairesEntry);
  attachChoixCastingListeners();
  document.getElementById("ccOuvrirFiche")?.addEventListener("click", (e) => {
    const d = (state.entries || []).find((x) => String(x.id) === e.currentTarget.dataset.ccDrama);
    if (d) ouvrirChoixCasting(d, "fiche");
  });
  document.getElementById("ccOuvrirBrouillon")?.addEventListener("click", () => {
    const titre = (document.getElementById("f-titre")?.value || state.draft?.titre || "").trim();
    if (!titre) { showToast("Indique d'abord le titre du drama."); return; }
    ouvrirChoixCasting({ titre, annee: state.draft?.annee, tmdbId: state.tmdbIdBrouillon }, "brouillon");
  });
  attachModerationListeners();
  attachUxListeners(ouvrirCommentairesEntry, (titre) => { openNew(); if (titre) { state.draft = { ...state.draft, titre }; render(); } });
  attachTierlistListeners();
  attachTierlistViewerListeners();
  attachQuizListeners();
  attachDeezerListeners();
  attachOstListeners();
  document.getElementById("ouvrirLecteurBtn")?.addEventListener("click", () => toggleDeezerMiniPlayer(true));
  attachAuthModalListeners();

  const headerEl = document.querySelector(".app-header");
  if (headerEl) headerEl.classList.toggle("scrolled", computeHeaderScrolled());
  attachRechercheGlobaleListeners();
  attachNouveautesListeners();
  suivreNavigation();
  ongletAffiche = state.activeTab;
  } catch (e) {
    // Un souci d'attachement d'un écouteur ne doit PAS effacer un écran
    // déjà affiché correctement : on se contente de le signaler.
    console.error("Erreur pendant l'attachement des interactions", e);
  }
}

// ============== ETAT REPLI HEADER (avec hystérésis) ==============
// Un seul seuil (ex: scrollY > 40) peut faire trembler le header :
// dès qu'il se replie, sa hauteur diminue, ce qui peut suffire à
// repasser scrollY sous le seuil -> le header se redéplie -> boucle.
// On utilise donc deux seuils distincts avec une zone tampon entre eux :
// au-dessus de 60px on replie, au-dessous de 20px on déplie, et entre
// les deux on garde l'état précédent (pas de changement = pas de tremblement).
let headerScrolledState = false;
// Hauteurs du header mesurées en vrai (déplié / replié) : l'écart dépend de
// l'onglet et de l'écran (139 px mesurés sur Ma liste, pas 210).
let hauteurDepliee = 0, hauteurRepliee = 0;
function ecartHeader() {
  const h = document.querySelector(".app-header");
  if (h && !h.classList.contains("compact")) {
    const hauteur = h.getBoundingClientRect().height;
    if (h.classList.contains("scrolled")) hauteurRepliee = hauteur; else hauteurDepliee = hauteur;
  }
  return hauteurDepliee && hauteurRepliee ? Math.max(0, hauteurDepliee - hauteurRepliee) : 210;
}
function computeHeaderScrolled() {
  const y = window.scrollY;
  // Anti-tremblement : sur une page peu remplie (ex. 3 dramas), replier le
  // header retire ~140-210px de hauteur ; s'il ne reste alors plus assez à faire
  // défiler, le navigateur ramène le scroll vers le haut, ce qui redéplie le
  // header, qui rallonge la page… et ça oscille (le "tremblement"). On calcule
  // la hauteur "dépliée" (stable quel que soit l'état courant) et on n'autorise
  // le repli que s'il reste une marge de défilement confortable une fois replié.
  const HEADER_DELTA = ecartHeader();
  const expandedScrollHeight = document.documentElement.scrollHeight + (headerScrolledState ? HEADER_DELTA : 0);
  const marge = expandedScrollHeight - window.innerHeight - HEADER_DELTA;
  if (marge < 120) { headerScrolledState = false; return false; }
  // Seuils écartés d'au moins la hauteur que perd le header : quand il se
  // replie, le navigateur remonte le défilement d'autant pour garder le contenu
  // immobile (« scroll anchoring »). Avec des seuils à 60/20 px, cette
  // correction (~140 px) repassait sous le seuil de dépliage → le header se
  // repliait/dépliait en boucle au premier coup de doigt (14 bascules
  // mesurées, page bloquée à 60 px). Désormais : repli au-delà de
  // écart + 60 px, dépliage sous 40 px — la correction ne peut plus franchir
  // l'autre seuil. On déplie AVANT d'arriver tout en haut : à 0 px le
  // navigateur ne compense plus, et toute la liste tombait d'un coup
  // de la hauteur du header.
  if (y > HEADER_DELTA + 60) headerScrolledState = true;
  else if (y < 40) headerScrolledState = false;
  return headerScrolledState;
}

// ============== EVENT LISTENERS ==============
function attachListeners() {
  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => setState({ activeTab: btn.dataset.tab, trendsNavOpen: false }));
  });
  document.querySelectorAll("[data-main-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const groupe = btn.dataset.mainNav;
      const cle = groupe;
      const premier = groupe === "carnet" ? "liste" : groupe === "jeux" ? "jeux" : groupe === "accueil" ? "accueil" : "communaute";
      const retrouve = (state.sousOngletParGroupe || {})[cle] || premier;
      if (groupe === "carnet" && !isLoggedIn()) { setState({ showAuthModal: true }); return; }
      // Onglet déjà actif : un toucher remonte en haut, un deuxième revient au premier sous-onglet.
      if (navGroupe() === cle) {
        if (window.scrollY > 40) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
        if (state.activeTab !== premier) setState({ activeTab: premier, trendsNavOpen: false });
        return;
      }
      setState({ activeTab: retrouve, trendsNavOpen: false });
    });
  });

  document.getElementById("toastActionBtn")?.addEventListener("click", declencherActionToast);
  const addBtn = document.getElementById("openNewBtn");
  if (addBtn) addBtn.addEventListener("click", () => { state.activeTab === "avoir" ? openNewAVoir() : ouvrirAjoutRapide(); });
  // Lune/soleil de l'en-tête (remplace l'ancien avatar, doublon de « Moi »).
  document.getElementById("btnModeSoir")?.addEventListener("click", () => { basculerModeSoir(); render(); });
  const notifBellBtn = document.getElementById("notifBellBtn");
  if (notifBellBtn) {
    notifBellBtn.addEventListener("click", () => {
      memoriserNonLues();
      ouvrirNotifSuggestions();
      marquerSuggestionsVues();
      marquerAbonnementsVus();
      marquerInteractionsVues();
    });
  }
  const notifSuggestionsClose = document.getElementById("notifSuggestionsClose");
  if (notifSuggestionsClose) notifSuggestionsClose.addEventListener("click", fermerNotifSuggestions);
  const notifSuggestionsOverlay = document.getElementById("notifSuggestionsOverlay");
  if (notifSuggestionsOverlay) {
    notifSuggestionsOverlay.addEventListener("click", (e) => { if (e.target === notifSuggestionsOverlay) fermerNotifSuggestions(); });
  }
  document.querySelectorAll("[data-ajouter-depuis-suggestion]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = (state.notifSuggestionsData || []).find((x) => x.id === btn.dataset.ajouterDepuisSuggestion);
      if (s) ajouterDepuisSuggestion(s);
    });
  });
  const suggererAClose = document.getElementById("suggererAClose");
  if (suggererAClose) suggererAClose.addEventListener("click", fermerSuggererA);
  const suggererAOverlay = document.getElementById("suggererAOverlay");
  if (suggererAOverlay) {
    suggererAOverlay.addEventListener("click", (e) => { if (e.target === suggererAOverlay) fermerSuggererA(); });
  }
  document.querySelectorAll("[data-envoyer-suggestion]").forEach((row) => {
    row.addEventListener("click", () => envoyerSuggestion(row.dataset.envoyerSuggestion));
  });
  const ouvrirRechercheProfilBtn = document.getElementById("ouvrirRechercheProfilBtn");
  if (ouvrirRechercheProfilBtn) ouvrirRechercheProfilBtn.addEventListener("click", ouvrirRechercheProfil);
  const ouvrirCollectionBtn = document.getElementById("ouvrirCollectionBtn");
  if (ouvrirCollectionBtn) ouvrirCollectionBtn.addEventListener("click", ouvrirCollection);
  const collectionClose = document.getElementById("collectionClose");
  if (collectionClose) collectionClose.addEventListener("click", fermerCollection);
  const collectionOverlay = document.getElementById("collectionOverlay");
  if (collectionOverlay) {
    collectionOverlay.addEventListener("click", (e) => { if (e.target === collectionOverlay) fermerCollection(); });
  }
  const cadeauOuvrirBtn = document.getElementById("cadeauOuvrirBtn");
  if (cadeauOuvrirBtn) cadeauOuvrirBtn.addEventListener("click", ouvrirCadeau);
  const cadeauFermerBtn = document.getElementById("cadeauFermerBtn");
  if (cadeauFermerBtn) cadeauFermerBtn.addEventListener("click", fermerCadeau);
  const rechercheProfilClose = document.getElementById("rechercheProfilClose");
  if (rechercheProfilClose) rechercheProfilClose.addEventListener("click", fermerRechercheProfil);
  const rechercheProfilOverlay = document.getElementById("rechercheProfilOverlay");
  if (rechercheProfilOverlay) {
    rechercheProfilOverlay.addEventListener("click", (e) => { if (e.target === rechercheProfilOverlay) fermerRechercheProfil(); });
  }
  const rechercheProfilInput = document.getElementById("rechercheProfilInput");
  if (rechercheProfilInput) {
    // Pas de re-render à chaque frappe (on perdrait le focus) : on met
    // juste à jour l'état, et le résultat de la recherche débouncée
    // ne touche que la petite zone de résultats en DOM direct — voir
    // majDomResultatsRechercheProfil(), qui réattache aussi son
    // propre listener [data-open-profil-recherche] à chaque mise à
    // jour (inutile de le faire ici).
    rechercheProfilInput.addEventListener("input", (e) => lancerRechercheProfilDebounced(e.target.value));
  }
  const openComposerBtn = document.getElementById("openComposerBtn");
  if (openComposerBtn) openComposerBtn.addEventListener("click", () => openComposer(null));

  // List view
  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => updateSearchResults(e.target.value));
    if (state.searchHadFocus) {
      searchInput.focus();
      searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
    }
    searchInput.addEventListener("focus", () => {
      state.searchHadFocus = true;
      // Mode recherche : masque le haut de l'app et épingle la barre en
      // haut, pour voir en même temps le champ, le clavier et les films.
      document.getElementById("app").classList.add("searching");
    });
    searchInput.addEventListener("blur", () => {
      state.searchHadFocus = false;
      document.getElementById("app").classList.remove("searching");
    });
  }
  const clearSearch = document.getElementById("clearSearch");
  if (clearSearch) clearSearch.addEventListener("click", () => setState({ query: "" }));
  const sortSelect = document.getElementById("sortSelect");
  if (sortSelect) sortSelect.addEventListener("change", (e) => setState({ sortBy: e.target.value }));

  const viewModeToggleBtn = document.getElementById("viewModeToggleBtn");
  if (viewModeToggleBtn) viewModeToggleBtn.addEventListener("click", () => setState({ viewMode: state.viewMode === "liste" ? "grille" : "liste" }));
  const filterToggleBtn = document.getElementById("filterToggleBtn");
  if (filterToggleBtn) filterToggleBtn.addEventListener("click", () => setState({ showFilters: !state.showFilters }));
  const filterDecadeSelect = document.getElementById("filterDecadeSelect");
  if (filterDecadeSelect) filterDecadeSelect.addEventListener("change", (e) => setState({ filterDecade: e.target.value }));
  const filterNoteSelect = document.getElementById("filterNoteSelect");
  if (filterNoteSelect) filterNoteSelect.addEventListener("change", (e) => setState({ filterMinNote: e.target.value }));
  const filterScenaristeInput = document.getElementById("filterScenaristeInput");
  if (filterScenaristeInput) filterScenaristeInput.addEventListener("input", (e) => { state.filterScenariste = e.target.value; });
  const filterIdolesCheckbox = document.getElementById("filterIdolesCheckbox");
  if (filterIdolesCheckbox) filterIdolesCheckbox.addEventListener("change", (e) => setState({ filterIdoles: e.target.checked }));
  const clearFiltersBtn = document.getElementById("clearFiltersBtn");
  if (clearFiltersBtn) clearFiltersBtn.addEventListener("click", () => setState({ filterDecade: "", filterMinNote: "", filterScenariste: "", filterIdoles: false }));

  attachListItemListeners();

  const goToAuthFromListBtn = document.getElementById("goToAuthFromListBtn");
  if (goToAuthFromListBtn) goToAuthFromListBtn.addEventListener("click", () => setState({ showAuthModal: true }));
  const goToAuthFromTrendsBtn = document.getElementById("goToAuthFromTrendsBtn");
  if (goToAuthFromTrendsBtn) goToAuthFromTrendsBtn.addEventListener("click", () => setState({ showAuthModal: true }));

  // Trends view
  document.querySelectorAll("[data-trends-role]").forEach((btn) => {
    btn.addEventListener("click", () => setState({ trendsRole: btn.dataset.trendsRole }));
  });
  document.querySelectorAll("[data-year]").forEach((el) => {
    el.addEventListener("click", () => {
      const y = Number(el.dataset.year);
      const ouverture = state.selectedYear !== y; // true si on ouvre une nouvelle année (pas si on referme)
      setState({ selectedYear: state.selectedYear === y ? null : y });
      // setState() restaure la position de scroll précédente par
      // défaut (voir son commentaire), donc sans ce scroll explicite,
      // la liste des titres apparaît hors champ, plus bas — exactement
      // le souci signalé ("le drama est trop bas sur l'écran"). On ne
      // scrolle que si on vient d'OUVRIR une année (pas en la refermant,
      // où il n'y a plus rien à montrer).
      //
      // Le header étant sticky et de hauteur variable (replié ou non,
      // voir .app-header.scrolled), scrollIntoView({block:"start"})
      // seul placerait le haut de la liste exactement sous le bord de
      // l'écran, caché par le header — d'où l'impression que "le drama
      // est trop bas" décrite. On calcule donc l'offset réel du header
      // au moment du clic et on ajuste la position finale avec
      // window.scrollTo, plutôt qu'une marge CSS fixe qui ne pourrait
      // pas suivre la hauteur changeante du header.
      if (ouverture) {
        requestAnimationFrame(() => {
          const liste = document.getElementById(`tr-year-list-${y}`);
          const header = document.querySelector(".app-header");
          if (!liste) return;
          const headerHeight = header ? header.getBoundingClientRect().height : 0;
          const top = liste.getBoundingClientRect().top + window.scrollY - headerHeight - 12; // 12px de respiration
          window.scrollTo({ top, behavior: "smooth" });
        });
      }
    });
  });
  // Graphique des notes : une barre, « coups de cœur » ou « déceptions » déplie la liste des dramas concernés.
  document.querySelectorAll("[data-note-filtre]").forEach((el) => {
    const agir = () => {
      const f = el.dataset.noteFiltre;
      const ouverture = String(state.selectedNoteFiltre) !== f;
      setState({ selectedNoteFiltre: ouverture ? f : null });
      if (ouverture) requestAnimationFrame(() => {
        const liste = document.getElementById("tr-note-list");
        const header = document.querySelector(".app-header");
        if (!liste) return;
        const top = liste.getBoundingClientRect().top + window.scrollY - (header ? header.getBoundingClientRect().height : 0) - 12;
        window.scrollTo({ top, behavior: "smooth" });
      });
    };
    el.addEventListener("click", agir);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); agir(); } });
  });
  document.querySelectorAll("[data-person-name]").forEach((el) => {
    el.addEventListener("click", () => {
      // Si une fiche (drama ou personne) est déjà ouverte, on l'empile
      // pour pouvoir y revenir avec le bouton retour.
      const stack = state.modalStack.slice();
      if (state.dramaModal) stack.push({ type: "drama", value: state.dramaModal });
      else if (state.personModal) stack.push({ type: "person", value: state.personModal });
      setState({ personModal: { nom: el.dataset.personName, role: el.dataset.personRole }, dramaModal: null, modalStack: stack });
    });
  });
  document.querySelectorAll("[data-drama-titre]").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (e.target.closest("[data-stop-propagation]")) return;
      const titre = el.dataset.dramaTitre;
      if (!titre) return;
      const stack = state.modalStack.slice();
      if (state.dramaModal) stack.push({ type: "drama", value: state.dramaModal });
      else if (state.personModal) stack.push({ type: "person", value: state.personModal });
      setState({ dramaModal: titre, personModal: null, modalStack: stack });
    });
  });

  // Person modal
  const personModalOverlay = document.getElementById("personModalOverlay");
  if (personModalOverlay) {
    personModalOverlay.addEventListener("click", (e) => { if (e.target === personModalOverlay) setState({ personModal: null, modalStack: [], editingPersonneDraft: null, editingPersonneError: null, editingPersonneFusion: null }); });
  }
  const personModalClose = document.getElementById("personModalClose");
  if (personModalClose) personModalClose.addEventListener("click", () => setState({ personModal: null, modalStack: [], editingPersonneDraft: null, editingPersonneError: null, editingPersonneFusion: null }));
  const personModalBack = document.getElementById("personModalBack");
  if (personModalBack) personModalBack.addEventListener("click", () => { state.editingPersonneDraft = null; state.editingPersonneError = null; state.editingPersonneFusion = null; goBackModalStack(); });
  const personModalEdit = document.getElementById("personModalEdit");
  if (personModalEdit) {
    personModalEdit.addEventListener("click", () => {
      if (!state.personModal) return;
      const id = findPersonneId(state.personModal.nom, state.personModal.role);
      if (!id) { showToast("Impossible de modifier cette fiche."); return; }
      setState({ editingPersonneDraft: { id, nom: state.personModal.nom, role: state.personModal.role }, editingPersonneError: null, editingPersonneFusion: null });
    });
  }
  const personModalEditCancel = document.getElementById("personModalEditCancel");
  if (personModalEditCancel) personModalEditCancel.addEventListener("click", () => setState({ editingPersonneDraft: null, editingPersonneError: null, editingPersonneFusion: null }));
  document.getElementById("personModalFusion")?.addEventListener("click", () => fusionnerPersonneEnDouble());
  attachAutresDramasListeners();
  document.querySelectorAll("[data-carnet-type]").forEach((b) => b.addEventListener("click", () => setState({ carnetType: b.dataset.carnetType })));
  attachFusionDramaListeners();
  attachFilmsPreferesListeners();
  const editingPersonneNomInput = document.getElementById("editingPersonneNom");
  if (editingPersonneNomInput) {
    editingPersonneNomInput.addEventListener("input", (e) => {
      if (state.editingPersonneDraft) state.editingPersonneDraft.nom = e.target.value;
    });
  }
  document.querySelectorAll("[data-editing-personne-role]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.editingPersonneDraft) setState({ editingPersonneDraft: { ...state.editingPersonneDraft, role: btn.dataset.editingPersonneRole } });
    });
  });
  const personModalEditSave = document.getElementById("personModalEditSave");
  if (personModalEditSave) personModalEditSave.addEventListener("click", enregistrerModificationPersonne);
  const personModalToggleIdole = document.getElementById("personModalToggleIdole");
  if (personModalToggleIdole) {
    personModalToggleIdole.addEventListener("change", (e) => {
      if (!state.personModal) return;
      const id = findPersonneId(state.personModal.nom, state.personModal.role);
      if (!id) { showToast("Impossible de modifier cette fiche."); return; }
      toggleEstIdole(id, e.target.checked);
    });
  }
  const personPhotoInput = document.getElementById("personPhotoInput");
  if (personPhotoInput) {
    personPhotoInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (file && state.personModal) uploadPersonPhoto(file, state.personModal.nom, state.personModal.role);
    });
  }
  const searchPersonPhotoBtn = document.getElementById("searchPersonPhotoBtn");
  if (searchPersonPhotoBtn) {
    searchPersonPhotoBtn.addEventListener("click", () => {
      searchPersonPhotoOnline(searchPersonPhotoBtn.dataset.searchName);
    });
  }

  // Drama modal (from Tendances)
  const dramaModalOverlay = document.getElementById("dramaModalOverlay");
  if (dramaModalOverlay) {
    dramaModalOverlay.addEventListener("click", (e) => { if (e.target === dramaModalOverlay) setState({ dramaModal: null, modalStack: [] }); });
  }
  const dramaModalClose = document.getElementById("dramaModalClose");
  if (dramaModalClose) dramaModalClose.addEventListener("click", () => setState({ dramaModal: null, modalStack: [] }));
  const dramaModalBack = document.getElementById("dramaModalBack");
  if (dramaModalBack) dramaModalBack.addEventListener("click", goBackModalStack);
  const dramaModalEditHandler = () => {
    if (!isLoggedIn()) { showToast("Connecte-toi pour modifier ce drama."); return; }
    // openEdit() attend les champs perso (note, date_visionnage,
    // visionnage_id) — on cherche donc la version jointe dans
    // mesEntries plutôt que la fiche catalogue brute de state.entries.
    const dramaCatalogue = state.entries.find((e) => e.titre === state.dramaModal);
    if (!dramaCatalogue) return;
    const mesDonnees = state.mesEntries.find((e) => e.id === dramaCatalogue.id);
    setState({ dramaModal: null, modalStack: [] });
    openEdit(mesDonnees || dramaCatalogue);
  };
  const dramaModalEdit = document.getElementById("dramaModalEdit");
  if (dramaModalEdit) dramaModalEdit.addEventListener("click", dramaModalEditHandler);
  const dramaModalEditBtn = document.getElementById("dramaModalEditBtn");
  if (dramaModalEditBtn) dramaModalEditBtn.addEventListener("click", dramaModalEditHandler);
  const dramaModalEnsembleBtn = document.getElementById("dramaModalEnsembleBtn");
  if (dramaModalEnsembleBtn) {
    dramaModalEnsembleBtn.addEventListener("click", () => {
      const d = state.entries.find((e) => e.titre === dramaModalEnsembleBtn.dataset.suggererTitre);
      if (d) ouvrirSuggererA(d, true);
    });
  }
  const dramaModalSuggererBtn = document.getElementById("dramaModalSuggererBtn");
  if (dramaModalSuggererBtn) {
    dramaModalSuggererBtn.addEventListener("click", () => {
      const titre = dramaModalSuggererBtn.dataset.suggererTitre;
      const d = state.entries.find((e) => e.titre === titre);
      if (d) ouvrirSuggererA(d);
    });
  }

  // Form sheet
  const formOverlay = document.getElementById("formOverlay");
  if (formOverlay) formOverlay.addEventListener("click", (e) => { if (e.target === formOverlay) closeForm(); });
  const formClose = document.getElementById("formClose");
  if (formClose) formClose.addEventListener("click", closeForm);
  const formCancel = document.getElementById("formCancel");
  if (formCancel) formCancel.addEventListener("click", closeForm);
  const formSave = document.getElementById("formSave");
  if (formSave) formSave.addEventListener("click", () => avecBoutonDesactive("formSave", state.editingId ? "Enregistrement…" : "Ajout…", saveDraft));

  const fieldMap = { "f-titre": "titre", "f-titre_kr": "titre_kr", "f-annee": "annee", "f-note": "note", "f-episodes": "episodes", "f-duree": "duree", "f-date_visionnage": "date_visionnage" };
  document.getElementById("f-avis")?.addEventListener("input", (e) => { state.draft = { ...state.draft, avisTexte: e.target.value }; });
  document.getElementById("avisVersInfos")?.addEventListener("click", () => setState({ draft: { ...state.draft, modeAvis: false } }));
  // Le sceau suit la note pendant qu'on la règle.
  document.getElementById("f-note")?.addEventListener("input", (e) => { const s = document.getElementById("avisSceau"); if (s) s.textContent = e.target.value === "" ? "?" : fmtNote(Number(e.target.value)); });
  const champChef = document.getElementById("f-chef_doeuvre");
  if (champChef) champChef.addEventListener("change", (e) => { state.draft = { ...state.draft, chef_doeuvre: e.target.checked }; });
  document.querySelectorAll("[data-f-mode]").forEach((b) => b.addEventListener("click", () => setState({ draft: { ...state.draft, mode: b.dataset.fMode } })));
  const fPas = (delta) => {
    const dr = state.draft; const max = dr.episodes ? Number(dr.episodes) : 999;
    setState({ draft: { ...dr, episode: Math.min(max, Math.max(1, (dr.episode || 1) + delta)) } });
  };
  document.getElementById("fEpisodeMoins")?.addEventListener("click", () => fPas(-1));
  document.getElementById("fEpisodePlus")?.addEventListener("click", () => fPas(1));
  document.getElementById("fAjouterLien")?.addEventListener("click", () => {
    const champLien = document.getElementById("f-nouveau-lien");
    const url = (champLien?.value || "").trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) { showToast("Le lien doit commencer par http:// ou https://"); return; }
    const liens = [...(state.draft.liens_plateformes || [])];
    if (!liens.includes(url)) liens.push(url);
    setState({ draft: { ...state.draft, liens_plateformes: liens } });
  });
  document.querySelectorAll("[data-retirer-lien]").forEach((b) => b.addEventListener("click", () => {
    const i = Number(b.dataset.retirerLien);
    const liens = (state.draft.liens_plateformes || []).filter((_, idx) => idx !== i);
    setState({ draft: { ...state.draft, liens_plateformes: liens } });
  }));
  Object.keys(fieldMap).forEach((id) => {
    const input = document.getElementById(id);
    if (input) {
      input.addEventListener("input", (e) => {
        state.draft = { ...state.draft, [fieldMap[id]]: e.target.value };
        // Avoid full re-render on every keystroke to keep focus; update state silently.
      });
    }
  });

  // Sélecteur de casting (acteur/actrice/scénariste/réalisateur) :
  // la frappe dans le champ de recherche ne doit PAS provoquer un
  // re-render complet (on perdrait le focus, comme pour fieldMap
  // ci-dessus) — on met juste à jour state.castingSearchQuery
  // silencieusement, puis on reconstruit uniquement la petite zone de
  // résultats sous le champ concerné, en DOM direct.
  document.querySelectorAll("[data-casting-search]").forEach((input) => {
    input.addEventListener("input", (e) => {
      const role = input.dataset.castingSearch;
      state.castingSearchQuery = { ...state.castingSearchQuery, [role]: e.target.value };
      const wrapper = input.closest(".casting-selector");
      if (wrapper) {
        const html = renderCastingSelector(role, wrapper.dataset.castingLabel);
        const temp = document.createElement("div");
        temp.innerHTML = html;
        const newResults = temp.querySelector(".casting-results");
        let existingResults = wrapper.querySelector(".casting-results");
        if (existingResults) existingResults.remove();
        if (newResults) wrapper.appendChild(newResults);
        attachCastingResultListeners(wrapper);
      }
    });
  });
  document.querySelectorAll("[data-casting-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ajouterPersonneAuCasting(btn.dataset.castingPick, { id: btn.dataset.castingPickId, nom: btn.dataset.castingPickNom });
    });
  });
  document.querySelectorAll("[data-casting-create]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nom = (btn.dataset.castingCreateNom || "").trim();
      if (!nom) return;
      ajouterPersonneAuCasting(btn.dataset.castingCreate, { id: null, nom });
    });
  });
  document.querySelectorAll("[data-casting-remove]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [role, idx] = btn.dataset.castingRemove.split(":");
      retirerPersonneDuCasting(role, Number(idx));
    });
  });

  const posterInput = document.getElementById("posterInput");
  if (posterInput) posterInput.addEventListener("change", (e) => handlePosterUpload(e.target.files && e.target.files[0]));
  const posterRemove = document.getElementById("posterRemove");
  if (posterRemove) posterRemove.addEventListener("click", removePoster);
  const searchPosterBtn = document.getElementById("searchPosterBtn");
  if (searchPosterBtn) {
    searchPosterBtn.addEventListener("click", () => {
      const titreInput = document.getElementById("f-titre");
      searchPosterOnline(titreInput ? titreInput.value : state.draft.titre);
    });
  }
  const tmdbSearchBtn = document.getElementById("tmdbSearchBtn");
  if (tmdbSearchBtn) {
    tmdbSearchBtn.addEventListener("click", () => {
      const titreInput = document.getElementById("f-titre");
      rechercherSurTmdb(titreInput ? titreInput.value : state.draft.titre);
    });
  }

  // A voir (wishlist) view
  const surpriseMeBtn = document.getElementById("surpriseMeBtn");
  if (surpriseMeBtn) surpriseMeBtn.addEventListener("click", surpriseMe);
  const goToAuthFromAVoirBtn = document.getElementById("goToAuthFromAVoirBtn");
  if (goToAuthFromAVoirBtn) goToAuthFromAVoirBtn.addEventListener("click", () => setState({ showAuthModal: true }));
  document.querySelectorAll("[data-goto-auth-avoir]").forEach((btn) => {
    btn.addEventListener("click", (e) => { e.stopPropagation(); setState({ showAuthModal: true }); });
  });
  document.querySelectorAll("[data-avoir-card-id]").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest("[data-stop-propagation]")) return;
      const id = card.dataset.avoirCardId;
      setState({ expandedAVoirId: state.expandedAVoirId === id ? null : id });
    });
  });
  document.querySelectorAll("[data-watched-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const d = state.aVoir.find((x) => String(x.id) === btn.dataset.watchedId);
      if (d) markAsWatched(d);
    });
  });
  document.querySelectorAll("[data-edit-avoir-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const d = state.aVoir.find((x) => String(x.id) === btn.dataset.editAvoirId);
      if (d) openEditAVoir(d);
    });
  });
  document.querySelectorAll("[data-ask-delete-avoir-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => { e.stopPropagation(); setState({ confirmDeleteAVoirId: btn.dataset.askDeleteAvoirId }); });
  });
  document.querySelectorAll("[data-confirm-delete-avoir-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => { e.stopPropagation(); deleteAVoirEntry(btn.dataset.confirmDeleteAvoirId); });
  });

  // A voir form sheet
  const avoirFormOverlay = document.getElementById("avoirFormOverlay");
  if (avoirFormOverlay) avoirFormOverlay.addEventListener("click", (e) => { if (e.target === avoirFormOverlay) closeAVoirForm(); });
  const avoirFormClose = document.getElementById("avoirFormClose");
  if (avoirFormClose) avoirFormClose.addEventListener("click", closeAVoirForm);
  const avoirFormCancel = document.getElementById("avoirFormCancel");
  if (avoirFormCancel) avoirFormCancel.addEventListener("click", closeAVoirForm);
  const avoirFormSave = document.getElementById("avoirFormSave");
  if (avoirFormSave) avoirFormSave.addEventListener("click", () => avecBoutonDesactive("avoirFormSave", state.editingAVoirId ? "Enregistrement…" : "Ajout…", saveAVoirDraft));

  const avoirFieldMap = { "av-titre": "titre", "av-titre_kr": "titre_kr", "av-annee": "annee", "av-acteur": "acteur", "av-actrice": "actrice", "av-scenariste": "scenariste", "av-realisateur": "realisateur", "av-resume": "resume" };
  Object.keys(avoirFieldMap).forEach((id) => {
    const input = document.getElementById(id);
    if (input) {
      input.addEventListener("input", (e) => {
        state.aVoirDraft = { ...state.aVoirDraft, [avoirFieldMap[id]]: e.target.value };
      });
    }
  });
  const avoirPosterInput = document.getElementById("avoirPosterInput");
  if (avoirPosterInput) avoirPosterInput.addEventListener("change", (e) => handleAVoirPosterUpload(e.target.files && e.target.files[0]));
  const avoirPosterRemove = document.getElementById("avoirPosterRemove");
  if (avoirPosterRemove) avoirPosterRemove.addEventListener("click", removeAVoirPoster);
  const searchAVoirPosterBtn = document.getElementById("searchAVoirPosterBtn");
  if (searchAVoirPosterBtn) {
    searchAVoirPosterBtn.addEventListener("click", () => {
      const titreInput = document.getElementById("av-titre");
      searchPosterOnline(titreInput ? titreInput.value : state.aVoirDraft.titre);
    });
  }
  const tmdbSearchAVoirBtn = document.getElementById("tmdbSearchAVoirBtn");
  if (tmdbSearchAVoirBtn) {
    tmdbSearchAVoirBtn.addEventListener("click", () => {
      const titreInput = document.getElementById("av-titre");
      rechercherSurTmdb(titreInput ? titreInput.value : state.aVoirDraft.titre);
    });
  }

  // TMDB : sélection d'un résultat de recherche (commun aux deux formulaires)
  document.querySelectorAll("[data-tmdb-pick]").forEach((el) => {
    el.addEventListener("click", () => appliquerResultatTmdb(el.dataset.tmdbPick, el.dataset.tmdbCible));
  });

  // TMDB : import en masse
  const tmdbImportBtn = document.getElementById("tmdbImportBtn");
  if (tmdbImportBtn) tmdbImportBtn.addEventListener("click", () => importerCatalogueTmdb(2));

  // TMDB : modal de clé API
  const tmdbKeyModalOverlay = document.getElementById("tmdbKeyModalOverlay");
  if (tmdbKeyModalOverlay) tmdbKeyModalOverlay.addEventListener("click", (e) => { if (e.target === tmdbKeyModalOverlay) setState({ showTmdbKeyModal: false }); });
  const tmdbKeyModalClose = document.getElementById("tmdbKeyModalClose");
  if (tmdbKeyModalClose) tmdbKeyModalClose.addEventListener("click", () => setState({ showTmdbKeyModal: false }));
  const tmdbKeySaveBtn = document.getElementById("tmdbKeySaveBtn");
  if (tmdbKeySaveBtn) {
    tmdbKeySaveBtn.addEventListener("click", () => {
      const input = document.getElementById("tmdb-key-input");
      const key = input ? input.value.trim() : "";
      if (!key) { showToast("Indique une clé API."); return; }
      setTmdbApiKey(key);
      setState({ showTmdbKeyModal: false });
      showToast("Clé TMDB enregistrée dans ce navigateur.");
    });
  }
}

// ============== SCROLL HEADER ==============
// Replie la ligne de stats (vus / note moy. / heures) dès qu'on
// scrolle vers le bas, pour gagner de la place pour le contenu.
// Réapparaît dès qu'on remonte tout en haut.
// Limité par requestAnimationFrame : sans ça, l'écriture DOM
// (classList.toggle) se répète à chaque event "scroll" natif — qui
// peut se déclencher plus souvent qu'une frame d'affichage pendant un
// scroll rapide — et entre en concurrence avec le rendu en cours.
// Sommaire collant des tendances : une puce par section, la puce de la section lue s'allume.
const SOMMAIRE_TENDANCES = [["tr-portrait", "Portrait"], ["tr-sec-valeurs-sures", "Valeurs sûres"], ["tr-sec-notation", "Notes"],
  ["tr-sec-extremes", "Palmarès"], ["tr-sec-duos", "Duos"], ["tr-sec-reguliers", "Réguliers"], ["tp-face", "Face à une amie"], ["tr-sec-annees", "Années"], ["tr-plus-loin", "Plus loin"]];
function majSommaireTendances() {
  const nav = document.querySelector(".tr-sommaire-collant");
  if (!nav) return;
  const boutons = [...nav.querySelectorAll("[data-aller-section]")];
  boutons.forEach((b) => { if (!document.getElementById(b.dataset.allerSection)) b.remove(); });
  const bas = (document.querySelector(".app-header")?.getBoundingClientRect().bottom || 0) + 24;
  let actif = null;
  nav.querySelectorAll("[data-aller-section]").forEach((b) => {
    const el = document.getElementById(b.dataset.allerSection);
    if (el && el.getBoundingClientRect().top <= bas) actif = b;
  });
  actif = actif || nav.querySelector("[data-aller-section]");
  nav.querySelectorAll(".active").forEach((b) => { if (b !== actif) b.classList.remove("active"); });
  if (actif && !actif.classList.contains("active")) {
    actif.classList.add("active");
    const g = actif.offsetLeft - (nav.clientWidth - actif.offsetWidth) / 2;
    nav.scrollTo({ left: Math.max(0, g), behavior: "smooth" });
  }
}
let scrollHeaderRaf = null;
window.addEventListener("scroll", () => {
  if (scrollHeaderRaf) return;
  scrollHeaderRaf = requestAnimationFrame(() => {
    scrollHeaderRaf = null;
    suivreDefilement();
    majSommaireTendances();
    const header = document.querySelector(".app-header");
    if (!header) return;
    document.documentElement.style.setProperty("--carnet-onglets-top", `${Math.round(header.getBoundingClientRect().height)}px`);
    header.classList.toggle("scrolled", computeHeaderScrolled());
  });
}, { passive: true });

// ============== INIT ==============
installerNavigation();
installerHorsLigne();
installerGlisserPourFermer();
installerEcransVides();
installerAvis();
installerNavPlus();
installerCarnetPlus();
installerBilan();
installerAllumer();
memoriserPositions();
surveillerAvatars();
initAuth().then(() => loadData()).then(() => { envoyerEnAttente(); actualiserDiffusions(); });
// Le mini-lecteur Deezer vit hors de #app (voir le commentaire sur
// #deezer-mini-player) : il est initialisé une seule fois ici, et ne
// sera plus jamais reconstruit par render()/setState() ensuite — seuls
// ses propres listeners le mettent à jour.
renderDeezerMiniPlayer();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js');
  });
}
