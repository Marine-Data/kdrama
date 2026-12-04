// KDRAMAtic — droits des personnes : télécharger ses données, supprimer ses données.
// Suppression côté base : sql/rgpd-suppression.sql (fonction kdrama_supprimer_mes_donnees).
import { sb, showToast, currentUserId } from './main.js';

// Tables de KDRAMAtic et colonne(s) qui désignent la personne.
const TABLES = [
  ['profil', 'profils', ['id']],
  ['visionnages', 'mes_visionnages', ['user_id']],
  ['a_voir', 'mes_a_voir', ['user_id']],
  ['avis', 'avis', ['user_id']],
  ['tierlists', 'tierlists', ['user_id']],
  ['abonnements', 'abonnements', ['follower_id', 'followed_id']],
  ['suggestions', 'suggestions_a_voir', ['from_user_id', 'to_user_id']],
  ['collection_acteurs', 'collection_acteurs', ['user_id']],
  ['playlists_deezer', 'playlists_deezer', ['user_id']],
  ['scores_quiz', 'scores_quiz', ['user_id']],
  ['reponses_quiz', 'reponses_quiz', ['user_id']],
  ['scores_ost', 'scores_ost', ['user_id']],
  ['commentaires_visionnages', 'mes_visionnages_comments', ['user_id']],
  ['commentaires_a_voir', 'mes_a_voir_comments', ['user_id']],
  ['commentaires_tierlists', 'tierlist_comments', ['user_id']],
  ['commentaires_tendances', 'tendances_comments', ['user_id']],
  ['commentaires_valeurs_sures', 'valeurs_sures_comments', ['user_id']],
  ['commentaires_jeux', 'jeux_comments', ['user_id']],
  ['commentaires_cadeaux', 'cadeau_comments', ['user_id']],
  ['commentaires_avis', 'avis_comments', ['user_id']],
  ['impressions', 'impressions', ['user_id']],
  ['blocages', 'blocages', ['bloqueur_id']],
  ['signalements_envoyes', 'signalements', ['auteur_id']],
  ['avis_sur_l_appli', 'avis_appli', ['user_id']],
  ['commentaires_impressions', 'impression_comments', ['user_id']],
  ['likes_impressions', 'impression_likes', ['user_id']],
  ['likes_avis', 'avis_likes', ['user_id']],
  ['likes_visionnages', 'mes_visionnages_likes', ['user_id']],
  ['likes_a_voir', 'mes_a_voir_likes', ['user_id']],
  ['likes_tierlists', 'tierlist_likes', ['user_id']],
  ['likes_commentaires_tierlists', 'tierlist_comment_likes', ['user_id']],
  ['likes_tendances', 'tendances_likes', ['user_id']],
  ['likes_valeurs_sures', 'valeurs_sures_likes', ['user_id']],
  ['likes_jeux', 'jeux_likes', ['user_id']],
  ['likes_cadeaux', 'cadeau_likes', ['user_id']],
  ['notifications', 'notifications_interactions', ['to_user_id', 'from_user_id']],
];

export async function telechargerMesDonnees() {
  const moi = currentUserId();
  if (!moi) return;
  showToast('Préparation de tes données…');
  const { data: { user } } = await sb.auth.getUser();
  const export_ = { exporte_le: new Date().toISOString(), compte: { email: user?.email, cree_le: user?.created_at } };
  for (const [nom, table, colonnes] of TABLES) {
    const filtre = colonnes.map((c) => `${c}.eq.${moi}`).join(',');
    const { data, error } = await sb.from(table).select('*').or(filtre);
    export_[nom] = error ? { erreur: error.message } : data;
  }
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(new Blob([JSON.stringify(export_, null, 2)], { type: 'application/json' }));
  lien.download = `kdramatic-mes-donnees-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(lien); lien.click(); lien.remove();
  setTimeout(() => URL.revokeObjectURL(lien.href), 10000);
}

export async function supprimerMesDonnees() {
  const saisie = prompt('Supprimer définitivement ton profil et tout ce que tu as publié sur KDRAMAtic ?\n'
    + 'Visionnages, listes, avis, tierlists, commentaires, likes, scores, abonnements… tout sera effacé.\n\n'
    + 'Pour confirmer, écris SUPPRIMER :');
  if (!saisie || saisie.trim().toUpperCase() !== 'SUPPRIMER') return;
  // Photo de profil : effacée du stockage avant le profil (best effort).
  const { data: fichiers } = await sb.storage.from('kdrama-avatars').list(currentUserId());
  if (fichiers?.length) {
    await sb.storage.from('kdrama-avatars').remove(fichiers.map((f) => `${currentUserId()}/${f.name}`)).catch(() => {});
  }
  const { data, error } = await sb.rpc('kdrama_supprimer_mes_donnees');
  if (error) { showToast('La suppression a échoué : ' + error.message); return; }
  await sb.auth.signOut({ scope: 'local' }).catch(() => {});
  alert(data === 'compte_supprime'
    ? 'Ton compte et toutes tes données KDRAMAtic ont été supprimés.'
    : 'Toutes tes données KDRAMAtic ont été supprimées. Ton compte reste actif pour les autres applis où tu l’utilises.');
  location.reload();
}
