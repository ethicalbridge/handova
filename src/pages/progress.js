// Handova only: one timeline of where everything is (29 Dec 2026, replacing "Progress and bottlenecks").
// Each need is one row, from the day it was sent for review to the organisation's endorsement. A need is for one
// professional, so its contribution continues on the same row. Every row uses the same columns: a finished step shows
// its date, the step it is at shows who it is waiting on and for how long, and later steps stay empty. Reading down
// one column shows everything stuck at that step; the strip above the table counts them, so the bottleneck is the
// column with the most waiting too long. Below it, the same for organisations and professionals still joining.
// Data: the admin_progress() snapshot (with the hours and endorsement dates added on 29 Dec 2026) and admin_first_calls().
import { db, state, result, e } from "../core.js";
import { icon, eyebrow, back } from "../ui.js";
import { date } from "../utils.js";

const DAY = 864e5;
// Dates come as ISO strings or as "2026-11-11 03:43:47.8+00" from text columns.
// A plain date ("2026-11-30") stays as it is: only a time can carry a "+00" offset.
const t = (x) => (x ? new Date(String(x).replace(" ", "T").replace(/(\d\d:\d\d[\d:.]*)([+-]\d\d)$/, "$1$2:00")).getTime() : null);
const short = (d) => (d ? date(d, { day: "numeric", month: "short" }) : "");
const days = (from) => Math.max(0, Math.floor((Date.now() - t(from)) / DAY));
const daysText = (n) => (n < 1 ? "<span>today</span>" : n === 1 ? "<span>1 day</span>" : `${n} <span>days</span>`);
const latest = (...xs) => xs.filter(Boolean).sort((a, b) => t(a) - t(b)).pop() || null;
const WHO = { H: "Handova", O: "Organisation", P: "Professional" };
const whoTag = (who) => `<span class="tl-who">${[...who].map((k) => `<span class="tl-w tl-w-${k}">${WHO[k]}</span>`).join("")}</span>`;

// The columns of the work timeline, in the order things happen. `late` is how many days a wait can last before it is
// marked as waiting too long (reminders go out around then too).
export const WORK = [
  ["sent", "Sent for review"],
  ["approved", "Approved"],
  ["applied", "First application"],
  ["chosen", "Professional chosen"],
  ["signed", "Agreement signed"],
  ["call", "First call"],
  ["hours", "Hours logged"],
  ["delivered", "Work delivered"],
  ["endorsed", "Endorsed"],
];

// One row per need that has been sent for review. Each cell: { done: date, text } or { now: true, who, since, text,
// late } or { stop: text } or nothing (not reached yet).
export function workRows(d, firstCalls = [], declined = {}) {
  const callOf = (id) => firstCalls.find((f) => f.engagement_id === id);
  const today = new Date().toISOString().slice(0, 10);
  const rows = [];
  for (const n of d.needs) {
    const sent = (n.sent || []).map(String), decisions = n.decisions || [];
    const sentBack = [...decisions].reverse().find((x) => x.a === "need_draft");
    if (!sent.length && !sentBack && n.status === "draft") continue; // a draft the organisation never sent
    const c = (d.contribs || []).filter((x) => x.need_id === n.id).sort((a, b) => t(b.created_at) - t(a.created_at))[0];
    const cells = {}, now = (k, who, since, text, late) => { cells[k] = { now: true, who, since, text, late: since != null && days(since) > late }; };
    cells.sent = { done: sent[0] || n.created_at };
    const live = n.published_at || n.approved_at;
    if (live) cells.approved = { done: live };
    else if (declined[n.id]) cells.approved = { stop: "Rejected" };
    else if (n.status === "pending") now("approved", "H", sent[sent.length - 1] || n.created_at, "To review", 2);
    else if (n.status === "draft") now("approved", "O", sentBack?.at || n.created_at, "Sent back for changes", 7);
    if (live) {
      if (n.first_app_at) cells.applied = { done: n.first_app_at, text: `${n.apps} ${n.apps === 1 ? "<span>application</span>" : "<span>applications</span>"}` };
      else if (n.status === "open") {
        if (n.deadline && n.deadline < today) now("applied", "O", n.deadline, n.requested_deadline ? "New apply-by date to approve" : "Apply-by date passed", 0);
        else now("applied", "P", live, n.deadline ? `<span>Open until</span> ${short(n.deadline)}` : "Open", 9999);
        if (n.requested_deadline) cells.applied.who = "H";
      } else cells.applied = { stop: "Closed without applications" };
    }
    if (cells.applied?.done) {
      const chosen = c?.created_at || n.chosen_at;
      if (chosen) cells.chosen = { done: chosen, text: c?.pro ? `<span data-no-i18n>${e(c.pro)}</span>` : "" };
      else if (n.status === "open") now("chosen", "O", n.first_app_at, n.apps_pending ? `${n.apps_pending} <span>to answer</span>` : "To choose", 7);
      else cells.chosen = { stop: "Closed without a match" };
    }
    if (c) {
      const ended = c.status === "ended";
      const both = c.org_signed_at && c.talent_signed_at ? latest(c.org_signed_at, c.talent_signed_at) : null;
      const steps = [];
      if (both) cells.signed = { done: both };
      else steps.push(() => now("signed", `${c.org_signed_at ? "" : "O"}${c.talent_signed_at ? "" : "P"}`, c.created_at, "To sign", 3));
      if (both) {
        const f = callOf(c.id);
        if (c.first_call_at) cells.call = { done: c.first_call_at };
        else steps.push(() => now("call", "OP", both, f?.state === "booked" ? `<span>Booked for</span> ${short(f.on_date)}` : f?.state === "proposed" ? "Proposed, not answered" : "Not planned yet", f?.state === "booked" ? 9999 : 7));
      }
      const delivered = c.delivered_at || c.endorse_due_since || c.completed_at;
      const logged = Number(c.hours_logged) || 0, agreed = Number(c.hours_agreed) || 0, pending = Number(c.hours_pending) || 0;
      const hoursText = `${logged}${agreed ? ` <span>of</span> ${agreed}` : ""} <span>h</span>${pending ? ` · ${pending} <span>h to approve</span>` : ""}`;
      if (c.first_call_at) {
        if (delivered) cells.hours = { done: c.hours_last_at || delivered, text: hoursText };
        else if (pending) steps.push(() => now("hours", "O", c.hours_last_at, hoursText, 14));
        else steps.push(() => now("hours", "P", c.hours_last_at || c.first_call_at, logged ? `${hoursText}<span class="tl-sub"><span>last logged</span> ${short(c.hours_last_at)}</span>` : "No hours logged yet", 14));
      }
      if (delivered) cells.delivered = { done: delivered };
      if (c.completed_at) cells.endorsed = { done: c.completed_at };
      else if (delivered) steps.push(() => now("endorsed", "O", delivered, "To endorse", 7));
      if (ended) { const k = WORK.map(([x]) => x).find((x) => !cells[x]) || "endorsed"; cells[k] = { stop: "Ended early", at: c.ended_at }; }
      else steps.slice(0, 1).forEach((f) => f()); // only the first step not done is the one it is waiting at
    }
    const at = WORK.findIndex(([k]) => cells[k]?.now);
    const stopped = WORK.some(([k]) => cells[k]?.stop);
    const done = !!cells.endorsed?.done;
    rows.push({ n, c, cells, at, stopped, done, wait: at >= 0 ? cells[WORK[at][0]] : null });
  }
  // In journey order, then the longest wait first.
  return rows.sort((a, b) => (a.at < 0) - (b.at < 0) || a.at - b.at || (b.wait?.since ? days(b.wait.since) : 0) - (a.wait?.since ? days(a.wait.since) : 0));
}

// Organisations and professionals still joining, each with its own columns.
export const ORG_STEPS = [["signup", "Signed up"], ["sent", "Organisation sent"], ["approved", "Approved"], ["need", "First need sent"]];
export const PRO_STEPS = [["signup", "Signed up"], ["sent", "Profile sent"], ["approved", "Approved"], ["id", "Identity checked"], ["applied", "First application"]];
export function joinRows(d) {
  const orgs = [], pros = [];
  const firstNeed = (o) => d.needs.filter((n) => n.org_id === o.id && ((n.sent || []).length || n.status !== "draft")).map((n) => (n.sent || [])[0] || n.created_at).sort((a, b) => t(a) - t(b))[0];
  for (const o of d.orgs) {
    if (o.status === "suspended" || o.status === "rejected") continue;
    const cells = {}, now = (k, who, since, text, late) => { cells[k] = { now: true, who, since, text, late: days(since) > late }; };
    const sent = (o.sent || []).map(String);
    cells.signup = { done: o.account_at || o.created_at };
    cells.sent = { done: sent[0] || o.created_at };
    const asked = [...(o.decisions || [])].reverse().find((x) => x.a === "org_changes_requested");
    if (o.status === "approved") cells.approved = { done: o.approved_at };
    else if (o.status === "changes_requested") now("approved", "O", asked?.at || sent[sent.length - 1] || o.created_at, "Details requested", 7);
    else now("approved", "H", sent[sent.length - 1] || o.created_at, "To review", 2);
    const fn = firstNeed(o);
    if (o.status === "approved") { if (fn) cells.need = { done: fn }; else now("need", "O", o.approved_at, "No need sent yet", 14); }
    const at = ORG_STEPS.findIndex(([k]) => cells[k]?.now);
    orgs.push({ x: o, cells, at, done: at < 0, wait: at >= 0 ? cells[ORG_STEPS[at][0]] : null });
  }
  for (const p of d.pros) {
    if (p.closed_at) continue;
    const cells = {}, now = (k, who, since, text, late) => { cells[k] = { now: true, who, since, text, late: days(since) > late }; };
    const sent = (p.sent || []).map(String), s0 = sent[0] || p.sent_at;
    cells.signup = { done: p.signed_up_at };
    const asked = [...(p.decisions || [])].reverse().find((x) => x.a === "profile_changes_requested");
    if (s0 || p.approved_at) cells.sent = { done: s0 || p.approved_at };
    if (p.review_status === "approved") cells.approved = { done: p.approved_at };
    if (p.id_status === "approved") cells.id = { done: p.id_verified_at || p.approved_at };
    if (p.first_app_at) cells.applied = { done: p.first_app_at };
    // The one step it is waiting at: the first one not done.
    if (!cells.sent) now("sent", "P", p.signed_up_at, "Profile not sent yet", 7);
    else if (!cells.approved) p.review_status === "changes_requested" ? now("approved", "P", asked?.at || s0, "Changes requested", 7) : now("approved", "H", sent[sent.length - 1] || s0, "To review", 2);
    else if (!cells.id) ["name_mismatch", "in_review"].includes(p.id_status) ? now("id", "H", p.approved_at, "To confirm", 2) : now("id", "P", p.approved_at, "Not done yet", 14);
    else if (!cells.applied) now("applied", "P", latest(p.approved_at, cells.id.done), "No application yet", 30);
    const at = PRO_STEPS.findIndex(([k]) => cells[k]?.now);
    pros.push({ x: p, cells, at, done: at < 0, wait: at >= 0 ? cells[PRO_STEPS[at][0]] : null });
  }
  const order = (a, b) => (a.at < 0) - (b.at < 0) || a.at - b.at || (b.wait ? days(b.wait.since) : 0) - (a.wait ? days(a.wait.since) : 0);
  return { orgs: orgs.sort(order), pros: pros.sort(order) };
}

// The strip above a timeline: for each column, how many rows are waiting there, on whom, and how many too long.
// The column with the most waiting too long (then the most waiting) is marked as the bottleneck.
export function strip(steps, rows, { link = "", label = "" } = {}) {
  const col = steps.map(([k, l], i) => { const here = rows.filter((r) => r.at === i); return { k, l, i, n: here.length, late: here.filter((r) => r.wait?.late).length, who: [...new Set(here.flatMap((r) => [...(r.wait?.who || "")]))].sort(), oldest: Math.max(0, ...here.map((r) => (r.wait?.since ? days(r.wait.since) : 0))) }; });
  const top = [...col].sort((a, b) => b.late - a.late || b.n - a.n || b.oldest - a.oldest)[0];
  const neck = top && (top.late || top.n >= 2) ? top.k : "";
  return `<ol class="tl-strip" style="--cols:${steps.length}"${label ? ` aria-label="${label}"` : ""}>${col.map((c) => {
    const inner = `<span class="tl-s-l">${c.l}</span><strong class="tl-s-n">${c.n}</strong><span class="tl-s-d small">${c.n ? `${c.who.map((w) => `<span class="tl-w tl-w-${w}">${WHO[w]}</span>`).join("")}${c.late ? `<span class="tl-s-late">${c.late} <span>waiting too long</span></span>` : `<span class="muted"><span>longest</span> ${daysText(c.oldest)}</span>`}` : `<span class="muted">—</span>`}</span>${c.k === neck ? `<span class="tl-neck">Bottleneck</span>` : ""}`;
    return `<li class="tl-s${c.n ? "" : " zero"}${c.late ? " late" : ""}${c.k === neck ? " neck" : ""}">${link ? `<a href="${link}?col=${c.i}" data-tl-col="${c.i}">${inner}</a>` : `<button type="button" data-tl-col="${c.i}" aria-pressed="false">${inner}</button>`}</li>`;
  }).join("")}</ol>`;
}

function cellHTML(c, label) {
  if (!c) return `<span class="tl-c tl-future"><span class="visually-hidden">${label}</span><span class="visually-hidden">not reached yet</span></span>`;
  if (c.stop) return `<span class="tl-c tl-stop"><span class="visually-hidden">${label}:</span>${icon("x", 14)}<span>${c.stop}</span>${c.at ? `<span class="tl-sub">${short(c.at)}</span>` : ""}</span>`;
  if (c.done) return `<span class="tl-c tl-done"><span class="visually-hidden">${label}:</span>${icon("check", 14)}<span>${short(c.done)}</span>${c.text ? `<span class="tl-sub">${c.text}</span>` : ""}</span>`;
  const n = c.since ? days(c.since) : null;
  return `<span class="tl-c tl-now${c.late ? " late" : ""}"><span class="visually-hidden">${label}</span>${whoTag(c.who)}<strong>${c.text}</strong>${n != null && c.since ? `<span class="tl-sub">${c.late ? icon("clock", 13) : ""}<span>waiting</span> ${daysText(n)}</span>` : ""}</span>`;
}

function table(steps, rows, head) {
  return `<div class="tl-table" role="table" style="--cols:${steps.length}">
    <div class="tl-row tl-head" role="row"><span role="columnheader">${head}</span>${steps.map(([, l]) => `<span role="columnheader">${l}</span>`).join("")}</div>
    ${rows.map((r) => `<div class="tl-row${r.wait?.late ? " late" : ""}" role="row" data-at="${r.at}">${r.name}${steps.map(([k, l]) => `<span role="cell">${cellHTML(r.cells[k], l)}</span>`).join("")}</div>`).join("")}
  </div>`;
}

const reminderLine = (list) => { const r = (list || []).filter((x) => x.kind !== "id_check"); return r.length ? `<span class="tl-rem small muted">${icon("mail", 12)} ${r.length === 1 ? "<span>1 reminder</span>" : `${r.length} <span>reminders</span>`}, <span>last</span> ${short(r[r.length - 1].at)}</span>` : ""; };
const nameCell = (href, title, sub, rem) => `<span class="tl-name" role="rowheader"><a href="${href}" data-no-i18n>${e(title || "")}</a><span class="small muted" data-no-i18n>${sub}</span>${rem || ""}</span>`;

export async function loadTimeline() {
  const [d, firstCalls, declined] = await Promise.all([
    result(db.rpc("admin_progress")),
    result(db.rpc("admin_first_calls")).catch(() => []),
    result(db.from("needs").select("id,declined_at").not("declined_at", "is", null)).catch(() => []),
  ]);
  const dec = Object.fromEntries((declined || []).map((x) => [x.id, x.declined_at]));
  return { d, work: workRows(d, firstCalls || [], dec), join: joinRows(d), strip: (rows) => strip(WORK, rows, { link: "#admin-progress", label: "Needs and contributions" }) };
}

export async function progress() {
  if (!state.isAdmin) return { title: "Timeline", html: `<div class="wrap page-head">${eyebrow("Admin")}<h1>Administrators only</h1></div>` };
  const { d, work, join } = await loadTimeline();
  const active = work.filter((r) => r.at >= 0), finished = work.filter((r) => r.done), stopped = work.filter((r) => r.at < 0 && !r.done);
  const named = (r) => ({ ...r, name: nameCell(r.c ? `#agreement/${r.c.id}` : `#need/${r.n.id}`, r.n.title, e([r.n.org, r.c?.pro].filter(Boolean).join(" · ")), reminderLine([...(r.n.reminders || []), ...(r.c?.reminders || [])].sort((a, b) => t(a.at) - t(b.at)))) });
  const orgNamed = (r) => ({ ...r, name: nameCell(`#admin-org/${r.x.id}`, r.x.name, e(r.x.country || ""), reminderLine(r.x.reminders)) });
  const proNamed = (r) => ({ ...r, name: nameCell(`#profile/${r.x.id}`, r.x.name, e(r.x.country || ""), reminderLine(r.x.reminders)) });
  const joinOrgs = join.orgs.filter((r) => !r.done), joinPros = join.pros.filter((r) => !r.done);
  const fold = (rows, steps, head, label) => (rows.length ? `<details class="tl-fold"><summary>${label} <span class="muted">(${rows.length})</span></summary>${table(steps, rows, head)}</details>` : "");
  const key = `<p class="tl-key small"><span class="tl-c tl-done">${icon("check", 13)}<span>date it happened</span></span><span class="tl-c tl-now"><span>waiting now, and on whom</span></span><span class="tl-c tl-now late">${icon("clock", 13)}<span>waiting too long</span></span><span class="tl-c tl-future"></span><span>not reached yet</span></p>`;
  const section = (id, h, intro, steps, rows, head, extra = "") => `<section class="card stack tl-sec" style="--gap:16px" id="${id}" data-tl>
      <div class="stack" style="--gap:4px"><h2 style="font-size:1.6rem">${h}</h2><p class="small muted" style="max-width:none">${intro}</p></div>
      ${strip(steps, rows, { label: h })}
      <p class="small muted tl-filter-note" hidden><span>Showing one step only.</span> <button type="button" class="link-btn small" data-tl-all>Show all</button></p>
      ${rows.length ? table(steps, rows, head) : `<p class="small muted">Nothing waiting here.</p>`}
      ${extra}
    </section>`;
  const html = `<div class="wrap" style="padding-block:var(--page-top) var(--section-gap)"><div class="stack" style="--gap:28px">
    ${back("Back to admin", "#admin")}
    <div class="stack" style="--gap:10px">${eyebrow("Admin")}<h1 style="font-size:clamp(2.2rem,4vw,3.4rem)">Timeline</h1><p class="lead" style="max-width:none">Where every need and contribution is, from sending the need to the endorsement. One row each: the date of every step done, and the step it is waiting at, on whom and for how long.</p><p class="small muted"><span>Updated</span> ${date(d.generated_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p></div>
    ${key}
    ${section("tl-work", "Needs and contributions", "The numbers above each column count the rows waiting at that step. Click one to see only those.", WORK, active.map(named), "Need", `${fold(finished.map(named), WORK, "Need", "Finished and endorsed")}${fold(stopped.map(named), WORK, "Need", "Stopped: rejected, closed or ended early")}`)}
    ${section("tl-orgs", "Organisations joining", "From signing up to sending their first need. Organisations that have sent a need are on the timeline above.", ORG_STEPS, joinOrgs.map(orgNamed), "Organisation")}
    ${section("tl-pros", "Professionals joining", "From signing up to their first application.", PRO_STEPS, joinPros.map(proNamed), "Professional", d.signups.length ? `<p class="small"><a href="#admin-list/people?show=unfinished">${d.signups.length} ${d.signups.length === 1 ? "<span>more account signed up but has not started a profile or organisation</span>" : "<span>more accounts signed up but have not started a profile or organisation</span>"}</a></p>` : "")}
  </div></div>`;
  const after = () => {
    document.querySelectorAll("[data-tl]").forEach((sec) => {
      // Opened from a column on the admin page: show that step only.
      const asked = sec.id === "tl-work" ? new URLSearchParams(location.hash.split("?")[1] || "").get("col") : null;
      let on = asked != null && sec.querySelector(`[data-at="${asked}"]`) ? asked : null;
      const apply = () => {
        sec.querySelectorAll(".tl-table:not(details .tl-table) .tl-row:not(.tl-head)").forEach((r) => { r.hidden = on != null && r.dataset.at !== on; });
        sec.querySelectorAll("[data-tl-col]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tlCol === on)));
        sec.querySelector(".tl-filter-note").hidden = on == null;
      };
      sec.querySelectorAll("button[data-tl-col]").forEach((b) => b.addEventListener("click", () => { on = on === b.dataset.tlCol ? null : b.dataset.tlCol; apply(); }));
      sec.querySelector("[data-tl-all]")?.addEventListener("click", () => { on = null; apply(); });
      if (on != null) apply();
    });
  };
  return { title: "Timeline", html, after };
}
