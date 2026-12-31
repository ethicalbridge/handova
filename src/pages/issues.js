// Handova only: the issue tracker and risk management plan. Same tool as the Julimapea hub (30 Dec 2026): a dashboard,
// the issues as cards edited where they are, the risk plan with its matrix, and how to score.
// An issue is true today; a risk could happen. Each has two scores (before doing anything, and today).
// Private: the content lives only in the database table hub_issues (admins only), never in this public repository.
// Changes show at once and are saved one after another; if one can't be saved, the item goes back to how it was.
import { db, state, result, e, toast, errorMessage } from "../core.js";
import { icon, eyebrow } from "../ui.js";
import { safeURL } from "../utils.js";
import { locale } from "../i18n.js";

export const CATEGORIES = ["Legal & contracts", "Data protection", "Safeguarding", "Volunteering & fair work", "Organisations & vetting", "Professionals & identity", "Quality of the work", "Fraud & corruption", "Platform & technology", "Finance & tax", "Governance & capacity", "Brand & communications"];
const OWNERS = ["Founder", "Lawyer", "Accountant", "Website", "Organisation", "Ally"];
const STATUSES = ["Not started", "Ongoing", "Complete"];
const LEVELS = { critical: ["Critical", "20 to 30"], high: ["High", "15 to 19"], medium: ["Medium", "10 to 14"], low: ["Low", "5 to 9"], negligible: ["Negligible", "0 to 4"] };
const SHOWN = ["critical", "high", "medium", "low"];
const TABS = [["", "Dashboard"], ["list", "Issues"], ["risks", "Risk plan"], ["guidance", "How to score"]];
const STEPS = [1, 2, 3, 4, 5];
const MAX_ACTIONS = 10;

// ---------- the rules ----------
/** Impact counts twice: (impact × likelihood) + impact. */
export const score = (impact, likelihood) => impact * likelihood + impact;
export const level = (n) => (n >= 20 ? "critical" : n >= 15 ? "high" : n >= 10 ? "medium" : n >= 5 ? "low" : "negligible");
const points = (x, when) => score(x[`${when}_impact`], x[`${when}_likelihood`]);
const net = (x) => points(x, "net");
// Negligible items are shown with the low ones, so nothing open is ever out of sight.
const tabOf = (x) => (x.closed_at ? "closed" : level(net(x)) === "negligible" ? "low" : level(net(x)));
const today = () => new Date().toLocaleDateString("sv-SE");
const late = (a) => a.status !== "Complete" && !!a.due && a.due < today();
const share = (list) => (list.length ? list.filter((a) => a.status === "Complete").length / list.length : 0);
const pct = (p) => `${Math.round(p * 100)}%`;
const day = (v) => (v ? new Date(`${String(v).slice(0, 10)}T12:00:00`).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" }) : "<span>No date</span>");

// ---------- small parts ----------
const tag = (n) => `<span class="it-level it-${level(n)}"><span>${LEVELS[level(n)][0]}</span> <i>${n}</i></span>`;
const bar = (p) => `<span class="it-bar" role="img" aria-label="${pct(p)}"><i style="width:${pct(p)}"></i></span>`;
const donePart = (p) => `<span>${pct(p)} <span>done</span></span>`;
const options = (list, value) => (value && !list.includes(value) ? [value, ...list] : list).map((v) => `<option value="${e(v)}"${String(v) === String(value) ? " selected" : ""}>${e(v)}</option>`).join("");
const prio = () => `<span class="it-tag prio">Priority</span>`;
const isTop = (x) => !!x.priority && !x.closed_at;
const kindName = (x) => (x.type === "Issue" ? "Issue: true today" : "Risk: could happen");
const scores = (x, when) => `<span class="it-scores">${tag(points(x, when))}${[["impact", "Impact"], ["likelihood", "Likelihood"]].map(([k, l]) => `<label><span>${l}</span><select data-score="${when}_${k}" data-id="${x.id}" data-k="${when}${k}${x.id}">${options(STEPS, x[`${when}_${k}`])}</select></label>`).join("")}</span>`;

// ---------- the data on screen, and saving ----------
let items = [], saved = new Map(), queue = Promise.resolve(), root = null, view = "";
let ui = {};
const fresh = () => ({ tab: "overview", category: "", type: "", when: "net", cell: null, adding: "", news: "" });
const find = (id) => items.find((x) => x.id === id);
const put = (x) => { items = items.map((o) => (o.id === x.id ? x : o)); };

// `change` gets the item and returns the fields to save. Another tab's change is never overwritten: the save only goes
// through if the item is still the one this page last read.
function save(id, change, redraw = true) {
  const before = find(id);
  put({ ...before, ...change(before) });
  if (redraw) draw();
  const work = queue.then(async () => {
    const base = saved.get(id), fields = change(base);
    const rows = await result(db.from("hub_issues").update(fields).eq("id", id).eq("updated_at", base.updated_at).select());
    if (!rows.length) throw Error("This item was changed in another tab. Reload the page and try again.");
    saved.set(id, rows[0]);
    put({ ...find(id), updated_at: rows[0].updated_at });
    return rows[0];
  }).catch((err) => { put(saved.get(id)); draw(); toast(errorMessage(err), true); return null; });
  queue = work;
  return work;
}
const saveAction = (id, i, fields, redraw) => save(id, (x) => ({ actions: x.actions.map((a, k) => (k === i ? { ...a, ...fields } : a)) }), redraw);
async function add(fields) {
  try {
    const row = await result(db.from("hub_issues").insert(fields).select().single());
    items = [row, ...items]; saved.set(row.id, row);
    return row;
  } catch (err) { toast(errorMessage(err), true); return null; }
}
async function remove(id) {
  try { await queue; await result(db.from("hub_issues").delete().eq("id", id)); items = items.filter((x) => x.id !== id); saved.delete(id); draw(); toast("Deleted."); return true; }
  catch (err) { toast(errorMessage(err), true); return false; }
}

// ---------- the page ----------
export async function issues(tab = "", params = new URLSearchParams()) {
  if (!state.user) return { redirect: "#signin?next=%23admin-issues" };
  if (!state.isAdmin) return { title: "Admin", html: `<div class="wrap page-head">${eyebrow("Admin")}<h1>Administrators only</h1></div>` };
  // The first version's addresses.
  if (["actions", "closed"].includes(tab)) return { redirect: "#admin-issues/list" };
  if (!TABS.some(([k]) => k === tab)) return { redirect: "#admin-issues" };
  await queue;
  items = await result(db.from("hub_issues").select("*").order("no"));
  saved = new Map(items.map((x) => [x.id, x]));
  view = tab; ui = fresh();
  const opened = params.get("open");
  const wanted = opened && items.find((x) => String(x.no) === opened);
  if (wanted) ui.tab = tabOf(wanted);
  const html = `<div class="wrap it-wrap"><h1>Issue tracker</h1>
    <nav class="it-tabs" aria-label="Issue tracker">${TABS.map(([k, l]) => `<a href="#admin-issues${k ? `/${k}` : ""}"${k === tab ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>
    <div id="it-root">${body()}</div></div>`;
  return { title: "Issue tracker", html, after: () => {
    root = document.getElementById("it-root"); bind(root);
    if (wanted) requestAnimationFrame(() => document.getElementById(`issue-${wanted.no}`)?.scrollIntoView({ block: "start" }));
  } };
}
const body = () => (view === "list" ? listView() : view === "risks" ? planView() : view === "guidance" ? guidance() : dashboard());
// Draws again without losing the field in use or how far the wide table was scrolled.
function draw() {
  if (!root?.isConnected) return;
  const key = document.activeElement?.dataset?.k, x = root.querySelector(".it-table")?.scrollLeft;
  const shut = [...root.querySelectorAll("details[data-id]:not([open])")].map((d) => d.dataset.id);
  root.innerHTML = body();
  shut.forEach((id) => root.querySelector(`details[data-id="${id}"]`)?.removeAttribute("open"));
  if (x) root.querySelector(".it-table").scrollLeft = x;
  if (key) root.querySelector(`[data-k="${key}"]`)?.focus({ preventScroll: true });
}

// ---------- dashboard ----------
function dashboard() {
  const open = items.filter((x) => !x.closed_at), all = open.flatMap((x) => x.actions.map((a, i) => ({ x, a, i }))), left = all.filter(({ a }) => a.status !== "Complete");
  // Priorities first, by date; then the highest scores.
  const first = [...left].sort((p, q) => Number(!!q.x.priority) - Number(!!p.x.priority) || (p.x.priority ? (p.a.due || "9999").localeCompare(q.a.due || "9999") : 0) || net(q.x) - net(p.x) || (p.a.due || "9999").localeCompare(q.a.due || "9999") || p.i - q.i).slice(0, 10);
  const n = (l) => open.filter((x) => level(net(x)) === l).length;
  const stat = (t, big, small) => `<div><dt>${t}</dt><dd>${big}</dd><small>${small}</small></div>`;
  return `<p class="it-intro">What could hurt Handova, the organisations or the volunteers, and what we are doing about it.</p>
    <dl class="it-stats">${stat("Open issues", open.filter((x) => x.type === "Issue").length, "<span>true today</span>")}${stat("Open risks", open.filter((x) => x.type === "Risk").length, "<span>could happen</span>")}${stat("Critical or high", n("critical") + n("high"), `<span>Critical</span>: ${n("critical")}, <span>High</span>: ${n("high")}`)}${stat("Actions done", `${all.length - left.length}<i> / ${all.length}</i>`, `${left.filter(({ a }) => late(a)).length} <span>late</span>`)}</dl>
    <section class="it-card"><h2>Do these first</h2>${first.length ? `<ol class="it-first">${first.map(({ x, a, i }) => `<li><input type="checkbox" data-check="${i}" data-id="${x.id}" aria-label="${e(a.text)}">${tag(net(x))}<div>${x.priority ? prio() : ""}<b data-no-i18n>${e(a.text)}</b><a href="#admin-issues/list?open=${x.no}" data-no-i18n>${e(x.title)}</a></div><span class="${late(a) ? "it-late" : ""}"><span>${e(a.responsible)}</span><br>${late(a) ? "<span>Late:</span> " : ""}${day(a.due)}</span><button type="button" class="it-link" data-do="edit" data-id="${x.id}">Edit</button></li>`).join("")}</ol>` : `<p>Nothing left to do. Add an issue when something new comes up.</p>`}
      <p class="it-more"><a href="#admin-issues/list">See every issue</a><a href="#admin-issues/risks">Open the risk plan</a></p></section>`;
}

// ---------- issues ----------
function listView() {
  const matching = items.filter((x) => (!ui.category || x.category === ui.category) && (!ui.type || x.type === ui.type)), order = (a, b) => Number(!!b.priority) - Number(!!a.priority) || net(b) - net(a) || a.no - b.no;
  const shown = matching.filter((x) => (ui.tab === "priority" ? isTop(x) : tabOf(x) === ui.tab)).sort(order), news = ui.news && find(ui.news);
  const tabName = (k) => (k === "overview" ? "By category" : k === "priority" ? "Priority" : k === "closed" ? "Closed" : LEVELS[k][0]);
  return `<div class="it-bar-top"><p class="it-intro">What is wrong today, what could go wrong, and the steps to fix it.</p><div><button type="button" class="btn secondary sm" data-do="csv">${icon("download", 16)}<span>Download for Excel</span></button><button type="button" class="btn sm" data-do="new">Add with all the details</button></div></div>
    <form class="it-quick" data-quick><input name="title" required minlength="5" maxlength="200" placeholder="+ Add an issue and press Enter" aria-label="New issue"><select name="type" aria-label="Type"><option value="Issue">Issue: true today</option><option value="Risk">Risk: could happen</option></select><select name="category" aria-label="Category">${options(CATEGORIES)}</select><button class="btn sm">Add</button></form>
    ${news ? `<p class="it-news" role="status"><span><span data-no-i18n>${news.no}. ${e(news.title)}</span> → <strong>${tabName(tabOf(news))}</strong></span><button type="button" class="it-link" data-do="follow">Go there</button><button type="button" class="it-link" data-do="edit" data-id="${news.id}">Edit</button></p>` : ""}
    <div class="it-pills" role="group" aria-label="Level">${["overview", "priority", ...SHOWN, "closed"].map((k) => `<button type="button" data-tab="${k}" data-k="tab${k}" aria-pressed="${ui.tab === k}"><span>${tabName(k)}</span>${k === "overview" ? "" : `<i>${matching.filter((x) => (k === "priority" ? isTop(x) : tabOf(x) === k)).length}</i>`}</button>`).join("")}</div>
    ${ui.tab === "overview" ? totals() : `<div class="it-filters"><label><span>Category</span><select data-filter="category" data-k="fcat"><option value="">All</option>${options(CATEGORIES, ui.category)}</select></label><label><span>Type</span><select data-filter="type" data-k="ftype"><option value="">Issues and risks</option><option value="Issue"${ui.type === "Issue" ? " selected" : ""}>Issue: true today</option><option value="Risk"${ui.type === "Risk" ? " selected" : ""}>Risk: could happen</option></select></label></div>
      ${shown.length ? shown.map(card).join("") : `<p class="it-card">Nothing here.</p>`}`}`;
}
/** Every category by level, with how much of its actions is done. */
function totals() {
  const cells = (c) => [...SHOWN, "closed"].map((k) => { const found = items.filter((x) => (!c || x.category === c) && tabOf(x) === k), p = share(found.flatMap((x) => x.actions));
    return `<td>${!found.length ? "" : k === "closed" ? `<button type="button" class="it-link" data-go="${k}" data-c="${e(c)}">${found.length}</button>` : `<button type="button" class="it-cell" data-go="${k}" data-c="${e(c)}"><b>${found.length}</b>${bar(p)}<small>${pct(p)} <span>done</span></small></button>`}</td>`; }).join("");
  return `<div class="it-table"><table class="it-totals"><thead><tr><th scope="col">Category</th>${SHOWN.map((k) => `<th scope="col"><span class="it-level it-${k}">${LEVELS[k][0]}</span></th>`).join("")}<th scope="col">Closed</th></tr></thead><tbody>${[...new Set([...CATEGORIES, ...items.map((x) => x.category)])].filter((c) => items.some((x) => x.category === c)).map((c) => `<tr><th scope="row">${e(c)}</th>${cells(c)}</tr>`).join("")}</tbody><tfoot><tr><th scope="row">Total</th>${cells("")}</tr></tfoot></table></div>`;
}
function card(x) {
  const p = share(x.actions), row = (t, html) => (html ? `<div><dt>${t}</dt><dd>${html}</dd></div>` : ""), text = (v) => (v ? `<span data-no-i18n>${e(v)}</span>` : "");
  return `<article class="it-card it-issue" id="issue-${x.no}"><header><div class="it-tags"><span class="it-number">${x.no}</span>${x.priority ? prio() : ""}${tag(net(x))}<span class="it-tag">${kindName(x)}</span><span class="it-tag">${e(x.category)}</span>${x.confirm_professional ? `<span class="it-tag ask">Confirm with a professional</span>` : ""}</div><h2 data-no-i18n>${e(x.title)}</h2><p data-no-i18n>${e(x.happening)}</p></header>
    <div class="it-work"><div class="it-done"><h3>What to do</h3>${bar(p)}${donePart(p)}</div>
      <ul>${x.actions.map((a, i) => `<li class="${a.status === "Complete" ? "is-done" : ""}"><input type="checkbox" data-check="${i}" data-id="${x.id}" data-k="chk${i}${x.id}" aria-label="${e(a.text)}"${a.status === "Complete" ? " checked" : ""}><textarea class="it-text" data-text="${i}" data-id="${x.id}" rows="1" maxlength="1000" aria-label="Action" data-no-i18n>${e(a.text)}</textarea>
        <div class="it-fields"><select data-act="status" data-i="${i}" data-id="${x.id}" data-k="st${i}${x.id}" aria-label="Status">${options(STATUSES, a.status || STATUSES[0])}</select><select data-act="responsible" data-i="${i}" data-id="${x.id}" data-k="who${i}${x.id}" aria-label="Responsible">${options(OWNERS, a.responsible)}</select><input type="date" data-act="due" data-i="${i}" data-id="${x.id}" data-k="due${i}${x.id}" aria-label="Date" class="${late(a) ? "it-late" : ""}" value="${e(a.due || "")}"><button type="button" class="it-link" data-do="drop" data-i="${i}" data-id="${x.id}">Delete</button></div></li>`).join("")}</ul>
      ${ui.adding === x.id ? `<form class="it-add" data-add="${x.id}"><label><span>New action</span><input name="text" required maxlength="1000"></label><label><span>Responsible</span><select name="responsible">${options(OWNERS)}</select></label><label><span>Date</span><input name="due" type="date"></label><button class="btn sm">Add</button><button type="button" class="it-link" data-do="noadd">Cancel</button></form>` : x.actions.length < MAX_ACTIONS ? `<button type="button" class="it-link" data-do="add" data-id="${x.id}">Add an action</button>` : ""}</div>
    <details open data-id="${x.id}"><summary>Risk, sources and notes</summary><dl>
      ${row("What it could do", text(x.impact_text) || "<span>Not written yet</span>")}${row("Before doing anything", scores(x, "gross"))}${row("In place now", text(x.mitigation_existing) || "<span>Nothing yet</span>")}${row("Today", scores(x, "net"))}${row("Where we saw it", text(x.evidence))}
      ${row("Rules and sources", (x.sources || []).map((s) => (safeURL(s.url) ? `<a href="${e(safeURL(s.url))}" target="_blank" rel="noopener noreferrer" data-no-i18n>${e(s.label || s.url)}</a>` : "")).join(""))}${row("Notes", text(x.notes))}
      ${row("Owner", `<span>${e(x.owner)}</span>${x.raised_by ? ` · <span>Raised by:</span> <span data-no-i18n>${e(x.raised_by)}</span>` : ""}, ${day(x.created_at)}`)}</dl></details>
    <footer><button type="button" class="btn secondary sm" data-do="edit" data-id="${x.id}">Edit</button>${x.closed_at ? "" : `<button type="button" class="btn secondary sm" data-do="priority" data-id="${x.id}">${x.priority ? "Not a priority" : "Make it a priority"}</button>`}${x.type === "Risk" && !x.closed_at ? `<button type="button" class="btn secondary sm" data-do="happened" data-id="${x.id}">It has happened</button>` : ""}<button type="button" class="btn secondary sm" data-do="toggle" data-id="${x.id}">${x.closed_at ? "Open again" : "Close it"}</button><button type="button" class="btn secondary sm" data-do="delete" data-id="${x.id}">Delete</button>${x.closed_at ? `<span><span>Closed on</span> ${day(x.closed_at)}</span>` : ""}</footer></article>`;
}

// ---------- risk plan ----------
function planView() {
  const open = items.filter((x) => !x.closed_at).sort((a, b) => net(b) - net(a) || a.no - b.no);
  const inside = (i, l) => open.filter((x) => x[`${ui.when}_impact`] === i && x[`${ui.when}_likelihood`] === l);
  const shown = ui.cell ? inside(...ui.cell) : open, text = (v) => `<span data-no-i18n>${e(v)}</span>`;
  return `<p class="it-intro">Every open issue and risk, scored before and after what we already do. Press a square to see only what is in it, and change any score in the table.</p>
    <section class="it-card it-matrix-card"><div class="it-pills" role="group" aria-label="Score">${[["net", "Today, with what is in place"], ["gross", "Before doing anything"]].map(([k, l]) => `<button type="button" data-when="${k}" data-k="when${k}" aria-pressed="${ui.when === k}">${l}</button>`).join("")}</div>
      <table class="it-matrix"><caption>Likelihood goes up the side, impact goes across</caption><tbody>${[...STEPS].reverse().map((l) => `<tr><th scope="row"><span>Likelihood</span> ${l}</th>${STEPS.map((i) => { const n = inside(i, l).length, on = ui.cell?.[0] === i && ui.cell[1] === l; return `<td><button type="button" class="it-${level(score(i, l))}" data-cell="${i},${l}" data-k="cell${i}${l}"${n ? "" : " disabled"} aria-pressed="${on}">${n || ""}</button></td>`; }).join("")}</tr>`).join("")}</tbody><tfoot><tr><td></td>${STEPS.map((i) => `<th scope="col"><span>Impact</span> ${i}</th>`).join("")}</tr></tfoot></table></section>
    ${ui.cell ? `<p class="it-more"><span><span>Showing</span> ${shown.length} / ${open.length}</span><button type="button" class="it-link" data-do="allcells">Show all</button></p>` : ""}
    <div class="it-table"><table class="it-plan"><thead><tr>${["No", "Category", "Issue or risk", "What it could do", "Before", "In place now", "Today", "What we will do", "Owner"].map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${shown.map((x) => `<tr><td>${x.no}<br><button type="button" class="it-link" data-do="edit" data-id="${x.id}">Edit</button></td><td>${e(x.category)}</td><td><a href="#admin-issues/list?open=${x.no}" data-no-i18n><b>${e(x.title)}</b></a><small>${x.type === "Issue" ? "true today" : "could happen"}</small>${x.priority ? prio() : ""}</td><td>${text(x.impact_text)}</td><td>${scores(x, "gross")}</td><td>${x.mitigation_existing ? text(x.mitigation_existing) : "Nothing yet"}</td><td>${scores(x, "net")}</td><td><ul>${x.actions.map((a) => `<li class="${a.status === "Complete" ? "is-done" : ""}">${text(a.text)}<small class="${late(a) ? "it-late" : ""}"><span>${e(a.responsible)}</span>, ${day(a.due)}</small></li>`).join("")}</ul></td><td>${e(x.owner)}</td></tr>`).join("")}</tbody></table></div>`;
}

// ---------- how to score ----------
function guidance() {
  const table = (h, rows) => `<div class="it-table"><table><thead><tr>${h.map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${x}</td>` : `<th scope="row">${x}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
  const what = { critical: "Act now. Do not start or continue that activity until it comes down.", high: "Act this month, with a person and a date.", medium: "Plan it and review it every quarter.", low: "Keep an eye on it.", negligible: "Accept it." };
  return `<section class="it-card it-prose"><h2>Issue or risk?</h2><p>An issue is already true and we are dealing with it. A risk could happen and has not. When a risk happens, open it and press “It has happened”: it moves to the issues and keeps its number.</p><p>A high score does not mean that we stop. It means that we know what we are accepting and that we do what we said we would do.</p><p>The items come from reviews by AI specialists. They are not legal advice: items marked for a professional need a licensed lawyer or accountant.</p></section>
    <section class="it-card"><h2>1. How bad would it be?</h2>${table(["Impact", "Our work", "People", "Money", "Law", "Reputation"], [
    ["5 Critical", "We have to stop", "Death or serious harm", "Losses that close Handova", "Long court case or prosecution", "Trust lost, perhaps for good"],
    ["4 Severe", "Most work stops for weeks", "Serious injury or abuse", "More than 10% of the year’s budget", "Official investigation or serious claim", "Lasting damage, partners leave"],
    ["3 Significant", "Serious delays", "Injury without risk to life, or strong distress", "About 5% of the year’s budget", "Short or small claim, or official warning", "Limited damage, some partners pause"],
    ["2 Moderate", "Small delays", "Minor injury or some stress", "A small gap", "A claim is unlikely", "Minor complaints"],
    ["1 Negligible", "Little or no effect", "Nobody is hurt", "No loss", "No claim", "No damage"]])}</section>
    <section class="it-card"><h2>2. How likely is it in the next two years?</h2>${table(["Likelihood", "Chance over two years", "How often so far"], [["5 Near certain", "More than 85%", "Every week"], ["4 Likely", "51 to 85%", "Every month"], ["3 Possible", "31 to 50%", "In the last 3 to 12 months"], ["2 Unlikely", "11 to 30%", "More than a year ago"], ["1 Rare", "10% or less", "Never so far"]])}</section>
    <section class="it-card"><h2>3. The score</h2><p>(Impact × likelihood) + impact. Impact counts twice, so a rare disaster still stands out.</p>${table(["Level", "Score", "What to do"], Object.entries(LEVELS).map(([k, [l, r]]) => [`<span class="it-level it-${k}">${l}</span>`, r, what[k]]))}</section>`;
}

// ---------- the side panel: every field of one item, saved together ----------
function editor(x) {
  const v = x || { type: "Issue", category: CATEGORIES[0], owner: "Founder", gross_impact: 3, gross_likelihood: 3, net_impact: 3, net_likelihood: 3 };
  const choice = (name, label, list, value) => `<fieldset class="it-choice"><legend>${label}</legend><div>${list.map(([k, l]) => `<label><input type="radio" name="${name}" value="${k}"${String(k) === String(value) ? " checked" : ""}><span>${l}</span></label>`).join("")}</div></fieldset>`;
  const scale = (n, l) => choice(n, l, STEPS.map((s) => [s, s]), v[n]);
  const area = (n, l) => `<label><span>${l}</span><textarea name="${n}" rows="3" maxlength="4000" data-no-i18n>${e(v[n] || "")}</textarea></label>`;
  const d = document.createElement("dialog");
  d.className = "it-panel"; d.setAttribute("aria-labelledby", "it-panel-title");
  d.innerHTML = `<form><header><div><small>Issue tracker</small><h2 id="it-panel-title">${x ? `<span>Edit number</span> ${x.no}` : "Add an issue or a risk"}</h2></div><button type="button" class="it-x" aria-label="Close" data-p="close">×</button></header>
    <div class="it-panel-body"><label><span>Title</span><textarea name="title" rows="2" required minlength="5" maxlength="200" data-no-i18n>${e(v.title || "")}</textarea></label>
      ${choice("type", "Type", [["Issue", "Issue: true today"], ["Risk", "Risk: could happen"]], v.type)}${choice("closed", "Status", [["", "Open"], ["1", "Closed"]], v.closed_at ? "1" : "")}
      <div class="it-pair"><label><span>Category</span><select name="category">${options(CATEGORIES, v.category)}</select></label><label><span>Owner</span><select name="owner">${options(OWNERS, v.owner)}</select></label></div>
      <section><h3><span>Score today</span> <span data-live="net">${tag(points(v, "net"))}</span></h3>${scale("net_impact", "Impact")}${scale("net_likelihood", "Likelihood")}</section>
      <section><h3><span>Score before doing anything</span> <span data-live="gross">${tag(points(v, "gross"))}</span></h3>${scale("gross_impact", "Impact")}${scale("gross_likelihood", "Likelihood")}</section>
      ${area("happening", "What is happening and why")}${area("impact_text", "What it could do")}${area("mitigation_existing", "In place now")}${area("evidence", "Where we saw it")}${area("notes", "Notes")}
      <label class="it-tick"><input type="checkbox" name="priority"${v.priority ? " checked" : ""}><span>This is a priority</span></label>
      <label class="it-tick"><input type="checkbox" name="confirm_professional"${v.confirm_professional ? " checked" : ""}><span>Confirm with a lawyer or an accountant</span></label></div>
    <footer>${x ? `<button type="button" class="btn secondary sm" data-p="delete">Delete</button>` : ""}<span></span><button type="button" class="btn secondary sm" data-p="close">Cancel</button><button class="btn sm">${x ? "Save changes" : "Add"}</button></footer></form>`;
  const form = d.querySelector("form");
  const read = () => { const f = new FormData(form), out = Object.fromEntries(["title", "type", "category", "owner", "happening", "impact_text", "mitigation_existing", "evidence", "notes"].map((k) => [k, String(f.get(k) || "").trim()])); for (const k of ["gross_impact", "gross_likelihood", "net_impact", "net_likelihood"]) out[k] = Number(f.get(k)); out.confirm_professional = f.has("confirm_professional"); out.priority = f.has("priority"); if (!!f.get("closed") !== !!v.closed_at) out.closed_at = f.get("closed") ? new Date().toISOString() : null; return out; };
  form.addEventListener("change", () => { const now = read(); for (const w of ["net", "gross"]) d.querySelector(`[data-live="${w}"]`).innerHTML = tag(points(now, w)); });
  d.addEventListener("click", async (ev) => { const b = ev.target.closest("[data-p]"); if (!b) return; if (b.dataset.p === "delete") { d.close(); confirmDelete(x); } else d.close(); });
  d.addEventListener("close", () => d.remove());
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const send = form.querySelector("footer .btn:last-child"), fields = read(); send.disabled = true;
    const was = x && tabOf(x), row = x ? await save(x.id, () => fields) : await add(fields);
    send.disabled = false;
    if (!row) return;
    d.close(); if (!x || tabOf(row) !== was) ui.news = row.id; draw(); toast("Saved.");
  });
  root.parentElement.append(d); d.showModal();
}
function confirmDelete(x) {
  const d = document.createElement("dialog");
  d.className = "it-ask"; d.innerHTML = `<h2>Delete this for good?</h2><p data-no-i18n><strong>${x.no}. ${e(x.title)}</strong></p><p>It goes with all its actions and can’t be brought back. To keep a record, close it instead.</p><div class="row"><button type="button" class="btn danger sm" data-yes>Delete</button><button type="button" class="btn secondary sm">Cancel</button></div>`;
  d.addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (!b) return; d.close(); if ("yes" in b.dataset) remove(x.id); });
  d.addEventListener("close", () => d.remove());
  root.parentElement.append(d); d.showModal();
}

// ---------- clicks and changes ----------
// A new score or status can move an item to another level: say where it went.
function move(id, fields) { const was = tabOf(find(id)); ui.news = tabOf({ ...find(id), ...fields }) === was ? "" : id; save(id, () => fields); }
function bind(el) {
  el.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    const d = b.dataset, x = d.id && find(d.id);
    if (d.tab) { ui.tab = d.tab; ui.news = ""; return draw(); }
    if (d.go) { Object.assign(ui, { tab: d.go, category: d.c, type: "" }); return draw(); }
    if (d.when) { Object.assign(ui, { when: d.when, cell: null }); return draw(); }
    if (d.cell) { ui.cell = b.getAttribute("aria-pressed") === "true" ? null : d.cell.split(",").map(Number); return draw(); }
    const run = {
      new: () => editor(null), edit: () => editor(x), csv: download, delete: () => confirmDelete(x),
      follow: () => { Object.assign(ui, { tab: tabOf(find(ui.news)), category: "", type: "" }); const no = find(ui.news).no; ui.news = ""; draw(); document.getElementById(`issue-${no}`)?.scrollIntoView({ block: "start" }); },
      add: () => { ui.adding = d.id; draw(); el.querySelector("[data-add] input")?.focus(); }, noadd: () => { ui.adding = ""; draw(); }, allcells: () => { ui.cell = null; draw(); },
      drop: () => { const gone = x.actions[Number(d.i)], at = Number(d.i); save(d.id, (y) => ({ actions: y.actions.filter((_, k) => k !== at) })); toast("Action deleted.", false, { label: "Undo", run: () => save(d.id, (y) => ({ actions: [...y.actions.slice(0, at), gone, ...y.actions.slice(at)] })) }); },
      priority: () => save(d.id, (y) => ({ priority: !y.priority })), happened: () => save(d.id, () => ({ type: "Issue" })), toggle: () => move(d.id, { closed_at: x.closed_at ? null : new Date().toISOString() }),
    }[d.do];
    run?.();
  });
  el.addEventListener("change", (ev) => {
    const t = ev.target, d = t.dataset;
    if (d.check) return saveAction(d.id, Number(d.check), { status: t.checked ? "Complete" : "Not started" });
    if (d.act) return saveAction(d.id, Number(d.i), { [d.act]: t.value || null });
    if (d.score) return move(d.id, { [d.score]: Number(t.value) });
    if (d.filter) { ui[d.filter] = t.value; draw(); }
  });
  // The words of an action can be changed where they are; leaving the box saves them.
  el.addEventListener("focusout", (ev) => {
    const t = ev.target; if (!t.dataset?.text) return;
    const old = find(t.dataset.id)?.actions[Number(t.dataset.text)]?.text, next = t.value.trim();
    if (!next) t.value = old; else if (old != null && next !== old) saveAction(t.dataset.id, Number(t.dataset.text), { text: next }, false).then((ok) => ok && toast("Saved."));
  });
  el.addEventListener("keydown", (ev) => { const t = ev.target; if (!t.dataset?.text) return; if (ev.key === "Enter") { ev.preventDefault(); t.blur(); } if (ev.key === "Escape") { t.value = find(t.dataset.id).actions[Number(t.dataset.text)].text; t.blur(); } });
  el.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target, fields = Object.fromEntries(new FormData(f));
    if ("quick" in f.dataset) { const send = f.querySelector("button"); send.disabled = true; const row = await add({ ...fields, title: fields.title.trim() }); send.disabled = false; if (row) { ui.news = row.id; draw(); el.querySelector("[data-quick] input")?.focus(); } }
    else if (f.dataset.add) { ui.adding = ""; save(f.dataset.add, (y) => ({ actions: [...y.actions, { text: fields.text.trim(), responsible: fields.responsible, due: fields.due || null, status: "Not started", notes: "" }] })); }
  });
}

// ---------- everything in one table, to open in Excel ----------
function download() {
  const cols = [["No", (x) => x.no], ["Type", (x) => x.type], ["Date added", (x) => x.created_at.slice(0, 10)], ["Category", (x) => x.category], ["Priority", (x) => (x.priority ? "Yes" : "")], ["Level today", (x) => LEVELS[level(net(x))][0]], ["Issue or risk", (x) => x.title], ["What is happening", (x) => x.happening], ["Potential impact", (x) => x.impact_text], ["Gross impact", (x) => x.gross_impact], ["Gross likelihood", (x) => x.gross_likelihood], ["Gross score", (x) => points(x, "gross")], ["In place now", (x) => x.mitigation_existing], ["Net impact", (x) => x.net_impact], ["Net likelihood", (x) => x.net_likelihood], ["Net score", net],
    ["Actions", (x) => x.actions.map((a, i) => `${i + 1}. ${a.text} (${[a.responsible, a.due, a.status].filter(Boolean).join(", ")})`).join("\n")], ["Done", (x) => pct(share(x.actions))], ["Owner", (x) => x.owner], ["Raised by", (x) => x.raised_by], ["Confirm with a professional", (x) => (x.confirm_professional ? "Yes" : "No")], ["Where we saw it", (x) => x.evidence], ["Sources", (x) => (x.sources || []).map((s) => `${s.label}: ${s.url}`).join("\n")], ["Notes", (x) => x.notes], ["Closed", (x) => (x.closed_at || "").slice(0, 10)]];
  // A cell that starts like a formula is kept as text.
  const q = (v) => { const s = String(v ?? ""); return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  const csv = "\ufeff" + [cols.map(([h]) => q(h)), ...[...items].sort((a, b) => a.no - b.no).map((x) => cols.map(([, f]) => q(f(x))))].map((r) => r.join(",")).join("\r\n");
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })), download: "handova-issue-tracker.csv" });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
