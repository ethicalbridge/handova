// Messages button (14 Dec 2026): a round button at the bottom right of every page for anyone signed in. A red badge
// counts unread messages across all conversations; a click opens a panel with every conversation (who, which need,
// the last message, unread count). Choosing one opens the full conversation. Data: my_conversations() and
// mark_conversation_read() in the database; the count is checked on every page and every 30 seconds while visible.
// Chat windows (14 Dec 2026): on a computer, choosing a conversation opens it in a small window along the bottom of
// the screen, like Facebook, instead of a new page. Up to 3 stay open (2 on narrower screens) while you move around
// the site, and can be shrunk to their title bar. On a phone, a conversation still opens as its own page.
import { db, state, result, e, errorMessage } from "./core.js";
import { icon, avatar } from "./ui.js";
import { date, safeURL } from "./utils.js";
import { t } from "./i18n.js";
import { loadCalls, nextBar, onCallsChanged } from "./meetings.js";

let list = [], timer = null, busy = false, wins = [], restored = false;
const wide = () => window.matchMedia("(min-width: 701px)").matches;
const maxWins = () => (window.innerWidth >= 1250 ? 3 : 2);
const WIN_KEY = "hv-chat-windows";
const saved = () => { try { return JSON.parse(sessionStorage.getItem(WIN_KEY) || "[]").slice(0, 3); } catch { return []; } };
const save = () => { try { sessionStorage.setItem(WIN_KEY, JSON.stringify(wins.map((w) => ({ id: w.id, min: w.min })))); } catch {} };
let chatMod = null;
const engagement = () => (chatMod ||= import("./pages/engagement.js").catch((err) => { chatMod = null; throw err; }));

const ago = (at) => {
  const d = new Date(at), now = new Date(), mins = Math.round((now - d) / 6e4);
  if (mins < 1) return t("now");
  if (mins < 60) return `${mins} min`;
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return date(at, { day: "numeric", month: "short" });
};

function el() {
  let dock = document.getElementById("chat-dock");
  if (dock) return dock;
  dock = document.createElement("div");
  dock.id = "chat-dock";
  dock.innerHTML = `<button type="button" class="cd-button" aria-expanded="false" aria-controls="cd-panel"><span class="cd-icon">${icon("chat", 22)}</span><span class="cd-label" aria-hidden="true">Messages</span><span class="visually-hidden">Messages</span><span class="cd-badge" hidden></span></button>
    <div class="cd-wins"></div>
    <section class="cd-panel" id="cd-panel" role="dialog" aria-label="Messages" hidden>
      <header class="cd-head"><div><h2>Messages</h2><p class="cd-sub">Your conversations with organisations and professionals</p></div><button type="button" class="cd-close" aria-label="Close">${icon("x", 20)}</button></header>
      <div class="cd-list" role="list"></div>
    </section>`;
  document.body.appendChild(dock);
  const btn = dock.querySelector(".cd-button"), panel = dock.querySelector(".cd-panel");
  const toggle = (open) => {
    panel.hidden = !open; btn.setAttribute("aria-expanded", String(open)); dock.classList.toggle("open", open);
    if (open) { draw(); refresh(); panel.querySelector(".cd-close").focus(); }
  };
  btn.addEventListener("click", () => toggle(panel.hidden));
  dock.querySelector(".cd-close").addEventListener("click", () => { toggle(false); btn.focus(); });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !panel.hidden) { toggle(false); btn.focus(); } });
  document.addEventListener("click", (ev) => { if (!panel.hidden && !dock.contains(ev.target)) toggle(false); });
  panel.addEventListener("click", (ev) => {
    const row = ev.target.closest("a.cd-row"); if (!row) return;
    toggle(false);
    if (wide()) { ev.preventDefault(); openWin(row.dataset.id); }
  });
  return dock;
}

function draw() {
  const dock = document.getElementById("chat-dock"); if (!dock) return;
  dock.querySelectorAll(".cw").forEach((w) => { const c = list.find((x) => x.id === w.dataset.id), n = w.classList.contains("min") ? c?.unread || 0 : 0, b = w.querySelector(".cw-count"); b.hidden = !n; b.textContent = String(n); });
  const unread = list.reduce((s, c) => s + (c.unread || 0), 0);
  const badge = dock.querySelector(".cd-badge");
  badge.hidden = !unread; badge.textContent = unread > 99 ? "99+" : String(unread);
  dock.querySelector(".cd-button .visually-hidden").textContent = unread ? `${t("Messages")}: ${unread} ${t(unread === 1 ? "unread" : "unread messages")}` : t("Messages");
  const box = dock.querySelector(".cd-list");
  box.innerHTML = list.length ? list.map((c) => {
    const img = c.other_image && safeURL(c.other_image);
    const face = img ? `<span class="cd-face"><img src="${e(img)}" alt="" width="44" height="44" loading="lazy" referrerpolicy="no-referrer"></span>` : `<span class="cd-face">${avatar(c.other_name || "?", 44)}</span>`;
    const last = c.last_body ? `${c.last_mine ? `<span>You:</span> ` : ""}<span data-no-i18n>${e(String(c.last_body).replace(/\s+/g, " ").slice(0, 90))}</span>` : `<span>No messages yet</span>`;
    return `<a class="cd-row${c.unread ? " unread" : ""}" role="listitem" href="#conversation/${e(c.id)}" data-id="${e(c.id)}">${face}
      <span class="cd-text"><span class="cd-top"><strong data-no-i18n>${e(c.other_name || "")}</strong><span class="cd-time">${ago(c.last_at)}</span></span>
      <span class="cd-need" data-no-i18n>${e(c.need_title || "")}</span><span class="cd-last">${last}</span></span>
      ${c.unread ? `<span class="cd-count" aria-label="${c.unread} ${t("unread")}">${c.unread}</span>` : c.status === "closed" ? `<span class="cd-closed">Closed</span>` : ""}</a>`;
  }).join("") : `<p class="cd-empty">No conversations yet. When you apply to a need or an organisation writes to you, the conversation appears here.</p>`;
}

export async function refreshDock() {
  if (!state.user) { document.getElementById("chat-dock")?.remove(); clearInterval(timer); timer = null; wins = []; return; }
  if (!restored) { restored = true; if (wide()) for (const w of saved()) openWin(w.id, w.min, false); }
  // On a conversation page the button would cover the message box on a phone, so it steps aside there (CSS).
  el().classList.toggle("on-chat", location.hash.startsWith("#conversation"));
  if (!timer) timer = setInterval(() => { if (!document.hidden) refresh(); }, 30000);
  await refresh();
}

async function refresh() {
  if (busy || !state.user) return;
  busy = true;
  try {
    const rows = await result(db.rpc("my_conversations"));
    list = rows || [];
    const dock = document.getElementById("chat-dock");
    if (dock) dock.hidden = !list.length && !dock.classList.contains("open");
    draw();
  } catch { /* the button keeps its last state */ } finally { busy = false; }
}

// The conversation page calls this when it opens and when new messages arrive while it is open.
export async function markRead(id) {
  if (!state.user || !id) return;
  try { await db.rpc("mark_conversation_read", { p_conversation: id }); } catch {}
  const c = list.find((x) => x.id === id); if (c) c.unread = 0;
  draw();
}

// ---------- chat windows ----------
function openWin(id, min = false, focus = true) {
  if (!id) return;
  const dock = el(), box = dock.querySelector(".cd-wins");
  let w = wins.find((x) => x.id === id);
  if (w) { setMin(w, false); if (focus) w.node.querySelector("textarea")?.focus(); return; }
  while (wins.length >= maxWins()) closeWin(wins[0].id);
  const c = list.find((x) => x.id === id) || {};
  const node = document.createElement("section");
  node.className = "cw"; node.dataset.id = id;
  node.setAttribute("aria-label", `${t("Conversation")}: ${c.other_name || ""}`);
  const img = c.other_image && safeURL(c.other_image);
  node.innerHTML = `<header class="cw-head"><button type="button" class="cw-title" aria-expanded="true">${img ? `<span class="cd-face cw-face"><img src="${e(img)}" alt="" width="32" height="32" referrerpolicy="no-referrer"></span>` : `<span class="cd-face cw-face">${avatar(c.other_name || "?", 32)}</span>`}<span class="cw-names"><strong data-no-i18n>${e(c.other_name || "")}</strong><span class="cw-need" data-no-i18n>${e(c.need_title || "")}</span></span><span class="cw-count" hidden></span></button>
    <a class="cw-icon" href="#conversation/${e(id)}" title="${e(t("Open the full conversation"))}"><span class="visually-hidden">Open the full conversation</span>${icon("expand", 17)}</a>
    <button type="button" class="cw-icon cw-min" title="${e(t("Minimise"))}"><span class="visually-hidden">Minimise</span>${icon("minus", 18)}</button>
    <button type="button" class="cw-icon cw-x" title="${e(t("Close"))}"><span class="visually-hidden">Close</span>${icon("x", 18)}</button></header>
    <div class="cw-next-slot"></div>
    <div class="cw-body"><div class="cw-log chat-log" role="log" aria-label="Messages"><p class="cw-loading small muted">Loading…</p></div>
    <form class="cw-compose" hidden><label class="visually-hidden" for="cw-${e(id)}">Message</label><textarea id="cw-${e(id)}" name="body" rows="1" maxlength="4000" required placeholder="Write a message…"></textarea><button class="cw-plan" type="button" data-action="plan-call-open" data-id="${e(id)}" title="${e(t("Plan a call"))}" hidden><span class="visually-hidden">Plan a call</span>${icon("calendar", 18)}</button><button class="cw-send" type="submit" title="${e(t("Send"))}"><span class="visually-hidden">Send message</span>${icon("send", 18)}</button></form>
    <p class="cw-note small muted" hidden></p><p class="cw-err small" role="alert"></p></div>`;
  box.prepend(node);
  w = { id, node, min: false, last: "", count: -1 };
  wins.push(w);
  node.querySelector(".cw-title").addEventListener("click", () => setMin(w, !w.min));
  node.querySelector(".cw-min").addEventListener("click", () => setMin(w, true));
  node.querySelector(".cw-x").addEventListener("click", () => closeWin(id));
  const ta = node.querySelector("textarea"), form = node.querySelector("form");
  ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 120) + "px"; });
  // Enter sends, Shift + Enter starts a new line (as in most chat apps).
  ta.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); form.requestSubmit(); } });
  form.addEventListener("submit", (ev) => { ev.preventDefault(); send(w); });
  if (min) setMin(w, true);
  save();
  load(w).then(() => { if (focus && !w.min) ta.focus(); });
  ensurePoll();
}

function setMin(w, min) {
  w.min = min; w.node.classList.toggle("min", min);
  w.node.querySelector(".cw-title").setAttribute("aria-expanded", String(!min));
  save(); draw();
  if (!min) { const log = w.node.querySelector(".cw-log"); log.scrollTop = log.scrollHeight; if (w.count >= 0) markRead(w.id); }
}

function closeWin(id) {
  const i = wins.findIndex((x) => x.id === id); if (i < 0) return;
  wins[i].node.remove(); wins.splice(i, 1); save();
}

async function load(w) {
  const { chatHtml } = await engagement();
  const c = await result(db.from("conversations").select("id,status,closed_reason,user_id,need_id, need:needs(id,title,organisation:organisations(name)), person:profiles(user_id,name)").eq("id", w.id).maybeSingle()).catch(() => null);
  const log = w.node.querySelector(".cw-log");
  if (!c) { log.innerHTML = `<p class="cw-loading small muted">This conversation isn’t available.</p>`; return; }
  const isTalent = c.user_id === state.user?.id;
  const orgName = c.need?.organisation?.name || "Organisation", personName = c.person?.name || (c.user_id ? "Professional" : t("Former member"));
  const names = w.node.querySelector(".cw-names strong"); if (!names.textContent) names.textContent = isTalent ? orgName : personName;
  const need = w.node.querySelector(".cw-need"); if (!need.textContent) need.textContent = c.need?.title || "";
  const msgs = await result(db.from("messages").select("*").eq("conversation_id", w.id).order("created_at"));
  const atBottom = w.count < 0 || log.scrollHeight - log.scrollTop - log.clientHeight < 80;
  // Calls (14 Dec 2026): time zones and whether calls can be planned are read once per window, the calls each time.
  if (msgs.length !== w.count) {
    if (c.user_id) {
      if (!w.calls) w.calls = await loadCalls(c).catch(() => null);
      else w.calls.list = await result(db.from("meetings").select("*").eq("conversation_id", w.id).order("starts_at")).catch(() => w.calls.list);
    }
    if (w.calls) w.calls.live = w.calls.live && c.status === "open";
    log.innerHTML = chatHtml(msgs, c, orgName, personName, w.calls, { compact: true });
    w.node.querySelector(".cw-next-slot").innerHTML = w.calls ? nextBar(w.calls, { compact: true }) : "";
    w.node.querySelector(".cw-plan").hidden = !w.calls?.live;
  }
  w.count = msgs.length; w.last = msgs[msgs.length - 1]?.created_at || "";
  const open = c.status === "open";
  w.node.querySelector(".cw-compose").hidden = !open;
  const note = w.node.querySelector(".cw-note"); note.hidden = open;
  if (!open) note.textContent = t("This conversation is closed.");
  if (atBottom) log.scrollTop = log.scrollHeight;
  if (!w.min && !document.hidden) markRead(w.id);
}

async function send(w) {
  const form = w.node.querySelector("form"), ta = form.querySelector("textarea"), err = w.node.querySelector(".cw-err"), btn = form.querySelector("button");
  const body = ta.value.trim(); if (!body || btn.disabled) return;
  btn.disabled = true; err.textContent = "";
  try {
    await result(db.from("messages").insert({ conversation_id: w.id, sender_id: state.user.id, body }));
    ta.value = ""; ta.style.height = "auto";
    await load(w);
    const log = w.node.querySelector(".cw-log"); log.scrollTop = log.scrollHeight;
    refresh();
  } catch (x) { err.textContent = t(errorMessage(x)); } finally { btn.disabled = false; ta.focus(); }
}

// A call answered or changed anywhere: open windows show it at once.
onCallsChanged(async () => { for (const w of wins) { w.count = -1; try { await load(w); } catch {} } });

// New messages in open windows: a light check every 15 seconds, the full download only when something arrived.
let poll = null;
function ensurePoll() {
  if (poll) return;
  poll = setInterval(async () => {
    if (!wins.length || !state.user) { clearInterval(poll); poll = null; return; }
    if (document.hidden) return;
    for (const w of wins) {
      try {
        if (w.last) { const fresh = await result(db.from("messages").select("id").eq("conversation_id", w.id).gt("created_at", w.last)); if (!fresh.length) continue; }
        await load(w);
      } catch {}
    }
  }, 15000);
}
