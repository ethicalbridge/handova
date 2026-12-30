// Handova only: the issue tracker and risk management plan (30 Dec 2026), the hub version of the Julimapea workbook.
// An issue is already true and is being dealt with; a risk could happen. Each has two scores (before doing anything and
// today) and up to ten action points. The level of today decides where it shows, so nothing has to be moved by hand.
// Private: the content lives only in the database table hub_issues (admins only), never in this public repository.
import { db, state, result, e, openDialog, closeDialog, toast, go, withForm, val, errorMessage } from "../core.js";
import { icon, eyebrow, empty, pill, field, select, formEnd } from "../ui.js";
import { date, safeURL, today } from "../utils.js";

export const CATEGORIES = ["Legal & contracts", "Data protection", "Safeguarding", "Volunteering & fair work", "Organisations & vetting", "Professionals & identity", "Quality of the work", "Fraud & corruption", "Platform & technology", "Finance & tax", "Governance & capacity", "Brand & communications"];
const RESPONSIBLE = ["Founder", "Lawyer", "Accountant", "Website", "Organisation", "Ally"];
const STATUSES = ["Not started", "Ongoing", "Complete"];
const LEVELS = ["Critical", "High", "Medium", "Low", "Negligible"];
const VIEWS = [["", "Overview"], ["actions", "Action points"], ["risks", "Risk plan"], ["closed", "Closed"], ["guidance", "Guidance"]];
const MAX_ACTIONS = 10;

// ---------- working out scores, levels and progress ----------
export const score = (impact, likelihood) => impact * likelihood + impact;
export const levelOf = (n) => (n >= 20 ? "Critical" : n >= 15 ? "High" : n >= 10 ? "Medium" : n >= 5 ? "Low" : "Negligible");
const gross = (x) => score(x.gross_impact, x.gross_likelihood);
const net = (x) => score(x.net_impact, x.net_likelihood);
export const progressOf = (x) => { const a = x.actions || []; return a.length ? a.filter((k) => k.status === "Complete").length / a.length : 0; };
const pct = (n) => `${Math.round(n * 100)}%`;
const isLate = (a) => a.status !== "Complete" && a.due && a.due < today();
const levelTag = (l, n) => `<span class="it-level it-${l.toLowerCase()}"><span>${l}</span>${n == null ? "" : ` <b>${n}</b>`}</span>`;
const bar = (p) => `<span class="it-bar" role="img" aria-label="${pct(p)}"><i style="width:${pct(p)}"></i></span>`;

let cache = [];
const load = async () => (cache = await result(db.from("hub_issues").select("*").order("no")));
const find = (id) => cache.find((x) => x.id === id);

export async function issues(view = "", params = new URLSearchParams()) {
  if (!state.user) return { redirect: "#signin?next=%23admin-issues" };
  if (!state.isAdmin) return { title: "Admin", html: `<div class="wrap page-head">${eyebrow("Admin")}<h1>Administrators only</h1></div>` };
  if (!VIEWS.some(([k]) => k === view)) return { redirect: "#admin-issues" };
  const all = await load();
  const open = all.filter((x) => !x.closed_at).sort((a, b) => net(b) - net(a) || a.no - b.no);
  const closed = all.filter((x) => x.closed_at).sort((a, b) => (a.closed_at < b.closed_at ? 1 : -1));
  const body = view === "actions" ? actionsView(open, params) : view === "risks" ? risksView(open, params) : view === "closed" ? closedView(closed) : view === "guidance" ? guidance() : overview(open, closed);
  const updated = all.map((x) => x.updated_at).sort().pop();
  const html = `<div class="wrap" style="padding-block:var(--page-top) var(--section-gap)"><div class="stack" style="--gap:24px">
    <div class="row between it-top"><div>${eyebrow("Admin hub")}<h1 style="font-size:clamp(2.2rem,4vw,3.4rem)">Issue tracker</h1></div><div class="row" style="--gap:8px"><button class="btn secondary sm" type="button" data-action="issue-csv">${icon("download", 16)}<span>Download</span></button><button class="btn sm" type="button" data-action="issue-new">${icon("plus", 16)}<span>Add an issue or risk</span></button></div></div>
    <p class="lead" style="max-width:none">What could go wrong with Handova, what is already going wrong, and what we do about it.${updated ? ` <span class="small muted"><span>Updated</span> ${date(updated)}</span>` : ""}</p>
    <nav class="al-chips" aria-label="Issue tracker">${VIEWS.map(([k, l]) => `<a href="#admin-issues${k ? `/${k}` : ""}"${k === view ? ' aria-current="page"' : ""}>${l}${k === "closed" ? ` <span>${closed.length}</span>` : ""}</a>`).join("")}</nav>
    ${body}
  </div></div>`;
  return { title: "Issue tracker", html, after: () => bindFilters(view) };
}

// ---------- overview ----------
function overview(open, closed) {
  if (!open.length && !closed.length) return `<section class="card">${empty("No issues yet", "Add the first issue or risk to start the tracker.")}</section>`;
  const tiles = LEVELS.slice(0, 4).map((l) => { const x = open.filter((k) => levelOf(net(k)) === l), p = x.length ? x.reduce((t, k) => t + progressOf(k), 0) / x.length : 0;
    return `<a class="stat stat-link it-tile it-${l.toLowerCase()}" href="#admin-issues/actions?level=${l}"><span class="it-tile-l">${l}</span><strong>${x.length}</strong>${bar(p)}<span class="small">${pct(p)} <span>done</span></span></a>`; }).join("");
  const todo = open.flatMap((x) => (x.actions || []).map((a, i) => ({ x, a, i }))).filter(({ a }) => a.status !== "Complete" && a.due).sort((p, q) => (p.a.due < q.a.due ? -1 : p.a.due > q.a.due ? 1 : net(q.x) - net(p.x)));
  const late = todo.filter(({ a }) => isLate(a)).length;
  const next = todo.slice(0, Math.max(8, Math.min(late, 20)));
  const cats = [...new Set([...CATEGORIES, ...open.map((x) => x.category), ...closed.map((x) => x.category)])];
  const cell = (list, l) => { const x = list.filter((k) => levelOf(net(k)) === l); return x.length ? `<td class="it-n"><a href="#admin-issues/actions?level=${l}&category=${encodeURIComponent(x[0].category)}"><strong>${x.length}</strong> <span class="small muted">${pct(x.reduce((t, k) => t + progressOf(k), 0) / x.length)}</span></a></td>` : `<td class="it-n muted">–</td>`; };
  return `<div class="grid-4 it-tiles">${tiles}</div>
    <section class="card"><div class="row between" style="margin-bottom:8px"><h2 style="font-size:1.7rem">Next deadlines</h2>${late ? `<span class="pill clay">${late} <span>late</span></span>` : ""}</div>
      ${next.length ? `<div class="it-next">${next.map(({ x, a, i }) => actionRow(x, a, i, true)).join("")}</div>` : `<p class="small muted">No action is waiting.</p>`}</section>
    <section class="card"><h2 style="font-size:1.7rem;margin-bottom:4px">By category</h2><p class="small muted" style="margin-bottom:12px">How many are open at each level, and how much of their action points is done.</p>
      <div class="table-scroll"><table class="data it-table"><thead><tr><th scope="col">Category</th>${LEVELS.slice(0, 4).map((l) => `<th scope="col" class="it-n">${l}</th>`).join("")}<th scope="col" class="it-n">Closed</th></tr></thead><tbody>${cats.map((c) => { const list = open.filter((x) => x.category === c), done = closed.filter((x) => x.category === c).length; return `<tr><th scope="row">${e(c)}</th>${LEVELS.slice(0, 4).map((l) => cell(list, l)).join("")}<td class="it-n${done ? "" : " muted"}">${done || "–"}</td></tr>`; }).join("")}
      <tr class="it-total"><th scope="row">Total</th>${LEVELS.slice(0, 4).map((l) => `<td class="it-n"><strong>${open.filter((x) => levelOf(net(x)) === l).length}</strong></td>`).join("")}<td class="it-n"><strong>${closed.length}</strong></td></tr></tbody></table></div></section>`;
}

// ---------- action points ----------
const statusSelect = (x, a, i) => `<select class="it-status it-s-${STATUSES.indexOf(a.status || STATUSES[0])}" data-action="issue-status" data-id="${x.id}" data-i="${i}" aria-label="Status">${STATUSES.map((s) => `<option value="${s}"${s === (a.status || STATUSES[0]) ? " selected" : ""}>${s}</option>`).join("")}</select>`;
const actionRow = (x, a, i, withIssue = false) => `<div class="it-action${a.status === "Complete" ? " done" : ""}">
  <div class="it-a-text"><span data-no-i18n>${e(a.text)}</span>${a.notes ? `<span class="small muted" data-no-i18n>${e(a.notes)}</span>` : ""}${withIssue ? `<a class="small" href="#admin-issues/risks?q=${x.no}" data-no-i18n>${x.no}. ${e(x.title)}</a>` : ""}</div>
  <span class="small it-a-who">${e(a.responsible || "")}</span>
  <span class="small it-a-due${isLate(a) ? " late" : ""}">${a.due ? date(a.due) : ""}${isLate(a) ? ` <span>late</span>` : ""}</span>
  ${statusSelect(x, a, i)}</div>`;

// Filters shared by the action points and the risk plan. They live in the address, so a view can be bookmarked.
const wanted = (list, p) => { const q = (p.get("q") || "").trim().toLowerCase();
  return list.filter((x) => (!p.get("level") || levelOf(net(x)) === p.get("level")) && (!p.get("category") || x.category === p.get("category")) && (!p.get("type") || x.type === p.get("type"))
    && (!p.get("who") || (x.actions || []).some((a) => a.responsible === p.get("who") && a.status !== "Complete"))
    && (!q || (/^\d+$/.test(q) ? String(x.no) === q : [x.title, x.happening, x.impact_text, x.mitigation_existing, ...(x.actions || []).map((a) => a.text)].join(" ").toLowerCase().includes(q)))); };
const filterBar = (list, p) => { const opt = (name, label, all, values) => `<label><span class="visually-hidden">${label}</span><select name="${name}"><option value="">${all}</option>${values.map((v) => `<option value="${e(v)}"${p.get(name) === v ? " selected" : ""}>${e(v)}</option>`).join("")}</select></label>`;
  return `<form class="it-filters" data-it-filters><label><span class="visually-hidden">Search</span><input type="search" name="q" value="${e(p.get("q") || "")}" placeholder="Search by word or number"></label>${opt("level", "Level", "Every level", LEVELS)}${opt("category", "Category", "Every category", [...new Set([...CATEGORIES, ...list.map((x) => x.category)])])}${opt("who", "Responsible", "Anyone responsible", RESPONSIBLE)}${opt("type", "Type", "Issues and risks", ["Issue", "Risk"])}</form>`; };
const none = () => `<section class="card">${empty("Nothing here", "No records match this view.")}</section>`;
const tools = (x) => `<div class="row it-tools" style="--gap:8px"><button class="btn secondary sm" type="button" data-action="issue-edit" data-id="${x.id}">Edit</button><button class="btn secondary sm" type="button" data-action="issue-close" data-id="${x.id}">Close it…</button></div>`;
const head = (x) => `<span class="it-no">${x.no}</span><span class="it-h"><strong data-no-i18n>${e(x.title)}</strong><span class="small muted"><span>${x.type}</span> · <span>${e(x.category)}</span></span></span>`;

function actionsView(open, p) {
  const list = wanted(open, p);
  return `${filterBar(open, p)}${list.length ? list.map((x) => { const who = p.get("who"); return `<section class="card it-card it-edge-${levelOf(net(x)).toLowerCase()}"><div class="it-head">${head(x)}<span class="it-prog" data-prog="${x.id}">${bar(progressOf(x))}<span class="small">${pct(progressOf(x))} <span>done</span></span></span>${levelTag(levelOf(net(x)))}</div>
    <div class="it-actions">${(x.actions || []).map((a, i) => (who && a.responsible !== who ? "" : actionRow(x, a, i))).join("") || `<p class="small muted">No action points yet.</p>`}</div>${tools(x)}</section>`; }).join("") : none()}`;
}

// ---------- risk management plan ----------
function risksView(open, p) {
  const list = wanted(open, p), single = /^\d+$/.test(p.get("q") || "");
  const scoreBox = (title, i, l) => `<div class="it-score"><h4>${title}</h4>${levelTag(levelOf(score(i, l)), score(i, l))}<p class="small muted"><span>Impact</span> ${i} · <span>Likelihood</span> ${l}</p></div>`;
  const part = (title, text) => (text ? `<div><h4>${title}</h4><p style="white-space:pre-line" data-no-i18n>${e(text)}</p></div>` : "");
  return `${filterBar(open, p)}${list.length ? `<div class="stack" style="--gap:10px">${list.map((x) => `<details class="card it-risk it-edge-${levelOf(net(x)).toLowerCase()}"${single ? " open" : ""}><summary>${head(x)}<span class="it-shift">${levelTag(levelOf(gross(x)), gross(x))}<span aria-hidden="true">→</span><span class="visually-hidden">today</span>${levelTag(levelOf(net(x)), net(x))}</span>${icon("chevron", 18)}</summary>
    <div class="it-body"><div class="it-cols">${part("What is happening", x.happening)}${part("Potential impact", x.impact_text)}</div>
      <div class="it-cols it-scores">${scoreBox("Before doing anything", x.gross_impact, x.gross_likelihood)}${scoreBox("Today", x.net_impact, x.net_likelihood)}</div>
      ${part("Already in place", x.mitigation_existing)}
      <div><h4>What we will do</h4><div class="it-actions">${(x.actions || []).map((a, i) => actionRow(x, a, i)).join("") || `<p class="small muted">No action points yet.</p>`}</div></div>
      ${x.confirm_professional ? `<p class="notice small">${icon("alert", 18)}<span>Confirm this with a licensed professional before relying on it.</span></p>` : ""}
      ${part("Where we saw it", x.evidence)}
      ${(x.sources || []).length ? `<div><h4>Rules and sources</h4><ul class="bullets small">${x.sources.map((s) => `<li>${safeURL(s.url) ? `<a href="${e(safeURL(s.url))}" target="_blank" rel="noopener noreferrer" data-no-i18n>${e(s.label || s.url)}</a>` : `<span data-no-i18n>${e(s.label || "")}</span>`}</li>`).join("")}</ul></div>` : ""}
      <p class="small muted"><span>Risk owner:</span> <span data-no-i18n>${e(x.owner)}</span>${x.raised_by ? ` · <span>Raised by:</span> <span data-no-i18n>${e(x.raised_by)}</span>` : ""}</p>${tools(x)}</div></details>`).join("")}</div>` : none()}`;
}

function closedView(closed) {
  return `<section class="card">${closed.length ? closed.map((x) => `<div class="al-row"><div class="stack" style="--gap:4px;min-width:0"><strong data-no-i18n>${x.no}. ${e(x.title)}</strong><span class="small muted"><span>${e(x.category)}</span> · <span>Closed on</span> ${date(x.closed_at)}</span>${x.closed_note ? `<p class="small" style="white-space:pre-line" data-no-i18n>${e(x.closed_note)}</p>` : ""}</div><div class="al-actions"><button class="btn secondary sm" type="button" data-action="issue-reopen" data-id="${x.id}">Reopen</button></div></div>`).join("") : empty("Nothing closed yet", "When every action point of an issue is done, close it and it is kept here.")}</section>`;
}

// ---------- guidance: how to use it, and the scales ----------
function guidance() {
  const table = (h, rows) => `<div class="table-scroll"><table class="data it-table"><thead><tr>${h.map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${x}</td>` : `<th scope="row">${x}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
  return `<div class="stack" style="--gap:24px">
    <section class="card stack" style="--gap:10px"><h2 style="font-size:1.7rem">How to use it</h2><ul class="bullets"><li>An issue is already true and you are dealing with it. A risk could happen. If a risk becomes real, change its type to Issue.</li><li>Change the status of each action point as you work. Progress updates by itself.</li><li>Every item has two scores: before doing anything, and today. When things improve, edit today’s score and it moves to its new level by itself.</li><li>Close an item when every action is done. It is kept, and you can reopen it.</li><li>The first list comes from a review by an AI compliance specialist. It is not legal advice: items marked for a professional need a licensed lawyer or accountant.</li></ul></section>
    <section class="card stack" style="--gap:12px"><h2 style="font-size:1.7rem">Impact</h2>${table(["Score", "Our work", "People", "Money", "Law", "Reputation"], [
    ["5 Critical", "We have to stop", "Death or serious harm", "Losses that close Handova", "Long court case or prosecution", "Trust lost, perhaps for good"],
    ["4 Severe", "Most work stops for weeks", "Serious injury or abuse", "More than 10% of the year’s budget", "Official investigation or serious claim", "Lasting damage, partners leave"],
    ["3 Significant", "Serious delays", "Injury without risk to life, or strong distress", "About 5% of the year’s budget", "Short or small claim, or official warning", "Limited damage, some partners pause"],
    ["2 Moderate", "Small delays", "Minor injury or some stress", "A small gap", "A claim is unlikely", "Minor complaints"],
    ["1 Negligible", "Little or no effect", "Nobody is hurt", "No loss", "No claim", "No damage"]])}</section>
    <section class="card stack" style="--gap:12px"><h2 style="font-size:1.7rem">Likelihood</h2>${table(["Score", "Chance over two years", "How often so far"], [["5 Near certain", "More than 85%", "Every week"], ["4 Likely", "51 to 85%", "Every month"], ["3 Possible", "31 to 50%", "In the last 3 to 12 months"], ["2 Unlikely", "11 to 30%", "More than a year ago"], ["1 Rare", "10% or less", "Never so far"]])}</section>
    <section class="card stack" style="--gap:12px"><h2 style="font-size:1.7rem">Level</h2><p>The score is impact × likelihood, plus impact again, so a serious but unlikely event is never lost at the bottom.</p><div class="row" style="--gap:10px">${[["Critical", "20–30"], ["High", "15–19"], ["Medium", "10–14"], ["Low", "5–9"], ["Negligible", "0–4"]].map(([l, r]) => levelTag(l, r)).join("")}</div></section></div>`;
}

function bindFilters(view) {
  const f = document.querySelector("[data-it-filters]");
  if (!f) return;
  const apply = () => { const p = new URLSearchParams([...new FormData(f)].filter(([, v]) => String(v).trim())); location.hash = `#admin-issues/${view}${p.toString() ? `?${p}` : ""}`; };
  f.addEventListener("submit", (ev) => { ev.preventDefault(); ev.stopPropagation(); apply(); });
  f.addEventListener("change", apply);
}

// ---------- changes ----------
export async function setActionStatus(el) {
  if (el.tagName !== "SELECT") return;
  const { id, i } = el.dataset;
  const before = find(id)?.actions?.[i]?.status || STATUSES[0];
  if (el.value === before) return; // a click on the list opens it; only a change is saved
  el.disabled = true;
  try {
    // Read the item again first, so a change made in another tab is not lost.
    const x = await result(db.from("hub_issues").select("*").eq("id", id).single());
    const actions = (x.actions || []).map((a, k) => (k === Number(i) ? { ...a, status: el.value } : a));
    const saved = await result(db.from("hub_issues").update({ actions }).eq("id", id).select().single());
    cache = cache.map((c) => (c.id === id ? saved : c));
    el.className = `it-status it-s-${STATUSES.indexOf(el.value)}`;
    el.closest(".it-action")?.classList.toggle("done", el.value === "Complete");
    const prog = document.querySelector(`[data-prog="${id}"]`), p = progressOf(saved);
    if (prog) prog.innerHTML = `${bar(p)}<span class="small">${pct(p)} <span>done</span></span>`;
    toast(p === 1 ? "Every action is done. You can close this item." : "Saved.");
  } catch (err) { el.value = before; toast(errorMessage(err), true); } finally { el.disabled = false; }
}

const editRow = (a = {}) => `<fieldset class="it-edit"><legend class="visually-hidden">Action point</legend><label class="field"><span>What to do</span><textarea name="a_text" rows="2" maxlength="600">${e(a.text || "")}</textarea></label>
  <div class="it-edit-3"><label class="field"><span>Responsible</span><select name="a_who">${[...new Set([...RESPONSIBLE, a.responsible].filter(Boolean))].map((r) => `<option value="${e(r)}"${r === a.responsible ? " selected" : ""}>${e(r)}</option>`).join("")}</select></label><label class="field"><span>Deadline</span><input type="date" name="a_due" value="${e(a.due || "")}"></label><label class="field"><span>Status</span><select name="a_status">${STATUSES.map((s) => `<option value="${s}"${s === a.status ? " selected" : ""}>${s}</option>`).join("")}</select></label></div>
  <label class="field"><span>Notes</span><input name="a_notes" maxlength="600" value="${e(a.notes || "")}"></label></fieldset>`;

export function issueDialog(id) {
  const x = find(id) || {};
  const five = [1, 2, 3, 4, 5];
  const area = (n, l) => field(n, l, { type: "textarea", value: x[n] || "", attrs: 'maxlength="4000"' });
  openDialog(id ? "Edit this item" : "Add an issue or risk", `<form class="form" data-form="issue" data-id="${e(id || "")}">
    ${field("title", "Issue or risk, in one sentence", { value: x.title || "", required: true, attrs: 'minlength="5" maxlength="200"' })}
    <div class="form-grid">${select("type", "Type", ["Issue", "Risk"], x.type || "Issue")}${select("category", "Category", [...new Set([...CATEGORIES, x.category].filter(Boolean))], x.category || "")}</div>
    ${area("happening", "What is happening")}${area("impact_text", "Potential impact")}
    <h3 class="h3">Score before doing anything</h3><div class="form-grid">${select("gross_impact", "Impact", five, x.gross_impact || 3)}${select("gross_likelihood", "Likelihood", five, x.gross_likelihood || 3)}</div>
    ${area("mitigation_existing", "Already in place")}
    <h3 class="h3">Score today</h3><div class="form-grid">${select("net_impact", "Impact", five, x.net_impact || 3)}${select("net_likelihood", "Likelihood", five, x.net_likelihood || 3)}</div>
    <h3 class="h3">Action points</h3><div data-it-rows class="stack" style="--gap:12px">${(x.actions?.length ? x.actions : [{}]).map(editRow).join("")}</div>
    <button class="btn secondary sm" type="button" data-action="issue-add-action">${icon("plus", 16)}<span>Add an action point</span></button><p class="small muted">Leave “What to do” empty to remove an action point.</p>
    ${field("owner", "Risk owner", { value: x.owner || "Founder", attrs: 'maxlength="80"' })}
    <label class="check"><input type="checkbox" name="confirm_professional"${x.confirm_professional ? " checked" : ""}><span>Confirm with a licensed professional</span></label>
    ${formEnd("Save", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export function addActionRow(el) {
  const box = el.closest("form").querySelector("[data-it-rows]");
  if (box.children.length >= MAX_ACTIONS) return toast("An item can have up to 10 action points.", true);
  box.insertAdjacentHTML("beforeend", editRow());
  box.lastElementChild.querySelector("textarea").focus();
}
export async function submitIssue(form) {
  await withForm(form, async (fd) => {
    if (val(fd, "title").length < 5) throw Error("Write the issue or risk in one sentence.");
    const col = (k) => fd.getAll(k).map((v) => String(v).trim());
    const [who, due, st, notes] = ["a_who", "a_due", "a_status", "a_notes"].map(col);
    const actions = col("a_text").map((text, i) => ({ text, responsible: who[i], due: due[i] || null, status: st[i], notes: notes[i] })).filter((a) => a.text);
    const row = Object.fromEntries(["title", "type", "category", "happening", "impact_text", "mitigation_existing", "owner"].map((k) => [k, val(fd, k)]));
    for (const k of ["gross_impact", "gross_likelihood", "net_impact", "net_likelihood"]) row[k] = Number(val(fd, k));
    if (score(row.net_impact, row.net_likelihood) > score(row.gross_impact, row.gross_likelihood)) throw Error("Today’s score can’t be higher than the score before doing anything.");
    Object.assign(row, { actions, confirm_professional: fd.has("confirm_professional") });
    await result(form.dataset.id ? db.from("hub_issues").update(row).eq("id", form.dataset.id) : db.from("hub_issues").insert(row));
    closeDialog(); toast("Saved."); go(form.dataset.id ? location.hash : "#admin-issues/risks");
  });
}
export function closeIssueDialog(id) {
  const x = find(id), left = (x?.actions || []).filter((a) => a.status !== "Complete").length;
  openDialog("Close this item?", `<form class="form" data-form="issue-close" data-id="${e(id)}"><p data-no-i18n><strong>${e(x?.title || "")}</strong></p>${left ? `<p class="banner warn"><span>Action points not done yet:</span> <strong>${left}</strong></p>` : ""}<p>It moves to Closed and is kept. You can reopen it at any time.</p>${field("note", "How it was solved (optional)", { type: "textarea", attrs: 'maxlength="2000"' })}${formEnd("Close it", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitCloseIssue(form) {
  await withForm(form, async (fd) => { await result(db.from("hub_issues").update({ closed_at: new Date().toISOString(), closed_note: val(fd, "note") }).eq("id", form.dataset.id)); closeDialog(); toast("Closed."); go(location.hash); });
}
export async function reopenIssue(id) { await result(db.from("hub_issues").update({ closed_at: null }).eq("id", id)); toast("Open again."); go(location.hash); }

// Everything in one table, one row per item, to open in Excel or Google Sheets.
export function exportIssues() {
  const cols = [["No", (x) => x.no], ["Type", (x) => x.type], ["Category", (x) => x.category], ["Issue or risk", (x) => x.title], ["What is happening", (x) => x.happening], ["Potential impact", (x) => x.impact_text], ["Gross impact", (x) => x.gross_impact], ["Gross likelihood", (x) => x.gross_likelihood], ["Gross score", gross], ["Gross level", (x) => levelOf(gross(x))], ["Already in place", (x) => x.mitigation_existing], ["Net impact", (x) => x.net_impact], ["Net likelihood", (x) => x.net_likelihood], ["Net score", net], ["Net level", (x) => levelOf(net(x))],
    ["Actions", (x) => (x.actions || []).map((a, i) => `${i + 1}. ${a.text} (${[a.responsible, a.due, a.status || STATUSES[0]].filter(Boolean).join(", ")})`).join("\n")], ["Done", (x) => pct(progressOf(x))], ["Owner", (x) => x.owner], ["Confirm with a professional", (x) => (x.confirm_professional ? "Yes" : "No")], ["Where we saw it", (x) => x.evidence], ["Sources", (x) => (x.sources || []).map((s) => `${s.label}: ${s.url}`).join("\n")], ["Closed", (x) => (x.closed_at || "").slice(0, 10)]];
  // A cell that starts like a formula is kept as text.
  const q = (v) => { const s = String(v ?? ""); return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  const csv = "\ufeff" + [cols.map(([h]) => q(h)), ...cache.map((x) => cols.map(([, f]) => q(f(x))))].map((r) => r.join(",")).join("\r\n");
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })), download: `handova-issue-tracker-${today()}.csv` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
