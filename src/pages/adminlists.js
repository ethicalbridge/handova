// Handova only: the records behind each number on the Admin page, with actions where they make sense.
import { db, state, result, e, openDialog, closeDialog, toast, go, withForm, val, PROFILE_COLS, errorMessage } from "../core.js";
import { icon, eyebrow, back, empty, pill, status, field, formEnd, btn, NEED_STATE } from "../ui.js";
import { date, experienceLabel, STUDY_LEVELS } from "../utils.js";
import { config } from "../config.js";
import { loadReports, sortReports, reportSummary, targetLink, refOf, REASONS } from "./admin.js";

// Where a need is, from draft to handed over. Shared with the overview on the Admin page so the two never drift apart.
// `prog` is the public_need_progress rows; without them (the rpc failed) the stage falls back to the need's status.
// A declined need goes back to draft with declined_at set and can't be sent again: it is "Rejected", not a draft (14 Dec 2026).
export const needStage = (n, prog = []) => n.status === "draft" && n.declined_at ? "rejected" : ["draft", "pending"].includes(n.status) ? n.status : prog.find((p) => p.need_id === n.id)?.state || (n.status === "open" ? "open" : "closed");
const STAFF = { none: "Volunteers only", "1-5": "1–5 paid staff", "6-20": "6–20 paid staff", "21-50": "21–50 paid staff", "50+": "More than 50 paid staff" };
export const LISTS = {
  people: "Everyone who signed up",
  organisations: "Registered organisations",
  professionals: "Registered professionals",
  students: "Registered students",
  universities: "Registered universities",
  needs: "Needs",
  contributions: "Contributions",
  followups: "Six-month follow-ups",
  reports: "Reports",
  activity: "Activity log",
};

// Each list page is about one topic only (16 Nov 2026): its own title, a line saying what it shows, its own filters and
// search. A separate "Switch list" bar at the very top moves between the lists, kept apart from the filters below so it
// never reads as part of the selection.
const SHORT = { people: "All", organisations: "Organisations", professionals: "Professionals", students: "Students", universities: "Universities", needs: "Needs", contributions: "Contributions", followups: "Follow-ups", reports: "Reports", activity: "Activity log" };
const INTRO = {
  people: ["Every account, from sign-up to contributing, with what each person still needs to do.", "Search people by name, email or organisation"],
  organisations: ["Every organisation that registered, with its review status, needs and contributions.", "Search organisations by name or country"],
  professionals: ["Every professional profile, with its review and identity status.", "Search professionals by name, skill or country"],
  students: ["Students who registered, with their study details.", "Search students by name, email or university"],
  universities: ["Universities and colleges that asked to partner with Handova.", "Search universities by name, country or contact"],
  needs: ["Every need organisations sent, with its status and applications.", "Search needs by title or organisation"],
  contributions: ["Every contribution, from the agreement to the handover.", "Search contributions by need, organisation or professional"],
  followups: ["Six-month follow-ups after a contribution was handed over.", "Search follow-ups by need, organisation or professional"],
  reports: ["Every concern reported, with its reference and status.", "Search reports by reference or words"],
  activity: ["What Handova admins did, and when.", "Search the activity log"],
};

export async function adminList(kind, params) {
  if (!state.user) return { redirect: "#signin?next=%23admin" };
  if (!state.isAdmin) return { title: "Admin", html: `<div class="wrap page-head">${eyebrow("Admin")}<h1>Administrators only</h1></div>` };
  if (kind === "signups") return { redirect: "#admin-list/people?show=unfinished" };
  if (!LISTS[kind]) return { redirect: "#admin" };
  const show = params.get("show") || "";
  const qtext = (params.get("q") || "").trim().toLowerCase();
  let rows = [], filters = [], body = "";
  const chips = (list) => `<nav class="al-chips" aria-label="Filter">${list.map(([k, label, n]) => `<a href="#admin-list/${kind}${k ? `?show=${k}` : ""}" ${show === k ? 'aria-current="page"' : ""}>${label} <span>${n}</span></a>`).join("")}</nav>`;
  const match = (...parts) => !qtext || parts.filter(Boolean).join(" ").toLowerCase().includes(qtext);

  if (kind === "organisations") {
    const [orgs, members, needs, engs] = await Promise.all([
      result(db.from("organisations").select("*").order("created_at", { ascending: false })),
      result(db.from("organisation_members").select("organisation_id,full_name,role")).catch(() => []),
      result(db.from("needs").select("id,organisation_id,status")).catch(() => []),
      result(db.from("engagements").select("id,organisation_id,status")).catch(() => []),
    ]);
    const by = (s) => orgs.filter((o) => o.status === s).length;
    filters = [["", "All", orgs.length], ["approved", "Approved", by("approved")], ["pending", "Under review", by("pending")], ["changes_requested", "Changes requested", by("changes_requested")], ["suspended", "Suspended", by("suspended")], ["rejected", "Not approved", by("rejected")]];
    rows = orgs.filter((o) => (!show || o.status === show) && match(o.name, o.country, o.city, o.org_type));
    body = rows.map((o) => {
      const m = members.filter((x) => x.organisation_id === o.id), nd = needs.filter((x) => x.organisation_id === o.id), en = engs.filter((x) => x.organisation_id === o.id);
      const acts = [
        o.status !== "approved" ? `<button class="btn sm" type="button" data-action="admin-org" data-id="${o.id}" data-decision="approved">${o.status === "suspended" ? "Reactivate" : "Approve"}</button>` : "",
        o.status === "pending" ? `<button class="btn secondary sm" type="button" data-action="admin-org" data-id="${o.id}" data-decision="changes_requested">Ask for details</button>` : "",
        o.status === "approved" ? `<button class="btn secondary sm" type="button" data-action="admin-org" data-id="${o.id}" data-decision="suspended">Suspend</button>` : "",
        btn("All details and edit", `#admin-org/${o.id}`, "secondary sm"),
        `<button class="btn secondary sm danger-outline" type="button" data-action="admin-org-delete" data-id="${o.id}" data-name="${e(o.name)}" ${en.length ? `data-blocked="1"` : ""}>Delete</button>`,
      ].join("");
      return `<div class="al-row"><div class="row" style="--gap:12px;align-items:flex-start;flex-wrap:nowrap;min-width:0">${o.logo_url ? `<img class="al-logo" src="${e(o.logo_url)}" alt="" width="44" height="44">` : `<span class="al-logo al-logo-empty">${icon("home", 20)}</span>`}
        <div class="stack" style="--gap:4px;min-width:0"><div class="row" style="--gap:8px"><a href="#admin-org/${o.id}" style="font-weight:700" data-no-i18n>${e(o.name)}</a>${status(o.status)}</div>
        <span class="small muted">${[e([o.city, o.country].filter(Boolean).join(", ")), e(o.org_type || ""), o.staff_size ? STAFF[o.staff_size] : "", `registered ${date(o.created_at)}`].filter(Boolean).join(" · ")}</span>
        <span class="small muted">${m.length ? `<span data-no-i18n>${e(m.map((x) => x.full_name || "Member").join(", "))}</span>` : "No members"} · ${nd.length} ${nd.length === 1 ? "need" : "needs"} (${nd.filter((x) => x.status === "open").length} open) · ${en.length} ${en.length === 1 ? "contribution" : "contributions"}</span>
        ${o.website || o.ethical_bridge_url ? `<span class="small">${o.website ? `<a href="${e(o.website)}" target="_blank" rel="noopener noreferrer">Website <span class="visually-hidden">(opens in a new tab)</span></a>` : ""}${o.website && o.ethical_bridge_url ? " · " : ""}${o.ethical_bridge_url ? `<a href="${e(o.ethical_bridge_url)}" target="_blank" rel="noopener noreferrer">Ethical Bridge page <span class="visually-hidden">(opens in a new tab)</span></a>` : ""}</span>` : ""}</div></div>
        <div class="al-actions">${acts}</div></div>`;
    }).join("");
  }

  if (kind === "professionals") {
    const profs = await result(db.from("profiles").select(PROFILE_COLS).order("created_at", { ascending: false }));
    const pub = (p) => p.published && p.review_status === "approved";
    filters = [["", "All", profs.length], ["approved", "Approved and public", profs.filter(pub).length], ["pending", "Under review", profs.filter((p) => p.review_status === "pending").length], ["changes_requested", "Changes requested", profs.filter((p) => p.review_status === "changes_requested").length], ["rejected", "Not approved", profs.filter((p) => p.review_status === "rejected").length], ["draft", "Private drafts", profs.filter((p) => !p.published).length], ["verified", "ID verified", profs.filter((p) => p.id_status === "approved").length], ["closed", "Closed profiles", profs.filter((p) => p.closed_at).length]];
    rows = profs.filter((p) => (!show || (show === "approved" ? pub(p) : show === "draft" ? !p.published : show === "verified" ? p.id_status === "approved" : show === "closed" ? !!p.closed_at : p.review_status === show)) && match(p.name, p.headline, p.country, (p.skills || []).join(" ")));
    body = rows.map((p) => `<div class="al-row"><div class="stack" style="--gap:4px;min-width:0"><div class="row" style="--gap:8px"><a href="#profile/${p.user_id}" style="font-weight:700" data-no-i18n>${e(p.name)}</a>${pub(p) ? pill("Public") : status(p.published ? p.review_status : "draft")}${p.id_status === "approved" ? pill("ID verified") : ""}</div>
      <span class="small muted" data-no-i18n>${e(p.headline || "")}</span><span class="small muted">${[e(p.country || ""), `${p.hours_available || 0} h a month`, `joined ${date(p.created_at)}`, p.closed_at ? `closed ${date(p.closed_at)}` : ""].filter(Boolean).join(" · ")}</span></div>
      <div class="al-actions">${p.review_status === "pending" ? `<button class="btn sm" type="button" data-action="admin-profile" data-id="${p.user_id}" data-decision="approved">Approve</button><button class="btn secondary sm" type="button" data-action="admin-profile" data-id="${p.user_id}" data-decision="changes_requested">Ask for changes</button>` : ""}${btn("View profile", `#profile/${p.user_id}`, "secondary sm")}<button class="btn secondary sm" type="button" data-action="admin-suspend" data-id="${p.user_id}">Suspend…</button>${p.user_id === state.user.id ? "" : `<button class="btn secondary sm danger-outline" type="button" data-action="admin-delete-account" data-id="${p.user_id}" data-name="${e(p.name)}">Delete account…</button>`}</div></div>`).join("");
  }

  if (kind === "universities") {
    // Partner universities (13 Nov 2026): places agreed and the period, and the students linked to each one.
    // What each university sent through the For universities form (16 Nov 2026), newest first.
    const [unis, sent] = await Promise.all([result(db.rpc("admin_universities")).catch(() => []),
      result(db.from("university_interests").select("id,created_at,name,role,university,country,email,interest,message,university_id").order("created_at", { ascending: false })).catch(() => [])]);
    const by = (st) => unis.filter((u) => u.status === st).length;
    const interested = unis.filter((u) => u.interests > 0).sort((a, b) => String(a.interest_at).localeCompare(String(b.interest_at)));
    filters = [["", "All", unis.length], ["interest", "Expressed interest", interested.length], ["partner", "Agreement signed", by("partner")], ["prospect", "No agreement yet", by("prospect")], ["ended", "Ended", by("ended")]];
    rows = (show === "interest" ? interested : unis.filter((u) => !show || u.status === show)).filter((u) => match(u.name, u.country, u.contact_name, ...sent.filter((x) => x.university_id === u.id).flatMap((x) => [x.name, x.email])));
    const note = show === "interest" ? "In the order they first registered, which is the order we invite them to the pilot. Open a university to see everything they sent." : "A student who picks a university with a signed agreement, or signs up through its link, is linked to it and uses one place.";
    body = `<p class="small muted">${note}</p>` + rows.map((u) => uniRow(u, sent.filter((x) => x.university_id === u.id), show === "interest" ? interested.indexOf(u) + 1 : 0)).join("");
  }

  if (kind === "students") {
    const studs = await result(db.rpc("admin_students")).catch(() => []);
    const linked = (x) => !!x.university_id;
    const waiting = (x) => /^student_/.test(x.experience_level || "") && (!x.starts_on || x.starts_on > new Date().toISOString().slice(0, 10));
    filters = [["", "All", studs.length], ["partner", "At a partner university", studs.filter(linked).length], ["other", "Other universities", studs.filter((x) => !linked(x)).length], ["sharing", "Sharing progress", studs.filter((x) => x.share_with_university).length], ["no_profile", "No profile yet", studs.filter((x) => x.profile_status === "no_profile").length], ["waiting", "Waiting list", studs.filter(waiting).length]];
    rows = studs.filter((x) => (!show || (show === "partner" ? linked(x) : show === "other" ? !linked(x) : show === "sharing" ? x.share_with_university : show === "waiting" ? waiting(x) : x.profile_status === show)) && match(x.name, x.email, x.university_name, x.study_programme));
    body = `<p class="small muted">In registration order: number 1 signed up first. Open places in phases with “Open place”, following up to 5 per university and half for lower-income countries.</p>` + rows.map(studentRow).join("");
  }

  if (kind === "people") {
    // Every account and where it is (27 Oct 2026): from sign-up to contributing, so nobody is lost half-way.
    const all = await result(db.rpc("admin_people")).catch(() => []);
    const G = PEOPLE_GROUPS;
    filters = [["", "All", all.length], ...Object.entries(G).map(([k, [label, stages]]) => [k, label, all.filter((x) => stages(x)).length])];
    rows = all.filter((x) => (!show || G[show]?.[1](x)) && match(x.name, x.email, x.organisation_name));
    body = `<p class="small muted">Unfinished sign-ups get reminders automatically by notification and email, one day after sign-up and again a week later. You can also send one now.</p>` + rows.map(personRow).join("");
  }

  if (kind === "needs") {
    const [needs, prog] = await Promise.all([
      result(db.from("needs").select("id,title,status,hours,deadline,requested_deadline,created_at,approved_at,declined_at,review_note,organisation_id,organisation:organisations(name)").order("created_at", { ascending: false })),
      result(db.rpc("public_need_progress")).catch(() => []),
    ]);
    // Where each need is (27 Oct 2026): review, open, applications, chosen, in progress, handed over, apply-by date passed.
    for (const n of needs) { n.stage = needStage(n, prog); n.applicants = prog.find((x) => x.need_id === n.id)?.applicants || 0; }
    const by = (s) => needs.filter((n) => n.stage === s).length;
    filters = [["", "All", needs.length], ["pending", "Waiting for review", by("pending")], ["draft", "Drafts", by("draft")], ["open", "Open, no applications yet", by("open")], ["applications", "Open, professionals applied", by("applications")], ["open_more", "Open, more places left", by("open_more")], ["deadline_passed", "Apply-by date passed", by("deadline_passed")], ["chosen", "Professional chosen", by("chosen")], ["in_progress", "In progress", by("in_progress")], ["handed_over", "Handed over", by("handed_over")], ["closed", "Closed", by("closed")], ["rejected", "Rejected", by("rejected")]];
    rows = needs.filter((n) => (!show || n.stage === show) && match(n.title, n.organisation?.name));
    body = rows.map((n) => `<div class="al-row"><div class="stack" style="--gap:4px;min-width:0"><div class="row" style="--gap:8px"><a href="#need/${n.id}" style="font-weight:700" data-no-i18n>${e(n.title)}</a>${["draft", "pending"].includes(n.stage) ? status(n.status) : pill(...(NEED_STATE[n.stage] || ["Closed", "grey"]))}${n.requested_deadline ? pill("New date waiting for you", "clay") : ""}</div><span class="small muted"><span data-no-i18n>${e(n.organisation?.name || "")}</span> · ${n.hours} hours · created ${date(n.created_at)}${n.approved_at ? ` · approved ${date(n.approved_at)}` : ""}${n.stage === "rejected" ? ` · rejected ${date(n.declined_at)}` : ""}${n.deadline ? ` · apply by ${date(n.deadline)}` : ""}${n.applicants ? ` · ${n.applicants} ${n.applicants === 1 ? "application" : "applications"}` : ""}</span>${n.stage === "rejected" && n.review_note ? `<details class="small"><summary>Why it was rejected</summary><p style="white-space:pre-line" data-no-i18n>${e(n.review_note)}</p></details>` : ""}</div><div class="al-actions">${btn("View need", `#need/${n.id}`, "secondary sm")}${n.status === "open" || n.status === "pending" ? `<button class="btn secondary sm" type="button" data-action="admin-takedown" data-id="${n.id}">Take down…</button>` : ""}</div></div>`).join("");
  }

  if (kind === "reports") {
    // Every report, open or closed, with its reference (A17). Each row opens its case record.
    const all = sortReports(await loadReports());
    const open = all.filter((r) => r.status !== "resolved");
    filters = [["", "All", all.length], ["open", "Open", open.length], ["resolved", "Resolved", all.length - open.length], ["child", "Child cases", all.filter((r) => r.child_case).length]];
    const ref = qtext.replace(/^#/, "").toUpperCase();
    rows = all.filter((r) => (!show || (show === "open" ? r.status !== "resolved" : show === "resolved" ? r.status === "resolved" : !!r.child_case))
      && (!qtext || (r.reference || refOf(r.id)).startsWith(ref) || match(r.details, r.reporter_name, r.reporter_email, r.admin_note)));
    body = rows.map((r) => `<div class="al-row"><div class="stack" style="--gap:6px;min-width:0">${reportSummary(r)}${r.admin_note ? `<p class="small muted" style="white-space:pre-line"><span>Handova note:</span> <span data-no-i18n>${e(r.admin_note)}</span></p>` : ""}</div>
      <div class="al-actions"><button class="btn sm" type="button" data-action="admin-case" data-id="${r.id}">Case record…</button>${targetLink(r) ? btn("Open what was reported", targetLink(r), "secondary sm") : ""}${r.status === "resolved" ? `<button class="btn secondary sm" type="button" data-action="admin-report-reopen" data-id="${r.id}">Reopen…</button>` : `<button class="btn secondary sm" type="button" data-action="admin-report-resolve" data-id="${r.id}">Resolve…</button>`}</div></div>`).join("");
  }

  if (kind === "activity") {
    // Every admin decision, newest first: who decided, what changed, and the note (B9, 20 Oct 2026).
    const acts = await result(db.from("admin_actions").select("id,admin_id,action,target_type,target_id,detail,created_at").order("created_at", { ascending: false }).limit(300)).catch(() => []);
    const kinds = [...new Set(acts.map((a) => a.target_type))];
    filters = [["", "All", acts.length], ...kinds.map((k) => [k, k.charAt(0).toUpperCase() + k.slice(1), acts.filter((a) => a.target_type === k).length])];
    // Who or what each row is about (A24): names looked up now, falling back to the name saved with the decision.
    const ids = (t) => [...new Set(acts.filter((a) => t.includes(a.target_type) && a.target_id).map((a) => a.target_id))];
    const [pp, nn, oo, ee] = await Promise.all([
      ids(["profile"]).length ? result(db.from("profiles").select("user_id,name").in("user_id", ids(["profile"]))).catch(() => []) : [],
      ids(["need"]).length ? result(db.from("needs").select("id,title").in("id", ids(["need"]))).catch(() => []) : [],
      ids(["organisation"]).length ? result(db.from("organisations").select("id,name").in("id", ids(["organisation"]))).catch(() => []) : [],
      ids(["engagement", "contribution"]).length ? result(db.from("engagements").select("id,scope").in("id", ids(["engagement", "contribution"]))).catch(() => []) : [],
    ]);
    const about = (a) => { const d = a.detail || {}, id = a.target_id;
      if (a.target_type === "profile") return pp.find((x) => x.user_id === id)?.name || d.name || "";
      if (a.target_type === "need") return nn.find((x) => x.id === id)?.title || d.title || "";
      if (a.target_type === "organisation") return oo.find((x) => x.id === id)?.name || d.name || "";
      if (["engagement", "contribution"].includes(a.target_type)) { const x = ee.find((y) => y.id === id); return x ? [x.scope?.need_title, x.scope?.talent].filter(Boolean).join(" · ") : d.need_title || ""; }
      if (a.target_type === "report") return [d.reference || (id ? refOf(id) : ""), REASONS[d.reason] || ""].filter(Boolean).join(" · ");
      return d.name || d.title || ""; };
    const link = (a) => a.target_type === "profile" ? `#profile/${a.target_id}` : a.target_type === "need" ? `#need/${a.target_id}` : ["engagement", "contribution"].includes(a.target_type) ? `#agreement/${a.target_id}` : a.target_type === "organisation" ? `#admin-org/${a.target_id}` : a.target_type === "report" ? `#admin-list/reports?q=${refOf(a.target_id)}` : a.target_type === "signal" && a.detail?.link ? a.detail.link : "#admin";
    rows = acts.filter((a) => (!show || a.target_type === show) && match(a.action, JSON.stringify(a.detail || {}), about(a)));
    const LABEL = { cv_entries_restored: "Impact CV entries restored", cv_entry_hidden: "Impact CV entry hidden", cv_entry_restored: "Impact CV entry restored", id_video_not_verified: "Identity not verified on a video call", id_confirmed_video_call: "Identity confirmed on a video call" };
    const label = (a) => LABEL[a.action] || String(a.action || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
    body = rows.map((a) => { const d = a.detail || {}; const what = about(a); const note = d.note || (a.target_type === "report" ? "" : d.reason) || "";
      return `<div class="al-row"><div class="stack" style="--gap:4px;min-width:0"><div class="row" style="--gap:8px"><a href="${link(a)}" style="font-weight:700">${e(label(a))}</a>${d.from || d.to ? `<span class="small muted">${e(d.from || "—")} → ${e(d.to || "—")}</span>` : ""}</div>
        ${what ? `<span class="small" data-no-i18n style="font-weight:600">${e(what)}</span>` : ""}<span class="small muted">${date(a.created_at, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>${note ? `<span class="small"><strong>Note:</strong> <span data-no-i18n>${e(note)}</span></span>` : ""}</div></div>`; }).join("") || `<p class="muted">No admin decisions recorded yet.</p>`;
  }

  if (kind === "contributions" || kind === "followups") {
    const engs = await result(db.from("engagements").select("id,status,scope,created_at,completed_at,ended_at,end_reason,followup_due,followup_in_use,followup_answered_at,organisation_id,user_id,hidden_by_handova").order("created_at", { ascending: false }));
    if (kind === "contributions") {
      const by = (s) => engs.filter((x) => x.status === s).length;
      filters = [["", "All started", engs.length], ["awaiting_signatures", "Awaiting signatures", by("awaiting_signatures")], ["active", "In progress", by("active")], ["completed", "Completed", by("completed")], ["ended", "Ended early", by("ended")]];
      rows = engs.filter((x) => (!show || x.status === show) && match(x.scope?.need_title, x.scope?.organisation, x.scope?.talent));
    } else {
      const done = engs.filter((x) => x.status === "completed");
      filters = [["", "All completed", done.length], ["yes", "Still in use", done.filter((x) => x.followup_in_use === true).length], ["no", "Not in use", done.filter((x) => x.followup_in_use === false).length], ["due", "Waiting for an answer", done.filter((x) => x.followup_answered_at == null).length]];
      rows = done.filter((x) => (!show || (show === "yes" ? x.followup_in_use === true : show === "no" ? x.followup_in_use === false : x.followup_answered_at == null)) && match(x.scope?.need_title, x.scope?.organisation, x.scope?.talent));
    }
    body = rows.map((x) => `<div class="al-row"><div class="stack" style="--gap:4px;min-width:0"><div class="row" style="--gap:8px"><a href="#agreement/${x.id}" style="font-weight:700" data-no-i18n>${e(x.scope?.need_title || "Contribution")}</a>${status(x.status)}${kind === "followups" ? (x.followup_answered_at ? pill(x.followup_in_use ? "Still in use" : "Not in use", x.followup_in_use ? "" : "grey") : pill(x.followup_due ? `Due ${date(x.followup_due)}` : "Not scheduled", "ochre")) : ""}</div>
      <span class="small muted"><span data-no-i18n>${e(x.scope?.organisation || "")}</span> · <a href="#profile/${x.user_id}" data-no-i18n>${e(x.scope?.talent || "")}</a> · ${x.scope?.hours || "?"} hours · started ${date(x.created_at)}${x.completed_at ? ` · completed ${date(x.completed_at)}` : ""}${x.ended_at ? ` · ended ${date(x.ended_at)}` : ""}</span>
      ${x.end_reason ? `<span class="small"><strong>Reason:</strong> <span data-no-i18n>${e(x.end_reason)}</span></span>` : ""}</div><div class="al-actions">${btn("Agreement", `#agreement/${x.id}`, "secondary sm")}${kind === "contributions" && x.status === "active" ? `<button class="btn secondary sm" type="button" data-action="admin-contrib-close" data-id="${x.id}" data-title="${e(x.scope?.need_title || "")}">Close for them</button>` : ""}${kind === "contributions" && x.status === "completed" ? (x.hidden_by_handova ? `<button class="btn secondary sm" type="button" data-action="admin-restore-cv" data-id="${x.id}">Restore CV entry…</button>` : `<button class="btn secondary sm" type="button" data-action="admin-hide-cv" data-id="${x.id}">Hide CV entry…</button>`) : ""}${kind === "contributions" ? `<button class="btn secondary sm danger-outline" type="button" data-action="admin-contrib-delete" data-id="${x.id}" data-title="${e(x.scope?.need_title || "")}">Delete</button>` : ""}</div></div>`).join("");
  }

  const html = `<div class="wrap" style="padding-block:var(--page-top) var(--section-gap)"><div class="stack" style="--gap:20px">
    <div class="al-switch">${back("Back to admin", "#admin")}<nav aria-label="Switch list"><span class="al-switch-label">Switch list</span>${Object.keys(LISTS).map((k) => `<a href="#admin-list/${k}" ${k === kind ? 'aria-current="page"' : ""}${k === "reports" ? ' class="al-report"' : ""}>${k === "reports" ? `${icon("flag", 15)}<span>${SHORT[k]}</span>` : SHORT[k]}</a>`).join("")}</nav></div>
    <div class="stack" style="--gap:8px">${eyebrow("Admin")}<h1 style="font-size:clamp(2rem,3.6vw,3rem)">${LISTS[kind]}</h1><p class="lead" style="max-width:none">${INTRO[kind]?.[0] || ""}</p></div>
    ${kind === "reports" ? `<div class="row between" style="align-items:center">${chips(filters)}<button class="btn secondary sm" type="button" data-action="admin-record-report">Record an emailed report</button></div>` : kind === "universities" ? `<div class="row between" style="align-items:center">${chips(filters)}<button class="btn sm" type="button" data-action="admin-uni">${icon("plus", 16)}<span>Add a university</span></button></div>` : chips(filters)}
    <form class="al-search" data-al-search><label class="visually-hidden" for="al-q">Search</label><input id="al-q" type="search" name="q" value="${e(params.get("q") || "")}" placeholder="${INTRO[kind]?.[1] || "Search"}"></form>
    <section class="card">${rows.length ? `<p class="small muted">${rows.length} ${rows.length === 1 ? "record" : "records"}</p>${body}` : empty("Nothing here", "No records match this view.")}</section>
  </div></div>`;
  return {
    title: LISTS[kind], html,
    after: () => {
      const f = document.querySelector("[data-al-search]");
      f?.addEventListener("submit", (ev) => { ev.preventDefault(); const p = new URLSearchParams(); if (show) p.set("show", show); const v = f.q.value.trim(); if (v) p.set("q", v); location.hash = `#admin-list/${kind}${p.toString() ? `?${p}` : ""}`; });
    },
  };
}

// When the server refuses a deletion because a report is still open (A20), say so plainly and link to the reports.
function reportBlock(form, err, what) {
  const msg = errorMessage(err);
  if (!/report/i.test(msg)) throw err;
  form.querySelector(".report-block")?.remove();
  form.querySelector(".form-error")?.insertAdjacentHTML("beforebegin", `<div class="banner alert report-block" role="alert"><p><strong>${what === "organisation" ? "This organisation has an open report." : "This contribution has an open report."}</strong> <span>Records linked to an open report are evidence, so they can’t be deleted. Resolve the report first.</span></p><p><a href="#admin-list/reports?show=open">See open reports</a></p><p class="small" data-no-i18n>${e(msg)}</p></div>`);
  throw Object.assign(Error("Resolve the open report first."), { quiet: true });
}

export function deleteOrgDialog(id, name, blocked) {
  if (blocked) {
    openDialog("This organisation has contributions", `<p><span>Professionals rely on contribution records for their impact CVs, and signed agreements are kept for six years.</span> <span>If its contributions were tests, delete them first in Contributions, then delete the organisation. Otherwise, suspend it: its page and needs go offline and its team can’t post new needs.</span></p><div class="row" style="--gap:8px;margin-top:16px"><a class="btn secondary" href="#admin-list/contributions?q=${encodeURIComponent(name)}">See its contributions</a><button class="btn" type="button" data-action="admin-org" data-id="${e(id)}" data-decision="suspended">Suspend</button><button class="btn secondary" type="button" data-action="close">Cancel</button></div>`);
    return;
  }
  openDialog("Delete this organisation?", `<form class="form" data-form="admin-org-delete" data-id="${e(id)}">
    <p><span>This permanently removes the organisation, its needs, applications and conversations.</span> <span>Anyone who applied to an open need is told it has closed, and the team is notified.</span> <span>The members’ personal accounts are not deleted. This can’t be undone.</span></p>
    ${field("reason", "Reason, shared with the organisation (optional)", { type: "textarea", attrs: 'maxlength="600"' })}
    ${field("confirm", `Type the organisation’s name to confirm: ${e(name)}`, { required: true, attrs: 'autocomplete="off"' })}
    ${formEnd("Delete organisation", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`).replace('class="btn"', 'class="btn danger"')}</form>`);
}
export async function submitDeleteOrg(form) {
  await withForm(form, async (fd) => {
    await result(db.rpc("admin_delete_organisation", { p_org: form.dataset.id, p_confirm: val(fd, "confirm"), p_reason: val(fd, "reason") })).catch((err) => reportBlock(form, err, "organisation"));
    closeDialog();
    toast("Organisation deleted.");
    go(location.hash);
  });
}

// When an organisation stops responding, Handova can close the contribution: approved hours stay on the professional's record.
export function closeContribDialog(id, title) {
  openDialog("Close this contribution for them?", `<form class="form" data-form="admin-contrib-close" data-id="${e(id)}">
    <p><strong data-no-i18n>${e(title)}</strong></p>
    <p><span>Use this when the organisation has stopped responding and the professional is left waiting.</span> <span>If the organisation approved some hours, the contribution is completed with those hours and marked “Closed by Handova”, with no endorsement.</span> <span>If no hours were approved, it is ended.</span> <span>Both sides are told, with your reason.</span></p>
    ${field("reason", "Reason (both sides will see it)", { type: "textarea", required: true, attrs: 'minlength="5" maxlength="1000"' })}
    ${formEnd("Close contribution", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitCloseContrib(form) {
  await withForm(form, async (fd) => {
    const r = await result(db.rpc("admin_close_engagement", { p_id: form.dataset.id, p_reason: val(fd, "reason") }));
    closeDialog();
    toast(r === "completed" ? "Closed. The approved hours stay on the professional’s record." : "Ended. No hours had been approved.");
    go(location.hash);
  });
}
export function deleteContribDialog(id, title) {
  openDialog("Delete this contribution?", `<form class="form" data-form="admin-contrib-delete" data-id="${e(id)}">
    <p><strong data-no-i18n>${e(title)}</strong></p>
    <p><span>Its hours, completion details and questionnaire answers are deleted, and it disappears from the professional’s impact CV.</span> <span>This can’t be undone.</span></p>
    ${field("reason", "Reason (optional)", { type: "textarea", attrs: 'maxlength="600"' })}
    <label class="check"><input type="checkbox" name="test"><span>This was a test or example. Also delete its signature records and don’t notify anyone.</span></label>
    <p class="small muted">Leave it unticked for a real contribution: both parties are told, and the signed agreement records are kept for six years.</p>
    ${field("confirm", "Type DELETE to confirm", { required: true, attrs: 'autocomplete="off"' })}
    ${formEnd("Delete contribution", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`).replace('class="btn"', 'class="btn danger"')}</form>`);
}
export async function submitDeleteContrib(form) {
  await withForm(form, async (fd) => {
    await result(db.rpc("admin_delete_contribution", { p_id: form.dataset.id, p_confirm: val(fd, "confirm"), p_reason: val(fd, "reason"), p_test: fd.has("test") })).catch((err) => reportBlock(form, err, "contribution"));
    closeDialog();
    toast("Contribution deleted.");
    go(location.hash);
  });
}

// ---------- Students and universities ----------
const UNI_STATUS = { partner: ["Agreement signed", ""], prospect: ["No agreement yet", "grey"], ended: ["Ended", "grey"] };
const STUDENT_STATUS = { no_profile: ["No profile yet", "grey"], draft: ["Private draft", "grey"], pending: ["Under review", "clay"], changes_requested: ["Changes requested", "clay"], public: ["Public", ""], closed: ["Closed", "grey"], rejected: ["Not approved", "grey"] };
const signupLink = (code) => `${config.siteUrl}#join?role=student&uni=${encodeURIComponent(code)}`;
const INTEREST_LABEL = { pilot: "A Founding Partner pilot from January 2027", share: "Sharing Handova with our students", other: "Something else" };
// Every registration a university sent, in a fold-out list: who, how to reach them, what they want and their message.
function interestList(u, sent) {
  if (!u.interests) return "";
  const head = `<span>Expressed interest</span> <span data-no-i18n>${date(u.interest_at)}</span>${u.interests > 1 ? ` · <span data-no-i18n>${u.interests}</span> <span>times</span>` : ""}`;
  if (!sent.length) return `<span class="small">${head}: <span data-no-i18n>${e(u.last_interest || "")}</span></span>`;
  return `<details class="al-interest"><summary class="small">${head}</summary><ul>${sent.map((x) => `<li>
    <span class="small muted" data-no-i18n>${date(x.created_at)}</span>
    <strong data-no-i18n>${e(x.name)}${x.role ? ` · ${e(x.role)}` : ""}</strong>
    <span class="small"><a href="mailto:${e(x.email)}" data-no-i18n>${e(x.email)}</a>${x.country ? ` · <span data-no-i18n>${e(x.country)}</span>` : ""}${x.university && x.university !== u.name ? ` · <span data-no-i18n>${e(x.university)}</span>` : ""}</span>
    <span class="small"><span>Interested in:</span> ${INTEREST_LABEL[x.interest] || `<span data-no-i18n>${e(x.interest)}</span>`}</span>
    ${x.message ? `<p class="small al-interest-msg" data-no-i18n>${e(x.message)}</p>` : ""}</li>`).join("")}</ul></details>`;
}
function uniRow(u, sent = [], queue = 0) {
  const used = u.students || 0, left = u.seats ? u.seats - used : null;
  const places = u.seats ? `<strong>${used} of ${u.seats} places used</strong> · ${left >= 0 ? `${left} left` : `<span style="color:var(--clay)">${-left} over the agreed number</span>`}` : `<strong>${used} ${used === 1 ? "student" : "students"}</strong>`;
  const period = u.starts_on || u.ends_on ? `${u.starts_on ? date(u.starts_on) : "…"} – ${u.ends_on ? date(u.ends_on) : "…"}` : "";
  return `<div class="al-row"><div class="stack" style="--gap:4px;min-width:0">
    <div class="row" style="--gap:8px">${queue ? `<strong data-no-i18n>#${queue}</strong>` : ""}<a href="#admin-list/students?q=${encodeURIComponent(u.name)}" style="font-weight:700" data-no-i18n>${e(u.name)}</a>${pill(...UNI_STATUS[u.status] || [u.status, "grey"])}</div>
    <span class="small muted">${[u.country ? `<span data-no-i18n>${e(u.country)}</span>` : "", u.agreement_signed_on ? `agreement signed ${date(u.agreement_signed_on)}` : "", period].filter(Boolean).join(" · ")}</span>
    <span class="small">${places}${u.awaiting ? ` · ${u.awaiting} <span>still confirming their email</span>` : ""}${u.typed ? ` · ${u.typed} <span>typed this name but not linked</span>` : ""}</span>
    ${u.contact_name || u.contact_email ? `<span class="small muted" data-no-i18n>${e([u.contact_name, u.contact_email].filter(Boolean).join(" · "))}</span>` : ""}
    ${interestList(u, sent)}
    ${u.status === "partner" ? `<span class="small muted"><span>Sign-up link:</span> <span data-no-i18n>${e(signupLink(u.code))}</span></span>` : ""}
  </div><div class="al-actions">${u.status === "partner" ? `<button class="btn secondary sm" type="button" data-action="copy-link" data-url="${e(signupLink(u.code))}">${icon("link", 16)}<span>Copy sign-up link</span></button>` : ""}${btn("Students", `#admin-list/students?q=${encodeURIComponent(u.name)}`, "secondary sm")}<button class="btn secondary sm" type="button" data-action="admin-uni" data-id="${e(u.id)}">Edit</button></div></div>`;
}
function studentRow(x) {
  const [label, tone] = STUDENT_STATUS[x.profile_status] || [x.profile_status, "grey"];
  const level = STUDY_LEVELS.find(([k]) => k === x.study_level)?.[1] || "";
  const ends = x.study_end ? `ends ${date(x.study_end, { month: "short", year: "numeric" })}` : "";
  return `<div class="al-row"><div class="stack" style="--gap:4px;min-width:0">
    <div class="row" style="--gap:8px">${x.profile_status === "no_profile" ? `<strong data-no-i18n>${e(x.name || x.email)}</strong>` : `<a href="#profile/${e(x.user_id)}" style="font-weight:700" data-no-i18n>${e(x.name || x.email)}</a>`}${pill(label, tone)}${x.university_id ? pill("Partner university") : ""}${x.share_with_university ? pill("Shares progress") : ""}${x.email_confirmed ? "" : pill("Email not confirmed", "grey")}</div>
    <span class="small"><span data-no-i18n>${e(x.university_name || "")}</span>${x.university_name ? "" : "<span>University not given</span>"}${x.study_programme ? ` · <span data-no-i18n>${e(x.study_programme)}</span>` : ""}${level ? ` · ${level}` : ""}${ends ? ` · ${ends}` : ""}</span>
    <span class="small muted">${[experienceLabel(x.experience_level), `<span data-no-i18n>${e(x.email || "")}</span>`, `signed up ${date(x.signed_up_at)}`, `${Number(x.hours_approved || 0)} h approved`, `${x.contributions} ${x.contributions === 1 ? "contribution" : "contributions"}`].filter(Boolean).join(" · ")}</span>
    ${startLine(x)}
  </div><div class="al-actions">${x.profile_status === "no_profile" ? "" : `${btn("View profile", `#profile/${x.user_id}`, "secondary sm")}${/^student_/.test(x.experience_level || "") ? `<button class="btn sm" type="button" data-action="admin-student-start" data-id="${e(x.user_id)}" data-name="${e(x.name)}" data-date="${e(x.starts_on || "")}">${x.starts_on ? "Change start" : "Open place"}</button>` : ""}`}</div></div>`;
}
// Where a student stands: queue number, and whether their place is open.
function startLine(x) {
  const now = new Date().toISOString().slice(0, 10);
  const st = !/^student_/.test(x.experience_level || "") ? "" : !x.starts_on ? "<span>On the waiting list</span>" : x.starts_on > now ? `<span>Starts</span> <span data-no-i18n>${date(x.starts_on)}</span>` : `<span>Place open since</span> <span data-no-i18n>${date(x.starts_on)}</span>`;
  return `<span class="small"><strong data-no-i18n>#${x.queue}</strong>${st ? ` · ${st}` : ""}</span>`;
}
// Open a student's place: today, a later date, or back to the waiting list.
export function studentStartDialog(id, name, current) {
  const today = new Date().toISOString().slice(0, 10);
  openDialog("Open a student’s place", `<form class="form" data-form="admin-student-start" data-id="${e(id)}">
    <p><strong data-no-i18n>${e(name)}</strong></p>
    <p class="muted">From this date the student can apply to needs and be invited. They get a notification now.</p>
    <div class="form-grid">${field("starts_on", "Start date", { type: "date", value: current || today, required: true, full: true })}</div>
    ${formEnd("Save", `${current ? `<button class="btn secondary" type="button" data-action="admin-student-wait" data-id="${e(id)}">Back to the waiting list</button>` : ""}<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitStudentStart(form) {
  await withForm(form, async (fd) => {
    await result(db.rpc("admin_set_student_start", { p_user: form.dataset.id, p_date: val(fd, "starts_on") }));
    closeDialog(); toast("Start date saved. The student has been notified."); go(location.hash);
  });
}
export async function studentBackToList(id) {
  try { await result(db.rpc("admin_set_student_start", { p_user: id, p_date: null })); closeDialog(); toast("Back on the waiting list."); go(location.hash); }
  catch (err) { toast(errorMessage(err)); }
}
// Add or edit a university: the agreement, places and period, and the code in its sign-up link.
const slug = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
export async function uniDialog(id) {
  const u = id ? await result(db.from("universities").select("*").eq("id", id).maybeSingle()).catch(() => null) : null;
  if (id && !u) return toast("We couldn’t load this university. Please try again.");
  const v = u || {};
  const opt = (k, label) => `<option value="${k}" ${(v.status || "prospect") === k ? "selected" : ""}>${label}</option>`;
  openDialog(u ? "Edit university" : "Add a university", `<form class="form" data-form="admin-uni" data-id="${e(id || "")}">
    <div class="form-grid">
      ${field("name", "University or college", { value: v.name || "", required: true, full: true, attrs: 'maxlength="200"' })}
      ${field("country", "Country", { value: v.country || "", attrs: 'maxlength="80"' })}
      <label class="field" for="f-status"><span>Status</span><select id="f-status" name="status">${opt("prospect", "No agreement yet")}${opt("partner", "Agreement signed")}${opt("ended", "Ended")}</select></label>
      ${field("agreement_signed_on", "Agreement signed on", { type: "date", value: v.agreement_signed_on || "" })}
      ${field("seats", "Student places agreed", { type: "number", value: v.seats ?? "", attrs: 'min="1" max="100000" step="1"', hint: "Leave empty for no limit." })}
      ${field("starts_on", "From", { type: "date", value: v.starts_on || "" })}
      ${field("ends_on", "To", { type: "date", value: v.ends_on || "", hint: "After this date, new students can’t pick it." })}
      ${field("code", "Code in the sign-up link", { value: v.code || "", attrs: 'maxlength="60" pattern="[a-z0-9-]{3,60}"', hint: "Lower-case letters, numbers and hyphens. Made from the name if empty." })}
      ${field("contact_name", "Contact at the university", { value: v.contact_name || "", attrs: 'maxlength="160"' })}
      ${field("contact_email", "Contact email", { type: "email", value: v.contact_email || "", attrs: 'maxlength="254"' })}
      ${field("notes", "Notes (only Handova sees them)", { type: "textarea", value: v.notes || "", full: true, attrs: 'maxlength="4000" rows="3"' })}
    </div>
    ${formEnd(u ? "Save" : "Add university", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitUni(form) {
  await withForm(form, async (fd) => {
    if (!form.checkValidity()) { form.reportValidity(); throw Error("Please check the highlighted fields."); }
    const row = { name: val(fd, "name"), country: val(fd, "country"), status: val(fd, "status"), agreement_signed_on: val(fd, "agreement_signed_on") || null, seats: val(fd, "seats") ? Number(val(fd, "seats")) : null, starts_on: val(fd, "starts_on") || null, ends_on: val(fd, "ends_on") || null, code: val(fd, "code") || slug(val(fd, "name")), contact_name: val(fd, "contact_name"), contact_email: val(fd, "contact_email"), notes: val(fd, "notes") };
    if (row.code.length < 3) row.code = `${row.code}-uni`.replace(/^-/, "");
    if (row.starts_on && row.ends_on && row.ends_on < row.starts_on) throw Error("The end date is before the start date.");
    if (row.status === "partner" && !row.agreement_signed_on) throw Error("Add the date the agreement was signed.");
    const id = form.dataset.id;
    if (id) await result(db.from("universities").update(row).eq("id", id));
    else await result(db.from("universities").insert(row));
    closeDialog();
    toast(id ? "University saved." : "University added.");
    go(location.hash);
  });
}

// ---------- Everyone who signed up: the stage each account is at ----------
export const PERSON_STAGE = {
  unconfirmed: ["Email not confirmed", "grey", "Signed up but hasn’t clicked the confirmation link in the email."],
  no_profile: ["No profile yet", "ochre", "Confirmed their email but hasn’t created a profile."],
  not_sent: ["Profile not sent for review", "ochre", "Created a profile but kept it private, so it hasn’t reached you."],
  pending: ["Waiting for your review", "clay", "Sent their profile for review. Approve it or ask for changes in Admin."],
  changes: ["Changes requested", "ochre", "You asked for changes; waiting for them to update and send it again."],
  public: ["Approved and public", "", "Can apply to needs and be invited."],
  unpublished: ["Approved, hidden by them", "grey", "Approved, but they unpublished their profile."],
  rejected: ["Not approved", "grey", ""],
  closed: ["Profile closed", "grey", ""],
  org_not_started: ["Organisation not set up", "ochre", "Signed up as an organisation but hasn’t added its details."],
  org_pending: ["Organisation waiting for your review", "clay", "Approve it or ask for details in Admin."],
  org_changes: ["Organisation: details requested", "ochre", "You asked for more details; waiting for them."],
  org_approved: ["Organisation approved", "", "Can post needs."],
  org_suspended: ["Organisation suspended", "grey", ""],
  org_rejected: ["Organisation not approved", "grey", ""],
  suspended: ["Suspended", "grey", ""],
  admin: ["Handova admin", "", ""],
};
const UNFINISHED = ["unconfirmed", "no_profile", "not_sent", "org_not_started"];
export const PEOPLE_GROUPS = {
  unfinished: ["Unfinished", (x) => UNFINISHED.includes(x.stage)],
  review: ["Waiting for your review", (x) => ["pending", "org_pending"].includes(x.stage)],
  changes: ["Changes requested", (x) => ["changes", "org_changes"].includes(x.stage)],
  professionals: ["Approved professionals", (x) => x.stage === "public"],
  organisations: ["Approved organisations", (x) => x.stage === "org_approved"],
  working: ["Working on a contribution", (x) => x.contributions_active > 0],
  applied: ["Waiting on an application", (x) => x.applications_waiting > 0],
  stopped: ["Suspended, closed or not approved", (x) => ["suspended", "closed", "rejected", "unpublished", "org_suspended", "org_rejected"].includes(x.stage)],
};
function personRow(x) {
  const [label, tone, hint] = PERSON_STAGE[x.stage] || [x.stage, "grey", ""];
  const isOrg = x.stage.startsWith("org_") && x.organisation_id;
  const hasProfile = !["unconfirmed", "no_profile", "org_not_started", "admin"].includes(x.stage) && !isOrg;
  const sp = (t) => `<span>${t}</span>`;
  const facts = [
    sp(x.role === "organisation" || isOrg ? "organisation account" : "professional account"),
    `${sp("signed up")} ${date(x.signed_up_at)}`,
    x.last_sign_in_at ? `${sp("last signed in")} ${date(x.last_sign_in_at)}` : "",
  ].filter(Boolean).join(" · ");
  const progress = [
    hasProfile && x.id_status === "approved" ? sp("ID verified") : "",
    hasProfile ? sp(x.agreement_signed ? "agreement signed" : "agreement not signed") : "",
    x.applications_waiting ? `${x.applications_waiting} ${sp(x.applications_waiting === 1 ? "application waiting" : "applications waiting")}` : "",
    x.contributions_active ? `${x.contributions_active} ${sp(x.contributions_active === 1 ? "contribution under way" : "contributions under way")}` : "",
    x.contributions_done ? `${x.contributions_done} ${sp("completed")}` : "",
    UNFINISHED.includes(x.stage) ? (x.reminders ? `${x.reminders} ${sp(x.reminders === 1 ? "reminder sent" : "reminders sent")}` : sp("no reminder yet")) : "",
  ].filter(Boolean).join(" · ");
  const nameHtml = isOrg ? `<a href="#admin-org/${x.organisation_id}" style="font-weight:700" data-no-i18n>${e(x.organisation_name || x.name)}</a> <span class="small muted" data-no-i18n>${e(x.name)}</span>`
    : hasProfile ? `<a href="#profile/${x.user_id}" style="font-weight:700" data-no-i18n>${e(x.name || x.email)}</a>` : `<strong data-no-i18n>${e(x.name || x.email)}</strong>`;
  const acts = [
    UNFINISHED.includes(x.stage) && x.email_confirmed ? `<button class="btn secondary sm" type="button" data-action="admin-signup-remind" data-id="${x.user_id}">Send a reminder now</button>` : "",
    ["pending", "org_pending"].includes(x.stage) ? btn("Review in Admin", "#admin", "sm") : "",
    isOrg ? btn("All details", `#admin-org/${x.organisation_id}`, "secondary sm") : "",
  ].join("");
  return `<div class="al-row"><div class="stack" style="--gap:4px;min-width:0"><div class="row" style="--gap:8px">${nameHtml}${pill(label, tone)}</div>
    <span class="small muted"><a href="mailto:${e(x.email)}" data-no-i18n>${e(x.email)}</a> · ${facts}</span>
    ${hint ? `<span class="small">${hint}</span>` : ""}${progress ? `<span class="small muted">${progress}</span>` : ""}</div>
    <div class="al-actions">${acts}</div></div>`;
}
