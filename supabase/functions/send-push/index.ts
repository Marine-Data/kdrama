import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

// KDRAMAtic — envoie les notifications sur les téléphones abonnés.
// Appelée par les déclencheurs de la base (trigger_send_push) avec { table, record }.

const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const WEBHOOK_SECRET = Deno.env.get("PUSH_WEBHOOK_SECRET") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails("mailto:contact@kdramatrics.app", VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

type Message = { toUserId: string; body: string; tag: string };

async function pseudo(id: string | null | undefined): Promise<string> {
  if (!id) return "Quelqu'un";
  try {
    const { data } = await supabaseAdmin.from("profils").select("pseudo").eq("id", id).single();
    return data?.pseudo || "Quelqu'un";
  } catch (_e) {
    return "Quelqu'un";
  }
}
async function titreDrama(id: string | null | undefined): Promise<string | null> {
  if (!id) return null;
  const { data } = await supabaseAdmin.from("dramas").select("titre").eq("id", id).single();
  return data?.titre || null;
}
async function bloque(a: string, b: string): Promise<boolean> {
  const { data } = await supabaseAdmin.from("blocages").select("bloqueur_id")
    .or(`and(bloqueur_id.eq.${a},bloque_id.eq.${b}),and(bloqueur_id.eq.${b},bloque_id.eq.${a})`).limit(1);
  return !!(data && data.length);
}
const apercu = (t: string | null | undefined) => {
  const s = String(t || "").trim();
  return s ? ` : « ${s.length > 70 ? s.slice(0, 70) + "…" : s} »` : "";
};

const LIEUX: Record<string, string> = {
  visionnage: "ton avis sur", a_voir: "ton envie de voir", tendances: "tes tendances", valeurs_sures: "tes valeurs sûres",
  avis: "ton avis sur", tierlist: "ta tierlist", cadeau: "ta collection", quiz: "ton quiz", ost: "ton OST Challenge", impression: "ton impression sur",
};

async function construireMessages(table: string, r: Record<string, any>): Promise<Message[]> {
  if (table === "notifications_interactions") {
    if (!r.to_user_id) return [];
    const qui = await pseudo(r.from_user_id);
    const titre = r.titre || "ton contenu";
    if (r.interaction_type === "creation") {
      return [{ toUserId: r.to_user_id, body: `${qui} a créé une nouvelle tierlist : « ${titre} »`, tag: `tierlist-${r.target_id}` }];
    }
    if (r.target_kind === "drama") {
      return [{ toUserId: r.to_user_id, body: `${qui} a écrit dans la conversation sur ${titre}${apercu(r.contenu_apercu)}`, tag: `conversation-${r.target_id}` }];
    }
    const lieu = LIEUX[r.target_kind] || "ton contenu";
    const cible = ["visionnage", "a_voir", "avis", "impression"].includes(r.target_kind) ? `${lieu} ${titre}` : lieu;
    return [{
      toUserId: r.to_user_id,
      body: r.interaction_type === "like" ? `${qui} a aimé ${cible}` : `${qui} a commenté ${cible}${apercu(r.contenu_apercu)}`,
      tag: `interaction-${r.target_kind}-${r.target_id}`,
    }];
  }
  if (table === "notifications_abonnements") {
    if (!r.followed_id) return [];
    return [{ toUserId: r.followed_id, body: `${await pseudo(r.follower_id)} te suit maintenant`, tag: `abonnement-${r.follower_id}` }];
  }
  if (table === "suggestions_a_voir") {
    if (!r.to_user_id) return [];
    const qui = await pseudo(r.from_user_id);
    const { data } = await supabaseAdmin.from("a_voir").select("titre").eq("id", r.a_voir_id).single();
    const titre = data?.titre || "un drama";
    return [{
      toUserId: r.to_user_id,
      body: r.ensemble ? `${qui} te propose de regarder ${titre} ensemble` : `${qui} te suggère ${titre}`,
      tag: `suggestion-${r.id}`,
    }];
  }
  if (table === "rappels_episodes") {
    // Un nouvel épisode d'un drama que la personne suit est sorti (elle a vu le précédent).
    if (!r.user_id) return [];
    const titre = r.titre || (await titreDrama(r.drama_id)) || "ton drama";
    return [{ toUserId: r.user_id, body: `📺 ${titre} : l'épisode ${r.episode} est sorti !`, tag: `episode-${r.drama_id}-${r.episode}` }];
  }
  if (table === "avis_appli") {
    // Une membre a envoyé un avis sur l'appli : on prévient l'administration.
    const { data: admins } = await supabaseAdmin.from("kdrama_admins").select("user_id");
    const qui = await pseudo(r.user_id);
    const extrait = String(r.message || "").slice(0, 80);
    return (admins || []).filter((a) => a.user_id !== r.user_id).map((a) => ({
      toUserId: a.user_id, body: `💬 Avis de ${qui} : « ${extrait}${String(r.message || "").length > 80 ? "…" : ""} »`, tag: `avis-${r.id}`,
    }));
  }
  if (table === "mes_visionnages") {
    // Une amie vient de finir un drama : on prévient celles qui la suivent et l'ont vu aussi.
    const titre = await titreDrama(r.drama_id);
    if (!titre) return [];
    const { data: suiveuses } = await supabaseAdmin.from("abonnements").select("follower_id").eq("followed_id", r.user_id);
    const ids = (suiveuses || []).map((s) => s.follower_id).filter((id) => id !== r.user_id);
    if (!ids.length) return [];
    const { data: ontVu } = await supabaseAdmin.from("mes_visionnages").select("user_id").eq("drama_id", r.drama_id).in("user_id", ids);
    const qui = await pseudo(r.user_id);
    const messages: Message[] = [];
    for (const v of ontVu || []) {
      if (await bloque(v.user_id, r.user_id)) continue;
      messages.push({ toUserId: v.user_id, body: `${qui} vient de finir ${titre}, que tu as vu aussi. Vous en parlez ?`, tag: `relance-${r.drama_id}` });
    }
    return messages;
  }
  return [];
}

async function envoyer(m: Message): Promise<number> {
  const { data: subs, error } = await supabaseAdmin.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", m.toUserId);
  if (error) throw error;
  const contenu = JSON.stringify({ title: "KDRAMAtic", body: m.body, tag: m.tag, url: "./" });
  const results = await Promise.allSettled((subs || []).map((s) =>
    webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, contenu)));
  await Promise.all(results.map((res, i) => {
    if (res.status === "rejected") {
      const code = (res as PromiseRejectedResult).reason?.statusCode;
      if ((code === 404 || code === 410) && subs && subs[i]) {
        return supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", subs[i].endpoint);
      }
      console.error("Envoi refusé", code);
    }
    return Promise.resolve();
  }));
  return results.filter((x) => x.status === "fulfilled").length;
}

Deno.serve(async (req: Request) => {
  try {
    if (!WEBHOOK_SECRET || req.headers.get("x-webhook-secret") !== WEBHOOK_SECRET) {
      return new Response("unauthorized", { status: 401 });
    }
    const payload = await req.json();
    const messages = await construireMessages(payload.table, payload.record || {});
    let envoyes = 0;
    for (const m of messages) envoyes += await envoyer(m);
    return new Response(JSON.stringify({ messages: messages.length, envoyes }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: String(e) }), { status: 500 });
  }
});
