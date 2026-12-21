import { db, state, result, e, openDialog, closeDialog, toast, go, withForm, invalidMessage, fieldError, fieldErrors, fieldProblem, val, loadSession } from "../core.js";
import { guidePage, guideNudge } from "../guide.js";
import { icon, avatar, eyebrow, empty, btn, back, status, pill, field, select, check, formEnd, needCard, tags, languagePicker, skillPicker, dropdown, countrySelect } from "../ui.js";
import { zoneSelect, labelFor } from "../tz.js";
import { upcomingCalls, upcomingBox, slotHtml, confirmActions, waitingForMe, whenText, joinLink } from "../meetings.js";
import { profileForm, orgForm, identityCard, orgResignForm, proResignForm, needsResign, loadPersonState, suspendedBanner } from "./account.js";
import { list, languages, date, plural, today, SKILL_GROUPS, extraThisMonth, monthHours, waitingState, safeURL } from "../utils.js";
import { getLang, t, tf, locale } from "../i18n.js";
import { PRO_AGREEMENT_VERSION, loadAgreementCopy } from "../agreement.js";
import { QUESTIONS, SURVEY_VERSION, questionHtml, readAnswers, wireExclusive, STAFF_SIZES, CAREER_STAGES } from "../survey.js";

// On phones the menu is a grid of tabs: one row up to five, otherwise two even rows (Guide made six, 21 Dec 2026).
const tabCols = (n) => (n > 5 ? Math.ceil(n / 2) : n);
const sideNav = (items, active) => `<nav class="side-nav" aria-label="Workspace">${items.map(([ic, label, href, badge]) => `<a href="${href}" ${href === active ? 'aria-current="page"' : ""}>${icon(ic, 20)}<span>${label}</span>${badge ? `<span class="badge"><span class="visually-hidden">Waiting: </span>${badge}</span>` : ""}</a>`).join("")}</nav>`;
const card = (title, inner, extra = "") => `<section class="card stack" style="--gap:6px"><div class="row between" style="margin-bottom:8px"><h2 style="font-size:1.7rem">${title}</h2>${extra}</div>${inner}</section>`;
const listRows = (rows, fallback) => (rows.length ? `<div>${rows.join("")}</div>` : fallback);
const row = (left, right) => `<div class="list-row"><div class="stack" style="--gap:4px;min-width:0">${left}</div><div class="row" style="--gap:8px">${right}</div></div>`;

// ================= Professional workspace =================
// The two-minute questionnaire after a finished contribution matters a lot (11 Nov 2026): a highlighted card at the top
// of the dashboard, and the questionnaire opens by itself once per browser session until it is answered or skipped.
function surveyAsk(list, kind) {
  const x = list[0];
  if (!x) return "";
  const other = e(x.other_name || (kind === "professional" ? "the organisation" : "the professional"));
  return `<section class="card survey-ask" aria-labelledby="survey-ask-h"><span class="icon-tile">${icon("chat", 24, "#0f6f63")}</span>
    <div class="stack" style="--gap:6px;min-width:0"><h2 id="survey-ask-h">Please tell us how it went</h2>
    <p><span>Your contribution with</span> ${other} <span>is finished:</span> ${quoted(x.need_title || "")}. <span>Two minutes of questions. Your answers are how Handova learns what works and shows its impact, and they are never shown to</span> ${kind === "professional" ? "<span>the organisation</span>" : "<span>the professional</span>"}.</p>
    ${list.length > 1 ? `<p class="small muted">${list.length} <span>questionnaires are waiting. You’ll find them all under Waiting for you.</span></p>` : ""}</div>
    <button class="btn" type="button" data-action="survey" data-id="${x.engagement_id}" data-kind="${kind}" data-short="${x.short_form ? 1 : ""}">Answer now</button></section>`;
}
function autoSurvey(list, kind) {
  const x = list[0];
  if (!x) return;
  try { const k = "ia-survey-auto-" + x.engagement_id; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch { return; }
  setTimeout(() => { if (!document.querySelector("dialog[open]")) surveyDialog(x.engagement_id, kind, kind === "organisation" && !!x.short_form); }, 700);
}

// The profile form's study fields, from what is saved privately (and whether the study line is shown).
const studentOf = (x, p) => x ? { university: x.university_name || "", university_id: x.university_id || "", programme: x.study_programme || "", level: x.study_level || "", end: x.study_end ? String(x.study_end).slice(0, 7) : "", share: !!x.share_with_university, show: !!p?.study_label } : {};

export async function workspace(sub, params = new URLSearchParams()) {
  if (!state.user) return { redirect: "#signin?next=%23workspace" };
  if (!state.profile) return { redirect: state.memberships.length ? "#org" : "#onboarding" };
  const p = state.profile, uid = state.user.id;
  const [priv] = await Promise.all([
    result(db.from("user_private").select("career_stage,research_contact,university_id,university_name,study_programme,study_level,study_end,share_with_university").eq("user_id", uid).maybeSingle()).catch(() => null),
    loadPersonState().catch(() => {}),
    // Only the pages that show the agreement download its reading copy (W15).
    sub === "agreement" || sub === "profile" ? loadAgreementCopy() : null,
  ]);
  // A new professional agreement version, signed on its own page (T13). ?next= brings them back to a contribution.
  if (sub === "agreement") {
    const next = params.get("next") || "";
    const title = needsResign() ? "Sign the new agreement" : "Your Handova agreement";
    return wsShell(title, `<div class="stack" style="--gap:20px">${back(/^#agreement\//.test(next) ? "Back to the contribution agreement" : "Back to workspace", /^#agreement\/[\w-]+$/.test(next) ? e(next) : "#workspace")}${eyebrow("Handova professional agreement")}<h1 style="font-size:clamp(2rem,3.6vw,3rem)">${title}</h1>${needsResign() ? proResignForm(next) : `<p class="muted">You have signed the current Handova professional agreement. <a href="#agreements/professional">Read it</a>.</p>${/^#agreement\/[\w-]+$/.test(next) ? btn("Back to the contribution agreement", e(next), "sm") : ""}`}</div>`, "#workspace");
  }
  // Calendar (14 Dec 2026): every call, on a month grid, and the calendar subscription link.
  if (sub === "calendar") {
    const { calendarPage } = await import("./calendar.js");
    const c = await calendarPage();
    return { ...wsShell("Calendar", c.html, "#workspace/calendar"), after: c.after };
  }
  // Guide (21 Dec 2026): the two walkthrough videos, the rules in short and where to find more. First in the menu.
  if (sub === "guide") return wsShell("Guide", guidePage("professionals"), "#workspace/guide");
  // Templates (21 Dec 2026): Word templates for preparing, running and handing over a contribution.
  if (sub === "templates") {
    const { templatesPage } = await import("./templates.js");
    return wsShell("Templates", templatesPage(), "#workspace/templates");
  }
  if (sub === "profile") {
    return wsShell("Edit profile", `<div class="stack" style="--gap:20px">${back("Back to workspace", "#workspace")}${eyebrow("Your profile")}<h1 style="font-size:clamp(2rem,3.6vw,3rem)">Edit your profile</h1>${suspendedBanner()}${reviewBanner(p)}${profileForm({ ...p, career_stage: priv?.career_stage || "", student: studentOf(priv, p), partnerUnis: await result(db.rpc("partner_universities")).catch(() => []) || [] })}</div>`, "#workspace/profile");
  }
  const [apps, invites, engagements, saved, calls] = await Promise.all([
    result(db.from("applications").select("*, need:needs(id,title,organisation:organisations(name,logo_url))").eq("user_id", uid).order("created_at", { ascending: false })),
    result(db.from("invitations").select("*, need:needs(id,title,hours,arrangement,organisation:organisations(name,country,logo_url))").eq("user_id", uid).order("created_at", { ascending: false })),
    result(db.from("engagements").select("*, organisation:organisations(name,logo_url)").eq("user_id", uid).order("created_at", { ascending: false })),
    result(db.from("saved_needs").select("need:needs(*, organisation:organisations(name,city,country))").eq("user_id", uid)),
    upcomingCalls(),
  ]);
  const engIds = engagements.map((x) => x.id);
  const hours = engIds.length ? await result(db.from("hours").select("*").in("engagement_id", engIds).order("work_date", { ascending: false })) : [];
  const surveys = (await result(db.rpc("survey_pending")).catch(() => [])).filter((x) => x.kind === "professional");
  const toSign = engagements.filter((x) => x.status === "awaiting_signatures" && !x.talent_signed_at);
  const active = engagements.filter((x) => x.status === "active");
  const completed = engagements.filter((x) => x.status === "completed");
  const approvedHours = hours.filter((h) => h.status === "approved").reduce((s, h) => s + Number(h.hours), 0);
  const pendingInv = invites.filter((i) => i.status === "pending");

  const changes = hours.filter((h) => h.status === "changes_requested" && active.some((x) => x.id === h.engagement_id));
  const engHours = (x) => hours.filter((h) => h.engagement_id === x.id && h.status === "approved").reduce((s, h) => s + Number(h.hours), 0);
  // Everything waiting for the professional, most urgent first.
  const fresh = completed.filter((x) => !x.public && x.completed_at && Date.now() - Date.parse(x.completed_at) < 21 * 864e5 && !(p.cv_hidden || []).includes(x.id));
  // A new professional agreement version is signed from the profile page before the next contribution.
  const resignPro = state.proAgreement && state.proAgreement.version !== PRO_AGREEMENT_VERSION;

  // Workspace by whose turn it is (14 Dec 2026): "Your turn" holds only what this person can move forward, "Waiting on
  // others" what the organisation must do next, and "Finished" the record. Each contribution appears once, with the
  // same 7-step bar from application to questionnaire.
  const STEPS = ["Applied", "Chosen", "Signed", "Working", "Delivered", "Finished", "Questionnaire"];
  const steps = (cur, tone = "") => `<ol class="jsteps${tone ? " " + tone : ""}">${STEPS.map((s, i) => `<li class="${i < cur ? "d" : i === cur ? "c" : ""}"${i === cur ? ' aria-current="step"' : ""}><span>${s}</span></li>`).join("")}</ol><p class="jsteps-now"><span>${tf("Step {n} of 7:", { n: String(cur + 1) })}</span> <strong>${STEPS[cur]}</strong></p>`;
  const orgOf = (x) => x?.organisation?.name || x?.need?.organisation?.name || "";
  const face = (o, size = 40) => { const src = safeURL(o?.logo_url || ""); return src ? `<span class="jw-face" style="width:${size}px;height:${size}px"><img src="${e(src)}" alt="" width="${size}" height="${size}" loading="lazy" referrerpolicy="no-referrer"></span>` : `<span class="jw-face" style="width:${size}px;height:${size}px">${avatar(o?.name || "?", size)}</span>`; };
  const needLine = (title, ...rest) => `<p class="jw-need"><strong data-no-i18n>${e(title || "")}</strong>${rest.filter(Boolean).map((r) => ` · ${r}`).join("")}</p>`;
  const msgLink = (needId) => `<a class="link-btn" href="#conversation-for/${e(needId)}/${uid}">Message them</a>`;
  const pending = (x) => hours.filter((h) => h.engagement_id === x.id && h.status === "pending").reduce((s, h) => s + Number(h.hours), 0);
  const hoursBar = (x) => { const a = engHours(x), total = Number(x.scope?.hours) || 0, w = pending(x); return `<div class="jw-hours"><span class="jw-bar"><i style="width:${total ? Math.min(100, Math.round((a / total) * 100)) : 0}%"></i></span><span>${tf("{a} of {b} hours approved", { a: String(a), b: String(total) })}${w ? ` · ${tf("{n} waiting for review", { n: String(w) })}` : ""}</span></div>`; };
  const jcard = (tone, tagsHtml, title, body, actions) => `<article class="card jw-card ${tone}"><div class="jw-tags">${tagsHtml}</div><h3>${title}</h3>${body}<div class="jw-actions">${actions}</div></article>`;
  const surveyOf = (id) => surveys.find((s) => s.engagement_id === id);
  const turn = [], shownCalls = new Set();

  for (const x of active) {
    if (x.talent_delivered_at || hoursReadyAt(x, hours)) continue; // waiting on the organisation
    const ch = changes.filter((h) => h.engagement_id === x.id);
    const title = x.scope?.need_title, org = orgOf(x);
    const deliver = `<span class="jw-sp"></span><button class="link-btn" type="button" data-action="mark-delivered" data-id="${x.id}">I’ve delivered everything</button>`;
    // Any active contribution can plan a call (14 Dec 2026), not only the first one.
    const planBtn = (cls = "secondary") => `<button class="btn ${cls} sm" type="button" data-action="plan-call-for" data-need="${x.need_id}" data-user="${uid}">${icon("calendar", 16)}<span>Plan a call</span></button>`;
    const logBtn = (cls) => `<button class="btn ${cls} sm" type="button" data-action="goto-focus" data-href="#agreement/${x.id}" data-target="log-form">${cls ? "Log more time" : "Log time"}</button>`;
    if (ch.length) {
      const h = ch[0];
      turn.push(jcard("urgent", pill(ch.length === 1 ? "Correction asked" : tf("{n} corrections asked", { n: String(ch.length) }), "clay"), tf("Correct your time entry for {date}", { date: date(h.work_date, { day: "numeric", month: "short" }) }),
        `${needLine(title, e(org))}${h.review_note ? `<p class="jw-note clay"><span>Their note:</span> <q data-no-i18n>${e(h.review_note)}</q></p>` : ""}${hoursBar(x)}${steps(3, "u")}`,
        `<a class="btn clay sm" href="#agreement/${x.id}">Correct the entry</a>${logBtn("secondary")}${planBtn()}${deliver}`));
    } else if (!x.first_call_at) {
      // Calls (14 Dec 2026): a proposal to answer, a booked call, or one waiting for the organisation (under Waiting on others).
      const cs = calls.filter((r) => r.engagement_id === x.id), forMe = cs.find(waitingForMe), booked = cs.find((r) => r.status === "confirmed");
      const chat = (r) => `<a class="link-btn" href="#conversation/${r.conversation_id}">Open the conversation</a>`;
      if (forMe) {
        shownCalls.add(forMe.id);
        turn.push(jcard("mine", pill(forMe.replaces_id ? "New time suggested" : "Call proposed", "ochre"), tf("Confirm your first call with {org}", { org }),
          `${needLine(title, e(org))}${slotHtml(forMe)}${steps(3)}`, `${confirmActions(forMe)}${joinLink(forMe)}<span class="jw-sp"></span>${chat(forMe)}`));
      } else if (booked) {
        turn.push(jcard("mine", pill("First call booked"), tf("First call with {org}: {when}", { org, when: whenText(booked) }),
          `${needLine(title, e(org))}${slotHtml(booked)}<p class="small muted">It counts as held once it ends, and the call counts as time on this contribution.</p>${hoursBar(x)}${steps(3)}`,
          `${joinLink(booked)}${btn("Open the conversation", `#conversation/${booked.conversation_id}`, "secondary sm")}${logBtn("secondary")}${planBtn()}${deliver}`));
      } else if (!cs.length) {
        turn.push(jcard("mine", pill("Signed by both"), tf("Plan your first call with {org}", { org }),
          `${needLine(title, e(org))}<p class="small muted">30–45 minutes to meet and agree how you’ll work. The call counts as time on this contribution.</p>${hoursBar(x)}${steps(3)}`,
          `<button class="btn sm" type="button" data-action="plan-call-for" data-need="${x.need_id}" data-user="${uid}">${icon("calendar", 16)}<span>Plan a call</span></button><button class="btn secondary sm" type="button" data-action="first-call" data-id="${x.id}">Record a call you already had</button>${logBtn("secondary")}<a class="link-btn" href="#workspace/templates">Meeting templates</a>${deliver}`));
      }
    } else {
      turn.push(jcard("mine", pill("Working"), tf("Log your time on {need}", { need: title || "" }),
        `${needLine("", e(org), p.published && p.review_status === "approved" ? `<a href="#profile/${uid}">${x.show_in_progress === false ? "hidden from your profile" : "shown on your profile as in progress"}</a>` : "")}${hoursBar(x)}${steps(3)}`,
        `${logBtn("")}${planBtn()}${btn("Message them", `#conversation-for/${x.need_id}/${uid}`, "secondary sm")}${deliver}`));
    }
  }
  // Other calls waiting for an answer (check-ins after the first call).
  for (const r of calls.filter((r) => waitingForMe(r) && !shownCalls.has(r.id))) {
    turn.push(jcard("mine", pill(r.replaces_id ? "New time suggested" : "Call proposed", "ochre"), tf("Confirm the call with {org}", { org: r.other_name }),
      `${needLine(r.need_title)}${slotHtml(r)}`, `${confirmActions(r)}${joinLink(r)}<span class="jw-sp"></span><a class="link-btn" href="#conversation/${r.conversation_id}">Open the conversation</a>`));
  }
  for (const x of fresh) {
    const sv = surveyOf(x.id), org = orgOf(x);
    turn.push(jcard("hi", `${pill("Finished and endorsed", "ochre")}${sv ? pill("2 things to do", "grey") : ""}`, tf("{org} finished and endorsed your work", { org }),
      `${needLine(x.scope?.need_title, tf("finished {date}", { date: date(x.completed_at, { day: "numeric", month: "short" }) }))}${steps(sv ? 6 : 5)}`,
      `<button class="btn sm" type="button" data-action="goto-focus" data-target="done-${x.id}">Read it and choose for your impact CV</button>${sv ? `<button class="btn secondary sm" type="button" data-action="survey" data-id="${x.id}" data-kind="professional">Answer two minutes of questions</button>` : ""}${sv ? `<p class="small muted jw-full">Your answers are never shown to the organisation.</p>` : ""}`));
  }
  for (const s of surveys.filter((s) => !fresh.some((x) => x.id === s.engagement_id))) {
    turn.push(jcard("hi", pill("Questionnaire", "ochre"), tf("Two minutes: how did your contribution with {org} go?", { org: s.other_name || "" }),
      `${needLine(s.need_title)}${steps(6)}<p class="small muted">Your answers are never shown to the organisation.</p>`,
      `<button class="btn sm" type="button" data-action="survey" data-id="${s.engagement_id}" data-kind="professional">Answer</button>`));
  }
  for (const i of pendingInv) {
    const intro = /^\[Introduced by Handova\]\s*/.test(i.message || ""), msg = (i.message || "").replace(/^\[Introduced by Handova\]\s*/, ""), org = orgOf(i);
    turn.push(jcard("mine", `${pill(intro ? "Introduction" : "Invitation")}<span class="small muted">${tf("sent {date}", { date: date(i.created_at, { day: "numeric", month: "short" }) })}</span>`,
      intro ? tf("Handova introduced you to {org}", { org }) : tf("{org} invited you", { org }),
      `${needLine(i.need?.title, tf("{n} hours", { n: String(i.need?.hours || "") }), "Remote")}${msg ? `<p class="jw-note" data-no-i18n>“${e(msg)}”</p>` : ""}${i.conflict_note ? `<p class="jw-declared"><strong>The organisation declared a link with you:</strong> <span data-no-i18n>${e(i.conflict_note)}</span></p>` : ""}`,
      `<button class="btn sm" type="button" data-action="invite-accept" data-id="${i.id}">Accept</button><button class="btn secondary sm" type="button" data-action="invite-decline" data-id="${i.id}">Decline</button><span class="jw-sp"></span><a class="link-btn" href="#need/${i.need_id}">View the need</a>`));
  }
  for (const x of toSign) {
    const org = orgOf(x);
    turn.push(jcard("mine", `${pill("They chose you")}<span class="small muted">${tf("on {date}", { date: date(x.created_at, { day: "numeric", month: "short" }) })}</span>`, tf("Sign your agreement with {org}", { org }),
      `${needLine(x.scope?.need_title, tf("{n} hours", { n: String(x.scope?.hours || "") }))}<p class="small muted">Work and hours start once you both sign. Next: a 30 to 45 minute first call.</p>${steps(2)}`,
      btn("Review and sign", `#agreement/${x.id}`, "sm")));
  }

  // Profile tasks: small, at the end of "Your turn".
  const acct = [
    ...(resignPro ? [["We updated the Handova professional agreement", "Please read and sign the new version. You need it to publish your profile again or sign a new contribution agreement.", btn("Read and sign", "#workspace/agreement", "sm")]] : []),
    ...(p.published || state.suspension ? [] : [["Your profile is private", "Organisations can’t see it or invite you yet. Send it for review when it’s ready; we usually reply within two working days.", `<button class="btn sm" type="button" data-action="goto-focus" data-href="#workspace/profile" data-target="publish-box">Send for review</button>`]]),
    ...(waitingState(p) ? [[waitingState(p) === "list" ? "You’re on the waiting list" : "Your place opens soon", waitingState(p) === "list" ? "We open places for students in phases from January 2027, in the order students registered. We’ll tell you when yours opens. Meanwhile, keep your profile up to date." : "You can apply to needs from the date on your profile. Meanwhile, save the needs you like.", btn("See the needs", "#needs", "secondary sm")]] : []),
    ...(!p.experience_level ? [["Add your experience level", "Organisations can now find professionals and students by experience. It takes a few seconds.", btn("Add it", "#workspace/profile", "secondary sm")]] : priv?.career_stage ? [] : [["One quick question: your career stage", "Private: only Handova sees it. It helps us show who contributes, without names.", `<button class="btn secondary sm" type="button" data-action="career-stage">Answer</button>`]]),
  ];
  const acctHtml = acct.length ? `<section class="card jw-acct"><h3 class="jw-acct-h">Your profile</h3>${acct.map(([a, b, c]) => `<div class="jw-acct-row"><div class="stack" style="--gap:2px;min-width:0"><strong>${a}</strong><span class="small muted">${b}</span></div>${c}</div>`).join("")}</section>` : "";

  // Waiting on others: who, what, since when.
  const waits = [];
  const jwait = (o, title, sub, stepHtml, side) => `<div class="jw-wrow">${face(o)}<div class="stack" style="--gap:2px;min-width:0"><h3>${title}</h3>${sub}${stepHtml}</div><div class="jw-side">${side}</div></div>`;
  for (const x of active.filter((x) => x.talent_delivered_at || hoursReadyAt(x, hours))) {
    const since = x.talent_delivered_at || x.created_at;
    waits.push([since, jwait(x.organisation, tf("{org} to finish and endorse your work", { org: orgOf(x) }), `${needLine(x.scope?.need_title)}<p class="jw-since"><span class="jw-clock">${icon("clock", 14)} ${x.talent_delivered_at ? tf("Since {date}", { date: date(x.talent_delivered_at, { day: "numeric", month: "short" }) }) : "All agreed hours are approved"}</span>${x.talent_delivered_at ? `<span>You said you delivered everything</span>` : ""}<span>They’re reminded after 7 and 14 days</span></p>`, steps(4, "w"), msgLink(x.need_id))]);
  }
  for (const x of engagements.filter((x) => x.status === "awaiting_signatures" && x.talent_signed_at)) {
    waits.push([x.talent_signed_at, jwait(x.organisation, tf("{org} to sign the agreement", { org: orgOf(x) }), `${needLine(x.scope?.need_title, tf("{n} hours", { n: String(x.scope?.hours || "") }))}<p class="jw-since"><span class="jw-clock">${icon("clock", 14)} ${tf("Since {date}", { date: date(x.talent_signed_at, { day: "numeric", month: "short" }) })}</span><span>${tf("You signed on {date}", { date: date(x.talent_signed_at, { day: "numeric", month: "short" }) })}</span></p>`, steps(2, "w"), msgLink(x.need_id))]);
  }
  for (const a of apps.filter((a) => a.status === "pending")) {
    waits.push([a.created_at, jwait(a.need?.organisation, tf("{org} to choose someone", { org: orgOf(a) }), `${needLine(a.need?.title)}<p class="jw-since"><span class="jw-clock">${icon("clock", 14)} ${tf("You applied {date}", { date: date(a.created_at, { day: "numeric", month: "short" }) })}</span></p>`, steps(0, "w"), `${msgLink(a.need_id)}<button class="link-btn quiet" type="button" data-action="withdraw" data-id="${a.id}">Withdraw</button>`)]);
  }
  // Calls I proposed that the organisation hasn't answered yet.
  for (const r of calls.filter((r) => r.status === "proposed" && !waitingForMe(r))) {
    const x = engagements.find((y) => y.id === r.engagement_id);
    waits.push([r.starts_at, jwait(x?.organisation, tf("{org} to confirm your proposed call", { org: r.other_name }), `${needLine(r.need_title)}<p class="jw-since"><span class="jw-clock">${icon("calendar", 14)} ${tf("{when}, your time", { when: whenText(r) })}</span></p>`, "", `${joinLink(r)}<a class="link-btn" href="#conversation/${r.conversation_id}">Open the conversation</a>`)]);
  }
  waits.sort((a, b) => (a[0] < b[0] ? 1 : -1));

  // Finished: the record, and the impact CV choice. Closed applications fold away underneath.
  const finRows = completed.map((x) => {
    const corr = x.correction_requested_at;
    const corrLine = corr ? (x.endorsement_edited_at ? `<p class="small" style="color:var(--teal);font-weight:600">${tf("Corrected by the organisation on {date}.", { date: date(x.endorsement_edited_at) })}</p>` : `<p class="small muted">${tf("You asked for a correction on {date}. The organisation can edit it within 14 days.", { date: date(corr) })}</p>`) : "";
    // Folded to its title (14 Dec 2026); "Read it" from Your turn opens it.
    return `<details class="jw-fin" id="done-${x.id}" tabindex="-1"><summary class="jw-fin-sum"><span class="stack" style="--gap:2px;min-width:0"><span class="jw-fin-title" data-no-i18n>${e(x.scope?.need_title || "")}</span><span class="small muted">${parts([e(orgOf(x)), tf("finished {date}", { date: date(x.completed_at) }), engHours(x) ? tf("{n} hours", { n: String(engHours(x)) }) : ""])}</span></span>${pill(x.public ? "On my impact CV" : "Not on my impact CV", x.public ? "" : "grey")}<span class="jw-chev" aria-hidden="true">${icon("plus", 18)}</span></summary>
      <div class="jw-fin-body"><label class="jw-switch"><input type="checkbox" data-action="toggle-public" data-id="${x.id}" ${x.public ? "checked" : ""}><span class="jw-sw" aria-hidden="true"></span><span>Show on my impact CV</span></label>
      ${x.endorsement ? `<blockquote class="jw-quote" data-no-i18n>“${e(x.endorsement)}”</blockquote><p class="small muted">— ${e([x.show_endorser_name ? x.endorser_name : "", x.endorsed_by_role, orgOf(x)].filter(Boolean).join(", "))}</p>` : `<p class="small muted">No written endorsement.</p>`}
      ${(x.confirmed_skills || []).length ? `<div class="row" style="--gap:6px;margin-top:6px"><span class="small muted">Skills confirmed:</span>${tags(x.confirmed_skills)}</div>` : ""}
      ${x.note_to_professional ? `<p class="jw-note"><strong>A note just for you:</strong> <span data-no-i18n>${e(x.note_to_professional)}</span></p>` : ""}
      ${corrLine}<div class="row" style="--gap:8px 18px;margin-top:8px">${!corr ? `<button class="link-btn" type="button" data-action="endorse-correction" data-id="${x.id}">Ask for a correction</button>` : ""}<button class="link-btn quiet" type="button" data-action="report" data-type="contribution" data-id="${x.id}">Report a concern</button></div></div></details>`;
  });
  const APP = { declined: "Not selected", withdrawn: "Withdrawn" };
  const closedApps = apps.filter((a) => APP[a.status] && !engagements.some((x) => x.need_id === a.need_id));
  const ended = engagements.filter((x) => x.status === "ended");
  const closedRows = [
    ...closedApps.map((a) => `<li><a href="#need/${a.need_id}" data-no-i18n>${e(a.need?.title || "")}</a><span class="small muted">${parts([e(orgOf(a)), APP[a.status]])}</span></li>`),
    ...ended.map((x) => `<li><a href="#agreement/${x.id}" data-no-i18n>${e(x.scope?.need_title || "")}</a><span class="small muted">${parts([e(orgOf(x)), "Ended early"])}</span></li>`),
  ];
  const closedSummary = [closedApps.filter((a) => a.status === "declined").length ? tf("{n} not selected", { n: String(closedApps.filter((a) => a.status === "declined").length) }) : "", closedApps.filter((a) => a.status === "withdrawn").length ? tf("{n} withdrawn", { n: String(closedApps.filter((a) => a.status === "withdrawn").length) }) : "", ended.length ? tf("{n} ended early", { n: String(ended.length) }) : ""].filter(Boolean).join(", ");

  const mh = monthHours(p, completed.map((x) => ({ at: x.completed_at, hours: engHours(x) })));
  const monthTotal = mh.base + mh.extra;
  const first = e(p.name.split(" ")[0]);
  const shown = completed.filter((x) => x.public).length;
  const savedNeeds = saved.filter((s) => s.need).map((s) => s.need);
  const profileState = p.published && p.review_status === "approved" ? "Profile approved and public" : p.review_status === "pending" && p.published ? "Profile waiting for review" : "Profile private";

  const html = `<div class="stack" style="--gap:22px">
    <div class="row between ws-head" style="align-items:flex-end"><div class="stack" style="--gap:12px">${eyebrow("Your workspace")}<h1 class="ws-title">Hello, ${first}.</h1></div>${btn(`Find a need ${icon("arrow", 16)}`, "#needs", "sm")}</div>
    <div class="jw-chips">${turn.length ? `<a class="jw-chip turn" href="#jw-turn"><span class="n">${turn.length}</span> <span>your turn</span></a>` : ""}${waits.length ? `<a class="jw-chip wait" href="#jw-wait"><span class="n">${waits.length}</span> <span>waiting on others</span></a>` : ""}${monthTotal ? `<span class="jw-chip"><span class="n">${mh.used}</span> <span>${tf("of {n} hours given this month", { n: String(monthTotal) })}</span></span>` : ""}</div>
    ${apps.length || engagements.length ? "" : guideNudge("professionals", "#workspace/guide")}
    ${suspendedBanner()}
    ${p.id_status === "approved" ? "" : identityCard(p)}
    ${reviewBanner(p)}
    <div class="pro-grid jw-grid">
      <div class="stack" style="--gap:34px;min-width:0">
        <section id="jw-turn" tabindex="-1" class="stack" style="--gap:12px"><div class="jw-sec-h"><h2>Your turn ${turn.length ? `<span class="jw-count">${turn.length}</span>` : ""}</h2></div><p class="jw-sec-sub">${turn.length ? "Only you can move these forward. Most urgent first." : ""}</p>
          ${turn.join("") || `<div class="card quiet-empty"><p><strong>Nothing needs you right now.</strong> When an organisation invites you, or you have an agreement to sign or time to log, it appears here.</p>${btn("Browse open needs", "#needs", "secondary sm")}</div>`}
          ${acctHtml}</section>
        ${waits.length ? `<section id="jw-wait" tabindex="-1" class="stack" style="--gap:12px"><div class="jw-sec-h wait"><h2>Waiting on others <span class="jw-count">${waits.length}</span></h2></div><p class="jw-sec-sub">Nothing to do here. We remind them for you, and you can message them.</p><div class="card jw-waits">${waits.map((w) => w[1]).join("")}</div></section>` : ""}
        ${finRows.length || closedRows.length ? `<section class="stack" style="--gap:12px"><div class="jw-sec-h hist"><h2>Finished ${finRows.length ? `<span class="jw-count">${finRows.length}</span>` : ""}</h2>${finRows.length ? `<a href="#profile/${uid}">See your impact CV</a>` : ""}</div><p class="jw-sec-sub">${finRows.length ? "Your record. You choose which contributions appear on your public impact CV." : ""}</p><div class="card jw-fins">${finRows.join("")}${closedRows.length ? `<details class="jw-closed"><summary><strong>Closed</strong> <span class="muted">· ${closedSummary}</span></summary><ul>${closedRows.join("")}</ul></details>` : ""}</div></section>` : ""}
      </div>
      <aside class="stack" style="--gap:16px">
        ${upcomingBox(calls)}
        <section class="card jw-box"><h2>This month’s hours</h2><p class="jw-big"><span class="serif">${mh.used}</span> <span class="muted">${tf("of {n} hours given", { n: String(monthTotal) })}</span></p><span class="jw-meter"><i style="width:${monthTotal ? Math.min(100, Math.round((mh.used / monthTotal) * 100)) : 0}%"></i></span><p class="jw-legend"><span>${tf("{n} handed over", { n: String(mh.used) })}</span><strong>${tf("{n} left to give", { n: String(mh.left) })}</strong></p>${mh.extra ? `<p class="small ih-extra">+${mh.extra} <span>extra hours added this month</span></p>` : ""}<p class="small muted">${tf("You give {n} hours each month.", { n: String(mh.base) })}</p><div class="jw-box-acts"><button class="btn secondary sm" type="button" data-action="extra-hours">Add extra hours</button><button class="link-btn small" type="button" data-action="hours-change">Change monthly hours</button></div></section>
        <section class="card jw-box"><h2>Your impact CV</h2><p class="jw-status"><span class="jw-dot${p.published && p.review_status === "approved" ? "" : " off"}"></span>${profileState}</p><dl class="jw-kv"><dt>${approvedHours}</dt><dd>hours reviewed by organisations</dd><dt>${completed.length}</dt><dd>${tf("contributions finished, {n} shown", { n: String(shown) })}</dd></dl><div class="jw-box-acts">${btn("View my impact CV", `#profile/${uid}`, "secondary sm")}<a class="link-btn small" href="#workspace/profile">Edit profile</a></div></section>
        ${savedNeeds.length ? `<section class="card jw-box"><h2>Saved needs</h2><ul class="jw-saved">${savedNeeds.slice(0, 5).map((n) => `<li><a href="#need/${n.id}" data-no-i18n>${e(n.title)}</a><span class="small muted"><span data-no-i18n>${e(n.organisation?.name || "")}</span> · ${tf("{n} hours", { n: String(n.hours) })}</span></li>`).join("")}</ul>${savedNeeds.length > 5 ? `<a class="small" href="#needs">See all needs</a>` : ""}</section>` : ""}
      </aside>
    </div>
  </div>`;
  return { ...wsShell("Your workspace", html, "#workspace", turn.length), after: () => autoSurvey(surveys, "professional") };
}

function reviewBanner(p) {
  // Suspended: no way back to publishing from here (A15); the suspension banner explains.
  if (state.suspension) return "";
  if (!p.published && needsResign()) return `<div class="banner">${icon("eye", 22, "#0f6f63")}<p style="flex:1">Your profile is <strong>private</strong>. Sign the new Handova agreement, then you can send your profile for review.</p>${btn("Read and sign", "#workspace/agreement", "sm")}</div>`;
  // Private profiles never reach Handova, so this says so plainly and sends it in one click (27 Oct 2026).
  if (!p.published) return `<div class="banner warn">${icon("eye", 22, "#7a4f0e")}<p style="flex:1"><strong>Your profile is private, so Handova hasn’t received it for review.</strong> <span>Organisations can’t see it or invite you, and you can’t apply to needs yet. Send it when it’s ready: we usually reply within two working days.</span></p><div class="row" style="--gap:8px"><button class="btn sm" type="button" data-action="publish-now">Send for review now</button>${btn("Check my profile first", "#workspace/profile", "secondary sm")}</div></div>`;
  if (p.review_status === "pending") return `<div class="banner warn">${icon("clock", 22, "#7a4f0e")}<p>Your profile is <strong>awaiting approval</strong>. We usually review within two working days and will notify you.</p></div>`;
  if (p.review_status === "changes_requested") return `<div class="banner alert">${icon("alert", 22)}<p style="flex:1">We asked for some changes to your profile. Check your notifications, update your profile and publish it again.</p>${btn("Edit profile", "#workspace/profile", "sm")}</div>`;
  if (p.review_status === "rejected") return `<div class="banner alert">${icon("alert", 22)}<p>Your profile was not approved. Write to us if you think this is a mistake.</p></div>`;
  return `<div class="banner">${icon("eye", 22, "#0f6f63")}<p style="flex:1">Your profile is <strong>approved and public</strong>. Anyone with the link can see it, and search engines may show it too.</p><a href="#profile/${p.user_id}" style="font-weight:700">View public profile</a></div>`;
}

function wsShell(title, main, active, badge = 0) {
  const items = [["youtube", "Guide", "#workspace/guide"], ["home", "Overview", "#workspace", badge || ""], ["user", `<span class="nav-long">Edit profile</span><span class="nav-short">Profile</span>`, "#workspace/profile"], ["shield", `<span class="nav-long">My impact CV</span><span class="nav-short">Impact CV</span>`, `#profile/${state.user.id}`], ["calendar", "Calendar", "#workspace/calendar"], ["doc", "Templates", "#workspace/templates"]];
  if (state.memberships.length) items.push(["grid", `<span class="nav-long">Organisation workspace</span><span class="nav-short">Organisation</span>`, "#org"]);
  // Handova admins who also have a profile reach Admin from here too, not only from the account menu.
  if (state.isAdmin) items.push(["flag", "Admin", "#admin"]);
  return { title, html: `<div class="workspace org-ws pro-ws" style="--tabs:${tabCols(items.length)}">${sideNav(items, active)}<div class="ws-main">${main}</div></div>` };
}

// ================= Organisation workspace =================
// Menu: To do (everything waiting for you) · Needs (every need, by stage) · Find talent · Organisation profile.
// Each need has its own page holding its applicants, invitations, the person doing the work and the endorsement.
const STAGES = [
  ["draft", "Drafts"],
  ["pending", "Waiting for Handova’s review"],
  ["open", "Open for applications"],
  ["progress", "In progress"],
  ["past", "Finished or closed"],
];
const STAGE_PILL = { draft: ["Draft", "grey"], changes: ["Changes requested", "clay"], pending: ["Waiting for review", "ochre"], open: ["Open", ""], progress: ["In progress", ""], done: ["Finished", ""], closed: ["Closed", "grey"], declined: ["Not accepted", "grey"] };
const ORG_STATUS = { pending: ["Under review by Handova", "ochre"], changes_requested: ["Changes requested", "clay"], rejected: ["Not approved", "grey"], suspended: ["Suspended", "grey"] };

function needStage(n, engs) {
  if (n.status === "draft" || n.status === "pending" || n.status === "open") return n.status;
  const mine = engs.filter((x) => x.need_id === n.id);
  if (mine.some((x) => x.status === "active" || x.status === "awaiting_signatures")) return "progress";
  return mine.some((x) => x.status === "completed") ? "done" : "closed";
}
// A need uses one of the 3 places while it waits for review, is open, or someone is working on it.
const placesInUse = (needs, engs) => needs.filter((n) => n.status === "pending" || n.status === "open" || needStage(n, engs) === "progress").length;
const stagePill = (n, st) => { const [t, tone] = STAGE_PILL[st === "draft" && n.declined_at ? "declined" : st === "draft" && n.review_note ? "changes" : st]; return pill(t, tone); };
// Separate text pieces so each one can be translated on its own.
const parts = (list) => list.filter(Boolean).map((x) => `<span>${x}</span>`).join(" · ");
const quoted = (s) => `“${e(s)}”`;
const addDays = (d, k) => { const x = new Date(d); x.setDate(x.getDate() + k); return x.toISOString().slice(0, 10); };
const personName = (x) => e(x?.person?.name || x?.scope?.talent || "the professional");
// When the work counts as delivered: all agreed hours approved with none waiting, or the professional said so.
function hoursReadyAt(x, hours) {
  const mine = hours.filter((h) => h.engagement_id === x.id);
  if (mine.some((h) => h.status === "pending")) return null;
  const ok = mine.filter((h) => h.status === "approved"), total = Number(x.scope?.hours) || 0;
  if (!total || ok.reduce((t, h) => t + Number(h.hours || 0), 0) < total) return null;
  return ok.map((h) => h.reviewed_at || h.created_at).sort().pop() || null;
}
function dueSince(x, hours) {
  if (x.status !== "active") return null;
  const a = x.talent_delivered_at || null, b = hoursReadyAt(x, hours);
  return a && b ? (a < b ? a : b) : a || b;
}
const daysSince = (d) => Math.floor((Date.now() - Date.parse(d)) / 864e5);
const overdueEng = (engs, hours) => engs.find((x) => { const d = dueSince(x, hours); return d && daysSince(d) > 14; });
const approvedHours = (hours, engId) => hours.filter((h) => h.engagement_id === engId && h.status === "approved").reduce((s, h) => s + Number(h.hours || 0), 0);

// The status of one contribution, in words, from the organisation's side.
function engState(x, hours, n) {
  if (x.status === "awaiting_signatures") return x.org_signed_at ? `Waiting for ${personName(x)} to sign` : "Your signature is needed";
  if (x.status === "active") return `Working · ${approvedHours(hours, x.id)} of ${n?.hours || x.scope?.hours || "?"} hours approved`;
  if (x.status === "completed") return `Finished ${date(x.completed_at)}`;
  return "Ended early";
}

async function loadOrg(o) {
  const needs = await result(db.from("needs").select("*").eq("organisation_id", o.id).order("created_at", { ascending: false }));
  const ids = needs.map((n) => n.id);
  const [apps, invites, engs] = ids.length ? await Promise.all([
    result(db.from("applications").select("*, person:profiles(user_id,name,headline,country,languages)").in("need_id", ids).order("created_at", { ascending: true })),
    result(db.from("invitations").select("*, person:profiles(user_id,name)").in("need_id", ids).order("created_at", { ascending: false })),
    result(db.from("engagements").select("*, person:profiles(user_id,name)").eq("organisation_id", o.id).order("created_at", { ascending: false })),
  ]) : [[], [], []];
  const engIds = engs.map((x) => x.id);
  const hours = engIds.length ? await result(db.from("hours").select("*").in("engagement_id", engIds).order("work_date")) : [];
  const [surveyRows, calls] = await Promise.all([result(db.rpc("survey_pending")).catch(() => []), upcomingCalls()]);
  const surveys = (surveyRows || []).filter((x) => x.kind === "organisation");
  // Calls (14 Dec 2026): only this organisation's.
  return { needs, apps, invites, engs, hours, surveys, calls: calls.filter((r) => r.my_side === "organisation" && needs.some((n) => n.id === r.need_id)) };
}

const hoursRow = (h, x, n) => `<div class="todo-row"><div class="stack" style="--gap:4px;min-width:0"><strong>${personName(x)} logged ${Number(h.hours)} ${Number(h.hours) === 1 ? "hour" : "hours"} on ${quoted(n?.title || x?.scope?.need_title || "")}</strong><span class="small muted">${parts([date(h.work_date), `please review by ${date(addDays(h.created_at, 14))}`])}</span><p class="small" data-no-i18n>${e(h.description)}</p></div><div class="todo-actions"><button class="btn sm" type="button" data-action="hours-approve" data-id="${h.id}">Approve</button><button class="btn secondary sm" type="button" data-action="hours-changes" data-id="${h.id}">Ask for changes</button></div></div>`;
const todoRow = (text, sub, actions) => `<div class="todo-row"><div class="stack" style="--gap:4px;min-width:0"><strong>${text}</strong>${sub ? `<span class="small muted">${sub}</span>` : ""}</div><div class="todo-actions">${actions}</div></div>`;
const waitRow = (text) => `<li>${icon("clock", 18, "#5d6b66")}<span>${text}</span></li>`;

export async function org(sub, id) {
  if (!state.user) return { redirect: "#signin?next=%23org" };
  if (!state.memberships.length) return { redirect: "#onboarding" };
  const m = state.memberships.find((x) => x.organisation_id === sessionStorage.getItem("ia-org")) || state.memberships[0];
  const o = m.organisation;
  const approved = o.status === "approved";
  const [data] = await Promise.all([sub === "details" || sub === "need" || sub === "endorse" ? null : loadOrg(o), loadPersonState().catch(() => {})]);
  const todoCount = data ? todoItems(o, data).length : 0;
  const items = [["youtube", "Guide", "#org/guide"], ["home", "To do", "#org", todoCount || ""], ["doc", "Needs", "#org/needs"], ["calendar", "Calendar", "#org/calendar"], ["people", `<span class="nav-long">Find talent</span><span class="nav-short">Talent</span>`, "#talent?from=org"], ["settings", `<span class="nav-long">Organisation profile</span><span class="nav-short">Profile</span>`, "#org/details"]];
  const active = sub === "guide" ? "#org/guide" : sub === "details" ? "#org/details" : sub === "calendar" ? "#org/calendar" : sub === "needs" || sub === "need" ? "#org/needs" : "#org";
  const head = (title, action = "") => `<div class="row between ws-head" style="align-items:flex-end"><div class="stack" style="--gap:18px"><div class="row" style="--gap:10px">${o.logo_url ? `<img class="ws-logo" src="${e(o.logo_url)}" width="40" height="40" alt="">` : ""}${eyebrow(e(o.name))}${ORG_STATUS[o.status] ? pill(...ORG_STATUS[o.status]) : ""}</div><h1 class="ws-title">${title}</h1></div>${action}</div>`;
  const switcher = state.memberships.length > 1 ? `<label class="field" style="max-width:360px">Organisation<select data-action="switch-org">${state.memberships.map((x) => `<option value="${x.organisation_id}" ${x.organisation_id === o.id ? "selected" : ""}>${e(x.organisation.name)}</option>`).join("")}</select></label>` : "";
  const shell = (main) => ({ title: `${o.name} · workspace`, html: `<div class="workspace org-ws" style="--tabs:${tabCols(items.length)}">${sideNav(items, active)}<div class="ws-main">${main}</div></div>` });
  const late = data ? overdueEng(data.engs, data.hours) : null;
  const paused = late ? `<div class="banner alert">${icon("alert", 22)}<p><strong>New needs are paused.</strong> <span>${personName(late)}’s work on ${quoted(late.scope?.need_title || "")} has been waiting for your endorsement for ${daysSince(dueSince(late, data.hours))} days.</span> <span>Finish and endorse it, and you can send new needs for review again.</span> <a href="#org/needs/${late.need_id}" style="font-weight:700">Open the need</a></p></div>` : "";
  // Changes to an approved organisation's public details wait for Handova (B5).
  const held = o.status === "approved" ? await result(db.from("organisation_changes").select("changes").eq("organisation_id", o.id).maybeSingle()).catch(() => null) : null;
  const heldNote = held?.changes && Object.keys(held.changes).length ? `<div class="banner warn">${icon("clock", 22, "#7a4f0e")}<p><strong>Your latest changes are waiting for Handova’s review.</strong> Your current details stay public until then. We usually reply within two working days.</p></div>` : "";
  // Changes Handova suggested to the organisation's profile: shown with the current text, accepted or declined here.
  const sug = await result(db.from("organisation_suggestions").select("changes,note,created_at").eq("organisation_id", o.id).maybeSingle()).catch(() => null);
  const sugNote = sug?.changes && Object.keys(sug.changes).length ? suggestionBanner(o, sug) : "";
  const blocked = o.status === "suspended" || o.status === "rejected";
  // A new organisation agreement version must be signed before new needs go for review.
  const resign = !blocked && await result(db.rpc("org_agreement_current", { p_org: o.id })).then((v) => v === false).catch(() => false);
  if (sub === "agreement") await loadAgreementCopy();
  if (sub === "agreement") return shell(`<div class="stack" style="--gap:20px">${back("Back to To do", "#org")}${head("Organisation agreement")}${resign ? orgResignForm(o) : `<p class="muted">Your organisation has signed the current Handova organisation agreement. <a href="#agreements/organisation">Read it</a>.</p>`}</div>`);
  const resignNote = resign ? `<div class="banner warn">${icon("doc", 22, "#7a4f0e")}<p><strong>We updated the Handova organisation agreement.</strong> Please read and sign the new version before you send new needs for review. <a href="#org/agreement">Read and sign</a></p></div>` : "";
  const banner = suspendedBanner() + orgBanner(o) + sugNote + resignNote + heldNote + paused;
  const postBtn = blocked ? "" : btn(`${icon("plus", 16)} Post a need`, "#org/need", "sm");

  // Calendar (14 Dec 2026): this organisation's calls, and the member's calendar subscription link.
  if (sub === "calendar") {
    const { calendarPage } = await import("./calendar.js");
    const c = await calendarPage({ organisationId: o.id });
    return { ...shell(`${switcher}${c.html}`), after: c.after };
  }
  if (sub === "details") return shell(`<div class="stack" style="--gap:20px">${head("Organisation profile")}<p class="lead">How professionals see your organisation, on your public page and on every need you post.${approved ? ` <a href="#organisations/${e(o.id)}" style="font-weight:700">View your public page</a>` : ""}</p>${banner}${orgForm(o)}${await teamCard(o, m)}</div>`);
  // Finish and endorse, as a full page (D3).
  if (sub === "endorse") return { ...shell(await endorsePage(o, id)), after: wireEndorseForm };

  if (sub === "need" && blocked) return shell(`<div class="stack" style="--gap:20px">${back("All needs", "#org/needs")}${head("Post a need")}${banner}</div>`);
  if (sub === "need") {
    const n = id ? await result(db.from("needs").select("*").eq("id", id).maybeSingle()) : null;
    // A need Handova has approved can't be edited: what people applied to must stay the same.
    if (n && (n.status === "open" || n.status === "closed")) return { redirect: `#org/needs/${n.id}` };
    // A need Handova declined can't be edited or sent again: its page shows why.
    if (n && n.declined_at) return { redirect: `#org/needs/${n.id}` };
    if (n) { const sn = await result(db.from("need_safety_notes").select("personal_data_note,leak_risk_note").eq("need_id", n.id).maybeSingle()).catch(() => null); n.safeguarding = { ...(n.safeguarding || {}), ...(sn || {}) }; }
    const note = n?.review_note && n.status === "draft" ? `<div class="banner alert">${icon("alert", 22)}<p><strong>Handova asked for changes:</strong> <span data-no-i18n>${quoted(n.review_note)}</span> Update the need and send it again.</p></div>` : "";
    const info = n && (n.status === "open" || n.status === "closed") ? "" : `<div class="banner">${icon("check", 22, "#0f6f63")}<p>${approved ? "Handova checks every need before it goes live. We usually reply within two working days." : "You can write your need and send it for review now. It goes live once Handova has approved your organisation and the need."}</p></div>`;
    return shell(`<div class="stack" style="--gap:20px">${back(n ? "Back to the need" : "All needs", n ? `#org/needs/${n.id}` : "#org/needs")}${head(n ? "Edit need" : "Post a need")}${note}${info}${needForm(n, o, approved, await talentLanguages(), data ? placesInUse(data.needs, data.engs) >= 3 : false)}</div>`);
  }

  if (sub === "guide") return shell(guidePage("organisations"));
  if (sub === "needs" && id) return shell(await needPage(o, approved, data, id, head));

  if (sub === "needs") {
    const { needs, apps, engs, hours } = data;
    const openCount = needs.filter((n) => n.status === "open").length;
    const progressCount = needs.filter((n) => needStage(n, engs) === "progress").length;
    const inUse = placesInUse(needs, engs);
    const groups = STAGES.map(([key, label]) => {
      const list = needs.filter((n) => { const st = needStage(n, engs); return key === "past" ? st === "done" || st === "closed" : st === key; });
      if (!list.length) return "";
      const rows = list.map((n) => { const st = needStage(n, engs); return needRow(n, st, apps, engs, hours, approved); }).join("");
      return key === "past" ? `<details class="need-group"><summary><h2>${label}</h2><span class="muted">(${list.length})</span></summary>${rows}</details>` : `<section class="need-group"><h2>${label}</h2>${rows}</section>`;
    }).join("");
    const count = (st) => needs.filter((n) => n.status === st).length;
    const tile = (num, label) => `<div class="stat"><strong>${num}</strong><span>${label}</span></div>`;
    const stats = `<div class="need-stats">${approved ? tile(`${Math.max(0, 3 - inUse)} of 3`, "places available") : tile(`${inUse} of 3`, "places in use")}${tile(count("draft"), "drafts")}${tile(count("pending"), "waiting for Handova’s review")}${tile(openCount, "open for applications")}${tile(progressCount, "in progress")}</div>`;
    const line = blocked ? "Your organisation can’t post needs at the moment." : approved ? "Up to 3 needs can be waiting for review, open or in progress at a time. When one is finished or closed, its place becomes available again. Drafts don’t use a place." : "Your needs can go live once Handova has approved your organisation. You can write them and send them for review now.";
    return shell(`<div class="stack" style="--gap:22px">${head("Needs", postBtn)}${switcher}${suspendedBanner()}${blocked ? orgBanner(o) : ""}${paused}${stats}<p class="muted">${line}</p>${needs.length ? groups : `<section class="card">${empty("Post your first need", "A need is one piece of work, up to 16 hours, that a volunteer professional can help with. Describe one clear output and the skills involved.", btn("Post a need", "#org/need", "sm"))}</section>`}</div>`);
  }

  // To do
  const todo = todoItems(o, data);
  const waiting = waitingItems(o, data, approved);
  const none = !data.needs.length
    ? empty("Start by posting a need", "One piece of work, up to 16 hours: describe one clear output and the skills involved.", btn("Post a need", "#org/need", "sm"))
    : empty("Nothing needs you right now", "When someone applies, logs hours or needs your signature, it appears here and we notify you.", btn("See your needs", "#org/needs", "secondary sm"));
  return { ...shell(`<div class="stack" style="--gap:22px">${head("To do", postBtn)}${switcher}${banner}
    ${data.needs.length ? "" : guideNudge("organisations", "#org/guide")}
    ${surveyAsk(data.surveys || [], "organisation")}
    <section class="card stack" style="--gap:6px"><h2 class="card-title">Waiting for you</h2>${todo.length ? `<div>${todo.map((t) => t.html).join("")}</div>` : none}</section>
    ${upcomingBox(data.calls || [], { limit: 8 })}
    ${waiting.length ? `<section class="card stack" style="--gap:10px"><h2 class="card-title">Waiting for others</h2><p class="small muted">For your information. No action needed.</p><ul class="wait-list">${waiting.join("")}</ul></section>` : ""}
  </div>`), after: () => autoSurvey(data.surveys || [], "organisation") };
}

// Everything the organisation needs to act on, most urgent first.
function todoItems(o, { needs, apps, engs, hours, surveys = [], calls = [] }) {
  const need = (nid) => needs.find((n) => n.id === nid);
  const out = [];
  // A call the professional proposed, waiting for the organisation's answer.
  for (const r of calls.filter(waitingForMe)) out.push({ html: todoRow(tf("Confirm the call with {name}", { name: e(r.other_name) }), `${quoted(r.need_title)} · <span>${e(tf("{when}, your time", { when: whenText(r) }))}</span>`, `${confirmActions(r)}${joinLink(r)}`) });
  for (const x of engs.filter((y) => dueSince(y, hours))) {
    const since = dueSince(x, hours), waitingH = hours.some((h) => h.engagement_id === x.id && h.status === "pending");
    out.push({ html: todoRow(`Finish and endorse ${personName(x)}’s work`, `${quoted(x.scope?.need_title || need(x.need_id)?.title || "")} · <span>${x.talent_delivered_at ? `${personName(x)} says everything is delivered` : "All agreed hours are approved"}</span>${daysSince(since) > 14 ? ` · <span style="color:var(--clay-ink);font-weight:600">New needs are paused until you do this</span>` : ""}`, waitingH ? btn("Review hours first", `#org/needs/${x.need_id}`, "secondary sm") : `<button class="btn sm" type="button" data-action="complete" data-id="${x.id}">Finish and endorse</button>`) });
  }
  for (const x of engs.filter((y) => y.status === "active" && !y.first_call_at && !dueSince(y, hours) && !calls.some((r) => r.engagement_id === y.id))) out.push({ html: todoRow(`Plan your first call with ${personName(x)}`, `${quoted(x.scope?.need_title || need(x.need_id)?.title || "")} · <span>a 30–45 minute call to agree dates and how you’ll review drafts</span>`, `${x.user_id ? `<button class="btn sm" type="button" data-action="plan-call-for" data-need="${x.need_id}" data-user="${x.user_id}">${icon("calendar", 16)}<span>Plan a call</span></button>` : ""}<button class="btn secondary sm" type="button" data-action="first-call" data-id="${x.id}">Record what we agreed</button>`) });
  for (const x of engs.filter((y) => y.status === "awaiting_signatures" && !y.org_signed_at)) out.push({ html: todoRow(`Sign the agreement with ${personName(x)}`, quoted(x.scope?.need_title || need(x.need_id)?.title || ""), btn("Review and sign", `#agreement/${x.id}`, "sm")) });
  for (const n of needs.filter((y) => y.status === "draft" && y.review_note && !y.declined_at)) out.push({ html: todoRow(`Handova asked for changes to ${quoted(n.title)}`, `<span data-no-i18n>${e(n.review_note)}</span>`, btn("Update need", `#org/need/${n.id}`, "sm")) });
  for (const n of needs) {
    const waiting = apps.filter((a) => a.need_id === n.id && a.status === "pending");
    if (waiting.length) out.push({ html: todoRow(waiting.length === 1 ? `${e(waiting[0].person?.name || "Someone")} applied to ${quoted(n.title)}` : `${waiting.length} people applied to ${quoted(n.title)}`, "Review their messages, then accept or decline.", btn("See applicants", `#org/needs/${n.id}`, "sm")) });
  }
  for (const h of hours.filter((y) => y.status === "pending")) { const x = engs.find((y) => y.id === h.engagement_id); out.push({ html: hoursRow(h, x, need(x?.need_id)) }); }
  for (const x of engs.filter((y) => y.status === "completed" && y.correction_requested_at && !y.endorsement_edited_at && Date.now() - Date.parse(y.correction_requested_at) < 14 * 864e5)) out.push({ html: todoRow(`${personName(x)} asked for a correction to your endorsement`, `<span data-no-i18n>${e(x.correction_note || "")}</span>`, `<button class="btn sm" type="button" data-action="endorse-edit" data-id="${x.id}">Correct the endorsement</button>`) });
  for (const x of engs.filter((y) => y.status === "completed" && y.followup_due && y.followup_due <= today() && !y.followup_answered_at)) out.push({ html: todoRow(x.user_id ? `Six months on: are you still using what ${personName(x)} delivered?` : "Six months on: are you still using what was delivered?", quoted(x.scope?.need_title || ""), `<button class="btn sm" type="button" data-action="followup" data-id="${x.id}">Answer</button>`) });
  const full = placesInUse(needs, engs) >= 3, late = overdueEng(engs, hours);
  for (const n of needs.filter((y) => y.status === "draft" && !y.review_note)) out.push({ html: todoRow(`${quoted(n.title)} is still a draft`, late ? "New needs are paused until you finish and endorse the work that is waiting." : full ? "All 3 places are in use. You can send it when one becomes free." : "Send it to Handova for review when it is ready.", btn("Open draft", `#org/needs/${n.id}`, "secondary sm")) });
  for (const x of surveys) out.push({ html: todoRow(`Two minutes: how did working with ${e(x.other_name || "the professional")} go?`, `${quoted(x.need_title || "")} · <span>your answers are never shown to the professional</span>`, `<button class="btn sm" type="button" data-action="survey" data-id="${x.engagement_id}" data-kind="organisation" data-short="${x.short_form ? 1 : ""}">Answer</button>`) });
  if (!o.staff_size) out.push({ html: todoRow("Add your team size", "One question. It appears on your public page and helps us report, without names, which organisations Handova supports.", `<button class="btn secondary sm" type="button" data-action="staff-size" data-id="${o.id}">Answer</button>`) });
  return out;
}

// Things in motion that are not on the organisation: reassurance that nothing is stuck.
function waitingItems(o, { needs, apps, invites, engs, calls = [] }, approved) {
  const out = [];
  for (const r of calls.filter((r) => r.status === "proposed" && !waitingForMe(r))) out.push(waitRow(`${tf("Waiting for {name} to confirm the call on {when} (your time).", { name: e(r.other_name), when: e(whenText(r)) })} <a href="#conversation/${r.conversation_id}">${t("Open the conversation")}</a>`));
  for (const n of needs.filter((y) => y.status === "pending")) out.push(waitRow(`Handova is reviewing ${quoted(n.title)}. ${approved ? "We usually reply within two working days." : "It can go live once your organisation is approved."}`));
  for (const x of engs.filter((y) => y.status === "awaiting_signatures" && y.org_signed_at)) out.push(waitRow(`Waiting for ${personName(x)} to sign the agreement for ${quoted(x.scope?.need_title || "")}.`));
  for (const i of invites.filter((y) => y.status === "pending")) out.push(waitRow(`Invitation sent to ${e(i.person?.name || "a professional")} for ${quoted(needs.find((n) => n.id === i.need_id)?.title || "")}. No reply yet.`));
  for (const n of needs.filter((y) => y.status === "open" && !apps.some((a) => a.need_id === y.id && a.status === "pending"))) out.push(waitRow(`${quoted(n.title)} is open for applications. We’ll tell you when someone applies.`));
  return out;
}

function needRow(n, st, apps, engs, hours, approved) {
  const mine = engs.filter((x) => x.need_id === n.id);
  const working = mine.filter((x) => x.status === "active" || x.status === "awaiting_signatures");
  const newApps = apps.filter((a) => a.need_id === n.id && a.status === "pending").length;
  let line;
  if (st === "draft") line = n.declined_at ? "Handova couldn’t accept this need. Open it to see why." : n.review_note ? "Handova asked for changes. Open it to see the note." : parts(["Draft: only your organisation can see it", `last edited ${date(n.updated_at || n.created_at)}`]);
  else if (st === "pending") line = parts(["Sent for review", approved ? "Handova usually replies within two working days" : "it can go live once your organisation is approved"]);
  else if (st === "open") line = parts([newApps ? plural(newApps, "new application") : "No applications yet", n.deadline ? `apply by ${date(n.deadline)}` : "", working.length ? `${plural(working.length, "person", "people")} already working on it` : ""]);
  else if (st === "progress") line = working.map((x) => `${personName(x)}: <span>${engState(x, hours, n)}</span>`).join(" · ");
  else if (st === "done") line = `Finished with ${mine.filter((x) => x.status === "completed").map(personName).join(", ")}`;
  else line = mine.length ? parts(["Closed", "the contribution ended early"]) : "Closed without a match";
  return `<a class="need-row" href="#org/needs/${n.id}"><span class="stack" style="--gap:4px;min-width:0"><strong data-no-i18n>${e(n.title)}</strong><span class="small muted">${line}</span></span><span class="row" style="--gap:10px;flex-wrap:nowrap">${stagePill(n, st)}${icon("arrow", 18)}</span></a>`;
}

async function needPage(o, approved, { needs, apps, invites, engs, hours, calls = [] }, id, head) {
  const callsFor = (x) => calls.filter((r) => r.engagement_id === x.id);
  const n = needs.find((x) => x.id === id);
  if (!n) return `<div class="stack" style="--gap:20px">${back("All needs", "#org/needs")}${empty("This need isn’t here", "It may belong to another organisation, or it was removed.", btn("All needs", "#org/needs", "sm"))}</div>`;
  const st = needStage(n, engs);
  const mine = engs.filter((x) => x.need_id === n.id);
  const working = mine.filter((x) => x.status === "active" || x.status === "awaiting_signatures");
  const pendingApps = apps.filter((a) => a.need_id === n.id && a.status === "pending");
  const decided = apps.filter((a) => a.need_id === n.id && a.status !== "pending");
  const myInvites = invites.filter((i) => i.need_id === n.id);
  const first = (x) => e((x?.person?.name || x?.scope?.talent || "the professional").split(" ")[0]);
  const waitingHours = (x) => hours.filter((h) => h.engagement_id === x.id && h.status === "pending");
  const sumH = (list) => list.reduce((s, h) => s + Number(h.hours || 0), 0);
  const signedOn = (x) => (x.org_signed_at && x.talent_signed_at ? (x.org_signed_at > x.talent_signed_at ? x.org_signed_at : x.talent_signed_at) : null);
  const box = (kind, iconName, title, text, actions = "", extra = "") => `<section class="next-box ${kind}"><div class="next-head">${icon(iconName, 22)}<div class="stack" style="--gap:4px"><h2>${title}</h2>${text ? `<p>${text}</p>` : ""}</div></div>${extra}${actions ? `<div class="next-actions">${actions}</div>` : ""}</section>`;
  const planBtn = (x) => (x.status === "active" && x.user_id ? `<button class="btn secondary sm" type="button" data-action="plan-call-for" data-need="${x.need_id}" data-user="${x.user_id}">${icon("calendar", 16)}<span>Plan a call</span></button>` : "");
  const msgBtn = (x) => `${btn("Send a message", `#conversation-for/${x.need_id}/${x.user_id}`, "secondary sm")}${planBtn(x)}`;

  // ---- Pill and the line under the title ----
  const awaitingOnly = st === "progress" && !working.some((x) => x.status === "active");
  const pillHtml = awaitingOnly ? pill("Waiting for signatures", "ochre") : stagePill(n, st);
  let meta;
  if (st === "progress") meta = working.map((x) => parts([`With ${first(x)}`, `${x.scope?.hours || n.hours} hours agreed`, signedOn(x) ? `agreement signed ${date(signedOn(x))}` : "agreement not signed yet"])).join("<br>");
  else if (st === "done") meta = parts([`With ${mine.filter((x) => x.status === "completed").map(first).join(", ")}`, `finished ${date(mine.find((x) => x.status === "completed")?.completed_at)}`]);
  else meta = parts([`${n.hours} hours`, n.deadline ? `apply by ${date(n.deadline)}` : "no fixed deadline"]);

  // ---- Next step: the one thing to do now ----
  const appRow = (a) => `<div class="todo-row" style="align-items:flex-start"><div class="row" style="align-items:flex-start;flex-wrap:nowrap;min-width:0">${avatar(a.person?.name || "?", 44)}<div class="stack" style="--gap:4px;min-width:0"><a href="#profile/${a.user_id}" style="font-weight:700">${e(a.person?.name || "Professional")}</a><span class="small muted">${[e(a.person?.headline || ""), e(a.person?.country || ""), (a.person?.languages || []).length ? e(tf("Works in {langs}", { langs: a.person.languages.map((l) => t(l)).join(", ") })) : ""].filter(Boolean).join(" · ")}</span><p class="prose clamp-4" style="font-size:.97rem" data-no-i18n>${e(a.message)}</p>${a.conflict_note ? `<div class="small notice declared-link" role="note"><strong>Declared link:</strong><span data-no-i18n>${e(a.conflict_note)}</span><span>Agree with Handova how it is managed before you accept.</span></div>` : ""}</div></div><div class="todo-actions"><button class="btn sm" type="button" data-action="app-accept" data-id="${a.id}">Accept</button><button class="btn secondary sm" type="button" data-action="app-decline" data-id="${a.id}">Decline</button>${btn("Message", `#conversation-for/${a.need_id}/${a.user_id}`, "secondary sm")}</div></div>`;
  const boxes = [];
  if (st === "draft") {
    if (n.declined_at) boxes.push(box("alert", "alert", "Handova couldn’t accept this need", `<span data-no-i18n>${quoted(n.review_note || "")}</span> <span>It won’t be published and can’t be sent for review again. You can post a new need later.</span>`, btn("All needs", "#org/needs", "secondary sm")));
    else if (n.review_note) boxes.push(box("alert", "alert", "Handova asked for changes", `<span data-no-i18n>${quoted(n.review_note)}</span> <span>Update the need and send it again.</span>`, btn("Update need", `#org/need/${n.id}`, "sm")));
    else boxes.push(box("", "pen", "Next step: send it for review", "Only your organisation can see this need. When it is ready, send it to Handova for review.", (overdueEng(engs, hours) ? `<span class="small muted">New needs are paused until you finish and endorse the work that’s waiting.</span>` : placesInUse(needs, engs) >= 3 ? `<span class="small muted">All 3 places are in use. You can send this for review when another need is finished or closed.</span>` : `<button class="btn sm" type="button" data-action="need-submit" data-id="${n.id}">Send for review</button>`) + btn("Edit", `#org/need/${n.id}`, "secondary sm")));
  } else if (st === "pending") {
    boxes.push(box("wait", "clock", "Handova is checking this need", approved ? "We usually reply within two working days and will notify you." : "It can go live once your organisation is approved.", btn("Edit", `#org/need/${n.id}`, "secondary sm")));
  } else if (st === "open") {
    if (pendingApps.length) boxes.push(box("", "people", pendingApps.length === 1 ? "Next step: reply to 1 applicant" : `Next step: reply to ${pendingApps.length} applicants`, "Read their messages, then accept or decline. Everyone gets an answer.", "", `<div class="next-list">${pendingApps.map(appRow).join("")}</div>`));
    else boxes.push(box("wait", "clock", "Waiting for applications", "Professionals can apply now. You can also invite someone whose profile fits.", btn("Invite a professional", "#talent?from=org", "sm")));
  }
  if (st === "progress" || (st === "open" && working.length)) {
    for (const x of working) {
      const wh = waitingHours(x);
      if (x.status === "awaiting_signatures" && !x.org_signed_at) boxes.push(box("", "pen", "Next step: sign the agreement", `<span>Work and hours start when you and ${first(x)} have both signed.</span> <span>${x.talent_signed_at ? `${first(x)} has already signed.` : `${first(x)} hasn’t signed yet either.`}</span>`, btn("Review and sign", `#agreement/${x.id}`, "sm")));
      else if (x.status === "awaiting_signatures") boxes.push(box("wait", "clock", `Waiting for ${first(x)} to sign`, `You signed on ${date(x.org_signed_at)}. We’ll notify you when ${first(x)} signs. Nothing to do for now.`, msgBtn(x)));
      else if (wh.length) { const due = wh.map((h) => addDays(h.created_at, 14)).sort()[0]; boxes.push(box("", "clock", `Next step: review ${sumH(wh)} ${sumH(wh) === 1 ? "hour" : "hours"} from ${first(x)}`, `Please review by ${date(due)}.`, planBtn(x), `<div class="next-list">${wh.map((h) => hoursRow(h, x, n)).join("")}</div>`)); }
      else if (dueSince(x, hours)) { const since = dueSince(x, hours); boxes.push(box(daysSince(since) > 14 ? "alert" : "", "check", `Next step: finish and endorse ${first(x)}’s work`, `<span>${x.talent_delivered_at ? `${first(x)} told you on ${date(x.talent_delivered_at)} that everything is delivered. Check the work, then confirm what was handed over and write the endorsement.` : `All ${x.scope?.hours || n.hours} agreed hours are approved. Confirm what was handed over and write the endorsement.`}</span> <span>It’s what ${first(x)} keeps from this work.</span>${daysSince(since) > 14 ? ` <strong>New needs are paused until you do this.</strong>` : ""}`, `<button class="btn sm" type="button" data-action="complete" data-id="${x.id}">Finish and endorse</button>${msgBtn(x)}`)); }
      else if (!x.first_call_at && callsFor(x).length) {
        const cs = callsFor(x), forMe = cs.find(waitingForMe), booked = cs.find((r) => r.status === "confirmed"), mineP = cs.find((r) => r.status === "proposed" && !waitingForMe(r));
        if (forMe) boxes.push(box("", "calendar", tf("Next step: confirm the call {name} proposed", { name: first(x) }), "", `${confirmActions(forMe)}${joinLink(forMe)}`, slotHtml(forMe)));
        else if (booked) boxes.push(box("ok", "calendar", tf("First call booked: {when}, your time", { when: e(whenText(booked)) }), t("It counts as held once it ends. We’ll email you both 24 hours and 1 hour before."), `${joinLink(booked)}${msgBtn(x)}`, slotHtml(booked)));
        else if (mineP) boxes.push(box("wait", "clock", tf("Waiting for {name} to confirm the call", { name: first(x) }), tf("You proposed {when}, your time.", { when: e(whenText(mineP)) }), `${joinLink(mineP)}${msgBtn(x)}`));
      }
      else if (!x.first_call_at) boxes.push(box("", "chat", `Next step: meet ${first(x)}`, `<span>Arrange a short first call (30–45 minutes) to get to know each other and plan the work. We’ve put a suggested agenda in your Messages.</span> <span class="small muted">Already agreed everything in writing? You can record that instead.</span>`, `${x.user_id ? `<button class="btn sm" type="button" data-action="plan-call-for" data-need="${x.need_id}" data-user="${x.user_id}">${icon("calendar", 16)}<span>Plan a call</span></button>` : ""}<button class="btn secondary sm" type="button" data-action="first-call" data-id="${x.id}">Record what we agreed</button>`));
      else boxes.push(box("ok", "check", "Nothing to do right now", `${first(x)} logs time as they work. We’ll notify you when there are hours to review; please review them within 14 days.`, msgBtn(x)));
    }
  }
  if (st === "done") {
    for (const x of mine.filter((y) => y.status === "completed")) {
      if (x.correction_requested_at && !x.endorsement_edited_at && Date.now() - Date.parse(x.correction_requested_at) < 14 * 864e5) boxes.push(box("", "pen", `${first(x)} asked for a correction`, `<span data-no-i18n>${quoted(x.correction_note || "")}</span> <span>You can correct the endorsement once, within 14 days.</span>`, `<button class="btn sm" type="button" data-action="endorse-edit" data-id="${x.id}">Correct the endorsement</button>`));
      if (x.followup_due && x.followup_due <= today() && !x.followup_answered_at) boxes.push(box("", "check", `Six months on: are you still using what ${first(x)} delivered?`, `If you answer yes, “Still in use after 6 months” appears on ${first(x)}’s impact CV when they publish this contribution. A no is never shown publicly.`, `<button class="btn sm" type="button" data-action="followup" data-id="${x.id}">Answer</button>`));
      else boxes.push(box("ok", "check", `Finished on ${date(x.completed_at)}. Thank you.`, x.followup_answered_at ? `Six-month check answered: ${x.followup_in_use ? "still in use" : "no longer in use"}.` : x.followup_due ? `We’ll ask you on ${date(x.followup_due)} whether the work is still in use.` : ""));
    }
  }
  if (st === "closed") boxes.push(box("wait", "clock", mine.some((x) => x.status === "ended") ? `The contribution with ${first(mine.find((x) => x.status === "ended"))} ended early` : "Applications stopped. No one was matched.", "Its place is free again. You can post a new need whenever you are ready.", btn("Post a need", "#org/need", "secondary sm")));

  // ---- One card per person doing the work ----
  const step = (done, title, sub) => `<li class="${done ? "done" : ""}">${icon(done ? "check" : "clock", 18)}<span><strong>${title}</strong><span class="small muted">${sub}</span></span></li>`;
  const workCard = (x) => {
    const appr = approvedHours(hours, x.id), wh = sumH(waitingHours(x)), total = Number(x.scope?.hours || n.hours) || 1;
    const signed = !!(x.org_signed_at && x.talent_signed_at);
    const sigSub = signed ? date(signedOn(x)) : !x.org_signed_at ? "Waiting for your signature" : `Waiting for ${first(x)}’s signature`;
    const hoursSub = !signed ? "Starts when you have both signed" : `${appr} of ${total} hours approved${wh ? ` · ${wh} waiting for your review` : ""}`;
    const finishSub = x.status === "completed" ? `Finished ${date(x.completed_at)}` : x.status === "ended" ? "Ended early" : "When everything is delivered";
    const bar = signed ? `<div class="hours-bar" role="img" aria-label="${appr} of ${total} hours approved"><span style="width:${Math.min(100, Math.round((appr / total) * 100))}%"></span></div>` : "";
    const live = x.status === "active" || x.status === "awaiting_signatures";
    const finish = x.status === "active" && !dueSince(x, hours) ? `<div class="finish-block"><strong>Finished?</strong><p class="small">When ${first(x)} has delivered everything, confirm what was delivered and write a short endorsement. This closes the contribution and the conversation. ${first(x)} reads it first and decides whether to publish it.</p>${wh ? `<p class="small" style="font-weight:600">Review the ${wh} waiting ${wh === 1 ? "hour" : "hours"} first.</p>` : `<button class="btn sm" type="button" data-action="complete" data-id="${x.id}">Mark complete and endorse</button>`}</div>` : "";
    const endorsement = x.status === "completed" && x.endorsement ? `<blockquote class="small" data-no-i18n>“${e(x.endorsement.slice(0, 400))}${x.endorsement.length > 400 ? "…" : ""}”</blockquote>` : "";
    return `<section class="card work-card"><div class="row" style="--gap:12px;flex-wrap:nowrap">${avatar(x.person?.name || x.scope?.talent || "?", 48)}<div class="stack" style="--gap:2px;min-width:0"><span class="small muted">Your work with</span>${x.user_id ? `<a href="#profile/${x.user_id}" class="work-name">${personName(x)}</a>` : `<span class="work-name">${personName(x)}</span>`}</div></div>
      <ol class="work-steps">${step(signed, "Agreement signed", sigSub)}${step(!!x.first_call_at || x.status === "completed", "First call", x.first_call_at ? `${x.first_call_written ? "Agreed in writing" : "Held"} ${date(x.first_call_at)}` : callsFor(x).some((r) => r.status === "confirmed") ? tf("Booked: {when}, your time", { when: e(whenText(callsFor(x).find((r) => r.status === "confirmed"))) }) : callsFor(x).length ? t("Proposed, waiting for an answer") : signed ? "Not recorded yet" : "After you have both signed")}${step(x.status === "completed" || (signed && appr >= total), "Work and hours", hoursSub)}${step(x.status === "completed", "Finish and endorse", finishSub)}</ol>${bar}${endorsement}
      <div class="row" style="--gap:8px">${live ? btn("Messages", `#conversation-for/${x.need_id}/${x.user_id}`, "secondary sm") : ""}${btn("Agreement and time log", `#agreement/${x.id}`, "secondary sm")}</div>
      ${finish}
      ${live && hoursReadyAt(x, hours) && x.status === "active" ? `<p class="small muted work-foot">All agreed hours are approved, so this contribution can’t be ended early. Problem with what was delivered? Talk to ${first(x)} first, or <button class="link-btn" type="button" data-action="report" data-type="contribution" data-id="${x.id}">Report a concern</button> and Handova will help.</p>` : live ? `<p class="small muted work-foot">Problem with the work? Talk to ${first(x)} first. If it can’t go ahead: <button class="link-btn danger-link" type="button" data-action="end-engagement" data-id="${x.id}">End this contribution</button> · Something unsafe? <button class="link-btn" type="button" data-action="report" data-type="contribution" data-id="${x.id}">Report a concern</button></p>` : ""}
    </section>`;
  };
  const cards = (st === "progress" || st === "open" ? working : st === "done" ? mine.filter((x) => x.status === "completed") : []).map(workCard).join("");

  // ---- Folded background ----
  const APP_DONE = { accepted: ["Accepted", ""], declined: ["Not selected", "grey"], withdrawn: ["Withdrew", "grey"] };
  const INV = { pending: ["Awaiting reply", "ochre"], accepted: ["Accepted", ""], declined: ["Declined by the professional", "grey"] };
  const history = [...decided.map((a) => `<div class="list-row"><span><a href="#profile/${a.user_id}" style="font-weight:700">${e(a.person?.name || "Professional")}</a> <span class="small muted">· applied ${date(a.created_at)}</span></span>${pill(...(APP_DONE[a.status] || [a.status, "grey"]))}</div>`),
    ...myInvites.map((i) => `<div class="list-row"><span><strong>${e(i.person?.name || "Professional")}</strong> <span class="small muted">· invited ${date(i.created_at)}</span></span>${pill(...(INV[i.status] || [i.status, "grey"]))}</div>`)];
  const historyFold = history.length && st !== "draft" && st !== "pending" ? `<details class="card fold-card"><summary><h2 class="card-title">Applications and invitations (${history.length})</h2></summary><div style="margin-top:8px">${history.join("")}</div></details>` : "";
  const deliverables = (n.output || "").split(/\n|;/).map((s) => s.trim()).filter(Boolean);
  const publicLink = n.status === "open" || n.status === "closed" ? `<a href="#need/${n.id}" style="font-weight:700">See the public page</a>` : "";
  const about = `<details class="card fold-card" ${st === "draft" || st === "pending" ? "open" : ""}><summary><h2 class="card-title">About this need</h2></summary><div class="stack" style="--gap:14px;margin-top:12px"><div><strong>The challenge</strong><p class="prose" data-no-i18n>${e(n.description)}</p></div><div><strong>What should be delivered</strong><ul class="checks">${deliverables.map((d) => `<li>${icon("check", 20, "#0f6f63", 2.2)}<span data-no-i18n>${e(d)}</span></li>`).join("")}</ul></div>${(n.skills || []).length ? `<div class="row" style="--gap:6px"><strong>Skills</strong>${tags(n.skills)}</div>` : ""}<p><strong>Working languages:</strong> ${e((n.languages || []).join(", "))}</p>${publicLink}</div></details>`;
  const changeFold = st === "open" ? `<details class="card fold-card"><summary><h2 class="card-title">Change or stop this need</h2></summary><div class="stack" style="--gap:10px;margin-top:10px"><p class="small muted">A live need can’t be edited. To change it, stop applications and send a corrected copy for review.</p><div class="row" style="--gap:8px"><button class="btn secondary sm" type="button" data-action="need-revise" data-id="${n.id}">Change this need</button><button class="btn secondary sm" type="button" data-action="close-need" data-id="${n.id}">Stop applications</button></div></div></details>` : "";

  return `<div class="stack" style="--gap:22px">${back("All needs", "#org/needs")}
    <div class="stack" style="--gap:14px"><div class="row" style="--gap:10px">${eyebrow(e(o.name))}${pillHtml}</div><h1 class="ws-title" data-no-i18n>${e(n.title)}</h1><p class="muted">${meta}</p></div>
    ${n.status === "open" ? deadlineBox(n) : ""}
    ${[...boxes.filter((b) => !/next-box (wait|ok)\b/.test(b)), ...boxes.filter((b) => /next-box (wait|ok)\b/.test(b))].join("")}
    ${cards}
    ${about}${changeFold}${historyFold}
  </div>`;
}

function orgBanner(o) {
  if (o.status === "approved") return "";
  if (o.status === "pending") return `<div class="banner warn">${icon("clock", 22, "#7a4f0e")}<p><strong>Your organisation is awaiting review.</strong> We usually respond within two working days. You can write your needs now and send them for review; they go live once your organisation is approved.</p></div>`;
  if (o.status === "changes_requested") return `<div class="banner alert">${icon("alert", 22)}<p style="flex:1"><strong>We need a few more details.</strong> Our note is in your notifications. Update your organisation profile and save: it comes straight back to us for review.</p>${btn("Update details", "#org/details", "sm")}</div>`;
  return `<div class="banner alert">${icon("alert", 22)}<p>${o.status === "suspended" ? "This organisation is suspended, so it can’t post needs." : "This organisation was not approved, so it can’t post needs."} If you think this is a mistake, write to hello@handova.org.</p></div>`;
}

// ---- Team (O2): up to 3 people manage an organisation. The owner adds colleagues by email and can hand over ownership. ----
const TEAM_MAX = 3;
async function teamCard(o, m) {
  const [members, invites] = await Promise.all([
    result(db.from("organisation_members").select("user_id,full_name,role,created_at").eq("organisation_id", o.id).order("created_at")).catch(() => []),
    result(db.from("org_member_invites").select("id,email,created_at,status").eq("organisation_id", o.id).eq("status", "pending").order("created_at")).catch(() => []),
  ]);
  const me = state.user.id, hasOwner = members.some((x) => x.role === "owner");
  // If nobody is the owner (for example the owner deleted their account), any member can manage the team.
  const isOwner = m.role === "owner" || !hasOwner;
  const blocked = ["suspended", "rejected"].includes(o.status) || !!state.suspension;
  const used = members.length + invites.length;
  const act = (op, label, data, cls = "btn secondary sm") => `<button class="${cls}" type="button" data-action="team" data-op="${op}" data-org="${e(o.id)}" ${Object.entries(data).map(([k, v]) => `data-${k}="${e(v)}"`).join(" ")}>${label}${data.name && op !== "leave" ? ` <span class="visually-hidden" data-no-i18n>${e(data.name)}</span>` : ""}</button>`;
  const rows = members.map((x) => `<div class="list-row team-row"><span class="stack" style="--gap:2px;min-width:0"><strong data-no-i18n>${e(x.full_name || "Team member")}</strong><span class="small muted"><span>${x.role === "owner" ? "Owner" : "Team member"}</span>${x.user_id === me ? " · <span>you</span>" : ""}</span></span><span class="row" style="--gap:8px">${!blocked && isOwner && x.user_id !== me ? act("transfer", "Make owner", { user: x.user_id, name: x.full_name || "" }) + act("remove", "Remove", { user: x.user_id, name: x.full_name || "" }, "link-btn danger-link") : ""}${!blocked && x.user_id === me && x.role !== "owner" && members.length > 1 ? act("leave", "Leave this organisation", { user: me, name: x.full_name || "" }, "link-btn") : ""}</span></div>`);
  const invRows = invites.map((i) => `<div class="list-row team-row"><span class="stack" style="--gap:2px;min-width:0"><strong data-no-i18n>${e(i.email)}</strong><span class="small muted">${tf("Invited on {date}. They join only once they accept.", { date: date(i.created_at) })}</span></span><span class="row">${!blocked && isOwner ? act("cancel", "Cancel invitation", { id: i.id, name: i.email }, "link-btn") : ""}</span></div>`);
  const joinLink = `${location.origin}${location.pathname}#join?team=1`;
  const form = blocked || !isOwner ? "" : o.status !== "approved" ? `<p class="small muted">You can add team members once Handova has approved your organisation.</p>` : used >= TEAM_MAX ? `<p class="small muted">Your team is full: up to ${TEAM_MAX} people can manage an organisation. Remove someone or cancel an invitation to add another.</p>` : `<form class="form team-form" data-form="team" data-op="invite" data-org="${e(o.id)}" novalidate><div class="row team-add">${field("email", "Colleague’s email address", { type: "email", required: true, attrs: 'autocomplete="off" maxlength="254"' })}<button class="btn" type="submit">Add team member</button></div><p class="form-error" role="alert"></p><p class="small muted"><span>If they already use Handova, they see your invitation there and can accept it. Invitations last 30 days.</span> <span>If not, send them this link and ask them to sign up with the same email:</span> <code data-no-i18n>${e(joinLink)}</code></p></form>`;
  return `<section class="card stack team-card" style="--gap:10px" id="team" tabindex="-1"><h2 class="card-title">Team</h2><p class="small muted">${tf("Everyone here can post needs, reply to applicants, sign agreements and review hours for {org}. Up to {n} people.", { org: e(o.name), n: String(TEAM_MAX) })}</p><div>${[...rows, ...invRows].join("")}</div>${form}${isOwner ? "" : `<p class="small muted">Only the owner can add or remove people.</p>`}</section>`;
}
export function teamAction(el) {
  const d = el.dataset, who = `<strong data-no-i18n>${e(d.name || "")}</strong>`;
  const text = {
    transfer: ["Make them the owner?", `${tf("{name} becomes the owner and can add or remove people. You stay on the team as a member.", { name: who })}`, "Make owner"],
    remove: ["Remove from the team?", `${tf("{name} loses access to this organisation’s workspace. Their past messages and signatures stay on record.", { name: who })}`, "Remove"],
    leave: ["Leave this organisation?", "You lose access to its workspace. Your past messages and signatures stay on record.", "Leave"],
    cancel: ["Cancel this invitation?", `${tf("{name} can no longer accept this invitation.", { name: who })}`, "Cancel invitation"],
  }[d.op];
  if (!text) return;
  openDialog(text[0], `<form class="form" data-form="team" data-op="${e(d.op)}" data-org="${e(d.org)}" data-user="${e(d.user || "")}" data-id="${e(d.id || "")}"><p>${text[1]}</p>${formEnd(text[2], `<button class="btn secondary" type="button" data-action="close">Back</button>`).replace('class="btn"', `class="btn${d.op === "transfer" ? "" : " danger"}"`)}</form>`);
}
export async function submitTeam(form) {
  await withForm(form, async (fd) => {
    const op = form.dataset.op, org = form.dataset.org;
    if (op === "invite") {
      const email = val(fd, "email").toLowerCase(), input = form.querySelector('[name="email"]');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fieldError(input, "Type a full email address, for example name@organisation.org.");
      await result(db.rpc("invite_org_member", { p_org: org, p_email: email }));
      toast("Invitation sent. If they already use Handova, they’ll see it there; if not, send them the sign-up link. They join only once they accept.");
    } else {
      const call = { transfer: ["transfer_org_ownership", { p_org: org, p_user: form.dataset.user }, "Done. They are now the owner."], remove: ["remove_org_member", { p_org: org, p_user: form.dataset.user }, "Removed from the team."], leave: ["remove_org_member", { p_org: org, p_user: state.user.id }, "You left the organisation."], cancel: ["cancel_org_invite", { p_id: form.dataset.id }, "Invitation cancelled."] }[op];
      await result(db.rpc(call[0], call[1]));
      closeDialog();
      toast(call[2]);
    }
    await loadSession();
    if (op !== "leave") try { sessionStorage.setItem("hv-focus", "team"); } catch {}
    go(op === "leave" ? (state.memberships.length ? "#org" : "#onboarding") : "#org/details");
  });
}

// Accepting a match. When a link between the two was declared, show it and ask both sides to confirm Handova agreed how it is managed (O12).
export async function acceptDialog(kind, id) {
  const table = kind === "app" ? "applications" : "invitations";
  const row = await result(db.from(table).select("id,conflict_note").eq("id", id).maybeSingle()).catch(() => null);
  const note = row?.conflict_note || "";
  const link = note ? `<div class="small notice declared-link" role="note"><strong>Declared link:</strong><span data-no-i18n>${e(note)}</span></div><div class="checkbox-box">${check("conflict_managed", "We agreed with Handova how this is managed.", false, true)}</div><p class="small muted">Not agreed yet? Write to hello@handova.org before you accept, and we’ll agree it with you.</p>` : "";
  if (kind === "app") decisionDialog("Accept this application?", "This creates a contribution agreement for both of you to sign. Each need is for one professional, so the need stops taking applications and anyone else who applied is told.", "app-accept", id, link, "Accept");
  else decisionDialog("Accept this invitation?", "This creates a contribution agreement. You both sign it before any work starts.", "invite-accept", id, link, "Accept");
}

// Live needs can't be edited. To change one: stop applications on it and copy it into a new draft,
// which Handova reviews like any other need.
export function reviseDialog(id) {
  decisionDialog("Change this need?", "A need that is live can’t be edited, so what professionals applied to stays the same. We’ll stop applications on this need (anyone waiting is told) and copy it into a new draft. Edit the draft and send it for review; it goes live once Handova approves it.", "need-revise", id, "", "Stop applications and make a copy");
}
export async function submitRevise(form) {
  await withForm(form, async () => {
    const n = await result(db.from("needs").select("*").eq("id", form.dataset.id).single());
    const copy = { organisation_id: n.organisation_id, title: n.title, description: n.description, output: n.output, skills: n.skills, languages: n.languages, hours: n.hours, arrangement: n.arrangement, location: n.location, country: n.country, deadline: n.deadline && n.deadline >= today() ? n.deadline : null, places: n.places, status: "draft", no_vulnerable_contact: true, safeguarding: n.safeguarding || {} };
    const made = await result(db.from("needs").insert(copy).select("id").single());
    const sn = await result(db.from("need_safety_notes").select("personal_data_note,leak_risk_note").eq("need_id", n.id).maybeSingle()).catch(() => null);
    if (sn && made?.id) await result(db.from("need_safety_notes").insert({ need_id: made.id, ...sn })).catch(() => {});
    if (n.status === "open") await result(db.from("needs").update({ status: "closed" }).eq("id", n.id));
    closeDialog();
    toast("Applications stopped. Edit your copy and send it for review.");
    go(`#org/need/${made.id}`);
  });
}

// After the first call (or agreeing in writing): post a summary to Messages so both have the same record.
// heldDate: the first call was planned on Handova and is already marked held, so only the summary is asked for.
export function firstCallDialog(id, heldDate = "") {
  const keep = [["Handova Messages only", "Handova Messages only"], ["Messages, plus email", "Messages, plus email"], ["Messages, plus another app", "Messages, plus another app"]];
  openDialog(heldDate ? "Write what we agreed" : "Record what we agreed", `<form class="form" data-form="first-call" data-id="${e(id)}" novalidate>
    <p class="muted">This posts a short summary to your Messages, so you both have the same written record. The other person can reply to confirm or correct it.</p>
    ${heldDate ? `<input type="hidden" name="call_date" value="${e(heldDate)}">` : `${field("call_date", "Date of your first call", { type: "date", value: today(), attrs: `max="${today()}"` })}
    ${check("written", "We agreed everything in writing, without a call")}`}
    ${field("delivery", "Delivery date", { type: "date", required: true })}
    ${field("contact", "Contact person at the organisation", { required: true, attrs: 'maxlength="120"', hint: "Name and role only." })}
    ${field("review", "How drafts will be reviewed", { type: "textarea", required: true, attrs: 'maxlength="600"' })}
    ${field("out", "Out of scope", { type: "textarea", attrs: 'maxlength="600"', hint: "What this contribution will not cover. Optional." })}
    ${select("keep", "How you’ll keep in touch", keep, "Handova Messages only")}
    ${field("other", "Anything else", { type: "textarea", attrs: 'maxlength="800"', hint: "Optional." })}
    <p class="small muted">Sharing phone numbers or personal emails is optional, and either of you can say no. Write decisions and changes in Messages.</p>
    ${formEnd("Post summary to Messages", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitFirstCall(form) {
  await withForm(form, async (fd) => {
    const bad = form.querySelector("input:invalid, textarea:invalid, select:invalid");
    if (bad) throw fieldError(bad, fieldProblem(bad));
    const written = fd.has("written");
    // Written in the poster's language, with dates people can read.
    const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? date(v) : v);
    const lines = [written ? t("Summary of what we agreed in writing") : tf("Summary of our first call ({date})", { date: day(val(fd, "call_date") || today()) }), "",
      tf("Delivery date: {x}", { x: day(val(fd, "delivery")) }), tf("Contact person: {x}", { x: val(fd, "contact") }), tf("How drafts will be reviewed: {x}", { x: val(fd, "review") }),
      val(fd, "out") ? tf("Out of scope: {x}", { x: val(fd, "out") }) : "", tf("How we’ll keep in touch: {x}", { x: val(fd, "keep") }), val(fd, "other") ? tf("Anything else: {x}", { x: val(fd, "other") }) : "",
      "", t("Please reply to confirm or correct this summary.")].filter((l, i, arr) => l !== "" || (i > 0 && arr[i - 1] !== ""));
    await result(db.rpc("record_first_call", { p_id: form.dataset.id, p_date: written ? null : val(fd, "call_date") || today(), p_written: written, p_summary: lines.join("\n") }));
    closeDialog();
    toast("Summary posted to Messages.");
    go(location.hash);
  });
}

// Send a draft to Handova for review.
export async function submitForReview(id) {
  await result(db.from("needs").update({ status: "pending" }).eq("id", id));
  toast("Sent to Handova. We usually check new needs within two working days, and we’ll email you when it’s live.");
  go(`#org/needs/${id}`);
}

// The working languages of approved professionals: the four site languages first, then any others they list.
const MAIN_LANGS = ["English", "Spanish", "French", "Portuguese"];
async function talentLanguages() {
  const rows = await result(db.from("profiles").select("languages").eq("published", true).eq("review_status", "approved")).catch(() => []);
  const main = new Set(MAIN_LANGS.map((l) => l.toLowerCase())), seen = new Map();
  for (const l of rows.flatMap((p) => p.languages || [])) if (l && !main.has(l.toLowerCase()) && !seen.has(l.toLowerCase())) seen.set(l.toLowerCase(), l);
  return [...MAIN_LANGS, ...[...seen.values()].sort((a, b) => a.localeCompare(b))];
}

// The need's time zone (14 Dec 2026): picked as a city, saved as its "UTC+2" label as before. An older label that
// isn't the organisation's city stays selectable as it is.
function needZone(n, o) {
  const cur = n.location || "", orgTz = o.time_zone || "";
  const value = /\//.test(cur) ? cur : cur && orgTz && labelFor(orgTz) === cur ? orgTz : cur;
  return zoneSelect("location", "Time zone", value, { empty: "Any time zone", extra: cur && !/\//.test(value) ? [[cur, cur]] : [] });
}
function needForm(n, o, approved, langs, full = false) {
  n = n || {};
  const { challenge, success } = splitSuccess(n.description || "");
  const fresh = !n.id;
  return `<form class="form card" data-form="need" data-id="${e(n.id || "")}" data-was="${e(n.status || "")}" data-org="${e(o.id)}" novalidate>${fresh ? templatePicker() : ""}<div class="form-grid">
    ${field("title", "Title", { value: n.title, required: true, full: true, attrs: 'maxlength="160" minlength="5" placeholder="e.g. Improve our community data tools"' })}
    ${field("description", "The challenge", { value: challenge, type: "textarea", required: true, full: true, attrs: 'maxlength="5000" minlength="20"', hint: "What is the situation, and why does it matter? At least 20 characters. Don’t include names of the people you support." })}
    ${field("output", "What you will receive", { value: n.output, type: "textarea", required: true, full: true, attrs: 'maxlength="2000" minlength="5"', hint: "What you want to receive at the end. Put each thing on its own line." })}
    ${field("success", "Success looks like", { value: success, type: "textarea", full: true, attrs: 'maxlength="600" rows="3" placeholder="e.g. Our team sends the monthly report in one day instead of a week."', hint: "One or two sentences: how you’ll know the work helped. Recommended. It is shown with the challenge." })}
    ${skillPicker("skills", "Skills involved", n.skills || [], { hint: "Pick the skills this need calls for." })}
    ${languagePicker("languages", "Working languages", n.languages || [], { hint: "Support in any one of these is welcome. These are the languages our professionals work in.", options: langs })}
    ${dropdown("hours", "Estimated hours", [2, 4, 6, 8, 10, 12, 14, 16].map((h) => [String(h), `${h} hours`]), String(n.hours || 8), { required: true, hint: "As a guide: a review or advice takes 2–6 hours, a plan or template 6–10, a framework, manual or tool 10–16." })}
    ${needZone(n, o)}
    <input type="hidden" name="country" value="${e(o.country || n.country || "")}">
    ${field("deadline", "Apply by (optional)", { value: n.deadline, type: "date", attrs: `min="${fromToday(14)}"`, hint: "At least two weeks from today, so professionals have time to apply." })}
    ${/* One need, one professional (24 Nov 2026): no "people needed" choice; choosing someone closes the need. */""}
    <input type="hidden" name="status" value="${e(n.status || "pending")}">
    ${safetyQuestions(n.safeguarding || {})}
  </div>${needButtons(n, full)}</form>`;
}
// "Success looks like" (O4) is kept at the end of the challenge text, so it shows wherever the challenge does (the public
// need, the contribution agreement) without a new column. Its label is written in the language the need was written in.
const SUCCESS_LABELS = { en: "Success looks like:", es: "Así se verá el éxito:", pt: "Como será o sucesso:", fr: "La réussite, ce sera :" };
function splitSuccess(desc) {
  for (const label of Object.values(SUCCESS_LABELS)) {
    const i = desc.lastIndexOf("\n\n" + label);
    if (i >= 0) return { challenge: desc.slice(0, i).trim(), success: desc.slice(i + 2 + label.length).trim() };
  }
  return { challenge: desc, success: "" };
}
const joinSuccess = (challenge, success) => (success ? `${challenge}\n\n${SUCCESS_LABELS[getLang()] || SUCCESS_LABELS.en} ${success}` : challenge);
// Tap-to-start templates (O4): they fill in the title, challenge, output, success and hours. Everything stays editable.
const NEED_TEMPLATES = [
  ["proposal", "Funding proposal review", 6, "Review our funding proposal before we submit it", "We are applying for a grant and have a full draft. Nobody on our team has written for this kind of funder before, and the deadline is close. We would like an experienced eye on it.", "Written comments on the draft proposal\nThe five most important changes, in order of priority\nA 30-minute call to talk through the comments", "Our proposal is clear, meets the funder’s criteria and is submitted on time."],
  ["meal", "M&E framework", 12, "Set up a simple way to measure our results", "We count our activities but can’t yet show what changes for the people we work with. We need a simple framework our small team can keep using without outside help.", "A results framework with 5 to 8 indicators\nA simple data collection template\nA one-page guide for our team", "Our team collects the same few indicators every month and can show funders what changed."],
  ["website", "Website refresh", 10, "Refresh our website so people understand what we do", "Our website is out of date and hard to read on a phone. Visitors and funders can’t quickly see what we do or how to support us.", "A new structure for the main pages\nRewritten text for the home and about pages\nA short guide to updating the site ourselves", "Someone visiting on a phone understands what we do and how to contact us in under a minute."],
  ["finance", "Financial procedures", 12, "Write simple financial procedures for our team", "We are growing and manage more funds, but our financial processes are informal. Funders have started asking for written procedures.", "A short financial procedures manual covering approvals, payments, petty cash and receipts\nTemplates for expense claims and payment approvals\nA handover call with our treasurer", "Every payment follows the same written steps, and we can share our procedures with funders."],
  ["social", "Social media plan", 8, "Plan three months of social media", "We post on social media when we remember, and our posts reach few people. We want a realistic plan our team and volunteers can follow.", "A three-month content plan\nTen post ideas with example text\nA short guide on tone and on consent for photos", "We post twice a week without it taking more than two hours of staff time."],
  ["dashboard", "Data dashboard", 12, "Build a simple dashboard from our programme data", "We keep programme data in spreadsheets, and putting a report together takes days. We would like one view our team and board can check each month. We will share only anonymised or summary data.", "A dashboard in a free tool we already use\nInstructions for updating it each month\nA 30-minute training session for two staff", "Our monthly report takes an hour instead of days, and the board sees the same numbers we do."],
];
const templatePicker = () => `<div class="need-templates"><p class="need-templates-head"><strong>Start from a template</strong> <span class="small muted">Optional. Tap one to fill in the form, then change anything.</span></p><div class="chip-row" role="group" aria-label="Templates">${NEED_TEMPLATES.map(([k, label]) => `<button type="button" class="chip-btn" data-need-template="${k}">${label}</button>`).join("")}</div></div>`;
document.addEventListener("click", (ev) => {
  const b = ev.target.closest?.("[data-need-template]");
  if (!b) return;
  const f = b.closest("form"), tpl = NEED_TEMPLATES.find((x) => x[0] === b.dataset.needTemplate);
  if (!f || !tpl) return;
  const [, , hours, title, challenge, output, success] = tpl;
  const set = { title: t(title), description: t(challenge), output: output.split("\n").map(t).join("\n"), success: t(success) };
  const typed = Object.keys(set).some((k) => { const v = f.elements[k]?.value.trim(); return v && v !== f.dataset[`tpl_${k}`]; });
  if (typed && !confirm(t("Replace what you have written with this template?"))) return;
  for (const [k, v] of Object.entries(set)) { if (f.elements[k]) { f.elements[k].value = v; f.dataset[`tpl_${k}`] = v; } }
  if (f.elements.hours) f.elements.hours.value = String(hours);
  f.querySelectorAll("[data-need-template]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  f.elements.title?.focus();
  toast(t("Template added. Change anything so it describes your own need."));
});
// Safety questions on every need (Safeguarding Policy, section 7). Handova checks the answers before the need opens.
const SAFETY_TICKS = [
  ["remote", "All the work is remote."],
  ["no_contact", "The professional won’t contact the people we serve: no messages, calls, surveys, interviews, testing, groups or helplines. Our own staff run anything like that."],
  ["no_child_images", "We won’t share images or stories of children, or of adults without our own consent process."],
  ["no_money", "No fees or payments are involved, and the professional won’t receive, hold or move our money."],
];
const SAFETY_CHOICES = [
  ["personal_data", "Will the professional see personal information about the people you serve?", [["none", "No. They work with anonymised or summary information."], ["exception", "Yes, the work can’t be done without some. We will agree it in writing in Messages before sharing."]], "exception", "Which information, why it is needed, and how it will be kept safe", "Never children’s data, case files, identity documents, shelter locations or anyone’s immigration, health, survivor or sexual orientation status."],
  ["leak_risk", "Could the work put people at risk if it leaked? For example, a map of a shelter or a list of people without documents.", [["no", "No"], ["yes", "Yes"]], "yes", "How the risk is designed out", ""],
  ["distressing", "Will the professional see distressing content, such as testimonies of violence?", [["no", "No"], ["yes", "Yes. We will warn professionals on the need."]], "", "", ""],
  ["regulated", "Does the work need regulated advice, such as legal, medical, financial or tax advice?", [["no", "No"], ["yes", "Yes"]], "yes", "Which qualification it needs", ""],
];
function safetyQuestions(sg) {
  const ticks = SAFETY_TICKS.map(([k, label]) => check(`sg_${k}`, label, sg[k] === "yes")).join("");
  const choices = SAFETY_CHOICES.map(([k, q, opts, noteWhen, noteLabel, hint]) => `<fieldset class="sg-q" data-sg="${k}"><legend>${q}</legend><div class="sg-opts">${opts.map(([v, l]) => `<label class="check"><input type="radio" name="sg_${k}" value="${v}" ${sg[k] === v ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>${hint ? `<p class="small muted">${hint}</p>` : ""}${noteWhen ? `<div class="field sg-note" data-when="${noteWhen}" ${sg[k] === noteWhen ? "" : "hidden"}><label for="f-sg-${k}">${noteLabel}</label><textarea id="f-sg-${k}" name="sg_${k}_note" rows="3" maxlength="1000">${e(sg[`${k}_note`] || "")}</textarea></div>` : ""}</fieldset>`).join("");
  return `<div class="full sg-box"><div class="form-sec"><h2>Safety</h2><p class="muted small">Handova checks every need before it opens. Answer honestly: a “yes” doesn’t stop a need, it helps us make it safe. See our <a href="#policies/safeguarding" target="_blank">Safeguarding Policy <span class="visually-hidden">(opens in a new tab)</span></a>.</p></div><h3 class="sg-ticks-head" id="sg-ticks-head">Every need must meet all four</h3><div class="checkbox-box" role="group" aria-labelledby="sg-ticks-head">${ticks}</div>${choices}</div>`;
}
// Reads the safety answers. When the need goes for review, every question must be answered.
function readSafety(form, fd, sending) {
  const sg = {};
  SAFETY_TICKS.forEach(([k]) => { sg[k] = fd.has(`sg_${k}`) ? "yes" : ""; });
  SAFETY_CHOICES.forEach(([k, , , noteWhen]) => { sg[k] = val(fd, `sg_${k}`); if (noteWhen) sg[`${k}_note`] = sg[k] === noteWhen ? val(fd, `sg_${k}_note`) : ""; });
  if (!sending) return sg;
  const missingTick = SAFETY_TICKS.find(([k]) => sg[k] !== "yes");
  if (missingTick) throw fieldError(form.querySelector(`[name="sg_${missingTick[0]}"]`), "Needs on Handova must meet all four of these. Tick each one, or change the need so it does.");
  for (const [k, , , noteWhen] of SAFETY_CHOICES) {
    if (!sg[k]) throw fieldError(form.querySelector(`[name="sg_${k}"]`), "Please answer this question.");
    if (noteWhen && sg[k] === noteWhen && sg[`${k}_note`].length < (k === "regulated" ? 10 : 20)) throw fieldError(form.querySelector(`[name="sg_${k}_note"]`), "Please add a short explanation.");
  }
  return sg;
}
// Drafts and new needs: save as a draft or send for review. Live needs: save changes (and reopen a closed one).
function needButtons(n, full = false) {
  const b = (label, st, cls = "") => `<button class="btn ${cls}" type="submit" data-set-status="${st}">${label}</button>`;
  let btns;
  if ((!n.id || n.status === "draft") && full) return `<p class="small muted">All 3 places are in use, so this need can be saved as a draft for now. When a place is free, open it and send it for review.</p><p class="form-error" role="alert"></p><div class="row">${b("Save as draft", "draft")}</div>`;
  if (!n.id || n.status === "draft") btns = b("Send for review", "pending") + b("Save as draft", "draft", "secondary");
  else if (n.status === "pending") btns = b("Save changes", "pending");
  else btns = b("Save changes", n.status);
  return `<p class="form-error" role="alert"></p><div class="row">${btns}</div>`;
}

export async function submitNeed(form) {
  await withForm(form, async (fd) => {
    // Check top to bottom, and show each problem right under its field.
    const bad = form.querySelector("input:invalid, textarea:invalid, select:invalid");
    if (bad) throw fieldError(bad, fieldProblem(bad));
    if (!val(fd, "skills")) throw fieldError(form.querySelector('[name="skills"]'), "Choose at least one skill. It helps the right professionals find this need.");
    if (!val(fd, "languages")) throw fieldError(form.querySelector('[name="languages"]'), "Choose at least one working language.");
    const sending = val(fd, "status") === "pending";
    const safeguarding = readSafety(form, fd, sending);
    const success = val(fd, "success").replace(/\s+/g, " ");
    const description = joinSuccess(val(fd, "description"), success);
    if (description.length > 6000) throw fieldError(form.querySelector('[name="description"]'), "The challenge and “Success looks like” together must stay under 6,000 characters. Please shorten one of them.");
    const row = { title: val(fd, "title"), description, output: val(fd, "output"), skills: list(val(fd, "skills")), languages: languages(val(fd, "languages")), hours: Number(val(fd, "hours")), arrangement: "Remote", location: /\//.test(val(fd, "location")) ? labelFor(val(fd, "location")) : val(fd, "location"), country: val(fd, "country"), deadline: val(fd, "deadline") || null, places: 1, status: val(fd, "status"), no_vulnerable_contact: true, safeguarding };
    // Sensitive explanations live in their own table (org members and Handova only), not on the public need.
    const notes = { personal_data_note: safeguarding.personal_data_note || "", leak_risk_note: safeguarding.leak_risk_note || "" };
    delete safeguarding.personal_data_note; delete safeguarding.leak_risk_note;
    const saveNotes = (id) => result(db.from("need_safety_notes").upsert({ need_id: id, ...notes, updated_at: new Date().toISOString() }));
    if (form.dataset.id) { await saveNotes(form.dataset.id); await result(db.from("needs").update(row).eq("id", form.dataset.id)); }
    else {
      // Save as a draft first so the notes can be attached, then send it for review if asked.
      const id = (await result(db.from("needs").insert({ ...row, status: "draft", organisation_id: form.dataset.org }).select("id").single()))?.id || "";
      form.dataset.id = id;
      await saveNotes(id);
      if (row.status !== "draft") await result(db.from("needs").update({ status: row.status }).eq("id", id));
    }
    const was = form.dataset.was;
    toast(row.status === "pending" && was !== "pending" ? "Sent to Handova. We usually check new needs within two working days, and we’ll email you when it’s live." : row.status === "draft" ? "Draft saved." : row.status === "open" && was === "closed" ? "Your need is open again." : "Changes saved.");
    go(form.dataset.id ? `#org/needs/${form.dataset.id}` : "#org/needs");
  });
}

// ================= shared dialogs =================
export async function inviteDialog(userId) {
  const orgIds = state.memberships.filter((m) => m.organisation?.status === "approved").map((m) => m.organisation_id);
  let open = orgIds.length ? await result(db.from("needs").select("id,title,deadline").in("organisation_id", orgIds).eq("status", "open")) : [];
  if (open.length) {
    const ids = open.map((n) => n.id);
    const [inv, app, eng] = await Promise.all([
      result(db.from("invitations").select("need_id").eq("user_id", userId).in("need_id", ids)).catch(() => []),
      result(db.from("applications").select("need_id").eq("user_id", userId).in("need_id", ids)).catch(() => []),
      result(db.from("engagements").select("need_id").eq("user_id", userId).in("need_id", ids)).catch(() => []),
    ]);
    const taken = new Set([...inv, ...app, ...eng].map((r) => r.need_id));
    if (taken.size && open.every((n) => taken.has(n.id))) return openDialog("Already connected", `<p>This professional has already been invited to, or has applied to, each of your open needs. You can follow up in Messages.</p>`);
    open = open.filter((n) => !taken.has(n.id));
  }
  if (!open.length) return openDialog("Open a need first", `<p>An invitation connects a professional to one specific need. Post or open a need, then come back.</p>${btn("Post a need", "#org/need")}`);
  openDialog("Invite to a need", `<form class="form" data-form="invite" data-id="${e(userId)}">${select("need_id", "Need", open.map((n) => [n.id, n.title]), "", { required: true })}${field("message", "Personal message", { type: "textarea", required: true, attrs: 'minlength="30" maxlength="4000" autofocus', hint: "Why their work fits, and what you need. At least 30 characters." })}    <fieldset class="field full sg-q" data-sg="conflict"><legend>Do you have a personal, family, financial or work link to this professional?</legend><div class="sg-opts"><label class="check"><input type="radio" name="conflict" value="no" required><span>No</span></label><label class="check"><input type="radio" name="conflict" value="yes"><span>Yes, I’ll describe it</span></label></div><div class="field sg-note" data-when="yes" hidden><label for="f-iconflict">The link, briefly</label><textarea id="f-iconflict" name="conflict_note" rows="2" maxlength="600"></textarea><span class="hint">The professional and Handova see this. A link doesn’t rule you out; we agree how it is managed.</span></div></fieldset>${formEnd("Send invitation", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function introduceDialog(userId, name) {
  const open = await result(db.from("needs").select("id,title,organisation:organisations(name)").eq("status", "open").order("created_at", { ascending: false })).catch(() => []);
  if (!open.length) return openDialog("No open needs", "<p>There are no open needs to introduce this professional to yet.</p>");
  openDialog(`Introduce ${e(name || "this professional")}`, `<form class="form" data-form="introduce" data-id="${e(userId)}"><p class="muted">The professional receives an invitation marked “Introduced by Handova” and can accept or decline. The organisation is told. Nothing is shared until both sign the agreement.</p>${select("need_id", "Open need", open.map((n) => [n.id, `${n.title} · ${n.organisation?.name || ""}`]), "", { required: true })}${field("message", "Why this is a good match", { type: "textarea", required: true, attrs: 'minlength="30" maxlength="3900" autofocus', hint: "Shown to the professional and the organisation. At least 30 characters." })}${formEnd("Send introduction", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitIntroduce(form) {
  await withForm(form, async (fd) => {
    await result(db.rpc("admin_introduce", { p_need: val(fd, "need_id"), p_user: form.dataset.id, p_message: val(fd, "message") }));
    closeDialog();
    toast("Introduction sent.");
  });
}
export async function submitInvite(form) {
  await withForm(form, async (fd) => {
    if (!fd.get("conflict")) throw fieldError(form.querySelector('[name="conflict"]'), "Please answer this question.");
    const conflict_note = fd.get("conflict") === "yes" ? val(fd, "conflict_note") : "";
    if (fd.get("conflict") === "yes" && conflict_note.length < 5) throw fieldError(form.querySelector('[name="conflict_note"]'), "Describe the link briefly.");
    await result(db.from("invitations").insert({ need_id: val(fd, "need_id"), user_id: form.dataset.id, message: val(fd, "message"), conflict_note }));
    closeDialog();
    toast("Invitation sent. Most people reply within a week, and we’ll email you when they do.");
  });
}

export function reportDialog(type, id) {
  if (!state.user) return go("#report");
  openDialog("Report a concern", `<form class="form" data-form="report" data-type="${e(type)}" data-id="${e(id || "")}"><p class="muted">Our safeguarding lead reviews every report. If someone is in immediate danger, contact local emergency services first. If your concern is about Handova’s founder, see <a href="#report">Report a concern</a> for the independent route.</p>${select("reason", "What is the concern?", [["", "Choose one…"], ["exploitation", "Sexual exploitation or abuse"], ["safety", "A child or adult at risk, or another safety concern"], ["harassment", "Harassment or inappropriate behaviour"], ["fraud", "Fraud, payment requests or false hours"], ["misleading", "Misleading or false information"], ["privacy", "Privacy or data"], ["spam", "Spam"], ["other", "Something else"]], "", { required: true })}${field("details", "What happened?", { type: "textarea", required: true, attrs: 'minlength="10" maxlength="4000"' })}${formEnd("Send report", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitReport(form) {
  await withForm(form, async (fd) => {
    const base = { target_type: form.dataset.type || "other", target_id: form.dataset.id || null, reason: val(fd, "reason"), details: val(fd, "details") };
    let ref = "";
    try { ref = (await result(db.from("reports").insert(base).select("id").single()))?.id || ""; }
    catch (err) {
      // Until the database accepts the newer reasons, file them under the closest older one, with the reason in the text.
      const older = { exploitation: ["safety", "[Sexual exploitation or abuse] "], fraud: ["misleading", "[Fraud] "] }[base.reason];
      if (!older || !/check|violat|23514/i.test(String(err?.message || err?.code || ""))) throw err;
      ref = (await result(db.from("reports").insert({ ...base, reason: older[0], details: (older[1] + base.details).slice(0, 4000) }).select("id").single()))?.id || "";
    }
    closeDialog();
    const code = String(ref).slice(0, 8).toUpperCase();
    openDialog("We received your report", `<div class="stack" style="--gap:12px">${code ? `<p>Your reference is <strong data-no-i18n>${e(code)}</strong>. We have also sent it to your notifications.</p>` : ""}<p>Our safeguarding lead reads every report and will contact you if we need more information. If someone is in immediate danger, contact local emergency services first.</p><div class="row"><button class="btn" type="button" data-action="close">Close</button></div></div>`);
  });
}

export function decisionDialog(title, text, formName, id, fields = "", confirm = "Confirm", danger = false) {
  openDialog(title, `<form class="form" data-form="${formName}" data-id="${e(id)}"><p>${text}</p>${fields}${formEnd(confirm, `<button class="btn secondary" type="button" data-action="close">Cancel</button>`).replace('class="btn"', `class="btn${danger ? " danger" : ""}"`)}</form>`);
}

// ---- Finish and endorse: the evidence the organisation leaves the professional ----
const ENDORSE_LANGS = [["English", "English"], ["Spanish", "Español"], ["Portuguese", "Português"], ["French", "Français"], ["Indonesian", "Bahasa Indonesia"], ["Other", "Other"]];
const LANG_BY_CODE = { en: "English", es: "Spanish", pt: "Portuguese", fr: "French" };
const STARTERS = ["Before this work, we…", "Now our team can…", "{name} was especially good at…", "We still use…"];
const who = (txt) => `<span class="who-sees">${icon("eye", 14)}${txt}</span>`;
// Finish and endorse opens its own page (D3): the form is long, and a page is easier to read and harder to lose.
export function completeDialog(id) { go(`#org/endorse/${id}`); }
async function endorsePage(o, id) {
  const x = id ? await result(db.from("engagements").select("id,scope,need_id,status,organisation_id").eq("id", id).maybeSingle()).catch(() => null) : null;
  if (!x || x.organisation_id !== o.id) return `<div class="stack" style="--gap:20px">${back("All needs", "#org/needs")}${empty("This contribution isn’t here", "It may belong to another organisation, or the link may be wrong.", btn("All needs", "#org/needs", "sm"))}</div>`;
  if (x.status !== "active") return `<div class="stack" style="--gap:20px">${back("Back to the need", `#org/needs/${e(x.need_id)}`)}${empty(x.status === "completed" ? "This contribution is already finished" : "This contribution can’t be finished now", x.status === "completed" ? "Your endorsement has been sent. Thank you." : "Only a contribution in progress can be finished and endorsed.", btn("Back to the need", `#org/needs/${e(x.need_id)}`, "sm"))}</div>`;
  const s = x.scope || {}, first = e(String(s.talent || "the professional").split(" ")[0]);
  const needSkills = (s.skills || []).slice(0, 12);
  const allSkills = SKILL_GROUPS.flatMap(([, list]) => list).filter((k) => !needSkills.includes(k));
  const lang = LANG_BY_CODE[(document.documentElement.lang || "en").slice(0, 2)] || "English";
  return `<div class="stack endorse-page" style="--gap:20px">${back("Back to the need", `#org/needs/${e(x.need_id)}`)}${eyebrow(e(o.name))}<h1 class="ws-title">Finish and endorse ${first}’s work</h1><p class="muted" data-no-i18n>${quoted(s.need_title || "")}</p>
  <div class="card"><form class="form endorse-form" data-form="complete" data-id="${e(id)}" novalidate>
    <p class="muted">This is what ${first} keeps from this contribution. Be specific and honest. ${first} reads it first and decides whether it appears on their public impact CV. Each question says who can see your answer.</p>
    <fieldset class="field full"><legend>Was the agreed work delivered? <span class="req" aria-hidden="true">*</span></legend>
      <label class="check"><input type="radio" name="delivered" value="all" required checked><span>Yes, everything we agreed</span></label>
      <label class="check"><input type="radio" name="delivered" value="partly"><span>Partly</span></label>
      <span class="hint">If it was only partly delivered, the written endorsement is optional, but please still confirm at least one skill and say what was handed over. ${first} is told and can ask for a correction or report a concern.</span>${who(`${first} and Handova`)}</fieldset>
    ${field("deliverables", "What was handed over", { type: "textarea", required: true, value: s.output || "", attrs: 'minlength="10" maxlength="1500"', hint: "One item per line, for example: Brand manual (PDF, 24 pages). Each line becomes a bullet on the impact CV." })}${who(`${first}, and the public if ${first} publishes it`)}
    <fieldset class="field full skill-pick"><legend>Skills ${first} showed in this work</legend>
      <span class="hint">Choose 1 to 3. Only tick what you saw in the work itself.</span>
      <div class="chip-checks">${needSkills.map((k) => `<label class="chip-check"><input type="checkbox" name="skill" value="${e(k)}"><span>${e(k)}</span></label>`).join("")}</div>
      <div class="field skill-add" style="margin-top:6px"><label for="f-skill-add" style="font-weight:700">Add another skill</label>
        <div class="row" style="--gap:8px;flex-wrap:nowrap"><input id="f-skill-add" type="text" list="skill-options" autocomplete="off" maxlength="60" placeholder="Start typing, e.g. Grant writing" style="flex:1 1 auto;min-width:0"><button type="button" class="btn secondary" id="skill-add-btn" style="min-height:50px;flex:none;white-space:nowrap">Add</button></div>
        <span class="hint">Choose from the suggestions or type your own, then press Enter or Add.</span>
        <datalist id="skill-options">${allSkills.map((k) => `<option value="${e(k)}"></option>`).join("")}</datalist></div>
      ${who(`Public as “Skills confirmed by your organisation”, if ${first} publishes`)}</fieldset>
    <div class="field full"><label for="f-endorsement"><span>Your endorsement of ${first}</span></label>
      <div class="starters" role="group" aria-label="Sentence starters">${STARTERS.map((t) => `<button type="button" class="chip-btn" data-action="insert-starter" data-text="${e(t.replace("{name}", first))}">${e(t.replace("{name}", first))}</button>`).join("")}</div>
      <textarea id="f-endorsement" name="endorsement" maxlength="1200" data-min="100" rows="6"></textarea>
      <span class="hint">In 2 to 5 sentences: what ${first} did, how they worked with your team, and what you can do now that you could not before. At least 100 characters. Write in the language you are most comfortable with; short, simple sentences are perfect. Describe the work and its effect, not personal qualities such as age, nationality, accent or appearance, and never name the people you support.</span>
      <span class="small muted" data-counter-for="f-endorsement">0 / 1200</span>
      <details class="fold"><summary>See an example</summary><p class="small">“Before, we kept our visit records in three notebooks. Ana made one simple spreadsheet and trained two of us. Now our monthly report takes a day instead of a week. She listened well and explained things clearly.” (example)</p></details>
      ${who(`${first}, and the public if ${first} publishes it`)}</div>
    ${select("language", "Language of your endorsement", ENDORSE_LANGS, lang)}
    <div class="form-grid">${field("name", "Your name", { value: state.user?.user_metadata?.full_name || "", attrs: 'maxlength="120"' })}${field("role", "Your role", { required: true, value: state.user?.user_metadata?.org_role || "", attrs: 'minlength="2" maxlength="120" placeholder="e.g. Director"' })}</div>
    ${check("show_name", "Show my name with the endorsement", true)}${who("Your role and organisation are always shown with the endorsement; your name only if ticked")}
    ${field("note", `A note just for ${first} (optional)`, { type: "textarea", attrs: 'maxlength="600"', hint: "One thing that went well and one thing to do differently next time." })}${who(`Only ${first} sees this`)}
    <fieldset class="field full private-q"><legend>For Handova only: would you welcome ${first} on another need? <span class="req" aria-hidden="true">*</span></legend>
      <label class="check"><input type="radio" name="work_again" value="yes" required><span>Yes</span></label>
      <label class="check"><input type="radio" name="work_again" value="right_need"><span>Yes, for the right kind of need</span></label>
      <label class="check"><input type="radio" name="work_again" value="no"><span>No</span></label>
      ${field("work_again_note", "Anything Handova should know? (optional)", { type: "textarea", attrs: 'maxlength="600"' })}
      <span class="hint">${first} never sees this. We use it to make better matches, and we always talk to both sides before acting on a “No”.</span></fieldset>
    ${check("confirm", "This is accurate and in our own words. It names no one we serve, includes no personal details about them, and nothing confidential.", false, true)}
    ${check("confirm_independent", `I wrote this myself, based on work I saw. I am not a family member or close friend of ${first}, and ${first} doesn’t lead or work for our organisation.`, false, true)}
    ${formEnd(`Complete and send to ${first}`, btn("Cancel", `#org/needs/${e(x.need_id)}`, "secondary"))}</form></div></div>`;
}
function wireEndorseForm() {
  const allSkills = SKILL_GROUPS.flatMap(([, list]) => list);
  const ta = document.getElementById("f-endorsement"), ctr = document.querySelector('[data-counter-for="f-endorsement"]');
  ta?.addEventListener("input", () => { if (ctr) ctr.textContent = `${ta.value.length} / 1200`; });
  // Type a skill: it becomes a ticked chip next to the others.
  const add = document.getElementById("f-skill-add"), chips = document.querySelector(".skill-pick .chip-checks");
  const addSkill = () => {
    const v = add.value.trim().replace(/\s+/g, " ");
    if (!v) return;
    const same = [...chips.querySelectorAll("input[name=skill]")].find((i) => i.value.toLowerCase() === v.toLowerCase());
    if (same) same.checked = true;
    else chips.insertAdjacentHTML("beforeend", `<label class="chip-check"><input type="checkbox" name="skill" value="${e(v)}" checked><span data-no-i18n>${e(v)}</span></label>`);
    add.value = ""; add.focus();
  };
  add?.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); addSkill(); } });
  add?.addEventListener("change", () => { if (allSkills.some((k) => k.toLowerCase() === add.value.trim().toLowerCase())) addSkill(); });
  document.getElementById("skill-add-btn")?.addEventListener("click", addSkill);
}
export async function submitComplete(form) {
  await withForm(form, async (fd) => {
    const delivered = fd.get("delivered") || "";
    const skills = [...new Set(fd.getAll("skill").map((v) => String(v || "").trim()).filter(Boolean))];
    const endorsement = val(fd, "endorsement");
    const deliverables = form.querySelector('[name="deliverables"]'), ta = form.querySelector('[name="endorsement"]');
    // Check everything at once, so people see every problem in one go.
    const problems = [];
    if (!delivered) problems.push([form.querySelector('[name="delivered"]'), "Say whether the agreed work was delivered."]);
    if (val(fd, "deliverables").length < 10) problems.push([deliverables, "Describe what was handed over, at least 10 characters."]);
    if (skills.length > 3) problems.push([form.querySelector(".skill-pick input"), "Choose up to 3 skills."]);
    if (!skills.length) problems.push([form.querySelector("#f-skill-add"), "Choose at least one skill you saw in this work."]);
    if ((delivered === "all" || endorsement) && endorsement.length < 100) problems.push([ta, `Please write at least 100 characters (you have ${endorsement.length}).`]);
    if (endorsement.length > 1200) problems.push([ta, `Please keep it under 1,200 characters (you have ${endorsement.length}).`]);
    if (val(fd, "role").length < 2) problems.push([form.querySelector('[name="role"]'), "Add your role."]);
    if (!fd.get("work_again")) problems.push([form.querySelector('[name="work_again"]'), "Please answer this question for Handova."]);
    if (!fd.has("confirm")) problems.push([form.querySelector('[name="confirm"]'), "Please tick this box to continue."]);
    if (!fd.has("confirm_independent")) problems.push([form.querySelector('[name="confirm_independent"]'), "Please tick this box to continue. If it isn’t true, write to safeguarding@handova.org before endorsing: an endorsement must come from someone independent."]);
    const found = problems.filter(([el]) => el);
    if (found.length) throw fieldErrors(found);
    await result(db.rpc("complete_engagement", { p_id: form.dataset.id, p_delivered: delivered, p_deliverables: val(fd, "deliverables"), p_skills: skills, p_endorsement: endorsement, p_language: val(fd, "language"), p_role: val(fd, "role"), p_name: val(fd, "name"), p_show_name: fd.has("show_name"), p_note: val(fd, "note"), p_work_again: String(fd.get("work_again")), p_work_again_note: val(fd, "work_again_note"), p_confirm: true }));
    // The short questionnaire no longer pops up straight after: it waits in To do (D3).
    const pend = (await result(db.rpc("survey_pending")).catch(() => [])).some((y) => y.engagement_id === form.dataset.id && y.kind === "organisation");
    toast(pend ? "Thank you. Your endorsement has been sent. A two-minute questionnaire is waiting in your To do, whenever you have time." : "Thank you. Your endorsement has been sent.");
    const x = await result(db.from("engagements").select("need_id").eq("id", form.dataset.id).maybeSingle()).catch(() => null);
    go(x?.need_id ? `#org/needs/${x.need_id}` : "#org");
  });
}
// The professional can ask for one correction.
export function correctionDialog(id) {
  openDialog("Ask for a correction", `<form class="form" data-form="endorse-correction" data-id="${e(id)}">
    <p class="muted">You can ask once. The organisation can edit the endorsement within 14 days. It stays off your public impact CV until you publish it again.</p>
    ${select("reason", "What needs correcting?", [["fact", "A fact is wrong (hours, items, dates)"], ["spelling", "Spelling or wording mistake"], ["private", "It includes private or confidential details"], ["other", "Something else"]], "fact")}
    ${field("note", "What should be corrected?", { type: "textarea", required: true, attrs: 'minlength="5" maxlength="300"' })}
    <p class="small muted">Feels unfair or retaliatory? Use Report a concern instead, and Handova will look at it.</p>
    ${formEnd("Send request", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitCorrection(form) {
  await withForm(form, async (fd) => {
    if (!form.checkValidity()) { form.reportValidity(); throw Error("Say what should be corrected."); }
    await result(db.rpc("request_endorsement_correction", { p_id: form.dataset.id, p_reason: val(fd, "reason"), p_note: val(fd, "note") }));
    closeDialog(); toast("Request sent to the organisation."); go(location.hash);
  });
}
// The organisation corrects the endorsement once, within 14 days of the request.
export async function editEndorsementDialog(id) {
  const x = await result(db.from("engagements").select("id,scope,deliverables,endorsement,confirmed_skills,correction_reason,correction_note,delivered_as_agreed").eq("id", id).single());
  const s = x.scope || {}, chosen = x.confirmed_skills || [];
  const opts = [...new Set([...(s.skills || []), ...chosen])];
  openDialog("Correct the endorsement", `<form class="form" data-form="endorse-edit" data-id="${e(id)}" data-partly="${x.delivered_as_agreed === "partly" ? 1 : ""}" novalidate>
    <div class="banner warn">${icon("alert", 22, "#7a4f0e")}<p><strong>${e(String(s.talent || "The professional").split(" ")[0])} asked:</strong> <span data-no-i18n>${e(x.correction_note || "")}</span></p></div>
    ${field("deliverables", "What was handed over", { type: "textarea", required: true, value: x.deliverables || "", attrs: 'minlength="10" maxlength="1500"' })}
    <fieldset class="field full"><legend>Skills confirmed (up to 3)</legend><div class="chip-checks">${opts.map((k) => `<label class="chip-check"><input type="checkbox" name="skill" value="${e(k)}" ${chosen.includes(k) ? "checked" : ""}><span>${e(k)}</span></label>`).join("")}</div></fieldset>
    ${field("endorsement", "Your endorsement", { type: "textarea", value: x.endorsement || "", attrs: 'maxlength="1200"', hint: x.delivered_as_agreed === "partly" ? "100 to 1,200 characters, or leave it empty." : "100 to 1,200 characters." })}
    <p class="small muted">You can correct it once. The professional is told and decides again whether to publish it.</p>
    ${formEnd("Save correction", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitEditEndorsement(form) {
  await withForm(form, async (fd) => {
    const skills = [...new Set(fd.getAll("skill").map((v) => String(v || "").trim()).filter(Boolean))];
    const ta = form.querySelector('[name="endorsement"]'), text = val(fd, "endorsement"), partly = form.dataset.partly === "1";
    const problems = [];
    if (val(fd, "deliverables").length < 10) problems.push([form.querySelector('[name="deliverables"]'), "Describe what was handed over, at least 10 characters."]);
    if (skills.length > 3) problems.push([form.querySelector('[name="skill"]'), "Choose up to 3 skills."]);
    if (!skills.length) problems.push([form.querySelector('[name="skill"]') || form.querySelector("#f-skill-add"), "Choose at least one skill you saw in this work."]);
    if ((!partly || text) && text.length < 100) problems.push([ta, `Please write at least 100 characters (you have ${text.length}).`]);
    if (text.length > 1200) problems.push([ta, `Please keep it under 1,200 characters (you have ${text.length}).`]);
    const found = problems.filter(([el]) => el);
    if (found.length) throw fieldErrors(found);
    await result(db.rpc("edit_endorsement", { p_id: form.dataset.id, p_deliverables: val(fd, "deliverables"), p_endorsement: val(fd, "endorsement"), p_skills: skills }));
    closeDialog(); toast("Correction saved. The professional has been told."); go(location.hash);
  });
}

// ---- Questionnaires after a contribution (and the two profile questions) ----
const surveyQs = (kind, short) => (short ? QUESTIONS[kind].filter((q) => q.core) : QUESTIONS[kind]);
export async function surveyDialog(id, kind, short = false) {
  short = !!short && short !== "0";
  const [priv, x] = await Promise.all([
    result(db.from("user_private").select("career_stage,research_contact").eq("user_id", state.user.id).maybeSingle()).catch(() => null),
    result(db.from("engagements").select("id,scope,organisation_id").eq("id", id).single()),
  ]);
  const org = kind === "organisation" ? state.memberships.find((m) => m.organisation_id === x.organisation_id)?.organisation : null;
  const other = kind === "organisation" ? e(String(x.scope?.talent || "the professional").split(" ")[0]) : e(x.scope?.organisation || "the organisation");
  const extra = [];
  if (kind === "organisation" && org && !org.staff_size) extra.push(questionHtml({ id: "x_staff", type: "single", q: "How many paid staff does your organisation have?", hint: "Asked once. It appears on your public page.", options: STAFF_SIZES }));
  if (kind === "professional" && !priv?.career_stage) extra.push(questionHtml({ id: "x_stage", type: "single", q: "Which best describes you now?", hint: "Asked once. Private: only Handova sees it.", options: CAREER_STAGES }));
  if (priv?.research_contact == null) extra.push(questionHtml({ id: "x_contact", type: "single", q: "May someone independent of Handova contact you later about your experience?", hint: "Asked once. It helps us check our results honestly. You can say no.", options: [["yes", "Yes"], ["no", "No"]] }));
  openDialog("Two minutes: how did it go?", `<form class="form survey-form" data-form="survey" data-id="${e(id)}" data-kind="${e(kind)}" data-short="${short ? 1 : ""}" novalidate>
    <p class="muted"><span>Your answers are never shown to ${other} and don’t affect the endorsement.</span> <span>Handova only reports totals. Please answer the written questions; the others are optional.</span></p>
    ${surveyQs(kind, short).map(questionHtml).join("")}
    <div class="banner warn sv-concern" hidden>${icon("shield", 22, "#7a4f0e")}<p><span>Thank you for telling us.</span> <span>If you’d like Handova to follow up, report it now. Only Handova’s team sees reports, never the person or organisation you report.</span> <button class="link-btn" type="button" data-action="report" data-type="contribution" data-id="${e(id)}">Report a concern</button></p></div>
    ${extra.join("")}
    ${formEnd("Send answers", `<button class="btn secondary" type="button" data-action="survey-skip" data-id="${e(id)}" data-kind="${e(kind)}">Skip</button>`)}</form>`);
  const f = document.querySelector(".survey-form");
  if (!f) return;
  wireExclusive(f);
  f.addEventListener("change", (ev) => { if (ev.target.name === "o_concern" || ev.target.name === "p_concern") f.querySelector(".sv-concern").hidden = ev.target.value !== "yes"; });
}
export async function submitSurvey(form) {
  await withForm(form, async (fd) => {
    const kind = form.dataset.kind, short = !!form.dataset.short;
    const answers = readAnswers(form, surveyQs(kind, short));
    // The written questions are required (16 Nov 2026).
    const missing = surveyQs(kind, short).filter((q) => q.type === "open" && String(answers[q.id] || "").length < 3).map((q) => [form.querySelector(`[name="${q.id}"]`), "Please answer this question. A short sentence is enough."]);
    if (missing.length) throw fieldErrors(missing);
    const staff = fd.get("x_staff"), stage = fd.get("x_stage"), contact = fd.get("x_contact");
    await result(db.rpc("submit_survey", { p_engagement: form.dataset.id, p_kind: kind, p_status: "submitted", p_answers: answers, p_short: short, p_version: SURVEY_VERSION, p_lang: getLang() }));
    if (stage) await result(db.rpc("set_career_stage", { p_stage: String(stage) })).catch(() => {});
    if (contact) await result(db.rpc("set_research_contact", { p_yes: contact === "yes" })).catch(() => {});
    if (staff) {
      const x = await result(db.from("engagements").select("organisation_id").eq("id", form.dataset.id).single());
      await result(db.from("organisations").update({ staff_size: String(staff) }).eq("id", x.organisation_id)).catch(() => {});
      await loadSession();
    }
    closeDialog();
    toast("Thank you. Your answers help us improve Handova.");
    go(location.hash);
  });
}
export async function skipSurvey(id, kind) {
  await result(db.rpc("submit_survey", { p_engagement: id, p_kind: kind, p_status: "skipped", p_answers: {}, p_short: false, p_version: SURVEY_VERSION, p_lang: getLang() }));
  closeDialog();
  go(location.hash);
}
export function staffSizeDialog(orgId) {
  openDialog("Your team size", `<form class="form" data-form="staff-size" data-id="${e(orgId)}">${questionHtml({ id: "staff_size", type: "single", q: "How many paid staff does your organisation have?", hint: "It appears on your public page, so professionals understand your context.", options: STAFF_SIZES })}${formEnd("Save", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitStaffSize(form) {
  await withForm(form, async (fd) => {
    const v = String(fd.get("staff_size") || "");
    if (!v) throw Error("Choose one option.");
    await result(db.from("organisations").update({ staff_size: v }).eq("id", form.dataset.id));
    await loadSession(); closeDialog(); toast("Saved."); go(location.hash);
  });
}
export function careerStageDialog() {
  openDialog("Your career stage", `<form class="form" data-form="career-stage">${questionHtml({ id: "career_stage", type: "single", q: "Which best describes you now?", hint: "Private: only Handova sees it. It helps us show who contributes, without names.", options: CAREER_STAGES })}${formEnd("Save", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitCareerStage(form) {
  await withForm(form, async (fd) => {
    const v = String(fd.get("career_stage") || "");
    if (!v) throw Error("Choose one option.");
    await result(db.rpc("set_career_stage", { p_stage: v }));
    closeDialog(); toast("Saved."); go(location.hash);
  });
}
// Six months on: still in use? Then one follow-up question, depending on the answer.
export function followupDialog(id) {
  const [why, helped] = QUESTIONS.six_months;
  decisionDialog("Is the work still in use?", "Six months ago this contribution was completed. If you answer yes, “Still in use after 6 months” appears on the professional’s impact CV when they publish it. A no is never shown publicly, and your note stays private.", "followup", id,
    `<fieldset class="field full"><legend>Are you still using what was delivered?</legend><label class="check"><input type="radio" name="in_use" value="yes" required><span>Yes</span></label><label class="check"><input type="radio" name="in_use" value="no"><span>No</span></label></fieldset>
    <div class="sv-when" data-when="no" hidden>${questionHtml(why)}</div><div class="sv-when" data-when="yes" hidden>${questionHtml(helped)}</div>
    <label class="field" for="f-fnote">Anything to add? (optional)<textarea id="f-fnote" name="note" maxlength="1000"></textarea></label>`, "Save answer");
  const f = document.querySelector('form[data-form="followup"]');
  f?.addEventListener("change", (ev) => { if (ev.target.name === "in_use") f.querySelectorAll(".sv-when").forEach((d) => { d.hidden = d.dataset.when !== ev.target.value; }); });
}
export async function submitFollowup(form) {
  await withForm(form, async (fd) => {
    const inUse = fd.get("in_use");
    if (!inUse) throw fieldError(form.querySelector("[name=in_use]"), "Choose yes or no.");
    await result(db.rpc("answer_followup", { p_id: form.dataset.id, p_in_use: inUse === "yes", p_note: val(fd, "note") }));
    const q = QUESTIONS.six_months.find((x) => x.when === inUse), v = q && fd.get(q.id);
    if (v) await result(db.rpc("submit_survey", { p_engagement: form.dataset.id, p_kind: "six_months", p_status: "submitted", p_answers: { [q.id]: String(v) }, p_short: false, p_version: SURVEY_VERSION, p_lang: getLang() })).catch(() => {});
    closeDialog(); toast("Thank you. Your answer is saved."); go(location.hash);
  });
}

// Change the monthly hours from the workspace, without opening the full profile form.
const HOURS_CHOICES = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 20, 30, 40];
export function hoursDialog() {
  const cur = Number(state.profile?.hours_available) || 4;
  openDialog("Hours you can give each month", `<form class="form" data-form="hours-change">
    <p class="muted">Organisations plan around this number. It shows on your impact CV, and it refills on the 1st of each month.</p>
    ${select("hours", "Hours each month", HOURS_CHOICES.map((h) => [String(h), `${h} hours a month`]), String(HOURS_CHOICES.includes(cur) ? cur : 4), { required: true })}
    ${formEnd("Save", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
// Extra hours for this month only, on top of the monthly commitment (11 Nov 2026). Each time adds to what was added
// before this month; "Remove the extra hours" sets them back to none.
const EXTRA_CHOICES = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20];
export function extraHoursDialog() {
  const cur = extraThisMonth(state.profile || {});
  const month = new Date().toLocaleDateString(locale(), { month: "long" });
  openDialog("Add extra hours this month", `<form class="form" data-form="extra-hours">
    <p class="muted"><span>Free for more this month? Add extra hours on top of the</span> ${Number(state.profile?.hours_available) || 4} <span>hours you give each month. They count only until the end of</span> ${e(month)}. <span>Then your usual hours apply again.</span></p>
    ${cur ? `<p class="small"><strong>${cur} <span>extra hours already added this month.</span></strong> <span>What you add now goes on top.</span></p>` : ""}
    ${select("extra", "Hours to add", EXTRA_CHOICES.map((h) => [String(h), `+${h} hours`]), "4", { required: true })}
    ${formEnd("Add hours", `${cur ? `<button class="btn secondary" type="button" data-action="extra-hours-clear">Remove the extra hours</button>` : ""}<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; };
export async function submitExtraHours(form) {
  await withForm(form, async (fd) => {
    const add = Number(fd.get("extra")), cur = extraThisMonth(state.profile || {}), h = cur + add;
    if (!(add >= 1) || h > 40) throw Error("You can add up to 40 extra hours in a month.");
    await result(db.from("profiles").update({ extra_hours: h, extra_hours_month: thisMonth(), extra_hours_since: cur && state.profile?.extra_hours_since ? state.profile.extra_hours_since : new Date().toISOString() }).eq("user_id", state.user.id));
    await loadSession(); closeDialog(); toast(tf("Added. {n} extra hours this month.", { n: h })); go(location.hash);
  });
}
export async function clearExtraHours() {
  await result(db.from("profiles").update({ extra_hours: 0, extra_hours_month: null, extra_hours_since: null }).eq("user_id", state.user.id));
  await loadSession(); closeDialog(); toast("Removed. Your usual monthly hours apply."); go(location.hash);
}
export async function submitHours(form) {
  await withForm(form, async (fd) => {
    const h = Number(fd.get("hours"));
    if (!(h >= 4)) throw Error("Choose at least 4 hours a month.");
    await result(db.from("profiles").update({ hours_available: h }).eq("user_id", state.user.id));
    await loadSession(); closeDialog(); toast("Saved. Your monthly hours are updated."); go(location.hash);
  });
}

// Handova suggested changes to the organisation profile: each one next to the current text, with Accept or Decline.
const SUG_FIELDS = { name: "Name", country: "Country", city: "City", org_type: "Type", staff_size: "Team size", website: "Website", ethical_bridge_url: "Ethical Bridge page", summary: "About the organisation" };
const SUG_STAFF = Object.fromEntries(STAFF_SIZES);
const sugValue = (k, v) => (v == null || v === "" ? "—" : k === "staff_size" ? SUG_STAFF[v] || v : String(v));
function suggestionBanner(o, sug) {
  return `<section class="banner warn org-suggestion" style="display:block">
    <p><strong>Handova suggests some changes to your organisation profile.</strong> <span>Nothing changes until you accept. If you accept, the changes go live straight away.</span></p>
    ${sug.note ? `<p class="small" style="margin-top:6px"><strong>Handova’s note:</strong> <span data-no-i18n>${e(sug.note)}</span></p>` : ""}
    <div class="stack" style="--gap:6px;margin-top:10px">${Object.entries(sug.changes).map(([k, v]) => `<div class="small"><strong>${SUG_FIELDS[k] || e(k)}:</strong> <span data-no-i18n style="text-decoration:line-through;color:var(--muted)">${e(sugValue(k, o[k]))}</span> → <span data-no-i18n style="font-weight:600">${e(sugValue(k, v))}</span></div>`).join("")}</div>
    <div class="row" style="--gap:8px;margin-top:12px"><button class="btn sm" type="button" data-action="org-suggestion" data-id="${e(o.id)}" data-accept="1">Accept changes</button><button class="btn secondary sm" type="button" data-action="org-suggestion" data-id="${e(o.id)}" data-accept="">Decline…</button></div>
  </section>`;
}
export async function answerSuggestion(id, accept) {
  if (accept) {
    await result(db.rpc("respond_org_suggestion", { p_org: id, p_accept: true, p_note: "" }));
    toast("Accepted. Your organisation profile is updated.");
    return go(location.hash);
  }
  openDialog("Decline these changes?", `<form class="form" data-form="org-suggestion-decline" data-id="${e(id)}"><p>Your profile stays as it is. Handova is told.</p>${field("note", "Note to Handova (optional)", { type: "textarea", attrs: 'maxlength="1000"' })}${formEnd("Decline changes", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitDeclineSuggestion(form) {
  await withForm(form, async (fd) => {
    await result(db.rpc("respond_org_suggestion", { p_org: form.dataset.id, p_accept: false, p_note: val(fd, "note") }));
    closeDialog();
    toast("Declined. Handova has been told.");
    go(location.hash);
  });
}

// Apply-by date on a live need: at least two weeks ahead. A later date is asked for here and Handova approves it.
const fromToday = (k) => addDays(today(), k);
function deadlineBox(n) {
  const ask = `<button class="btn sm" type="button" data-action="need-deadline" data-id="${e(n.id)}" data-current="${e(n.deadline || "")}">Ask for a later date</button>`;
  if (n.requested_deadline) return `<div class="banner warn">${icon("clock", 22, "#7a4f0e")}<p><strong>New apply-by date waiting for Handova:</strong> <span>${date(n.requested_deadline)}</span>. <span>We usually reply within two working days.</span></p></div>`;
  if (!n.deadline) return "";
  const left = Math.round((Date.parse(n.deadline) - Date.parse(today())) / 864e5);
  if (left < 0) return `<div class="banner alert">${icon("alert", 22)}<p style="flex:1"><strong><span>Applications closed on</span> ${date(n.deadline)}.</strong> <span>Professionals can no longer find or apply to this need. Ask for a later date (at least two weeks from today) and Handova will reopen it once approved.</span></p>${ask}</div>`;
  if (left <= 7) return `<div class="banner warn">${icon("clock", 22, "#7a4f0e")}<p style="flex:1"><strong><span>Applications close on</span> ${date(n.deadline)}.</strong> <span>Need more time to find someone? Ask for a later date.</span></p>${ask}</div>`;
  return "";
}
export function deadlineDialog(id, current) {
  openDialog("Ask for a later apply-by date", `<form class="form" data-form="need-deadline" data-id="${e(id)}">
    <p><span>Choose a date at least two weeks from today, so professionals have time to find the need and apply.</span> <span>Handova approves the new date; until then the current one stays.</span></p>
    ${current ? `<p class="small muted"><span>Current date:</span> ${date(current)}</p>` : ""}
    ${field("deadline", "New apply-by date", { type: "date", required: true, attrs: `min="${fromToday(14)}" max="${fromToday(180)}"` })}
    ${formEnd("Send to Handova", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitDeadline(form) {
  await withForm(form, async (fd) => {
    await result(db.rpc("request_need_deadline", { p_need: form.dataset.id, p_deadline: val(fd, "deadline") }));
    closeDialog();
    toast("Sent. Handova will review your new date.");
    go(location.hash);
  });
}
