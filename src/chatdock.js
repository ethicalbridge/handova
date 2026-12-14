// Messages button (14 Dec 2026): a round button at the bottom right of every page for anyone signed in. A red badge
// counts unread messages across all conversations; a click opens a panel with every conversation (who, which need,
// the last message, unread count). Choosing one opens the full conversation. Data: my_conversations() and
// mark_conversation_read() in the database; the count is checked on every page and every 30 seconds while visible.
import { db, state, result, e } from "./core.js";
import { icon, avatar } from "./ui.js";
import { date, safeURL } from "./utils.js";
import { t } from "./i18n.js";

let list = [], timer = null, busy = false;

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
  panel.addEventListener("click", (ev) => { if (ev.target.closest("a.cd-row")) toggle(false); });
  return dock;
}

function draw() {
  const dock = document.getElementById("chat-dock"); if (!dock) return;
  const unread = list.reduce((s, c) => s + (c.unread || 0), 0);
  const badge = dock.querySelector(".cd-badge");
  badge.hidden = !unread; badge.textContent = unread > 99 ? "99+" : String(unread);
  dock.querySelector(".cd-button .visually-hidden").textContent = unread ? `${t("Messages")}: ${unread} ${t(unread === 1 ? "unread" : "unread messages")}` : t("Messages");
  const box = dock.querySelector(".cd-list");
  box.innerHTML = list.length ? list.map((c) => {
    const img = c.other_image && safeURL(c.other_image);
    const face = img ? `<span class="cd-face"><img src="${e(img)}" alt="" width="44" height="44" loading="lazy" referrerpolicy="no-referrer"></span>` : `<span class="cd-face">${avatar(c.other_name || "?", 44)}</span>`;
    const last = c.last_body ? `${c.last_mine ? `<span>You:</span> ` : ""}<span data-no-i18n>${e(String(c.last_body).replace(/\s+/g, " ").slice(0, 90))}</span>` : `<span>No messages yet</span>`;
    return `<a class="cd-row${c.unread ? " unread" : ""}" role="listitem" href="#conversation/${e(c.id)}">${face}
      <span class="cd-text"><span class="cd-top"><strong data-no-i18n>${e(c.other_name || "")}</strong><span class="cd-time">${ago(c.last_at)}</span></span>
      <span class="cd-need" data-no-i18n>${e(c.need_title || "")}</span><span class="cd-last">${last}</span></span>
      ${c.unread ? `<span class="cd-count" aria-label="${c.unread} ${t("unread")}">${c.unread}</span>` : c.status === "closed" ? `<span class="cd-closed">Closed</span>` : ""}</a>`;
  }).join("") : `<p class="cd-empty">No conversations yet. When you apply to a need or an organisation writes to you, the conversation appears here.</p>`;
}

export async function refreshDock() {
  if (!state.user) { document.getElementById("chat-dock")?.remove(); clearInterval(timer); timer = null; return; }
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
