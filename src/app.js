import { db, state, $, loadSession, closeDialog, saveDialogDraft, clearDialogDraft, toast, errorMessage, go, result, homeFor, e, reportError } from "./core.js";
import { header, footer, bindLanguagePickers, bindEntryEditors, toggleMenu, jumpTo } from "./ui.js";
import { config } from "./config.js";
import { loadLang, initialLang, startTranslating, setLang, t, stripLangParam, urlLang, getLang } from "./i18n.js";
import { initConsent, trackPage } from "./consent.js";
import { enhance, bindHeader } from "./motion.js";
import { refreshDock } from "./chatdock.js";
import { checkTimeZone, submitTimeZoneAsk } from "./tz.js";
import * as mt from "./meetings.js";
import * as pub from "./pages/public.js";
import * as legal from "./pages/legal.js";
import * as uni from "./pages/universities.js";
import * as stu from "./pages/students.js";

// Account, workspace, agreement and admin code is downloaded only when a page or action needs it (esbuild puts each
// in its own chunk). acc.fn(...) and friends work as before, but always return a promise.
// If a new version was published while this tab was open, the old chunks are gone: reload once to get the new ones.
// A plain reload can bring back the old app.js from the browser cache (14 Dec 2026: the admin pages stayed broken for
// minutes after an update), so the reload asks for a fresh address the cache has never seen. The marker is removed on load.
const freshLoad = () => location.replace(location.pathname + "?fresh=" + Date.now() + location.hash);
const staleChunk = (err) => /dynamically imported module|Importing a module script failed|error loading dynamically imported/i.test(String(err?.message || err || ""));
function chunkFailed(err) {
  let last = 0;
  try { last = Number(sessionStorage.getItem("hv-chunk-reload") || 0); sessionStorage.setItem("hv-chunk-reload", String(Date.now())); } catch {}
  if (Date.now() - last > 60000) freshLoad();
  throw err;
}
function lazy(load) {
  let p = null;
  const mod = () => (p ||= load().catch((err) => { p = null; return chunkFailed(err); }));
  return new Proxy({}, { get: (_, k) => (k === "then" ? undefined : (...args) => mod().then((m) => m[k](...args))) });
}
// The photo upload field lives in account.js and is used by account and workspace pages.
const withPhotos = (m) => import("./pages/account.js").then((a) => { a.bindPhotoFields(); return m; });
const acc = lazy(() => import("./pages/account.js").then(withPhotos));
const ws = lazy(() => import("./pages/workspace.js").then(withPhotos));
const eng = lazy(() => import("./pages/engagement.js"));
const rsp = lazy(() => import("./pages/responses.js"));
const adl = lazy(() => import("./pages/adminlists.js"));
const ado = lazy(() => import("./pages/adminorg.js"));
const adm = lazy(() => import("./pages/admin.js"));
const prg = lazy(() => import("./pages/progress.js"));
const hub = lazy(() => import("./pages/hub.js"));
const iss = lazy(() => import("./pages/issues.js"));
// Admin actions and forms live in admin.js (ACTIONS, FORMS) and run through its lazy chunk.
const ADMIN_ACTIONS = new Set(["admin-case", "admin-report-resolve", "admin-report-reopen", "admin-record-report", "admin-case-from-answer", "admin-id-video-decline", "admin-signal-ok", "admin-lift", "admin-delete-account"]);
const ADMIN_FORMS = new Set(["admin-case", "admin-report-resolve", "admin-report-reopen", "admin-record-report", "admin-id-video-decline", "admin-signal-ok", "admin-lift", "admin-delete-account"]);
const adminAction = (k) => (ADMIN_ACTIONS.has(k) ? (el) => adm.runAction(k, el) : null);

const LEGACY = { guide: "how", safeguarding: "safety", organisation: "org", hours: "workspace", portfolio: "workspace", dashboard: "workspace", pool: "workspace", projects: "needs", "organisation-view": "org" };
const ACTIVE = { about: "#about", needs: "#needs", need: "#needs", talent: "#talent", profile: "#talent", how: "#how", organisations: "#how", professionals: "#how" };

function parse() {
  // A real page with its own address (/students/) opens its route when there is no #route in the address.
  const pathRoute = /^\/students(\/(index\.html)?)?$/.test(location.pathname) ? "students" : "home";
  let raw = decodeURIComponent(location.hash.slice(1) || pathRoute);
  if (/^error=|^error_code=|[&]error_code=/.test(raw)) raw = "email-confirmed?" + raw;
  const [path, query = ""] = raw.split("?");
  const parts = path.split("/").filter(Boolean);
  const name = LEGACY[parts[0]] || parts[0] || "home";
  return { name, a: parts[1], b: parts[2], params: new URLSearchParams(query) };
}

async function page(r) {
  switch (r.name) {
    case "home": return pub.home();
    case "about": return ["ethical-bridge", "founder", "faq"].includes(r.a) ? pub.about(r.a) : pub.about("mission");
    case "organisations": return r.a ? pub.orgPage(r.a) : pub.organisations();
    case "professionals": return pub.professionals();
    case "needs": return pub.needs();
    case "need": return r.a ? pub.need(r.a) : { redirect: "#needs" };
    case "talent": return pub.talent(r.params);
    case "profile": return r.a ? pub.profile(r.a) : { redirect: "#talent" };
    case "how": return pub.how();
    case "join": return acc.join(r.params);
    case "signin": return acc.signin(r.params);
    case "reset": return acc.reset(r.params);
    case "onboarding": return acc.onboarding();
    case "team-invites": return acc.teamInvites();
    case "account": return acc.account();
    case "workspace": return ws.workspace(r.a, r.params);
    case "org": return ws.org(r.a, r.b);
    case "agreement": return r.a ? eng.agreement(r.a) : { redirect: homeFor() };
    case "conversation": return r.a ? eng.conversation(r.a) : { redirect: homeFor() };
    case "conversation-for": return eng.conversationFor(r.a, r.b);
    case "notifications": return adm.notifications();
    case "admin": return adm.admin();
    case "admin-responses": return rsp.responses(r.params);
    case "admin-progress": return prg.progress();
    case "admin-issues": return iss.issues(r.a, r.params);
    case "admin-list": return adl.adminList(r.a, r.params);
    case "admin-org": return r.a ? ado.adminOrg(r.a) : { redirect: "#admin-list/organisations" };
    case "verify-done": return acc.verifyDone();
    case "email-confirmed": return acc.emailConfirmed(r.params);
    case "privacy": return legal.privacy();
    case "terms": return legal.terms();
    case "cookies": return legal.cookies();
    case "safety": return legal.safety();
    case "report": return legal.report();
    case "contact": return legal.contact();
    case "universities": return uni.universities();
    case "students": return stu.students();
    case "policies": return r.a ? legal.policy(r.a) : legal.policies();
    case "agreements": return legal.agreements(r.a);
    default: return pub.notFound();
  }
}

let version = 0;
// Professionals who have not verified their identity get a short prompt, at most once a week.
function idNudge(route) {
  const p = state.profile;
  if (!p || p.id_status === "approved" || ["in_review", "name_mismatch"].includes(p.id_status) || ["verify-done", "signin", "join", "onboarding"].includes(route)) return;
  // At most once a week, and only before they have an agreement to sign (the agreement page asks then).
  const key = "hv-id-nudge-" + state.user.id;
  try { const last = Number(localStorage.getItem(key) || 0); if (Date.now() - last < 7 * 864e5) return; localStorage.setItem(key, String(Date.now())); } catch { return; }
  acc.idNudgeDialog();
}

// The page being drawn right now, so a click can wait for the page it changed to be redrawn (see busy below).
let rendering = Promise.resolve();
const render = () => (rendering = renderPage());
async function renderPage() {
  const v = ++version;
  const r = parse();
  if (LEGACY[location.hash.slice(1).split(/[/?]/)[0]]) { history.replaceState(null, "", "#" + [r.name, r.a, r.b].filter(Boolean).join("/")); }
  document.documentElement.classList.toggle("signed-in", !!state.user);
  const headerFor = r.name === "organisations" && r.a ? "#needs" : (r.name === "about" && r.a === "faq") || ["safety", "report"].includes(r.name) ? "#about/faq" : r.name === "contact" ? "#contact" : r.name === "policies" ? "#about" : ACTIVE[r.name];
  $("#site-header").innerHTML = header(headerFor);
  const main = $("#main");
  const staticHome = main.dataset.staticHome === "1" && r.name === (main.dataset.staticRoute || "home");
  if (!staticHome) main.setAttribute("aria-busy", "true");
  try {
    let out = await page(r);
    // Every admin page sits inside the admin hub, with its menu on the left.
    if (state.isAdmin && /^admin(-|$)/.test(r.name)) out = await hub.shell(r, out);
    if (v !== version) return;
    if (out.redirect) { location.replace(out.redirect.startsWith("#") ? out.redirect : "#" + out.redirect); return; }
    if (!staticHome) {
      main.innerHTML = out.html;
    }
    delete main.dataset.staticHome;
    document.title = `${t(out.title)} · Handova`;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.content = t(out.description || "Skilled professionals and students contributing to the needs locally led organisations define. Free for everyone.");
    out.after?.();
    // The bell follows the database: alerts can be marked read elsewhere (e.g. when a review is done), so recount
    // on every page and redraw the header only if the number changed (13 Nov 2026).
    if (state.user) db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", state.user.id).is("read_at", null)
      .then(({ count }) => { if (v === version && typeof count === "number" && count !== state.unread) { state.unread = count; $("#site-header").innerHTML = header(headerFor); } }).catch(() => {});
    enhance(main, r.name);
    refreshDock();
    if (state.user) checkTimeZone();
    // A link can ask the next page to bring one element into view (e.g. the "publish" box at the end of a long form).
    try { const f = sessionStorage.getItem("hv-focus"); if (f) { sessionStorage.removeItem("hv-focus"); const el = document.getElementById(f); if (el) { el.scrollIntoView({ block: "center" }); el.focus?.({ preventScroll: true }); el.closest(".checkbox-box, section, .card")?.classList.add("flash"); } } } catch {}
    idNudge(r.name);
    trackPage();
  } catch (err) {
    if (v !== version) return;
    console.error(err);
    reportError(err);
    // Without this, an error on the very first page of a visit stayed hidden behind the static home markup rule.
    delete main.dataset.staticHome;
    main.innerHTML = `<div class="wrap page-head" style="padding-bottom:120px"><span class="eyebrow">Something went wrong</span><h1>We couldn’t load this page</h1><p class="lead">${staleChunk(err) ? e(t("Handova was just updated. Reload to get the new version.")) : e(errorMessage(err))}</p><div class="row"><button class="btn" type="button" data-action="${staleChunk(err) ? "fresh-reload" : "reload"}">${staleChunk(err) ? e(t("Reload")) : "Try again"}</button><a class="btn secondary" href="#home">Go home</a></div></div>`;
    document.title = "Something went wrong · Handova";
  } finally {
    main.removeAttribute("aria-busy");
  }
  if (!r.params.has("keep-scroll")) window.scrollTo({ top: 0, behavior: "instant" });
  if (!firstRender) main.focus({ preventScroll: true });
  firstRender = false;
}
let firstRender = true;

// ---------- actions ----------
const rpc = async (fn, args, message, next) => { await result(db.rpc(fn, args)); await loadSession(); if (message) toast(message); go(next || location.hash); };
const REASON = (hint) => `<label class="field" for="f-reason">Reason<textarea id="f-reason" name="reason" required minlength="5" maxlength="1000"></textarea><span class="hint">${hint}</span></label>`;
const actions = {
  reload: () => render(),
  "fresh-reload": () => freshLoad(),
  "set-lang": (el) => setLang(el.dataset.id),
  "scroll-to": (el) => { el.closest("details.toc-m")?.removeAttribute("open"); jumpTo(el.dataset.id); },
  close: () => closeDialog(),
  "clear-draft": (el) => { const f = el.closest("form"); if (!f) return; clearDialogDraft(f); f.reset(); el.closest(".draft-note")?.remove(); $("#dialog").removeAttribute("data-dirty"); },
  menu: (el) => toggleMenu(el),
  "hub-menu": (el) => el.setAttribute("aria-expanded", String(el.closest(".hub-side").classList.toggle("open"))),
  // Issue tracker (30 Dec 2026).
  "issue-new": () => iss.issueDialog(),
  "issue-edit": (el) => iss.issueDialog(el.dataset.id),
  "issue-status": (el) => iss.setActionStatus(el),
  "issue-close": (el) => iss.closeIssueDialog(el.dataset.id),
  "issue-reopen": (el) => iss.reopenIssue(el.dataset.id),
  "issue-add-action": (el) => iss.addActionRow(el),
  "issue-csv": () => iss.exportIssues(),
  signout: async () => { await db.auth.signOut(); await loadSession(); toast("Signed out."); go("#home"); },
  "clear-filters": () => $("#filters")?.reset(),
  "more-filters": (el) => { const f = el.closest("form"); const on = f.classList.toggle("show-more"); el.setAttribute("aria-expanded", String(on)); el.textContent = t(on ? "Fewer filters" : "More filters"); },
  "verify-id": (el) => acc.startIdCheck(el),
  "id-video": () => acc.requestIdVideo(),
  "mfa-enroll": () => acc.mfaEnroll(),
  "mfa-code": () => acc.mfaDialog(location.hash),
  "admin-id": async (el) => { await result(db.rpc("admin_confirm_identity", { p_user: el.dataset.id, p_approve: el.dataset.ok === "1" })); toast("Identity decision saved."); render(); },
  // The address to share is built by the page (M17); never the visitor's own query string.
  "copy-link": async (el) => { const url = el.dataset.url || location.origin + location.pathname + location.hash.split("?")[0]; try { await navigator.clipboard.writeText(url); toast(el.dataset.copied || "Link copied."); } catch { prompt("Copy this link", url); } },
  print: () => window.print(),
  "goto-focus": (el) => { try { sessionStorage.setItem("hv-focus", el.dataset.target); } catch {} if (el.dataset.href && location.hash !== el.dataset.href) go(el.dataset.href); else { const t = document.getElementById(el.dataset.target); if (t?.tagName === "DETAILS") t.open = true; t?.scrollIntoView({ block: "center" }); t?.focus?.({ preventScroll: true }); } },
  apply: (el) => pub.applyDialog(el.dataset.id),
  "save-need": async (el) => {
    if (!state.user) return go("#signin");
    const id = el.dataset.id;
    const existing = await result(db.from("saved_needs").select("need_id").eq("user_id", state.user.id).eq("need_id", id).maybeSingle());
    await result(existing ? db.from("saved_needs").delete().eq("user_id", state.user.id).eq("need_id", id) : db.from("saved_needs").insert({ user_id: state.user.id, need_id: id }));
    toast(existing ? "Removed from saved needs." : "Saved to your workspace.");
    render();
  },
  invite: (el) => ws.inviteDialog(el.dataset.id),
  // Shown to everyone who is not yet an approved organisation: explains the next step instead of hiding the option.
  "invite-cta": (el) => {
    if (!state.user) { toast("Sign in or join as an organisation to invite professionals."); go(`#signin?role=organisation&next=${encodeURIComponent(location.hash)}`); return; }
    if (!state.memberships.length) { go("#onboarding"); toast("Set up your organisation first. Once we approve it, you can invite professionals."); return; }
    if (el.dataset.sample === "1") { toast("Invitations open as soon as this profile is approved."); return; }
    toast("Your organisation is being reviewed. You can invite professionals as soon as it is approved, usually within two working days.");
  },
  introduce: (el) => ws.introduceDialog(el.dataset.id, el.dataset.name),
  report: (el) => ws.reportDialog(el.dataset.type, el.dataset.id),
  withdraw: (el) => ws.decisionDialog("Withdraw your application?", "The organisation will see that you withdrew, and the conversation will close. You can’t apply to this need again.", "withdraw", el.dataset.id, "", "Withdraw"),
  "invite-accept": (el) => ws.acceptDialog("invite", el.dataset.id),
  "invite-decline": (el) => ws.decisionDialog("Decline this invitation?", "The organisation will see your decision, and the conversation will close.", "invite-decline", el.dataset.id, "", "Decline"),
  "app-accept": (el) => ws.acceptDialog("app", el.dataset.id),
  "app-decline": (el) => ws.decisionDialog("Decline this application?", "The professional will be told they were not selected, and the conversation will close.", "app-decline", el.dataset.id, "", "Decline"),
  "hours-approve": (el) => rpc("review_hours", { p_id: el.dataset.id, p_approve: true, p_note: "" }, "Hours approved."),
  "hours-changes": (el) => ws.decisionDialog("Ask for changes", "Explain what needs to change. The professional can send a corrected entry.", "hours-changes", el.dataset.id, `<label class="field" for="f-note">What needs to change<textarea id="f-note" name="note" required minlength="5" maxlength="2000"></textarea></label>`, "Send"),
  "hours-amend": (el) => { const d = el.dataset; const today = new Date().toISOString().slice(0, 10); ws.decisionDialog("Correct this time entry", "Change what the organisation asked for. The entry goes back to them for review.", "hours-amend", d.id, `<div class="form-grid"><label class="field" for="f-ad">Date<input id="f-ad" name="work_date" type="date" required max="${today}" value="${e(d.date)}"></label><label class="field" for="f-ah">Hours<input id="f-ah" name="hours" type="number" required min="0.25" max="12" step="0.25" value="${e(d.hours)}"></label></div><label class="field" for="f-adesc">What you did<textarea id="f-adesc" name="description" required minlength="10" maxlength="2000">${e(d.desc)}</textarea></label><label class="field" for="f-aev">Supporting link (optional)<input id="f-aev" name="evidence" type="url" maxlength="500" placeholder="https://" value="${e(d.evidence)}"></label>`, "Send for review"); },
  complete: (el) => ws.completeDialog(el.dataset.id),
  "mark-delivered": (el) => ws.decisionDialog("Tell the organisation everything is delivered?", "Only do this when everything in the agreement has been handed over. The organisation is asked to check the work, then finish and write your endorsement. They’re reminded after 7 and 14 days, and Handova can see it.", "mark-delivered", el.dataset.id, "", "Yes, everything is delivered"),
  "end-engagement": (el) => ws.decisionDialog("End this contribution?", "Use this if the work can’t go ahead. You are both notified, Handova is told, and the conversation closes. This can’t be undone.", "end-engagement", el.dataset.id, `<label class="field" for="f-reason">Why is it ending?<textarea id="f-reason" name="reason" required minlength="5" maxlength="1000"></textarea><span class="hint">Both of you see this reason, and it is kept with the agreement.</span></label>`, "End contribution", true),
  "close-need": (el) => ws.decisionDialog("Stop applications?", "The need stops taking applications. Anyone still waiting for an answer is told it has closed. People already working on it are not affected.", "close-need", el.dataset.id, "", "Stop applications"),
  "need-submit": (el) => ws.submitForReview(el.dataset.id),
  "need-revise": (el) => ws.reviseDialog(el.dataset.id),
  "first-call": (el) => ws.firstCallDialog(el.dataset.id, el.dataset.held || ""),
  // Guide videos (21 Dec 2026): a chapter jumps to its point; "Hide" closes the "New here?" card for good.
  "video-seek": (el) => import("./guide.js").then((g) => g.seekVideo(el)),
  "guide-dismiss": (el) => import("./guide.js").then((g) => g.dismissGuide(el)),
  // Calls planned in the conversation (14 Dec 2026).
  "plan-call": (el) => mt.openPlanForm(el.dataset.id, el.dataset.replaces || ""),
  "plan-call-open": (el) => { mt.askToPlan(el.dataset.replaces || ""); if (location.hash === `#conversation/${el.dataset.id}`) mt.openPlanForm(el.dataset.id, el.dataset.replaces || ""); else go(`#conversation/${el.dataset.id}`); },
  "plan-call-for": (el) => { mt.askToPlan(el.dataset.replaces || ""); go(`#conversation-for/${el.dataset.need}/${el.dataset.user}`); },
  "meeting-confirm": (el) => mt.respond(el.dataset.id, "confirm"),
  "meeting-decline": (el) => mt.respond(el.dataset.id, "decline"),
  "meeting-cancel": (el) => mt.cancelDialog(el.dataset.id, el.dataset.proposal === "1"),
  "meeting-link": (el) => mt.linkDialog(el.dataset.id),
  "meeting-ics": (el) => mt.downloadIcs(el.dataset.id, el.dataset.conversation),
  "first-call-not-held": (el) => ws.decisionDialog("Mark the first call as not held?", "Use this if the call didn’t take place. The first-call step opens again, and you can plan another time.", "first-call-not-held", el.dataset.id, "", "It didn’t happen"),
  "endorse-correction": (el) => ws.correctionDialog(el.dataset.id),
  "endorse-edit": (el) => ws.editEndorsementDialog(el.dataset.id),
  "insert-starter": (el) => { const ta = el.closest("form")?.querySelector("textarea[name=endorsement]"); if (!ta) return; const add = (el.textContent.trim() || el.dataset.text).replace(/…$/, " "); const pos = ta.selectionStart ?? ta.value.length; const pre = ta.value.slice(0, pos); const max = Number(ta.getAttribute("maxlength")) || 1200; ta.value = (pre + (pre && !/\s$/.test(pre) ? " " : "") + add + ta.value.slice(pos)).slice(0, max); ta.focus(); ta.dispatchEvent(new Event("input")); },
  "close-conversation": (el) => ws.decisionDialog("End this conversation?", "Neither of you will be able to send more messages. The history is kept.", "close-conversation", el.dataset.id, "", "End conversation"),
  survey: (el) => ws.surveyDialog(el.dataset.id, el.dataset.kind, el.dataset.short),
  "survey-skip": (el) => ws.skipSurvey(el.dataset.id, el.dataset.kind),
  "staff-size": (el) => ws.staffSizeDialog(el.dataset.id),
  "hours-change": () => ws.hoursDialog(),
  "extra-hours": () => ws.extraHoursDialog(),
  "extra-hours-clear": () => ws.clearExtraHours(),
  "pw-toggle": (el) => { const inp = document.getElementById(el.getAttribute("aria-controls")); if (!inp) return; const show = inp.type === "password"; inp.type = show ? "text" : "password"; el.setAttribute("aria-pressed", String(show)); const lab = t(show ? "Hide password" : "Show password"); el.setAttribute("aria-label", lab); el.title = lab; el.classList.toggle("on", show); inp.focus(); },
  "cv-hide": async (el) => {
    const hide = !!el.dataset.hide, id = el.dataset.id;
    if (el.dataset.live) await result(db.rpc("set_contribution_visibility", { p_id: id, p_public: !hide }));
    else {
      const cur = new Set(state.profile?.cv_hidden || []);
      if (hide) cur.add(id); else cur.delete(id);
      await result(db.from("profiles").update({ cv_hidden: [...cur] }).eq("user_id", state.user.id));
      await loadSession();
    }
    toast(hide ? "Removed from your impact CV. You can add it back at any time." : "Added back to your impact CV.");
    const open = document.querySelector('[data-profile-tab="contributions"][aria-selected="true"]');
    await render();
    if (open) document.querySelector('button[role="tab"][data-profile-tab="contributions"]')?.click();
  },
  "rs-export": (el) => rsp.exportCsv(el.dataset.tab),
  "rs-codebook": () => rsp.exportCodebook(),
  "rs-del": (el) => rsp.deleteResponseDialog(el.dataset.id, el.dataset.who),
  "career-stage": () => ws.careerStageDialog(),
  followup: (el) => ws.followupDialog(el.dataset.id),
  // The main way to put a finished contribution on the impact CV (the tick box stays for removing it again).
  "pf-back": (el) => acc.profileStep(el.closest("form"), 1),
  "cv-publish": async (el) => { try { await result(db.rpc("set_contribution_visibility", { p_id: el.dataset.id, p_public: true })); toast("Added to your impact CV."); render(); } catch (err) { toast(errorMessage(err)); } },
  "toggle-public": async (el) => { try { await result(db.rpc("set_contribution_visibility", { p_id: el.dataset.id, p_public: el.checked })); toast(el.checked ? "Added to your impact CV." : "Removed from your impact CV."); const pl = el.closest("details.jw-fin")?.querySelector(".jw-fin-sum .pill"); if (pl) { pl.textContent = t(el.checked ? "On my impact CV" : "Not on my impact CV"); pl.classList.toggle("grey", !el.checked); } } catch (err) { el.checked = !el.checked; toast(errorMessage(err)); } },
  "switch-org": (el) => { sessionStorage.setItem("ia-org", el.value); render(); },
  "switch-role": async (el) => { await db.auth.updateUser({ data: { role: el.dataset.id } }); await loadSession(); render(); },
  "read-one": async (el) => { if (el.dataset.review || !el.classList.contains("unread")) return; await db.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", el.dataset.id); state.unread = Math.max(0, state.unread - 1); },
  "read-group": async (el) => { const ids = (el.dataset.ids || "").split(",").filter(Boolean); if (!ids.length) return; await db.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", state.user.id).in("id", ids).is("read_at", null); state.unread = Math.max(0, state.unread - ids.length); render(); },
  "read-all": async () => { await db.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", state.user.id).is("read_at", null); state.unread = 0; render(); },
  "admin-org": (el) => adm.adminDecision("org", el.dataset.id, el.dataset.decision),
  "admin-profile": (el) => adm.adminDecision("profile", el.dataset.id, el.dataset.decision),
  "admin-org-delete": (el) => adl.deleteOrgDialog(el.dataset.id, el.dataset.name, !!el.dataset.blocked),
  "admin-uni": (el) => adl.uniDialog(el.dataset.id),
  "admin-student-start": (el) => adl.studentStartDialog(el.dataset.id, el.dataset.name, el.dataset.date),
  "admin-student-wait": (el) => adl.studentBackToList(el.dataset.id),
  "admin-contrib-delete": (el) => adl.deleteContribDialog(el.dataset.id, el.dataset.title),
  "admin-org-suggest": (el) => ado.suggestDialog(el.dataset.id),
  "admin-org-withdraw": (el) => ado.withdrawSuggestion(el.dataset.id),
  "org-suggestion": (el) => ws.answerSuggestion(el.dataset.id, !!el.dataset.accept),
  "need-deadline": (el) => ws.deadlineDialog(el.dataset.id, el.dataset.current),
  "admin-need-deadline": async (el) => { if (el.dataset.approve) { await result(db.rpc("admin_review_need_deadline", { p_need: el.dataset.id, p_approve: true, p_note: "" })); toast("Approved. The need is open until the new date."); return render(); } return adm.deadlineDeclineDialog(el.dataset.id); },
  "admin-signup-remind": async (el) => { await result(db.rpc("admin_send_signup_reminder", { p_user: el.dataset.id })); toast("Reminder sent by notification and email."); return render(); },
  "publish-now": (el) => acc.publishNow(el),
  "in-progress-vis": async (el) => { await result(db.rpc("set_in_progress_visibility", { p_id: el.dataset.id, p_show: !!el.dataset.show })); toast(el.dataset.show ? "It shows on your profile as in progress." : "Hidden from your profile."); return render(); },
  "admin-contrib-close": (el) => adl.closeContribDialog(el.dataset.id, el.dataset.title),
  // Approve straight away; declining asks for an optional note to the organisation.
  "org-changes": async (el) => {
    if (el.dataset.approve) { await result(db.rpc("admin_review_org_changes", { p_id: el.dataset.id, p_approve: true, p_note: "" })); toast("Approved. The new details are live."); return render(); }
    const { openDialog } = await import("./core.js");
    openDialog("Decline these changes?", `<form class="form" data-form="org-changes-decline" data-id="${e(el.dataset.id)}"><p>The organisation keeps its current public details and is told.</p><div class="field"><label for="f-note">Note to the organisation (optional)</label><textarea id="f-note" name="note" maxlength="600"></textarea></div><div class="row"><button class="btn" type="submit">Decline changes</button><button class="btn secondary" type="button" data-action="close">Cancel</button></div></form>`);
  },
  "admin-need": (el) => adm.adminDecision("need", el.dataset.id, el.dataset.decision),
  "admin-report": (el) => rpc("admin_update_report", { p_id: el.dataset.id, p_status: el.dataset.status, p_note: "" }, "Report updated."),
  // Admin safety tools (policies v1.0): every action asks for a reason, kept in the activity log.
  "admin-suspend": (el) => ws.decisionDialog("Suspend this person?", "Their profile goes offline and they can’t message, apply, accept invitations, log hours or sign until you lift it. They are told their account is suspended while Handova looks into a concern.", "admin-suspend", el.dataset.id, REASON("Kept in the activity log. Not shown to them."), "Suspend", true),
  "admin-remove": (el) => ws.decisionDialog("Remove this person from Handova?", "For a serious breach. Their profile goes offline, their impact CV entries are hidden, and the same verified identity is flagged if it tries to come back. They can ask for a review within 30 days.", "admin-remove", el.dataset.id, REASON("Kept in the activity log. Not shown to them."), "Remove", true),
  "admin-freeze": (el) => ws.decisionDialog("Pause this conversation?", "Nobody can send new messages. Everything written so far is kept.", "admin-freeze", el.dataset.id, REASON("Kept in the activity log."), "Pause conversation", true),
  "admin-unfreeze": (el) => ws.decisionDialog("Reopen this conversation?", "Both sides can write again.", "admin-unfreeze", el.dataset.id, `<label class="field" for="f-reason">Note (optional)<textarea id="f-reason" name="reason" maxlength="500"></textarea></label>`, "Reopen"),
  "admin-takedown": (el) => ws.decisionDialog("Take down this need?", "It stops taking applications straight away, and anyone waiting is told. The organisation sees your reason.", "admin-takedown", el.dataset.id, REASON("The organisation sees this."), "Take down", true),
  "admin-hide-cv": (el) => ws.decisionDialog("Hide this impact CV entry?", "The entry and its endorsement come off the public impact CV, and the professional can’t publish it again until you restore it. They are told.", "admin-hide-cv", el.dataset.id, REASON("Kept in the activity log."), "Hide entry", true),
  "admin-restore-cv": (el) => ws.decisionDialog("Restore this impact CV entry?", "The professional can choose to show it on their impact CV again.", "admin-restore-cv", el.dataset.id, REASON("Kept in the activity log."), "Restore"),
  "admin-id-video": (el) => ws.decisionDialog("Confirm identity after a video call", "Only confirm if you saw a valid passport or ID card on camera and the face matched the person on the call.", "admin-id-video", el.dataset.id, `<label class="field" for="f-docname">Name exactly as on the ID<input id="f-docname" name="docname" required minlength="2" maxlength="160"></label>`, "Confirm identity"),
  "delete-account": () => acc.deleteAccount(),
  "export-data": (el) => acc.exportMyData(el),
  team: (el) => ws.teamAction(el),
  "cookie-settings": () => initConsent(true),
};

const forms = {
  issue: (f) => iss.submitIssue(f),
  "issue-close": (f) => iss.submitCloseIssue(f),
  signup: (f) => acc.submitAccount("signup", f), signin: (f) => acc.submitAccount("signin", f), reset: (f) => acc.submitAccount("reset", f),
  "new-password": (f) => acc.submitAccount("new-password", f), "change-password": (f) => acc.submitAccount("change-password", f), "email-settings": (f) => acc.submitAccount("email-settings", f),
  "org-create": (f) => acc.submitAccount("org-create", f), "resend-confirm": (f) => acc.submitAccount("resend-confirm", f), "org-edit": (f) => acc.submitAccount("org-edit", f), "org-resign": (f) => acc.submitAccount("org-resign", f), "pro-resign": (f) => acc.submitAccount("pro-resign", f), "mfa-verify": (f) => acc.submitAccount("mfa-verify", f), "mfa-enroll-verify": (f) => acc.submitAccount("mfa-enroll-verify", f), profile: (f) => acc.submitAccount("profile", f),
  "time-zone-ask": (f) => submitTimeZoneAsk(f), "plan-call": (f) => mt.submitPlan(f), "calendar-reset": (f) => import("./pages/calendar.js").then((m) => m.submitReset(f)), "meeting-cancel": (f) => mt.submitCancel(f), "meeting-link": (f) => mt.submitLink(f), "time-zone": (f) => acc.submitAccount("time-zone", f),
  "confirm-delete": (f) => acc.confirmDelete(f), team: (f) => ws.submitTeam(f), "team-invite": (f) => acc.submitTeamInvite(f), "uni-interest": (f) => uni.submitInterest(f), "public-report": (f) => legal.submitPublicReport(f),
  apply: (f) => pub.submitApply(f), invite: (f) => ws.submitInvite(f), introduce: (f) => ws.submitIntroduce(f), report: (f) => ws.submitReport(f), need: (f) => ws.submitNeed(f), "need-revise": (f) => ws.submitRevise(f), "first-call": (f) => ws.submitFirstCall(f), complete: (f) => ws.submitComplete(f), "endorse-correction": (f) => ws.submitCorrection(f), "endorse-edit": (f) => ws.submitEditEndorsement(f),
  sign: (f) => eng.submitEngagement("sign", f), "log-hours": (f) => eng.submitEngagement("log-hours", f), message: (f) => eng.submitEngagement("message", f),
  survey: (f) => ws.submitSurvey(f), "hours-change": (f) => ws.submitHours(f), "extra-hours": (f) => ws.submitExtraHours(f), "staff-size": (f) => ws.submitStaffSize(f), "career-stage": (f) => ws.submitCareerStage(f), followup: (f) => ws.submitFollowup(f),
  "admin-org": (f) => adm.submitAdmin("admin-org", f), "admin-case": (f) => adm.submitCase(f), "admin-org-delete": (f) => adl.submitDeleteOrg(f), "admin-uni": (f) => adl.submitUni(f), "admin-student-start": (f) => adl.submitStudentStart(f), "rs-del": (f) => rsp.submitDeleteResponse(f), "admin-contrib-delete": (f) => adl.submitDeleteContrib(f), "admin-org-suggest": (f) => ado.submitSuggest(f), "org-suggestion-decline": (f) => ws.submitDeclineSuggestion(f), "need-deadline": (f) => ws.submitDeadline(f), "admin-need-deadline-decline": (f) => adm.submitDeadlineDecline(f), "admin-contrib-close": (f) => adl.submitCloseContrib(f), "org-changes-decline": async (f) => { const { withForm } = await import("./core.js"); return withForm(f, async (fd) => { await result(db.rpc("admin_review_org_changes", { p_id: f.dataset.id, p_approve: false, p_note: String(fd.get("note") || "") })); closeDialog(); toast("Declined. The organisation has been told."); render(); }); }, "admin-profile": (f) => adm.submitAdmin("admin-profile", f), "admin-need": (f) => adm.submitAdmin("admin-need", f),
};
const confirmRpc = {
  withdraw: ["withdraw_application", (id) => ({ p_id: id }), "Application withdrawn."],
  "invite-accept": ["respond_invitation", (id) => ({ p_id: id, p_accept: true }), "Invitation accepted. Please sign the agreement."],
  "invite-decline": ["respond_invitation", (id) => ({ p_id: id, p_accept: false }), "Invitation declined."],
  "app-accept": ["decide_application", (id) => ({ p_id: id, p_accept: true }), "Application accepted. Please sign the agreement."],
  "app-decline": ["decide_application", (id) => ({ p_id: id, p_accept: false }), "Application declined."],
  "hours-changes": ["review_hours", (id, fd) => ({ p_id: id, p_approve: false, p_note: String(fd.get("note") || "") }), "Changes requested."],
  "hours-amend": ["amend_hours", (id, fd) => ({ p_id: id, p_date: String(fd.get("work_date") || ""), p_hours: Number(fd.get("hours")), p_description: String(fd.get("description") || ""), p_evidence: String(fd.get("evidence") || "").trim() }), "Corrected and sent for review."],
  "mark-delivered": ["mark_delivered", (id) => ({ p_id: id }), "Thank you. The organisation has been asked to finish and endorse."],
  "first-call-not-held": ["first_call_not_held", (id) => ({ p_engagement: id }), "Noted. Plan another time in the conversation when you’re ready."],
  "end-engagement": ["end_engagement", (id, fd) => ({ p_id: id, p_reason: String(fd.get("reason") || "") }), "Contribution ended."],
  "close-conversation": ["close_conversation", (id) => ({ p_id: id }), "Conversation ended."],
  "admin-suspend": ["admin_suspend_user", (id, fd) => ({ p_user: id, p_reason: String(fd.get("reason") || ""), p_remove: false }), "Suspended."],
  "admin-remove": ["admin_suspend_user", (id, fd) => ({ p_user: id, p_reason: String(fd.get("reason") || ""), p_remove: true }), "Removed from Handova."],
  "admin-freeze": ["admin_set_conversation_frozen", (id, fd) => ({ p_id: id, p_frozen: true, p_reason: String(fd.get("reason") || "") }), "Conversation paused."],
  "admin-unfreeze": ["admin_set_conversation_frozen", (id, fd) => ({ p_id: id, p_frozen: false, p_reason: String(fd.get("reason") || "") }), "Conversation reopened."],
  "admin-takedown": ["admin_take_down_need", (id, fd) => ({ p_id: id, p_reason: String(fd.get("reason") || "") }), "Need taken down."],
  "admin-hide-cv": ["admin_hide_contribution", (id, fd) => ({ p_id: id, p_hidden: true, p_reason: String(fd.get("reason") || "") }), "Entry hidden."],
  "admin-restore-cv": ["admin_hide_contribution", (id, fd) => ({ p_id: id, p_hidden: false, p_reason: String(fd.get("reason") || "") }), "Entry restored."],
  "admin-id-video": ["admin_confirm_id_video", (id, fd) => ({ p_user: id, p_document_name: String(fd.get("docname") || "") }), "Identity confirmed."],

};

// Keyboard: Escape closes an open menu and returns focus to its button; tabbing out of a menu closes it.
const OPEN_MENUS = ".account-menu[open], .lang-menu[open], .nav-drop[open]";
document.addEventListener("keydown", (ev) => { if (ev.key !== "Escape") return; const nav = document.querySelector("#main-nav.open"); if (nav) { nav.classList.remove("open"); const b = document.querySelector("[data-action=\"menu\"]"); if (b) { b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-label", "Open menu"); b.focus(); } return; } const d = document.querySelector(OPEN_MENUS); if (d) { d.removeAttribute("open"); d.querySelector("summary")?.focus(); } });
document.addEventListener("focusout", (ev) => { const d = ev.target.closest?.(OPEN_MENUS); if (d && ev.relatedTarget && !d.contains(ev.relatedTarget)) d.removeAttribute("open"); });
const busy = new WeakSet();
document.addEventListener("click", async (ev) => {
  const el = ev.target.closest("[data-action]");
  if (!el) {
    document.querySelectorAll(".account-menu[open], .lang-menu[open], .nav-drop[open]").forEach((d) => { if (!d.contains(ev.target)) d.removeAttribute("open"); });
    return;
  }
  const fn = actions[el.dataset.action] || adminAction(el.dataset.action);
  if (!fn || el.tagName === "SELECT") return;
  if (el.tagName === "BUTTON" || el.tagName === "A" && el.dataset.action !== "read-one") ev.preventDefault();
  if (el.dataset.action === "read-one") { fn(el); return; }
  if (el.type === "checkbox") { fn(el); return; }
  // A double click must never save and then undo: the second click of a double click (detail 2+) is ignored, and so is
  // any click while the first action, and the redraw it causes, is still running.
  if (ev.detail > 1 || busy.has(el)) return;
  busy.add(el);
  el.setAttribute("aria-disabled", "true");
  try { await fn(el); await rendering; } catch (err) { toast(errorMessage(err)); } finally { busy.delete(el); el.removeAttribute("aria-disabled"); }
});
// Forms with several submit buttons (e.g. "Send for review" / "Save as draft") say which one was used.
// Need safety questions: show the explanation box only when the answer needs one.
document.addEventListener("change", (ev) => { const r = ev.target.closest(".sg-q input[type=radio]"); if (!r) return; const note = r.closest(".sg-q").querySelector(".sg-note"); if (note) note.hidden = r.value !== note.dataset.when; });
// Students (13 Nov 2026): the studies section follows the experience level, and a typed university links to a partner.
document.addEventListener("change", (ev) => { if (ev.target.matches('form[data-form="profile"] select[name="experience_level"]')) acc.syncStudy(ev.target.form); });
document.addEventListener("input", (ev) => { if (ev.target.matches('form:is([data-form="signup"], [data-form="profile"]) input[name="university"]')) acc.syncStudy(ev.target.form); });
document.addEventListener("click", (ev) => { const b = ev.target.closest("button[data-set-status]"); if (b?.form?.elements.status) b.form.elements.status.value = b.dataset.setStatus; });
document.addEventListener("change", (ev) => { if (ev.target.matches("select[data-action]")) (actions[ev.target.dataset.action] || adminAction(ev.target.dataset.action))?.(ev.target); });
document.addEventListener("submit", async (ev) => {
  const f = ev.target;
  const kind = f.dataset.form;
  if (!kind) return;
  ev.preventDefault();
  if (forms[kind]) return forms[kind](f);
  if (ADMIN_FORMS.has(kind)) return adm.runForm(kind, f);
  if (confirmRpc[kind]) {
    const [fn, args, msg] = confirmRpc[kind];
    const { withForm } = await import("./core.js");
    return withForm(f, async (fd) => { if (!f.checkValidity()) { f.reportValidity(); throw Error("Please complete the form."); } await result(db.rpc(fn, args(f.dataset.id, fd))); closeDialog(); await loadSession(); toast(msg); render(); });
  }
  if (kind === "close-need") {
    const { withForm } = await import("./core.js");
    return withForm(f, async () => { await result(db.from("needs").update({ status: "closed" }).eq("id", f.dataset.id)); closeDialog(); toast("Applications stopped."); render(); });
  }
});

// A tap outside a dialog closes it only when nothing has been typed; the close button, Cancel and Esc always close,
// and typed text stays as a draft (see saveDialogDraft in core.js).
$("#dialog").addEventListener("click", (ev) => {
  if (ev.target.closest(".dialog-close")) return closeDialog();
  if (ev.target === $("#dialog") && !$("#dialog").hasAttribute("data-dirty")) closeDialog();
});
const keepDraft = (ev) => { const f = ev.target.closest?.("form[data-form]"); if (!f) return; $("#dialog").setAttribute("data-dirty", "1"); saveDialogDraft(f); };
$("#dialog").addEventListener("input", keepDraft);
$("#dialog").addEventListener("change", keepDraft);
window.addEventListener("hashchange", () => { if ($("#dialog").open) $("#dialog").close(); render(); });
db.auth.onAuthStateChange(async (event) => {
  if (event === "PASSWORD_RECOVERY") setTimeout(() => acc.newPasswordDialog(), 50);
  if (event === "SIGNED_IN" && state.ready && !state.user) { await loadSession(); render(); }
});

$(".skip").addEventListener("click", (ev) => { ev.preventDefault(); $("#main").focus(); $("#main").scrollIntoView(); });
// Inside another site's frame (clickjacking), the page shows only a link to open Handova on its own (see index.html).
if (document.documentElement.classList.contains("hv-framed")) await new Promise(() => {}); // stop here, quietly
// A link can choose the language: ?lang=es|pt|fr|en, before or after the #. It is remembered like the language menu.
const lang = initialLang();
stripLangParam();
if (/[?&]fresh=/.test(location.search)) try { history.replaceState(null, "", location.pathname + location.search.replace(/[?&]fresh=\d+/, "").replace(/^&/, "?") + location.hash); } catch {}
await loadLang(lang);
startTranslating();
document.documentElement.classList.remove("i18n-wait");
// Changing language reloads the page: warn first if a form has unsaved typing.
document.addEventListener("input", (ev) => { if (ev.target.closest?.("form") && !ev.target.closest(".lang-menu")) window.__hvDirty = true; });
window.addEventListener("hashchange", () => { window.__hvDirty = false; });
// The same for an address with ?lang= typed or followed while Handova is already open.
window.addEventListener("hashchange", () => { const l = urlLang(); if (!l) return; stripLangParam(); if (l !== getLang()) setLang(l); });
window.addEventListener("beforeprint", () => document.querySelectorAll("#main details").forEach((d) => { d.dataset.wasOpen = d.open ? "1" : ""; d.open = true; }));
window.addEventListener("afterprint", () => document.querySelectorAll("details[data-was-open]").forEach((d) => { d.open = d.dataset.wasOpen === "1"; delete d.dataset.wasOpen; }));
$("#site-footer").innerHTML = footer(config);
try { await loadSession(); } catch { toast("Your session could not be restored. Please sign in again."); }
bindHeader();
bindLanguagePickers();
bindEntryEditors();
render();
