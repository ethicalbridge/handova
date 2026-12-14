import { db, state, result, e, toast, go, withForm, val, loadSession, PROFILE_COLS, openDialog, closeDialog, errorMessage } from "../core.js";
import { icon, eyebrow, status, pill, field, select, check, formEnd, btn, empty, avatarFor } from "../ui.js";
import { date, safeURL } from "../utils.js";
import { decisionDialog } from "./workspace.js";

// Notifications are grouped into dropdowns by what they are about (9 Nov 2026). Handova admins see their review queues first.
// Each rule is [title, icon, kinds, queue]; the first rule that matches a notification's kind wins.
// Review groups always show. Every group's number in brackets is its unread alerts, so it matches the dots and the bell.
// Matches and activity always shows too. Other groups show only when they have notifications.
const ADMIN_GROUPS = [
  ["Organisations to review", "home", /^(org_review|org_changed|org_without_member)$/, "orgs"],
  ["Needs to review", "doc", /^(need_submitted|need_changed|need_deadline)$/, "needs"],
  ["Profiles to review", "user", /^(profile_review|profile_changed)$/, "profiles"],
  ["Identity checks", "shield", /^id_check$/, "ids"],
  ["Concerns and safety", "flag", /^(report|conflict_declared|survey_concern|work_again_no)$/, "reports"],
  ["Matches and activity", "people", /^(admin_application|admin_chosen|admin_signed|admin_completed|ended)$/, "", true],
  ["Organisation teams", "people", /^team$/],
  ["Daily summary", "inbox", /^admin_digest$/],
];
const GROUPS = [
  ["New needs that match your skills", "search", /^need_new$/],
  ["Applications and invitations", "send", /^(application|invitation)/],
  ["Agreements and work", "pen", /^(agreement|signed|sign_|awaiting_signatures|first_call|hours|delivered|completed|endorse|ended|contribution_removed|followup|survey_reminder|survey_invite|activity_reminder|retention_org_reminder)/],
  ["Messages", "chat", /^(message|reply_reminder)$/],
  ["Your organisation", "home", /^org_/],
  ["Your needs", "doc", /^(need_|apply_by_|closing_soon)/],
  ["Your profile and account", "user", /^(profile_|finish_signup|signup_reminder|id_check|name_mismatch|cv|account|team|retention_reminder|inactive_soon|report_)/],
];
const SHOWN = 5;

export async function notifications() {
  if (!state.user) return { redirect: "#signin?next=%23notifications" };
  const rows = await result(db.from("notifications").select("*").eq("user_id", state.user.id).order("created_at", { ascending: false }).limit(300));
  const rules = [...(state.isAdmin ? ADMIN_GROUPS : []), ...GROUPS, ["Other", "bell", /./]];
  const groups = rules.map(([title, ic, , queue, always]) => ({ title, ic, queue, always, items: [] }));
  for (const r of rows) groups[rules.findIndex(([, , re]) => re.test(r.kind || "-"))].items.push(r);
  // Review alerts for admins stay unread until the item is reviewed (the database marks them read then), so every
  // count on this page, the dots and the bell all show the same thing (13 Nov 2026).
  const REVIEW = /^(org_review|need_submitted|need_deadline|profile_review)$/;
  const isReview = (r) => state.isAdmin && REVIEW.test(r.kind || "");
  const row = (r) => `<a class="notif ${r.read_at ? "" : "unread"}" href="${e(r.link || "#home")}" data-action="read-one" data-id="${r.id}"${isReview(r) ? ' data-review="1"' : ""}>${icon("bell", 22, "#0f6f63")}<div class="stack" style="--gap:2px"><strong>${e(r.title)}</strong>${r.body ? `<span class="muted">${e(r.body)}</span>` : ""}<span class="small muted">${date(r.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></div></a>`;
  const box = (g) => {
    const unread = g.items.filter((r) => !r.read_at), readable = unread.filter((r) => !isReview(r));
    const count = unread.length;
    const more = g.items.slice(SHOWN);
    return `<details class="card notif-box${count ? " has-count" : ""}"><summary class="notif-box-head"><span class="icon-tile">${icon(g.ic, 20, "#0f6f63")}</span><h2>${g.title} <span class="notif-count">(${count})</span></h2>${icon("chevron", 20, "#0f6f63")}</summary>
      <div class="notif-box-body">${readable.length ? `<div class="row between notif-box-tools"><span class="small muted">${readable.length === 1 ? "1 unread" : `${readable.length} <span>unread</span>`}</span><button class="link-btn small" type="button" data-action="read-group" data-ids="${readable.map((r) => r.id).join(",")}">Mark as read</button></div>` : ""}${g.queue ? `<p class="small muted notif-queue-note"><span>These stay new until you review them.</span> <a href="#admin">Open the admin page to review</a></p>` : ""}
      ${g.items.length ? g.items.slice(0, SHOWN).map(row).join("") : `<p class="small muted notif-none">No alerts yet.</p>`}${more.length ? `<details class="notif-more"><summary>${more.length === 1 ? "Show 1 more" : `<span>Show more</span> (${more.length})`}</summary>${more.map(row).join("")}</details>` : ""}</div></details>`;
  };
  const filled = groups.filter((g) => g.queue || g.always || g.items.length);
  const html = `<div class="wrap" style="max-width:860px;padding-block:var(--page-top) var(--section-gap)"><div class="stack" style="--gap:20px">
    <div class="row between">${`<div>${eyebrow("Notifications")}<h1 style="font-size:clamp(2rem,3.6vw,3rem)">What’s new</h1></div>`}${rows.some((r) => !r.read_at && !isReview(r)) ? `<button class="btn secondary sm" type="button" data-action="read-group" data-ids="${rows.filter((r) => !r.read_at && !isReview(r)).map((r) => r.id).join(",")}">Mark all as read</button>` : ""}</div>
    ${filled.length ? filled.map(box).join("") : `<div class="card">${empty("Nothing yet", "Applications, decisions, agreements and messages will appear here.")}</div>`}
    <p class="small muted">We also send you a short email for each notification (never the content of messages). You can turn emails off in <a href="#account">Account and privacy</a>.</p>${state.isAdmin ? `<p class="small muted">Matches and activity alerts don’t send an email each: you get one summary email a day instead.</p>` : ""}
  </div></div>`;
  return { title: "Notifications", html };
}

// The need's safety answers as a checklist for review (Safeguarding Policy, section 7; Fraud Policy).
function safetyReview(sg = {}) {
  if (!sg || !Object.keys(sg).length) return `<p class="small" style="color:var(--clay-ink);font-weight:600">No safety answers: sent before the safety questions existed. Check the need yourself.</p>`;
  const ok = (v) => (v ? "✓" : "✗");
  const ticks = [["remote", "Remote"], ["no_contact", "No contact with people served"], ["no_child_images", "No images of children"], ["no_money", "No fees or money handling"]];
  const flags = [];
  if (sg.personal_data === "exception") flags.push(`<strong>Personal data needed:</strong> ${e(sg.personal_data_note || "")}`);
  if (sg.leak_risk === "yes") flags.push(`<strong>Risk if leaked:</strong> ${e(sg.leak_risk_note || "")}`);
  if (sg.distressing === "yes") flags.push(`<strong>Distressing content</strong> (professionals are warned)`);
  if (sg.regulated === "yes") flags.push(`<strong>Regulated advice:</strong> ${e(sg.regulated_note || "")}`);
  return `<div class="sg-review small"><span class="sg-flags">${ticks.map(([k, l]) => `<span class="pill ${sg[k] === "yes" ? "" : "clay"}">${ok(sg[k] === "yes")} ${l}</span>`).join("")}</span>${flags.length ? `<ul class="bullets">${flags.map((f) => `<li>${f}</li>`).join("")}</ul>` : `<span class="muted">No personal data, leak risk, distressing content or regulated advice.</span>`}</div>`;
}

export async function admin() {
  if (!state.user) return { redirect: "#signin?next=%23admin" };
  if (!state.isAdmin && state.needsMfa) return { title: "Admin", html: `<div class="wrap page-head">${eyebrow("Admin")}<h1>Enter your sign-in code</h1><p class="lead">Admin access needs the code from your authenticator app.</p><div class="row"><button class="btn" type="button" data-action="mfa-code">Enter code</button></div></div>` };
  if (!state.isAdmin) return { title: "Admin", html: `<div class="wrap page-head">${eyebrow("Admin")}<h1>Administrators only</h1><p class="lead">Your account doesn’t have admin access.</p></div>` };
  const [orgs, profiles, reportsAll, engagements, needs, allOrgs, allProfiles, sigs, idQueue, idDocs, needQueue, orgMembers, needProg] = await Promise.all([
    result(db.from("organisations").select("*").in("status", ["pending", "changes_requested"]).order("created_at")),
    result(db.from("profiles").select(PROFILE_COLS).eq("review_status", "pending").order("updated_at")),
    loadReports(),
    result(db.from("engagements").select("id,status,scope,created_at,completed_at,followup_due,followup_in_use,organisation_id,user_id").order("created_at", { ascending: false }).limit(200)),
    result(db.from("needs").select("id,status,created_at,organisation_id,declined_at")),
    result(db.from("organisations").select("id,status")).catch(() => []),
    result(db.from("profiles").select("user_id,review_status,published")),
    result(db.from("agreement_signatures").select("user_id,kind,organisation_id,signer_role,version,full_name,signed_at,hours_committed,email").order("signed_at", { ascending: false }).limit(1000)).catch(() => []),
    // Identity checks waiting for a person, whatever the profile's review status.
    result(db.from("profiles").select(PROFILE_COLS).in("id_status", ["name_mismatch", "in_review"]).order("updated_at")).catch(() => []),
    result(db.from("id_verifications").select("user_id,document_name,status,updated_at").order("updated_at", { ascending: false }).limit(500)).catch(() => []),
    // Needs sent for review. A need can only open once its organisation is approved.
    result(db.from("needs").select("id,title,description,output,skills,languages,hours,places,deadline,updated_at,organisation_id,safeguarding,organisation:organisations(name,status,country)").eq("status", "pending").order("updated_at")).catch(() => []),
    result(db.from("organisation_members").select("organisation_id,full_name,role")).catch(() => []),
    // The stage of every published need, for the overview's needs chart (17 Nov 2026).
    result(db.rpc("public_need_progress")).catch(() => []),
  ]);
  // Waiting on the organisation (17 Nov 2026): organisations asked for details and needs sent back to draft with a note.
  // They are no longer "to review", so they get their own section lower down instead of sitting in the review queues.
  const orgsWaitingList = orgs.filter((o) => o.status === "changes_requested");
  const [needsBack, orgAsks, profilesBack] = await Promise.all([
    result(db.from("needs").select("id,title,review_note,updated_at,organisation:organisations(name,country)").eq("status", "draft").not("review_note", "is", null).is("declined_at", null).order("updated_at")).then((x) => x.filter((n) => String(n.review_note || "").trim())).catch(() => []),
    orgsWaitingList.length ? result(db.from("admin_actions").select("target_id,detail,created_at").eq("action", "org_changes_requested").in("target_id", orgsWaitingList.map((o) => o.id)).order("created_at", { ascending: false })).catch(() => []) : [],
    result(db.from("profiles").select(PROFILE_COLS).eq("review_status", "changes_requested").order("updated_at")).catch(() => []),
  ]);
  const reports = reportsAll.filter((r) => r.status !== "resolved");
  // Safety tools: integrity signals, video-call ID requests and current suspensions (policies v1.0).
  const [signals, videoReqs, suspended, rounds] = await Promise.all([
    result(db.rpc("admin_integrity_signals")).catch(() => []),
    result(db.from("id_video_requests").select("user_id,requested_at,status").eq("status", "requested").order("requested_at")).catch(() => []),
    result(db.from("user_suspensions").select("user_id,removed,suspended_at").is("lifted_at", null).order("suspended_at", { ascending: false })).catch(() => []),
    result(db.rpc("admin_review_rounds")).catch(() => []),
  ]);
  // The suspended person can read their own suspension row, so the reason lives only in the activity log (admins only).
  const suspensionLog = suspended.length ? await result(db.from("admin_actions").select("target_id,detail,created_at").in("action", ["person_suspended", "person_removed"]).in("target_id", suspended.map((x) => x.user_id)).order("created_at", { ascending: false })).catch(() => []) : [];
  suspended.forEach((x) => { x.reason = suspensionLog.find((l) => l.target_id === x.user_id)?.detail?.reason || ""; });
  // Handova's notes on open reports live in the admin-only case records (the reporter can read their own report row).
  const reportNotes = reports.length ? await result(db.from("report_cases").select("report_id,admin_note").in("report_id", reports.map((r) => r.id))).catch(() => []) : [];
  reports.forEach((r) => { r.admin_note = reportNotes.find((c) => c.report_id === r.id)?.admin_note || ""; });
  const peopleIds = [...new Set([...videoReqs, ...suspended].map((x) => x.user_id))];
  const [people, emails, hiddenCv, declared, browserErrors] = await Promise.all([
    peopleIds.length ? result(db.from("profiles").select("user_id,name").in("user_id", peopleIds)).catch(() => []) : [],
    // Emails only for the people Handova must write to (video-call checks). Admin-only server function (A21).
    videoReqs.length ? result(db.rpc("admin_user_emails", { p_users: videoReqs.map((v) => v.user_id) })).catch(() => []) : [],
    // Impact CV entries hidden by a removal, so lifting it can ask whether to restore them (A24).
    suspended.length ? result(db.from("engagements").select("id,user_id,hidden_by_handova").in("user_id", suspended.map((x) => x.user_id))).catch(() => []) : [],
    declaredLinks(),
    // Errors caught in visitors' browsers in the last 7 days (W8). Only the text, page and app version are kept.
    result(db.from("client_errors").select("id").gte("created_at", new Date(Date.now() - 7 * 864e5).toISOString()).limit(1000)).then((x) => x.length).catch(() => null),
  ]);
  const nameOf = (id) => people.find((p) => p.user_id === id)?.name || "Unknown";
  const emailOf = (id) => emails.find((x) => x.user_id === id)?.email || "";
  const safetyNotes = needQueue.length ? await result(db.from("need_safety_notes").select("need_id,personal_data_note,leak_risk_note").in("need_id", needQueue.map((n) => n.id))).catch(() => []) : [];
  // Changes approved organisations made to their public details, waiting for Handova (B5).
  const orgChanges = (await result(db.from("organisation_changes").select("organisation_id,changes,since,updated_at").order("since")).catch(() => [])).filter((c) => c.changes && Object.keys(c.changes).length);
  const changedOrgs = orgChanges.length ? await result(db.from("organisations").select("id,name,country,city,website,summary,org_type,ethical_bridge_url,logo_url").in("id", orgChanges.map((c) => c.organisation_id))).catch(() => []) : [];
  // Later apply-by dates organisations asked for on live needs (27 Oct 2026).
  const deadlineAsks = await result(db.from("needs").select("id,title,deadline,requested_deadline,organisation:organisations(name)").not("requested_deadline", "is", null)).catch(() => []);
  // Everyone who signed up and the stage they are at (27 Oct 2026).
  const everyone = await result(db.rpc("admin_people")).catch(() => []);
  const { needStage } = await import("./adminlists.js");
  // Finished work still waiting for the organisation's endorsement.
  const waitingEndorse = await result(db.rpc("admin_endorsements_waiting")).catch(() => []);
  const docName = (uid) => idDocs.find((x) => x.user_id === uid && x.document_name)?.document_name || "";
  const sigFor = (uid) => sigs.find((x) => x.user_id === uid && x.kind === "professional");
  const orgSig = (oid) => sigs.find((x) => x.organisation_id === oid);
  const when = (d) => date(d, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const count = (arr, f) => arr.filter(f).length;
  const STAFF = { none: "Volunteers only", "1-5": "1–5 paid staff", "6-20": "6–20 paid staff", "21-50": "21–50 paid staff", "50+": "More than 50 paid staff" };
  // Everything the organisation filled in, so the decision can be made from this card.
  const orgFacts = (o) => {
    const team = (orgMembers || []).filter((m) => m.organisation_id === o.id);
    const g = orgSig(o.id);
    const rows = [
      ["Type", o.org_type], ["Location", [o.city, o.country].filter(Boolean).join(", ")], ["Team size", STAFF[o.staff_size] || o.staff_size || "Not given yet"],
      ["Account holder", team.map((m) => [m.full_name, m.role && m.role !== "owner" ? m.role : ""].filter(Boolean).join(", ")).join("; ") || "—"],
      ["Signed by", g ? `${g.full_name}${g.signer_role ? `, ${g.signer_role}` : ""}${g.email ? ` · ${g.email}` : ""}` : "Not signed"],
      ["Locally led", o.locally_led_confirmed ? "Confirmed by the organisation" : "Not confirmed"],
    ];
    return `<dl class="org-facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd data-no-i18n>${e(v || "—")}</dd></div>`).join("")}</dl>`;
  };
  // What was asked and what changed (17 Nov 2026): on an item Handova asked to change, what was asked and when, and once
  // they send it back, every detail that changed, before and now.
  const roundFor = (type, id) => (rounds || []).find((r) => r.target_type === type && r.target_id === id);
  const FIELD = { name: "Name", country: "Country", city: "City", website: "Website", summary: "About the organisation", org_type: "Type", staff_size: "Team size", locally_led_confirmed: "Locally led", ethical_bridge_url: "Ethical Bridge directory page", logo_url: "Logo", title: "Title", description: "Description", output: "What they will receive", skills: "Skills", languages: "Languages", hours: "Hours", places: "People needed", deadline: "Apply by", arrangement: "How they work", location: "Location", no_vulnerable_contact: "No contact with vulnerable people", safeguarding: "Safeguarding answers", headline: "Headline", bio: "About", experience: "Experience", experience_level: "Experience level", hours_available: "Hours a month", linkedin: "LinkedIn", photo_url: "Photo", experience_items: "Work experience", education_items: "Education", study_label: "Studies" };
  const shown = (k, v) => {
    if (v == null || v === "" || (Array.isArray(v) && !v.length)) return `<em class="muted">empty</em>`;
    if (typeof v === "boolean") return v ? "Yes" : "No";
    if ((k === "logo_url" || k === "photo_url") && safeURL(v)) return `<img class="rr-img" src="${e(safeURL(v))}" alt="" referrerpolicy="no-referrer">`;
    if (Array.isArray(v)) return `<span data-no-i18n>${e(v.map((x) => (x && typeof x === "object" ? [x.title || x.degree || x.name, x.organisation || x.institution, x.country].filter(Boolean).join(" · ") : String(x))).join(k.endsWith("_items") ? "; " : ", "))}</span>`;
    if (typeof v === "object") return `<span data-no-i18n>${e(Object.entries(v).map(([a, b]) => `${a}: ${typeof b === "object" ? JSON.stringify(b) : b}`).join("; "))}</span>`;
    return /^https?:\/\//.test(String(v)) && safeURL(v) ? `<a href="${e(safeURL(v))}" target="_blank" rel="noopener noreferrer" data-no-i18n>${e(v)}</a>` : `<span data-no-i18n style="white-space:pre-line">${e(v)}</span>`;
  };
  const roundBox = (type, id) => {
    const r = roundFor(type, id); if (!r) return "";
    const asked = `<details class="rr-asked"><summary><span>What you asked on</span> ${date(r.asked_at)}</summary><p class="small" style="white-space:pre-line" data-no-i18n>${e(r.note || "")}</p>${r.note ? "" : `<p class="small muted">No note was saved with this request.</p>`}</details>`;
    // Reminders for this round (27 Nov 2026): each one sent, and when the next goes out (after 3 days, then every 4, at most 3).
    const sent = r.reminders || [];
    const remLine = `<p class="small rr-rem">${icon("mail", 15)} <span>${sent.length ? `<span>${sent.length === 1 ? "Reminder sent:" : "Reminders sent:"}</span> ${sent.map((x) => `<span class="pg-chip" title="${x.emailed ? "Emailed" : "On screen only"}">${icon(x.emailed ? "mail" : "bell", 13)} ${date(x.at, { day: "numeric", month: "short" })}</span>`).join(" ")}` : "<span>No reminder sent yet.</span>"}
      ${r.reminders_off ? " <span>Reminders are off for this one.</span>" : r.next_reminder ? ` <span>${sent.length ? "Next reminder:" : "First reminder:"}</span> <strong>${date(r.next_reminder, { day: "numeric", month: "short" })}</strong>` : r.alert_at ? ` <span>All 3 reminders sent. You get an alert on</span> <strong>${date(r.alert_at, { day: "numeric", month: "short" })}</strong>` : ""}</span></p>`;
    if (!r.resent_at) return `<div class="rr wait"><strong class="rr-head">${icon("clock", 16)} <span><span>You asked for changes on</span> ${date(r.asked_at)}<span>. Waiting for them to send it back.</span></span></strong>${remLine}${asked}</div>`;
    const ch = r.changes || [];
    return `<div class="rr back"><strong class="rr-head">${icon("pen", 16)} <span><span>Sent back on</span> ${date(r.resent_at)}<span>, after you asked for changes.</span></span></strong>
      ${ch.length ? `<p class="small rr-sub">${ch.length === 1 ? "What they changed:" : `<span>What they changed</span> (${ch.length}):`}</p><ul class="rr-changes">${ch.map((c) => `<li><span class="rr-field">${FIELD[c.field] || c.field}</span><span class="rr-before"><span class="rr-tag">Before</span>${shown(c.field, c.before)}</span><span class="rr-after"><span class="rr-tag">Now</span>${shown(c.field, c.after)}</span></li>`).join("")}</ul>`
        : `<p class="small rr-sub">Nothing in their details changed. They may have answered by email or message instead.</p>`}${asked}</div>`;
  };
  const orgCard = (o) => `<div class="list-row review-row"><div class="stack" style="--gap:6px;min-width:0"><div class="row" style="--gap:12px;flex-wrap:nowrap;align-items:center">${o.logo_url && safeURL(o.logo_url) ? `<img class="org-review-logo" src="${e(safeURL(o.logo_url))}" alt="" referrerpolicy="no-referrer">` : ""}<a href="#admin-org/${e(o.id)}" style="font-weight:700" data-no-i18n>${e(o.name)}</a></div><span class="small muted">submitted ${date(o.created_at)}</span>${roundBox("organisation", o.id)}<p class="small" style="white-space:pre-line" data-no-i18n>${e(o.summary)}</p>${orgFacts(o)}<span class="row small" style="--gap:14px"><a href="#admin-org/${e(o.id)}" style="font-weight:700">All details and edit</a><a href="#organisations/${e(o.id)}" style="font-weight:700">Preview their public page</a></span>${o.website ? `<a class="small" href="${e(safeURL(o.website))}" target="_blank" rel="noopener noreferrer">${e(o.website)} <span class="visually-hidden">(opens in a new tab)</span></a>` : `<span class="small muted">No website given</span>`}${o.ethical_bridge_url ? `<a class="small" href="${e(safeURL(o.ethical_bridge_url))}" target="_blank" rel="noopener noreferrer">Ethical Bridge directory page <span class="visually-hidden">(opens in a new tab)</span></a>` : `<span class="small" style="color:var(--clay-ink);font-weight:600">No Ethical Bridge directory page given</span>`}${(() => { const g = orgSig(o.id); return g ? `<span class="small muted">Agreement ${e(g.version)} signed by ${e(g.full_name)} (${e(g.signer_role)}) on ${when(g.signed_at)}</span>` : `<span class="small" style="color:var(--clay-ink);font-weight:600">No signed organisation agreement</span>`; })()}${(() => { const g = orgSig(o.id); if (!g?.email) return ""; const dom = String(g.email).split("@")[1]?.toLowerCase() || ""; const site = (() => { try { return new URL(safeURL(o.website) || "http://x.invalid").hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } })(); const match = dom && site && (dom === site || dom.endsWith("." + site)); return match ? `<span class="small" style="color:var(--teal);font-weight:600">Signer’s email is at the organisation’s own web address (${e(dom)}).</span>` : `<span class="small" style="color:var(--clay-ink);font-weight:600">Confirm the signer’s authority: their email (${e(dom || "unknown")}) isn’t at the organisation’s web address. Write to the contact in its Ethical Bridge directory entry.</span>`; })()}<span class="small muted">Check: locally led, registered or fiscally hosted, real presence online or by reference. (The safeguarding focal point is named when they sign each contribution.)</span></div><div class="review-actions">${status(o.status)}<button class="btn sm" type="button" data-action="admin-org" data-id="${o.id}" data-decision="approved">Approve</button><button class="btn secondary sm" type="button" data-action="admin-org" data-id="${o.id}" data-decision="changes_requested">Ask for details</button><button class="btn secondary sm" type="button" data-action="admin-org" data-id="${o.id}" data-decision="rejected">Reject</button></div></div>`;
  const profCard = (p) => `<div class="list-row review-row"><div class="review-main">${avatarFor(p, 56)}<div class="stack" style="--gap:4px;min-width:0"><a href="#profile/${p.user_id}" style="font-weight:700">${e(p.name)}</a><span class="small muted">${e(p.headline)} · ${e(p.country || "No country")} · 18+ ${p.age_confirmed ? "confirmed" : "not confirmed"}</span>${roundBox("profile", p.user_id)}${(p.experience_items || []).length ? `<span class="small">${(p.experience_items || []).slice(0, 3).map((x) => e([x.title, x.organisation, x.country].filter(Boolean).join(" · "))).join("<br>")}</span>` : ""}<p class="small">${e((p.bio || "").slice(0, 280))}${(p.bio || "").length > 280 ? "…" : ""}</p>${p.linkedin ? `<a class="small" style="font-weight:700" href="${e(safeURL(p.linkedin))}" target="_blank" rel="noopener noreferrer">Check LinkedIn: does the name, experience and photo match? <span class="visually-hidden">(opens in a new tab)</span></a>` : `<span class="small" style="color:var(--clay-ink);font-weight:600">No LinkedIn given: ask for changes</span>`}${(() => { const st = p.id_status || ""; const label = { "": "Identity not checked yet", started: "Identity check started, not finished", in_review: "Identity check in review at Didit", approved: "ID verified", declined: "Identity check declined", name_mismatch: "Identity check passed, but the name differs" }[st] || st;
          return `<span class="small" style="font-weight:600;color:${st === "approved" ? "var(--teal)" : st === "name_mismatch" || st === "declined" ? "var(--clay-ink)" : "var(--muted)"}">${e(label)}${docName(p.user_id) ? ` · name on document: “${e(docName(p.user_id))}”` : ""}</span>${st === "name_mismatch" || st === "in_review" ? `<span class="row" style="--gap:8px"><button class="btn sm" type="button" data-action="admin-id" data-id="${p.user_id}" data-ok="1">Confirm identity</button><button class="btn secondary sm" type="button" data-action="admin-id" data-id="${p.user_id}" data-ok="0">Decline</button></span>` : ""}`; })()}${(() => { const g = sigFor(p.user_id); return g ? `<span class="small muted">Agreement ${e(g.version)} signed as “${e(g.full_name)}” on ${date(g.signed_at, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} · commits ${Number(p.hours_available) || 0} hours a month</span>` : `<span class="small" style="color:var(--clay-ink);font-weight:600">No signed agreement</span>`; })()}</div></div><div class="review-actions"><button class="btn sm" type="button" data-action="admin-profile" data-id="${p.user_id}" data-decision="approved">Approve</button><button class="btn secondary sm" type="button" data-action="admin-profile" data-id="${p.user_id}" data-decision="changes_requested">Ask for changes</button><button class="btn secondary sm" type="button" data-action="admin-profile" data-id="${p.user_id}" data-decision="rejected">Reject</button></div></div>`;
  // Each number opens what it counts (16 Nov 2026): with items to review it jumps to them on this page, otherwise it opens the list.
  const orgReview = orgs.filter((o) => o.status === "pending").length + orgChanges.length, orgWaiting = orgs.filter((o) => o.status === "changes_requested").length;
  const waitedFor = (d) => { const n = Math.floor((Date.now() - Date.parse(d)) / 864e5); return pill(n < 1 ? "Today" : n === 1 ? "1 day" : `${n} days`, n > 14 ? "ochre" : "grey"); };
  // The tile takes the clay tone while its own count is above 0, like the clay "waiting for your review" marks below it.
  const tile = (n, section, href, inner, shown = n) => { const cls = `stat stat-link ${shown ? "hot" : "calm"}`; return n ? `<button class="${cls}" type="button" data-action="goto-focus" data-target="${section}">${inner}${icon("arrow", 18)}</button>` : `<a class="${cls}" href="${href}">${inner}${icon("arrow", 18)}</a>`; };
  const needCard = (n) => { const orgOk = n.organisation?.status === "approved"; return `<div class="list-row review-row"><div class="stack" style="--gap:4px;min-width:0"><strong>${e(n.title)}</strong><span class="small muted">${e(n.organisation?.name || "")}${n.organisation?.country ? " · " + e(n.organisation.country) : ""} · ${n.hours} hours · ${n.places || 1} ${(n.places || 1) === 1 ? "person" : "people"} ${n.updated_at ? ` · sent ${date(n.updated_at)}` : ""}</span>${deadlineWarn(n)}${roundBox("need", n.id)}<p class="small">${e((n.description || "").slice(0, 400))}${(n.description || "").length > 400 ? "…" : ""}</p><p class="small" style="white-space:pre-line"><strong>What they will receive:</strong> ${e(n.output)}</p><span class="small muted">${e([(n.skills || []).join(", "), (n.languages || []).join(", ")].filter(Boolean).join(" · "))}</span>${safetyReview({ ...(n.safeguarding || {}), ...(safetyNotes.find((x) => x.need_id === n.id) || {}) })}<a class="small" href="#need/${n.id}">Open the full need</a>${orgOk ? "" : `<span class="small" style="color:var(--clay-ink);font-weight:600">The organisation is not approved yet. Approve it first; then this need can go live.</span>`}</div><div class="review-actions">${orgOk ? `<button class="btn sm" type="button" data-action="admin-need" data-id="${n.id}" data-decision="approved">Approve</button>` : `<button class="btn sm" type="button" disabled title="Approve the organisation first">Approve</button>`}<button class="btn secondary sm" type="button" data-action="admin-need" data-id="${n.id}" data-decision="changes_requested">Ask for changes</button><button class="btn secondary sm" type="button" data-action="admin-need" data-id="${n.id}" data-decision="rejected">Reject</button></div></div>`; };
  const reportCard = (r) => `<div class="list-row review-row"><div class="stack" style="--gap:6px;min-width:0">${reportSummary(r)}${r.admin_note ? `<p class="small muted" style="white-space:pre-line"><span>Handova note:</span> <span data-no-i18n>${e(r.admin_note)}</span></p>` : ""}${targetLink(r) ? `<a class="small" href="${targetLink(r)}">Open what was reported</a>` : ""}</div><div class="review-actions">${r.status === "open" ? `<button class="btn sm" type="button" data-action="admin-report" data-id="${r.id}" data-status="reviewing">Reviewing</button>` : ""}<button class="btn secondary sm" type="button" data-action="admin-case" data-id="${r.id}">Case record…</button>${protectBtns(r)}<button class="btn secondary sm" type="button" data-action="admin-report-resolve" data-id="${r.id}">Resolve…</button></div></div>`;
  // Protective actions for what was reported (Safeguarding Policy, section 12). Each asks for a reason.
  const protectBtns = (r) => {
    const b = (act, label, id) => `<button class="btn secondary sm" type="button" data-action="${act}" data-id="${e(id)}">${label}</button>`;
    if (!r.target_id) return "";
    if (r.target_type === "profile") return b("admin-suspend", "Suspend person…", r.target_id) + b("admin-remove", "Remove person…", r.target_id);
    if (r.target_type === "conversation") return b("admin-freeze", "Pause conversation…", r.target_id) + b("admin-unfreeze", "Reopen…", r.target_id);
    if (r.target_type === "need") return b("admin-takedown", "Take down need…", r.target_id);
    if (r.target_type === "contribution") return `<button class="btn secondary sm" type="button" data-action="admin-contrib-close" data-id="${e(r.target_id)}" data-title="this contribution">Close contribution…</button>` + b("admin-hide-cv", "Hide CV entry…", r.target_id);
    return "";
  };
  const html = `<div class="wrap" style="padding-block:var(--page-top) var(--section-gap)"><div class="stack" style="--gap:26px">
    <div class="row between" style="align-items:flex-end;flex-wrap:wrap;gap:12px"><div>${eyebrow("Admin")}<h1 style="font-size:clamp(2.2rem,4vw,3.4rem)">What needs your attention</h1></div><a class="btn" href="#admin-progress">${icon("chart", 18)}<span>Progress and bottlenecks</span></a></div>
    <div class="al-switch"><nav aria-label="Admin lists"><span class="al-switch-label">Lists</span>${[["All", "#admin-list/people"], ["Organisations", "#admin-list/organisations"], ["Professionals", "#admin-list/professionals"], ["Students", "#admin-list/students"], ["Universities", "#admin-list/universities"], ["Needs", "#admin-list/needs"], ["Contributions", "#admin-list/contributions"], ["Follow-ups", "#admin-list/followups"]].map(([label, href]) => `<a href="${href}">${label}</a>`).join("")}<a class="al-report" href="#admin-list/reports">${icon("flag", 15)}<span>Reports</span></a><a href="#admin-list/activity">Activity log</a><a class="al-quest" href="#admin-responses">${icon("chart", 15)}<span>Questionnaire answers</span></a></nav></div>
    ${overview({ tiles: `${tile(orgReview || orgWaiting, orgChanges.length ? "adm-orgchanges" : orgReview ? "adm-orgs" : "adm-waiting", "#admin-list/organisations", `<strong>${orgReview}</strong><span>organisations to review${orgChanges.length ? ` <span>(${orgChanges.length === 1 ? "including 1 change to approve" : `<span>including</span> ${orgChanges.length} <span>changes to approve</span>`})</span>` : ""}${orgWaiting ? ` <span>(+${orgWaiting} waiting for their changes)</span>` : ""}</span>`, orgReview)}${tile(needQueue.length + deadlineAsks.length || needsBack.length, needQueue.length ? "adm-needs" : deadlineAsks.length ? "adm-deadlines" : "adm-waiting", "#admin-list/needs", `<strong>${needQueue.length + deadlineAsks.length}</strong><span>needs to review${deadlineAsks.length ? ` <span>(${deadlineAsks.length === 1 ? "including 1 new apply-by date" : `<span>including</span> ${deadlineAsks.length} <span>new apply-by dates</span>`})</span>` : ""}${needsBack.length ? ` <span>(+${needsBack.length} sent back to update)</span>` : ""}</span>`, needQueue.length + deadlineAsks.length)}${tile(profiles.length, "adm-profiles", "#admin-list/professionals", `<strong>${profiles.length}</strong><span>profiles to review</span>`)}${tile(0, "", `#admin-list/reports${reports.length ? "?show=open" : ""}`, `<strong>${reports.length}</strong><span>open reports</span>`, reports.length)}`, everyone, allOrgs, allProfiles, needs: needs.map((n) => ({ ...n, stage: needStage(n, needProg) })), engagements, reportsAll, browserErrors })}
    ${videoReqs.length ? `<section class="card"><h2 style="font-size:1.7rem;margin-bottom:8px">Video-call identity checks</h2><p class="small muted">These professionals asked to show their ID on a video call instead of using Didit. Email them to agree a time, then confirm here.</p>${videoReqs.map((v) => `<div class="list-row review-row"><div class="stack" style="--gap:4px;min-width:0"><a href="#profile/${v.user_id}" style="font-weight:700" data-no-i18n>${e(nameOf(v.user_id))}</a>${emailOf(v.user_id) ? `<a class="small" href="mailto:${e(emailOf(v.user_id))}?subject=${encodeURIComponent("Handova identity check: video call")}" data-no-i18n>${e(emailOf(v.user_id))}</a>` : ""}<span class="small muted">asked ${date(v.requested_at)}</span></div><div class="review-actions"><button class="btn sm" type="button" data-action="admin-id-video" data-id="${v.user_id}">Confirm identity…</button><button class="btn secondary sm" type="button" data-action="admin-id-video-decline" data-id="${v.user_id}" data-name="${e(nameOf(v.user_id))}">Couldn’t verify…</button></div></div>`).join("")}</section>` : ""}
    ${signals.length ? `<section class="card" style="border-color:var(--ochre-line)"><h2 style="font-size:1.7rem;margin-bottom:8px">Integrity signals</h2><p class="small muted">Patterns worth a look, not findings: the same identity on two accounts, both sides signing from one internet address, hours above the estimate, or an organisation acting against a professional after they reported a concern. Once you mark one as checked, it stays hidden unless something new happens.</p>${signals.map((g) => `<div class="list-row"><div class="stack" style="--gap:2px;min-width:0"><strong>${e(g.title)}</strong><span class="small muted" data-no-i18n>${e(g.detail || "")}</span></div><div class="row" style="--gap:8px">${g.link ? `<a class="btn secondary sm" href="${e(g.link)}">Open</a>` : ""}${g.signal_key ? `<button class="btn secondary sm" type="button" data-action="admin-signal-ok" data-id="${e(g.signal_key)}" data-title="${e(g.title)}">Checked, nothing wrong…</button>` : ""}</div></div>`).join("")}</section>` : ""}
    ${suspended.length ? `<section class="card"><h2 style="font-size:1.7rem;margin-bottom:8px">Suspended or removed</h2>${suspended.map((x) => { const hidden = hiddenCv.filter((h) => h.user_id === x.user_id && h.hidden_by_handova).length; return `<div class="list-row review-row"><div class="stack" style="--gap:4px;min-width:0"><a href="#profile/${x.user_id}" style="font-weight:700" data-no-i18n>${e(nameOf(x.user_id))}</a><span class="small muted">${x.removed ? "Removed" : "Suspended"} ${date(x.suspended_at)} · <span data-no-i18n>${e(x.reason)}</span></span>${hidden ? `<span class="small muted">${hidden === 1 ? "1 impact CV entry hidden" : `${hidden} impact CV entries hidden`}</span>` : ""}</div><div class="review-actions"><button class="btn secondary sm" type="button" data-action="admin-lift" data-id="${x.user_id}" data-hidden="${hidden}" data-removed="${x.removed ? "1" : ""}">Lift…</button></div></div>`; }).join("")}</section>` : ""}
    <section class="card" style="${reports.length ? "border-color:#e6b9a6" : ""}"><div class="row between" style="align-items:flex-end;margin-bottom:8px"><h2 style="font-size:1.7rem">Reports</h2><div class="row" style="--gap:8px"><button class="btn secondary sm" type="button" data-action="admin-record-report">Record an emailed report</button>${btn("All reports", "#admin-list/reports", "secondary sm")}</div></div>${reports.length ? `<p class="small muted">Urgent reasons (sexual exploitation or abuse, and safety or safeguarding) are pinned to the top. Read them today.</p>${sortReports(reports).map(reportCard).join("")}` : empty("No open reports", "Reports from the site appear here. Record concerns that reach you by email so they get a reference and a case record.")}</section>
    ${declared.length ? `<section class="card" style="border-color:var(--ochre-line)"><h2 style="font-size:1.7rem;margin-bottom:8px">Declared links</h2><p class="small muted">Applications and invitations where someone declared a personal, family, financial or work link with the organisation. Agree with the organisation how it is managed (Code of Conduct, Fraud Policy).</p>${declared.map(declaredRow).join("")}</section>` : ""}
    ${waitingEndorse.length ? `<section class="card"><h2 style="font-size:1.7rem;margin-bottom:8px">Endorsements waiting</h2><p class="small muted">The work is delivered (all agreed hours approved, or the professional said so) but the organisation hasn’t finished and endorsed it. Reminders go out at 7 and 14 days; after 14 days the organisation can’t send new needs.</p>${waitingEndorse.map((w) => { const d = Math.floor((Date.now() - Date.parse(w.since)) / 864e5); return `<div class="list-row"><span class="stack" style="--gap:2px"><strong>${e(w.organisation || "")} · ${e(w.talent || "")}</strong><span class="small muted">${e(w.need_title || "")}${w.talent_delivered ? ` · <span>the professional said it’s delivered</span>` : ""}</span></span>${pill(d === 1 ? "1 day" : `${d} days`, d > 30 ? "clay" : d > 14 ? "ochre" : "grey")}</div>`; }).join("")}</section>` : ""}
    ${deadlineAsks.length ? `<section id="adm-deadlines" tabindex="-1" class="card" style="border-color:var(--ochre-line)"><h2 style="font-size:1.7rem;margin-bottom:8px">New apply-by dates to approve</h2><p class="small muted">Organisations asked for more time on a live need. Once you approve, the need is open until the new date.</p>${deadlineAsks.map((n) => `<div class="list-row review-row"><div class="stack" style="--gap:4px;min-width:0"><a href="#need/${e(n.id)}" style="font-weight:700" data-no-i18n>${e(n.title)}</a><span class="small muted" data-no-i18n>${e(n.organisation?.name || "")}</span><span class="small"><span style="text-decoration:line-through;color:var(--muted)">${n.deadline ? date(n.deadline) : "—"}</span> → <strong>${date(n.requested_deadline)}</strong></span></div><div class="row" style="--gap:8px"><button class="btn sm" type="button" data-action="admin-need-deadline" data-id="${e(n.id)}" data-approve="1">Approve</button><button class="btn secondary sm" type="button" data-action="admin-need-deadline" data-id="${e(n.id)}" data-approve="">Decline…</button></div></div>`).join("")}</section>` : ""}
    ${orgChanges.length ? `<section id="adm-orgchanges" tabindex="-1" class="card" style="border-color:var(--ochre-line)"><h2 style="font-size:1.7rem;margin-bottom:8px">Organisation changes to approve</h2><p class="small muted">Approved organisations edited their public details. The current version stays public until you approve.</p>${orgChanges.map((c) => { const o = changedOrgs.find((x) => x.id === c.organisation_id) || {}; const LBL = { name: "Name", country: "Country", city: "City", website: "Website", summary: "Summary", org_type: "Type", ethical_bridge_url: "Ethical Bridge page", logo_url: "Logo" };
      return `<div class="list-row review-row"><div class="stack" style="--gap:6px;min-width:0"><a href="#admin-org/${e(c.organisation_id)}" style="font-weight:700" data-no-i18n>${e(o.name || "Organisation")}</a><span class="small muted">waiting since ${date(c.since)}</span>${Object.entries(c.changes).map(([k, v]) => `<div class="small"><strong>${e(LBL[k] || k)}:</strong> <span data-no-i18n style="text-decoration:line-through;color:var(--muted)">${e(o[k] ?? "—")}</span> → <span data-no-i18n>${e(v ?? "—")}</span></div>`).join("")}</div>
        <div class="row" style="--gap:8px"><button class="btn sm" type="button" data-action="org-changes" data-id="${e(c.organisation_id)}" data-approve="1">Approve</button><button class="btn secondary sm" type="button" data-action="org-changes" data-id="${e(c.organisation_id)}" data-approve="">Decline…</button></div></div>`; }).join("")}</section>` : ""}
    <section id="adm-orgs" tabindex="-1" class="card"><div class="row between" style="align-items:baseline;margin-bottom:8px"><h2 style="font-size:1.7rem">Organisations awaiting review</h2><a href="#admin-list/organisations" style="font-weight:700">All registered organisations</a></div>${orgs.filter((o) => o.status === "pending").length ? orgs.filter((o) => o.status === "pending").map(orgCard).join("") : empty("All caught up", orgsWaitingList.length ? "New organisations appear here. The ones you asked for details are further down, under “Waiting for changes”." : "New organisations appear here.")}</section>
    <section id="adm-needs" tabindex="-1" class="card"><h2 style="font-size:1.7rem;margin-bottom:8px">Needs awaiting review</h2>${needQueue.length ? needQueue.map(needCard).join("") : empty("All caught up", "Needs appear here when an organisation sends one for review.")}</section>
    ${idQueue.filter((q) => !profiles.some((x) => x.user_id === q.user_id)).length ? `<section class="card" style="border-color:var(--ochre-line)"><h2 style="font-size:1.7rem;margin-bottom:8px">Identity checks to review</h2><p class="small muted">The check passed at Didit but needs a person: the name differs from the profile, or Didit is reviewing it.</p>${idQueue.filter((q) => !profiles.some((x) => x.user_id === q.user_id)).map(profCard).join("")}</section>` : ""}
    <section id="adm-profiles" tabindex="-1" class="card"><h2 style="font-size:1.7rem;margin-bottom:8px">Profiles waiting for review</h2>${profiles.length ? profiles.map(profCard).join("") : empty("All caught up", "Profiles appear here when someone publishes or changes a published profile.")}</section>
    ${orgsWaitingList.length || needsBack.length || profilesBack.length ? `<section id="adm-waiting" tabindex="-1" class="card"><h2 style="font-size:1.7rem;margin-bottom:6px">Waiting for changes</h2><p class="small muted">You asked for changes on these. Nothing to do until they reply: each one moves back to its review list above once they update it and send it again.</p>
      <div class="wfc-boxes">
      ${orgsWaitingList.length ? `<div class="wfc-box"><h3 class="wfc-title">Organisations asked for details <span class="wfc-count">${orgsWaitingList.length}</span></h3>${orgsWaitingList.map((o) => { const a = orgAsks.find((x) => x.target_id === o.id); const note = String(a?.detail?.note || ""); return `<div class="list-row review-row"><div class="stack" style="--gap:4px;min-width:0"><div class="row" style="--gap:12px;flex-wrap:nowrap;align-items:center">${o.logo_url && safeURL(o.logo_url) ? `<img class="org-review-logo" src="${e(safeURL(o.logo_url))}" alt="" referrerpolicy="no-referrer">` : ""}<a href="#admin-org/${e(o.id)}" style="font-weight:700" data-no-i18n>${e(o.name)}</a></div><span class="small muted">${e([o.city, o.country].filter(Boolean).join(", "))} · registered ${date(o.created_at)}${a ? ` · asked ${date(a.created_at)}` : ""}</span>${roundBox("organisation", o.id) || (note ? `<p class="small" style="white-space:pre-line"><strong>What you asked:</strong> <span data-no-i18n>${e(note.slice(0, 400))}${note.length > 400 ? "…" : ""}</span></p>` : "")}${o.ethical_bridge_url ? `<span class="small muted">Ethical Bridge page they gave: <span data-no-i18n>${e(o.ethical_bridge_url)}</span></span>` : ""}</div><div class="review-actions">${waitedFor(roundFor("organisation", o.id)?.asked_at || a?.created_at || o.created_at)}<a class="btn secondary sm" href="#admin-org/${e(o.id)}">All details and edit</a><button class="btn sm" type="button" data-action="admin-org" data-id="${o.id}" data-decision="approved">Approve anyway</button></div></div>`; }).join("")}</div>` : ""}
      ${needsBack.length ? `<div class="wfc-box"><h3 class="wfc-title">Needs sent back to update <span class="wfc-count">${needsBack.length}</span></h3>${needsBack.map((n) => { const note = String(n.review_note || ""); return `<div class="list-row review-row"><div class="stack" style="--gap:4px;min-width:0"><a href="#need/${e(n.id)}" style="font-weight:700" data-no-i18n>${e(n.title)}</a><span class="small muted"><span data-no-i18n>${e(n.organisation?.name || "")}</span>${n.organisation?.country ? " · " + e(n.organisation.country) : ""} · sent back ${date((roundFor("need", n.id)?.asked_at || n.updated_at))}</span>${roundBox("need", n.id) || `<p class="small" style="white-space:pre-line"><strong>What you asked:</strong> <span data-no-i18n>${e(note.slice(0, 400))}${note.length > 400 ? "…" : ""}</span></p>`}</div><div class="review-actions">${waitedFor(roundFor("need", n.id)?.asked_at || n.updated_at)}<a class="btn secondary sm" href="#need/${e(n.id)}">Open the need</a></div></div>`; }).join("")}</div>` : ""}
      ${profilesBack.length ? `<div class="wfc-box"><h3 class="wfc-title">Profiles asked for changes <span class="wfc-count">${profilesBack.length}</span></h3>${profilesBack.map((p) => `<div class="list-row review-row"><div class="review-main">${avatarFor(p, 48)}<div class="stack" style="--gap:4px;min-width:0"><a href="#profile/${e(p.user_id)}" style="font-weight:700" data-no-i18n>${e(p.name)}</a><span class="small muted"><span data-no-i18n>${e(p.headline || "")}</span>${p.country ? " · " + e(p.country) : ""}</span>${roundBox("profile", p.user_id)}</div></div><div class="review-actions">${waitedFor(roundFor("profile", p.user_id)?.asked_at || p.updated_at)}<a class="btn secondary sm" href="#profile/${e(p.user_id)}">Open the profile</a></div></div>`).join("")}</div>` : ""}
      </div>
    </section>` : ""}
  </div></div>`;
  return { title: "Admin", html };
}

// Handova in numbers, at the top of the Admin page (17 Nov 2026): one block instead of tiles at the top and lists at the
// bottom. First what is waiting for Handova, then where accounts, needs and contributions are. At this scale every mark
// carries its raw count and opens the records behind it: no percentages, pies or trend lines, and zeros stay visible.
// Tones mean the same in every chart: clay = waiting on Handova, ochre = waiting on them, teal = approved or done, grey = stopped.
const ACCOUNT_SEGS = [
  ["unfinished", "ochre", ["unconfirmed", "no_profile", "not_sent", "org_not_started"], "Not set up", "Not finished"],
  ["review", "clay", ["pending", "org_pending"], "Waiting for your review", "Waiting for your review"],
  ["changes", "hatch", ["changes", "org_changes"], "Details requested", "Changes requested"],
  ["approved", "teal", ["public", "org_approved"], "Approved", "Approved"],
  ["stopped", "grey", ["suspended", "closed", "rejected", "unpublished", "org_suspended", "org_rejected"], "Stopped", "Stopped"],
];
const NEED_ROWS = [["draft", "Drafts", "grey"], ["pending", "Waiting for review", "clay"], ["open", "Open, no applications yet", "ochre"], ["applications", "Open, professionals applied", "ochre"], ["open_more", "Open, more places left", "ochre"], ["deadline_passed", "Apply-by date passed", "ochre"], ["chosen", "Professional chosen", "teal"], ["in_progress", "In progress", "teal"], ["handed_over", "Handed over", "teal"], ["closed", "Closed", "grey"], ["rejected", "Rejected", "grey"]];
const LIVE_WAITING = ["open", "applications", "open_more", "deadline_passed", "chosen"];
const CONTRIB_GROUPS = [["awaiting_signatures", "Awaiting signatures", "ochre"], ["active", "In progress", "outline"], ["completed", "Completed", "teal"], ["ended", "Ended early", "grey"]];
const ORG_STATUS = [["approved", "approved"], ["pending", "under review"], ["changes_requested", "changes requested"], ["suspended", "suspended"], ["rejected", "not approved"]];
const UNIT_LIMIT = 60;

// A unit strip: one cell per account or contribution, grouped, with the count above each group. Above UNIT_LIMIT it
// becomes a proportional bar on the same count scale. Every group is a link; its name is read out with its count.
function unitStrip(groups, max, prop) {
  return `<div class="ao-strip${prop ? " prop" : ""}" style="--max:${Math.max(1, max)}">${groups.filter((g) => g.n).map((g) => `<a class="ao-grp t-${g.tone}" href="${g.href}" style="--n:${g.n}"><span class="ao-grp-n">${g.n}</span> <span class="visually-hidden">${g.label}</span><span class="ao-cells" aria-hidden="true">${prop ? "" : "<i></i>".repeat(g.n)}</span></a>`).join("")}</div>`;
}
const legend = (groups) => `<ul class="ao-legend">${groups.map((g) => `<li><a class="t-${g.tone}${g.n ? "" : " zero"}" href="${g.href}"><span class="ao-sw" aria-hidden="true"></span><span>${g.label}</span> <strong>${g.n}</strong></a></li>`).join("")}</ul>`;

function overview({ tiles, everyone, allOrgs, allProfiles, needs, engagements, reportsAll, browserErrors }) {
  const count = (arr, f) => arr.filter(f).length;
  const sp = (t) => `<span>${t}</span>`;

  // Chart 1: sign-up to approval, one row per side.
  const people = everyone.filter((x) => x.stage !== "admin");
  const isOrg = (x) => String(x.stage || "").startsWith("org_") || x.role === "organisation";
  const sides = [["org", "Organisations", people.filter(isOrg)], ["pro", "Professionals", people.filter((x) => !isOrg(x))]].map(([key, label, list]) => {
    const groups = ACCOUNT_SEGS.map(([k, tone, stages, orgLabel, proLabel]) => ({ tone, label: key === "org" ? orgLabel : proLabel, n: count(list, (x) => stages.includes(x.stage)),
      href: `#admin-list/people?show=${k === "approved" ? (key === "org" ? "organisations" : "professionals") : k}` }));
    return { key, label, groups, total: groups.reduce((a, g) => a + g.n, 0) };
  });
  const maxAccounts = Math.max(...sides.map((s) => s.total));
  const prop = maxAccounts > UNIT_LIMIT;
  const orgParts = ORG_STATUS.map(([k, l]) => [count(allOrgs, (o) => o.status === k), l]).filter(([n]) => n);
  const known = ORG_STATUS.map(([k]) => k);
  const otherOrgs = count(allOrgs, (o) => !known.includes(o.status));
  if (otherOrgs) orgParts.push([otherOrgs, "other"]);
  const approvedPros = count(allProfiles, (p) => p.review_status === "approved" && p.published);
  const caption = {
    org: `<a href="#admin-list/organisations"><strong>${allOrgs.length}</strong> ${sp(allOrgs.length === 1 ? "organisation record" : "organisation records")}</a>${orgParts.length ? `<span class="small muted">${orgParts.map(([n, l]) => `<span class="ao-nw">${n} ${sp(l)}</span>`).join(" · ")}</span>` : ""}`,
    pro: `<a href="#admin-list/professionals"><strong>${allProfiles.length}</strong> ${sp(allProfiles.length === 1 ? "registered professional" : "registered professionals")}</a><a class="small" href="#admin-list/professionals?show=approved"><strong>${approvedPros}</strong> ${sp("approved and public")}</a>`,
  };
  const noneYet = { org: "No organisation accounts yet", pro: "No professional accounts yet" };
  const accountRows = everyone.length ? sides.map((s) => `<div class="ao-row">
      <div class="ao-row-l"><strong>${s.label}</strong><span class="small muted">${s.total} ${sp(s.total === 1 ? "account" : "accounts")}</span></div>
      <div class="ao-track">${s.total ? unitStrip(s.groups, maxAccounts, prop) : `<p class="small muted ao-none">${noneYet[s.key]}</p>`}</div>
      <div class="ao-cap">${caption[s.key]}</div>
      ${s.total ? `<div class="ao-leg">${legend(s.groups)}</div>` : ""}</div>`).join("")
    : `<p class="small ao-none" style="color:var(--clay-ink);font-weight:600">Account stages couldn’t load.</p><div class="ao-cap">${caption.org}</div><div class="ao-cap">${caption.pro}</div>`;
  const activity = [["applied", "Waiting on an application", (x) => x.applications_waiting > 0], ["working", "Working on a contribution", (x) => x.contributions_active > 0]];
  const accounts = `<section class="ao-panel ao-accounts" aria-labelledby="ao-acc-h">
    <div class="ao-ph"><div><h3 id="ao-acc-h">Sign-up to approval</h3><p class="small muted">Where each account is, one square per account.</p></div><a class="ao-more" href="#admin-list/people">${sp("Everyone who signed up")} (${everyone.length})</a></div>
    <div class="ao-rows">${accountRows}</div>
    ${everyone.length ? `<div class="ao-chips"><span class="small muted">Right now, at any stage:</span>${activity.map(([k, l, f]) => `<a class="ao-chip" href="#admin-list/people?show=${k}">${sp(l)} <strong>${count(everyone, f)}</strong></a>`).join("")}</div>` : ""}
    <p class="small muted ao-note">Accounts are people who signed up; records are organisations or profiles created.</p>
  </section>`;

  // Chart 2: needs, from draft to handed over, on one shared scale.
  const byStage = Object.fromEntries(NEED_ROWS.map(([k]) => [k, count(needs, (n) => n.stage === k)]));
  const maxNeeds = Math.max(1, ...Object.values(byStage));
  const live = LIVE_WAITING.map((k) => [k, byStage[k]]).sort((a, b) => b[1] - a[1]);
  const most = live[0][1] >= 2 && live[0][1] > live[1][1] ? live[0][0] : "";
  const openNeeds = count(needs, (n) => n.status === "open");
  const needsChart = `<section class="ao-panel" aria-labelledby="ao-needs-h">
    <div class="ao-ph"><div><h3 id="ao-needs-h">Needs, from draft to handed over</h3><p class="small muted">How many needs are at each stage, in journey order.</p></div></div>
    ${needs.length ? `<div class="ao-bars">${NEED_ROWS.map(([k, label, tone]) => { const n = byStage[k]; return `<a class="ao-bar t-${tone}${n ? "" : " zero"}${k === most ? " most" : ""}" href="#admin-list/needs?show=${k}"><span class="ao-bar-l">${sp(label)}${k === most ? ` <span class="pill ochre ao-flag">Most waiting</span>` : ""}</span><span class="ao-bar-t" aria-hidden="true"><span style="width:${n ? Math.max(2, (n / maxNeeds) * 100) : 100}%"></span></span><strong class="ao-bar-v">${n}</strong></a>`; }).join("")}</div>` : `<p class="small muted ao-none">No needs yet</p>`}
    <p class="ao-foot"><a href="#admin-list/needs?show=open"><strong>${openNeeds}</strong> ${sp(openNeeds === 1 ? "open need" : "open needs")}</a> · <a href="#admin-list/needs"><strong>${needs.length}</strong> ${sp(needs.length === 1 ? "need in total" : "needs in total")}</a></p>
  </section>`;

  // Chart 3: contributions, one square per contribution.
  const started = engagements.length;
  const capped = started >= 200;
  const cg = CONTRIB_GROUPS.map(([k, label, tone]) => ({ tone, label, n: count(engagements, (x) => x.status === k), href: `#admin-list/contributions?show=${k}` }));
  const answered = count(engagements, (x) => x.followup_in_use !== null && x.followup_in_use !== undefined);
  const inUse = count(engagements, (x) => x.followup_in_use === true);
  const notYet = count(engagements, (x) => x.status === "completed" && x.followup_in_use == null);
  const contribChart = `<section class="ao-panel" aria-labelledby="ao-con-h">
    <div class="ao-ph"><div><h3 id="ao-con-h">Contributions</h3><p class="small muted">Where each contribution is, one square per contribution.</p></div><a class="ao-more" href="#admin-list/contributions"><strong>${capped ? "200+" : started}</strong> ${sp(started === 1 ? "contribution started" : "contributions started")}</a></div>
    ${started ? `<div class="ao-track">${unitStrip(cg, started, started > UNIT_LIMIT)}</div>` : `<p class="small muted ao-none">No contributions yet</p>`}
    ${legend(cg)}
    <p class="ao-foot small">${answered ? `<a href="#admin-list/followups">${sp("Six-month follow-ups:")} <strong>${inUse}</strong> ${sp("of")} <strong>${answered}</strong> ${sp("answered say still in use")}</a>` : `<a href="#admin-list/followups">No follow-ups answered yet</a>`}${notYet ? ` · <a href="#admin-list/followups?show=due">${notYet} ${sp("not answered yet")}</a>` : ""}</p>
  </section>`;

  // Strip 4: safety and site health.
  const openReports = count(reportsAll, (r) => r.status !== "resolved");
  const health = `<section class="ao-panel" aria-labelledby="ao-health-h">
    <div class="ao-ph"><h3 id="ao-health-h">Safety and site health</h3></div>
    <div class="ao-minis">
      <a class="ao-mini${openReports ? " hot" : ""}" href="#admin-list/reports${openReports ? "?show=open" : ""}"><span class="ao-mini-t"><span class="ao-mini-l">Reports, all time</span><span class="small muted">${openReports} ${sp("open")} · ${count(reportsAll, (r) => r.child_case)} ${sp("child cases")}</span></span><strong>${reportsAll.length}</strong>${icon("arrow", 16)}</a>
      <div class="ao-mini"><span class="ao-mini-t"><span class="ao-mini-l">Browser errors, last 7 days</span><span class="small muted">${browserErrors === null ? "Not set up yet" : "Only the error text, page and app version are kept"}</span></span><strong>${browserErrors ?? "–"}</strong><span></span></div>
      <a class="ao-mini" href="#admin-list/activity"><span class="ao-mini-t"><span class="ao-mini-l">Activity log</span><span class="small muted">Every admin decision, with the time and the note</span></span><span></span>${icon("arrow", 16)}</a>
    </div>
  </section>`;

  return `<section class="card adm-overview" aria-labelledby="ao-h">
    <div class="ao-head"><h2 id="ao-h">Handova in numbers</h2><p class="small muted">Live figures. Open any line to see the records behind it.</p></div>
    <section class="ao-review" aria-labelledby="ao-review-h"><h3 class="ao-kicker" id="ao-review-h">Waiting for your review</h3><div class="grid-4 admin-stats">${tiles}</div></section>
    ${accounts}
    <div class="ao-cols">${needsChart}<div class="ao-side">${contribChart}${health}</div></div>
  </section>`;
}

// Professionals need at least two weeks to apply (27 Oct 2026): flag a close or passed apply-by date before approving.
function deadlineWarn(n) {
  if (!n.deadline) return `<span class="small muted">No fixed apply-by date</span>`;
  const left = Math.round((Date.parse(n.deadline) - Date.parse(new Date().toISOString().slice(0, 10))) / 864e5);
  if (left >= 14) return `<span class="small muted"><span>Apply by</span> ${date(n.deadline)} (${left} <span>days left</span>)</span>`;
  return `<span class="small" style="font-weight:600;color:var(--clay-ink)">${left < 0 ? `<span>The apply-by date has passed:</span> ${date(n.deadline)}.` : `<span>Only</span> ${left} <span>days left to apply (until</span> ${date(n.deadline)}).`} <span>Ask for changes so the organisation gives at least two weeks; you can’t open it with fewer than 7 days left.</span></span>`;
}
export function deadlineDeclineDialog(id) {
  openDialog("Decline the new date?", `<form class="form" data-form="admin-need-deadline-decline" data-id="${e(id)}"><p>The need keeps its current apply-by date and the organisation is told.</p>${field("note", "Note to the organisation (optional)", { type: "textarea", attrs: 'maxlength="600"' })}${formEnd("Decline", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitDeadlineDecline(form) {
  await withForm(form, async (fd) => {
    await result(db.rpc("admin_review_need_deadline", { p_need: form.dataset.id, p_approve: false, p_note: val(fd, "note") }));
    closeDialog();
    toast("Declined. The organisation has been told.");
    go(location.hash);
  });
}

export function adminDecision(kind, id, decision) {
  const labels = { approved: "Approve", changes_requested: "Ask for changes", rejected: "Reject", suspended: "Suspend" };
  if (kind === "need") {
    const NEED = {
      approved: ["Approve this need?", "It goes live straight away and the organisation is notified. You can add a short note.", "Note", "Approve"],
      changes_requested: ["Ask for changes?", "The need goes back to draft. The organisation sees your note on the need and in their notifications.", "Note", "Ask for changes"],
      rejected: ["Reject this need?", "It won’t be published and the organisation can’t send it for review again; they can post a new need instead. They see your message on the need and in their notifications, so explain why and what to do differently next time.", "Message to the organisation", "Reject"],
    };
    const [title, text, label, button] = NEED[decision] || NEED.changes_requested;
    return decisionDialog(title, text, "admin-need", id,
      `${field("note", label, { type: "textarea", required: decision !== "approved", attrs: 'maxlength="1000"' })}<input type="hidden" name="decision" value="${decision}">`, button, decision === "rejected");
  }
  // Name who the decision is about in the title, so it is never a bare "Approve?".
  const el = document.querySelector(`[data-id="${CSS.escape(String(id))}"]`);
  const who = el?.dataset.name || el?.closest(".list-row, .al-row")?.querySelector("strong, a")?.textContent?.trim();
  decisionDialog(who ? `${labels[decision]}: ${who}?` : `${labels[decision]}?`, decision === "approved" ? "They will be notified. You can add a short welcome note." : decision === "suspended" ? "Its page and open needs go offline and its team can’t post new needs. Anyone waiting on an open need is told. Explain why; the team sees this note." : "Explain what they need to change or why. They will see this note in their notifications.", kind === "org" ? "admin-org" : "admin-profile", id,
    `${field("note", "Note", { type: "textarea", required: decision !== "approved", attrs: 'maxlength="1000"' })}<input type="hidden" name="decision" value="${decision}">`, labels[decision], decision === "rejected" || decision === "suspended");
}

export async function submitAdmin(kind, form) {
  await withForm(form, async (fd) => {
    if (kind === "admin-need") { if (val(fd, "decision") !== "approved" && !val(fd, "note")) throw Error(val(fd, "decision") === "rejected" ? "Write a short message so the organisation knows why." : "Write a note so the organisation knows what to change."); await result(db.rpc("admin_review_need", { p_need: form.dataset.id, p_decision: val(fd, "decision"), p_note: val(fd, "note") })); }
    else if (kind === "admin-org") await result(db.rpc("admin_review_organisation", { p_org: form.dataset.id, p_decision: val(fd, "decision"), p_note: val(fd, "note") }));
    else await result(db.rpc("admin_review_profile", { p_user: form.dataset.id, p_decision: val(fd, "decision"), p_note: val(fd, "note") }));
    document.getElementById("dialog").close();
    toast("Decision saved and sent.");
    go(location.hash.startsWith("#admin") ? location.hash : "#admin");
  });
}


// ---------- Reports and case records (audit 20 Oct 2026: A16, A17, A18, A12, A22, D21) ----------
export const REASONS = { safety: "Safety or safeguarding", exploitation: "Sexual exploitation or abuse", harassment: "Harassment or inappropriate behaviour", fraud: "Fraud, payment requests or false hours", misleading: "Misleading or false information", privacy: "Privacy or data", spam: "Spam", other: "Something else" };
const TARGETS = { profile: "About a person", need: "About a need", organisation: "About an organisation", conversation: "About a conversation", contribution: "About a contribution", other: "Other" };
const SEVERITY = { urgent: "Severity: urgent", high: "Severity: high", standard: "Severity: standard" };
// The reference the reporter was given: the first 8 characters of the report's id, in capitals (report_notify).
export const refOf = (id) => String(id || "").slice(0, 8).toUpperCase();
// Sexual exploitation or abuse, and safety or safeguarding (a child or adult at risk), are read the same day.
export const isUrgent = (r) => ["exploitation", "safety"].includes(r.reason) && r.status !== "resolved";
export const daysOpen = (r) => Math.max(0, Math.floor(((r.resolved_at ? Date.parse(r.resolved_at) : Date.now()) - Date.parse(r.created_at)) / 864e5));
export const sortReports = (list) => [...list].sort((a, b) => (Number(isUrgent(b)) - Number(isUrgent(a))) || (a.created_at < b.created_at ? 1 : -1));
export const targetLink = (r) => !r.target_id ? "" : r.target_type === "need" ? `#need/${r.target_id}` : r.target_type === "profile" ? `#profile/${r.target_id}` : r.target_type === "conversation" ? `#conversation/${r.target_id}` : r.target_type === "contribution" ? `#agreement/${r.target_id}` : r.target_type === "organisation" ? `#organisations/${r.target_id}` : "";
const redPill = (t) => `<span class="pill" style="background:#a3241a;color:#fff">${e(t)}</span>`;

// Every report with its reference, reporter (admins only) and case severity. Falls back to the table until the
// 20261020121000 migration is applied (then reporters and severity show as unknown).
export async function loadReports() {
  try { return await result(db.rpc("admin_reports")); } catch {
    const [rows, cases] = await Promise.all([
      result(db.from("reports").select("*").order("created_at", { ascending: false })),
      result(db.from("report_cases").select("report_id,severity,child_case,updated_at")).catch(() => []),
    ]);
    return rows.map((r) => { const c = cases.find((x) => x.report_id === r.id) || {}; return { reporter_name: "", reporter_email: "", source: "platform", ...r, reference: refOf(r.id), severity: c.severity || "", child_case: !!c.child_case, case_updated_at: c.updated_at || null }; });
  }
}

export function reportBadges(r) {
  const out = [];
  if (isUrgent(r)) out.push(redPill("Urgent: read today"));
  out.push(r.severity === "urgent" ? redPill(SEVERITY.urgent) : r.severity ? pill(SEVERITY[r.severity] || r.severity, r.severity === "high" ? "clay" : "grey") : pill("Severity not set", "grey"));
  if (r.child_case) out.push(pill("Child case", "clay"));
  out.push(r.status === "resolved" ? pill("Resolved", "grey") : r.status === "reviewing" ? pill("Reviewing", "ochre") : pill("Open", "clay"));
  if (r.status !== "resolved") { const d = daysOpen(r); out.push(pill(d === 0 ? "Open today" : d === 1 ? "Open 1 day" : `Open ${d} days`, d > 7 ? "clay" : d > 2 ? "ochre" : "grey")); }
  return `<span class="row" style="--gap:6px">${out.join("")}</span>`;
}

export function reporterLine(r) {
  const name = r.reporter_name || "", email = r.reporter_email || "";
  if (!name && !email) return r.reporter_id ? `<span class="small">Reported by a signed-in member</span>` : `<span class="small"><strong>Anonymous</strong></span>`;
  return `<span class="small"><span>Reported by</span> <strong data-no-i18n>${e(name || email)}</strong>${email && name ? ` · <a href="mailto:${e(email)}?subject=${encodeURIComponent(`Your report ${r.reference || refOf(r.id)}`)}" data-no-i18n>${e(email)}</a>` : ""}</span>`;
}

export function reportSummary(r) {
  const when = date(r.created_at, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  return `<div class="row" style="--gap:10px;align-items:baseline"><strong data-no-i18n style="letter-spacing:.06em;font-variant-numeric:tabular-nums">${e(r.reference || refOf(r.id))}</strong><strong>${e(REASONS[r.reason] || r.reason)}</strong></div>
    ${reportBadges(r)}
    <span class="small muted"><span>${e(TARGETS[r.target_type] || r.target_type)}</span> · <span>Reported ${when}</span>${r.source === "email" ? ` · <span>Recorded from an email</span>` : r.source === "questionnaire" ? ` · <span>From a questionnaire answer</span>` : r.source === "public" ? ` · <span>Public form, no account</span>` : ""}${r.resolved_at ? ` · <span>Resolved ${date(r.resolved_at)}</span>` : ""}</span>
    ${reporterLine(r)}
    <p class="small" style="white-space:pre-line" data-no-i18n>${e(r.details)}</p>`;
}

// Declared links: applications and invitations where someone declared a link with the organisation (O12).
async function declaredLinks() {
  const sel = "id,status,conflict_note,created_at,need:needs(title,organisation:organisations(name)),person:profiles(name)";
  const [apps, invs] = await Promise.all(["applications", "invitations"].map((t) => result(db.from(t).select(sel).neq("conflict_note", "").order("created_at", { ascending: false }).limit(50)).catch(() => [])));
  return [...apps.map((x) => ({ ...x, kind: "application" })), ...invs.map((x) => ({ ...x, kind: "invitation" }))]
    .filter((x) => String(x.conflict_note || "").trim())
    .sort((a, b) => ((a.status === "pending") !== (b.status === "pending") ? (a.status === "pending" ? -1 : 1) : a.created_at < b.created_at ? 1 : -1));
}
const declaredRow = (x) => `<div class="list-row review-row"><div class="stack" style="--gap:4px;min-width:0"><strong data-no-i18n>${e(x.need?.title || "Need")}</strong>
  <span class="small muted"><span data-no-i18n>${e(x.need?.organisation?.name || "")}</span> · <span data-no-i18n>${e(x.person?.name || "")}</span> · <span>${x.kind === "application" ? "Application: the professional declared it" : "Invitation: the organisation declared it"}</span> · ${date(x.created_at)}</span>
  <p class="small" style="white-space:pre-line" data-no-i18n>${e(x.conflict_note)}</p></div><div class="review-actions">${status(x.status)}</div></div>`;

// Case record for a report (Safeguarding Policy, section 16). Only admins can read it; the reporter can't.
// Each save keeps the previous version, read-only, below the form (A22).
export async function caseDialog(reportId) {
  const [all, c0, versions] = await Promise.all([
    loadReports().catch(() => []),
    result(db.from("report_cases").select("*").eq("report_id", reportId).maybeSingle()).catch(() => null),
    result(db.from("report_case_versions").select("*").eq("report_id", reportId).order("replaced_at", { ascending: false })).catch(() => []),
  ]);
  const c = c0 || {};
  const r = all.find((x) => x.id === reportId) || { id: reportId, reference: refOf(reportId), status: "open", created_at: new Date().toISOString() };
  const ta = (name, label, hint = "") => `<div class="field"><label for="f-c-${name}">${label}</label><textarea id="f-c-${name}" name="${name}" rows="2" maxlength="2000">${e(c[name] || "")}</textarea>${hint ? `<span class="hint">${hint}</span>` : ""}</div>`;
  const LABELS = [["protective_actions", "Protective actions"], ["informed", "Who was told, and when"], ["referral", "Referral to authorities, or why not"], ["wishes", "Wishes of the person affected"], ["decision", "Decision and reasons"], ["outcome", "Outcome and what each side was told"]];
  const stamp = (d) => date(d, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const versionHtml = (v) => `<div class="card" style="padding:12px 14px;margin-top:8px"><p class="small muted"><span>Saved ${stamp(v.saved_at)}</span> · <span>replaced ${stamp(v.replaced_at)}</span></p><p class="small">${v.severity ? e(SEVERITY[v.severity] || v.severity) : "Severity not set"}${v.child_case ? " · <span>Child case</span>" : ""}</p>${LABELS.filter(([k]) => v[k]).map(([k, l]) => `<p class="small"><strong>${l}</strong><br><span data-no-i18n style="white-space:pre-line">${e(v[k])}</span></p>`).join("")}</div>`;
  openDialog(`Case record <span data-no-i18n>${e(r.reference)}</span>`, `<div class="stack" style="--gap:6px;margin-bottom:16px">${reportSummary({ ...r, severity: c.severity ?? r.severity, child_case: c.child_case ?? r.child_case })}${r.admin_note ? `<p class="small muted" style="white-space:pre-line"><span>Handova note:</span> <span data-no-i18n>${e(r.admin_note)}</span></p>` : ""}${r.outcome_message ? `<p class="small muted"><span>What the reporter was told:</span> <span data-no-i18n>${e(r.outcome_message)}</span></p>` : ""}${targetLink(r) ? `<a class="small" href="${targetLink(r)}">Open what was reported</a>` : ""}</div>
    <form class="form" data-form="admin-case" data-id="${e(reportId)}"><p class="small muted">Only Handova admins see this. Keep it factual: what was done, when and by whom.${c.updated_at ? ` <span>Last saved ${stamp(c.updated_at)}.</span>` : ""}</p>
    ${select("severity", "Severity", [["", "Not set"], ["urgent", "Urgent: immediate danger, a child, sexual exploitation or abuse, a credible threat"], ["high", "High: harassment, contact with people served, data shared outside the rules"], ["standard", "Standard: other breaches with no apparent harm"]], c.severity || "")}
    ${check("child_case", "This case involves a child (kept until the child turns 25 or for 6 years after closure, whichever is later)", !!c.child_case)}
    ${ta("protective_actions", "Protective actions", "For example: profile suspended on 20 Oct, conversation paused.")}
    ${ta("informed", "Who was told, and when", "Focal point, the people involved, the independent contact, authorities.")}
    ${ta("referral", "Referral to authorities, or why not")}
    ${ta("wishes", "Wishes of the person affected")}
    ${ta("decision", "Decision and reasons")}
    ${ta("outcome", "Outcome and what each side was told")}
    ${formEnd("Save case record", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>
    ${versions.length ? `<details style="margin-top:18px"><summary style="cursor:pointer;font-weight:700">${versions.length === 1 ? "1 earlier version" : `${versions.length} earlier versions`}</summary><p class="small muted">Read-only. Every save is also in the Activity log.</p>${versions.map(versionHtml).join("")}</details>` : ""}`);
}
export async function submitCase(form) {
  await withForm(form, async (fd) => {
    const args = { p_report: form.dataset.id, p_severity: val(fd, "severity"), p_child_case: fd.has("child_case"), p_protective_actions: val(fd, "protective_actions"), p_informed: val(fd, "informed"), p_referral: val(fd, "referral"), p_wishes: val(fd, "wishes"), p_decision: val(fd, "decision"), p_outcome: val(fd, "outcome") };
    await result(db.rpc("admin_save_case", args));
    closeDialog();
    toast("Case record saved.");
    if (location.hash.startsWith("#admin")) go(location.hash);
  });
}

// Resolve, with an optional short outcome for the reporter (D21).
export async function resolveDialog(id) {
  const r = (await loadReports().catch(() => [])).find((x) => x.id === id) || { id, reference: refOf(id) };
  const tell = r.reporter_id
    ? `<div class="field"><label for="f-tell">Tell the reporter (optional)</label><textarea id="f-tell" name="tell" rows="3" maxlength="1000"></textarea><span class="hint">Sent to the reporter as a notification and an email, with their reference. Say what happened in general terms, never details about other people.</span></div>`
    : r.reporter_email
      ? `<p class="small"><span>${r.source === "public" ? "This report came through the public form, so Handova can’t notify the reporter. Write back to them:" : "This report came by email, so Handova can’t notify the reporter. Write back to them:"}</span> <a href="mailto:${e(r.reporter_email)}?subject=${encodeURIComponent(`Your report ${r.reference}`)}" data-no-i18n>${e(r.reporter_email)}</a></p><div class="field"><label for="f-tell">What you told them (optional, kept with the report)</label><textarea id="f-tell" name="tell" rows="2" maxlength="1000"></textarea></div>`
      : `<p class="small muted">The reporter is anonymous, so nobody can be told.</p>`;
  decisionDialog("Resolve this report?", "Write what was done, for the record: who you spoke to, what was decided, and whether anyone else was told. Only Handova sees this note.", "admin-report-resolve", id,
    `<p class="small"><strong data-no-i18n>${e(r.reference)}</strong> · ${e(REASONS[r.reason] || r.reason || "")}</p><label class="field" for="f-outcome">Outcome<textarea id="f-outcome" name="note" required minlength="10" maxlength="2000"></textarea></label>${tell}`, "Resolve report");
}
async function submitResolve(form) {
  await withForm(form, async (fd) => {
    if (!form.checkValidity()) { form.reportValidity(); throw Error("Please complete the form."); }
    const tell = val(fd, "tell");
    await result(db.rpc("admin_resolve_report", { p_id: form.dataset.id, p_note: val(fd, "note"), p_tell: tell }));
    closeDialog();
    toast(tell && !form.querySelector("a[href^='mailto:']") ? "Report resolved. The reporter has been told." : "Report resolved.");
    go(location.hash);
  });
}

// Record a report that reached Handova by email, or open a case from a questionnaire answer (A17, A12).
const LINK_TYPES = { profile: "profile", need: "need", organisations: "organisation", conversation: "conversation", agreement: "contribution" };
export async function recordReportDialog(o = {}) {
  if (o.ref) {
    const existing = (await loadReports().catch(() => [])).find((r) => r.source_ref === o.ref);
    if (existing) return openDialog("A case is already open for this answer", `<p><span>Reference</span> <strong data-no-i18n>${e(existing.reference)}</strong></p><div class="row"><button class="btn" type="button" data-action="admin-case" data-id="${e(existing.id)}">Open the case record</button><button class="btn secondary" type="button" data-action="close">Close</button></div>`);
  }
  const q = o.source === "questionnaire";
  const today = new Date().toISOString().slice(0, 10);
  const details = q ? `Concern raised in the ${o.who === "pro" ? "professional’s" : "organisation’s"} questionnaire for “${o.title || ""}”${o.when ? ` (contribution completed ${o.when})` : ""}: they answered “Yes” to “Did anything make you uncomfortable or concerned?”.\n\nWhat we know so far: ` : "";
  openDialog(q ? "Open a case from this answer" : "Record an emailed report", `<form class="form" data-form="admin-record-report" data-source="${q ? "questionnaire" : "email"}" data-ref="${e(o.ref || "")}" data-engagement="${e(o.engagement || "")}">
    <p class="small muted">${q ? "This creates a report with a reference and a case record, linked to the contribution. Nobody is notified." : "Use this for concerns sent to safeguarding@handova.org or hello@handova.org. It gets a reference and a case record like a report from the site. Nobody is notified."}</p>
    ${select("reason", "Reason", [["", "Choose a reason"], ...Object.entries(REASONS)], "", { required: true })}
    ${q ? "" : `${select("target_type", "What it is about", Object.entries(TARGETS), "other")}
    ${field("target_link", "Link to it on Handova (optional)", { hint: "Paste the address of the profile, need, organisation or agreement page.", attrs: 'maxlength="300" autocomplete="off"' })}
    <div class="form-grid">${field("reporter_name", "Reporter’s name (optional)", { attrs: 'maxlength="160" autocomplete="off"' })}${field("reporter_email", "Reporter’s email (optional)", { type: "email", attrs: 'maxlength="254" autocomplete="off"' })}</div>
    ${field("received", "Date received", { type: "date", value: today, required: true, attrs: `max="${today}"` })}`}
    <div class="field"><label for="f-rr-details">What was reported <span class="req" aria-hidden="true">*</span></label><textarea id="f-rr-details" name="details" rows="5" required minlength="10" maxlength="4000">${e(details)}</textarea><span class="hint">${q ? "Add what you know. You can complete the case record next." : "The key facts from the email. Keep the email itself in the safeguarding mailbox."}</span></div>
    ${formEnd(q ? "Open a case" : "Record report", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
async function submitRecord(form) {
  await withForm(form, async (fd) => {
    if (!form.checkValidity()) { form.reportValidity(); throw Error("Please complete the form."); }
    const q = form.dataset.source === "questionnaire";
    let type = q ? "contribution" : val(fd, "target_type") || "other", target = q ? form.dataset.engagement || null : null;
    const m = (val(fd, "target_link") || "").match(/#(profile|need|organisations|conversation|agreement)\/([0-9a-f-]{36})/i);
    if (m) { type = LINK_TYPES[m[1].toLowerCase()]; target = m[2].toLowerCase(); }
    else if (val(fd, "target_link")) throw Object.assign(Error("That link isn’t a Handova profile, need, organisation, conversation or agreement page. Leave it empty if you don’t have one."), { field: form.querySelector("[name=target_link]") });
    const ref = await result(db.rpc("admin_record_report", { p_source: q ? "questionnaire" : "email", p_reason: val(fd, "reason"), p_target_type: target ? type : (q ? "other" : type), p_target_id: target, p_details: val(fd, "details"), p_reporter_name: val(fd, "reporter_name"), p_reporter_email: val(fd, "reporter_email"), p_received: q ? null : val(fd, "received") || null, p_source_ref: form.dataset.ref || null }));
    closeDialog();
    toast(`Recorded. Reference ${ref}.`);
    go(`#admin-list/reports?q=${encodeURIComponent(ref)}`);
  });
}

// ---------- Other admin safety dialogs ----------
const NOTE = (label = "Note (optional)", max = 600) => `<label class="field" for="f-reason">${label}<textarea id="f-reason" name="reason" maxlength="${max}"></textarea></label>`;
const rpcForm = (fn, args, msg) => (f) => withForm(f, async (fd) => {
  if (!f.checkValidity()) { f.reportValidity(); throw Error("Please complete the form."); }
  await result(db.rpc(fn, args(f.dataset.id, fd)));
  closeDialog(); await loadSession(); toast(msg); go(location.hash);
});

// Lifting a suspension; after a removal, ask whether to restore the impact CV entries it hid (A24).
export function liftDialog(id, hidden) {
  const n = Number(hidden) || 0;
  const ask = n ? `<fieldset class="field"><legend>Restore their hidden impact CV entries (${n})?</legend><label class="check"><input type="radio" name="restore_cv" value="yes" required><span>Yes, make them available again. They choose which to show.</span></label><label class="check"><input type="radio" name="restore_cv" value="no" required><span>No, keep them hidden for now</span></label></fieldset>` : "";
  decisionDialog("Lift the suspension?", "They can use Handova again. Their profile stays offline until they send it for review and you approve it.", "admin-lift", id, `${NOTE("Note (optional)", 1000)}${ask}`, "Lift suspension");
}
async function submitLift(form) {
  await withForm(form, async (fd) => {
    if (!form.checkValidity()) { form.reportValidity(); throw Error("Please complete the form."); }
    await result(db.rpc("admin_lift_suspension", { p_user: form.dataset.id, p_note: val(fd, "reason") }));
    const restore = fd.get("restore_cv") === "yes";
    if (restore) await result(db.rpc("admin_restore_user_cv", { p_user: form.dataset.id, p_note: val(fd, "reason") }));
    closeDialog(); await loadSession();
    toast(restore ? "Suspension lifted. Their impact CV entries are available again." : "Suspension lifted.");
    go(location.hash);
  });
}

// Delete someone's account through the normal deletion flow (A24: the retention alert's "Delete" action).
export async function deleteAccountDialog(id, name) {
  const blocker = await result(db.rpc("admin_account_deletion_blocker", { p_user: id })).catch((err) => errorMessage(err));
  if (blocker) return openDialog("This account can’t be deleted yet", `<p><strong data-no-i18n>${e(name)}</strong></p><p>Handova checks the same things as when people delete their own account. This is what they would be told:</p><p class="banner alert" data-no-i18n>${e(blocker)}</p><div class="row"><button class="btn" type="button" data-action="close">OK</button></div>`);
  openDialog("Delete this account?", `<form class="form" data-form="admin-delete-account" data-id="${e(id)}">
    <p><strong data-no-i18n>${e(name)}</strong></p>
    <p><span>This runs the normal account deletion: their identity checks at Didit, photos, profile, applications and messages are removed.</span> <span>Signed agreement records are kept for six years, and conversations linked to a contribution or a report are kept as “Former member”.</span> <span>This can’t be undone.</span></p>
    ${field("reason", "Reason, for the Activity log (optional)", { type: "textarea", attrs: 'maxlength="600"' })}
    ${field("confirm", "Type DELETE to confirm", { required: true, attrs: 'autocomplete="off"' })}
    ${formEnd("Delete account", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`).replace('class="btn"', 'class="btn danger"')}</form>`);
}
async function submitDeleteAccount(form) {
  await withForm(form, async (fd) => {
    if (val(fd, "confirm") !== "DELETE") throw Object.assign(Error("Type DELETE in capital letters to confirm."), { field: form.querySelector("[name=confirm]") });
    const { data, error } = await db.functions.invoke("account-delete", { body: { user_id: form.dataset.id, reason: val(fd, "reason") } });
    if (error) { let msg = ""; try { msg = (await error.context?.json?.())?.error || ""; } catch {} throw Error(msg || errorMessage(error)); }
    if (!data?.ok) throw Error(data?.error || "Could not delete the account. Please try again.");
    closeDialog();
    toast("Account deleted.");
    go(location.hash);
  });
}

// Wired into the click and submit handlers in app.js.
export const ACTIONS = {
  "admin-case": (el) => caseDialog(el.dataset.id),
  "admin-report-resolve": (el) => resolveDialog(el.dataset.id),
  "admin-report-reopen": (el) => decisionDialog("Reopen this report?", "Use this for an appeal or new information. It goes back to Reviewing and the earlier note is kept.", "admin-report-reopen", el.dataset.id, `<label class="field" for="f-reason">Why is it reopened?<textarea id="f-reason" name="reason" required minlength="5" maxlength="600"></textarea></label>`, "Reopen report"),
  "admin-record-report": () => recordReportDialog(),
  "admin-case-from-answer": (el) => recordReportDialog({ source: "questionnaire", ref: el.dataset.ref, engagement: el.dataset.engagement, who: el.dataset.who, title: el.dataset.title, when: el.dataset.when }),
  "admin-id-video-decline": (el) => decisionDialog("Couldn’t verify this identity?", "Use this if the call didn’t happen or the ID didn’t match. The person sees your reason in a notification and an email, and can try the online check or ask for another call.", "admin-id-video-decline", el.dataset.id, `<p><strong data-no-i18n>${e(el.dataset.name || "")}</strong></p><label class="field" for="f-reason">Reason (the person sees this)<textarea id="f-reason" name="reason" required minlength="10" maxlength="600"></textarea></label>`, "Couldn’t verify", true),
  "admin-signal-ok": (el) => decisionDialog("Checked, nothing wrong?", "The signal is hidden until something new happens, such as a later event or changed details. Your check is kept in the Activity log.", "admin-signal-ok", el.dataset.id, `<p><strong>${e(el.dataset.title || "")}</strong></p>${NOTE()}`, "Mark as checked"),
  "admin-lift": (el) => liftDialog(el.dataset.id, el.dataset.hidden),
  "admin-delete-account": (el) => deleteAccountDialog(el.dataset.id, el.dataset.name),
};
export const FORMS = {
  "admin-case": submitCase,
  "admin-report-resolve": submitResolve,
  "admin-report-reopen": rpcForm("admin_reopen_report", (id, fd) => ({ p_id: id, p_reason: val(fd, "reason") }), "Report reopened."),
  "admin-record-report": submitRecord,
  "admin-id-video-decline": rpcForm("admin_decline_id_video", (id, fd) => ({ p_user: id, p_reason: val(fd, "reason") }), "Saved. The person has been told."),
  "admin-signal-ok": rpcForm("admin_check_signal", (id, fd) => ({ p_key: id, p_note: val(fd, "reason") }), "Marked as checked."),
  "admin-lift": submitLift,
  "admin-delete-account": submitDeleteAccount,
};

export const runAction = (k, el) => ACTIONS[k](el);
export const runForm = (k, f) => FORMS[k](f);
