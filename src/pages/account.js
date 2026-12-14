import { locale, getLang, t, tf } from "../i18n.js";
import { db, state, result, e, openDialog, closeDialog, toast, go, withForm, invalidMessage, fieldError, fieldErrors, fieldProblem, val, loadSession, homeFor, errorMessage } from "../core.js";
import { icon, mark, avatar, eyebrow, field, select, check, formEnd, btn, back, languagePicker, skillPicker, avatarFor, countrySelect, entryEditor, readEntries, dropdown, setEntryLogoUpload } from "../ui.js";

const HOURS_MONTH = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 20, 30, 40].map((h) => [String(h), `${h} hours a month`]);
import { list, languages, safeURL, date, EXPERIENCE_LEVELS, STUDY_LEVELS, isStudentLevel } from "../utils.js";
import { config } from "../config.js";
import { zoneSelect, guessZone, saveMyZone, cityName, deviceZone, labelFor } from "../tz.js";
import { STAFF_SIZES } from "../survey.js";
import { PRO_AGREEMENT, PRO_AGREEMENT_VERSION, proAgreementText, ORG_AGREEMENT, ORG_AGREEMENT_VERSION, orgAgreementText, platformAgreementView, loadAgreementCopy } from "../agreement.js";

const EB_URL = /^https:\/\/(www\.)?ethicalbridge\.org\/\S+$/i;
// Handova is for non-profits only (founder decision, 20 Oct 2026).
export const ORG_TYPES = ["Community organisation", "Local NGO", "Non-profit cooperative", "Collective or informal group (fiscally hosted by a non-profit)", "Other non-profit"];
const shell = (title, lead, form) => `<div class="grid-2" style="gap:0;min-height:calc(100vh - 77px)">
  <div class="band-dark stack" style="--gap:28px;padding:clamp(32px,5vw,72px);justify-content:center">
    <h1 style="font-size:clamp(2.4rem,4.4vw,4rem)">${title}</h1><p class="lead">${lead}</p>
    <ul class="checks">${["Free for organisations and professionals", "Your profile stays private until approved", "A signed agreement before any work", "Delete your account whenever you want"].map((t) => `<li>${icon("check", 22, "#a9c9bf", 2.2)}${t}</li>`).join("")}</ul>
    <span class="small" style="color:var(--on-deep-quiet)">An initiative of Ethical Bridge</span>
  </div>
  <div style="padding:clamp(32px,5vw,72px);display:flex;align-items:center"><div style="width:100%;max-width:560px">${form}</div></div></div>`;

// Join and sign in, split by who you are: an organisation with needs, or a professional with skills.
const SIDES = {
  organisation: { join: ["Bring your needs.", "Publish the specific help your team needs and work with skilled professionals, free. We review every organisation before its needs go public."], signin: ["Welcome back.", "Your organisation workspace: needs, applications, agreements and hours to review."], points: ["Free, always", "Approved before your needs go public", "Up to 3 needs at a time, including those in review or in progress", "A signed agreement before any access"] },
  student: { join: ["Bring what you are learning.", "Put your studies to work on real needs from locally led organisations, a few focused hours at a time, and build an impact CV before you graduate."], signin: ["Welcome back.", "Your workspace: applications, agreements, hours and your impact CV."], points: ["Free for students, always", "Places open in phases from January 2027, in the order you register", "Only take on work you have the knowledge, skills and time for", "Endorsements you can show future employers"] },
  professional: { join: ["Bring your skills.", "Give a few focused hours to the needs local organisations define, and build an impact CV from reviewed work."], signin: ["Welcome back.", "Your workspace: applications, agreements, hours and your impact CV."], points: ["Free, always", "Your profile stays private until approved", "Short, well-scoped contributions", "Endorsements in the organisation’s own words"] },
};
const roleTabs = (r, label) => `<div class="role-tabs three" role="radiogroup" aria-label="${label}">
  <label class="role-card"><input type="radio" name="role" value="organisation" ${r === "organisation" ? "checked" : ""} required><span class="icon-tile">${icon("home", 22, "#0f6f63")}</span><span><strong>An organisation</strong><span class="small muted">with needs</span></span></label>
  <label class="role-card"><input type="radio" name="role" value="professional" ${r === "professional" ? "checked" : ""}><span class="icon-tile">${icon("user", 22, "#0f6f63")}</span><span><strong>A professional</strong><span class="small muted">with skills to give</span></span></label>
  <label class="role-card"><input type="radio" name="role" value="student" ${r === "student" ? "checked" : ""}><span class="icon-tile">${icon("doc", 22, "#0f6f63")}</span><span><strong>A student</strong><span class="small muted">at university or college</span></span></label>
</div>`;
const authShell = (mode, r, form) => `<div class="auth grid-2" data-role="${r}" style="gap:0;min-height:calc(100vh - 77px)">
  <div class="band-dark auth-side" style="padding:clamp(32px,5vw,72px)">
    ${["organisation", "professional", "student"].map((k) => `<div class="stack only-${k}" style="--gap:28px"><span class="eyebrow">${k === "organisation" ? "For organisations" : k === "student" ? "For students" : "For professionals"}</span><h1 style="font-size:clamp(2.4rem,4.4vw,4rem)">${SIDES[k][mode][0]}</h1><p class="lead">${SIDES[k][mode][1]}</p><ul class="checks">${SIDES[k].points.map((t) => `<li>${icon("check", 22, "#a9c9bf", 2.2)}${t}</li>`).join("")}</ul></div>`).join("")}
    <div class="stack only-none" style="--gap:28px"><span class="eyebrow">${mode === "join" ? "Join Handova" : "Sign in"}</span><h1 style="font-size:clamp(2.4rem,4.4vw,4rem)">${mode === "join" ? "Who are you joining as?" : "Welcome back."}</h1><p class="lead">${mode === "join" ? "Organisations bring needs. Professionals and students bring skills. Choose yours and we will only ask what matters to you." : "Organisations, professionals, students and the Handova team all sign in here. We take you straight to your workspace."}</p></div>
    <span class="small" style="color:var(--on-deep-quiet)">An initiative of Ethical Bridge</span>
  </div>
  <div style="padding:clamp(32px,5vw,72px);display:flex;align-items:center"><div style="width:100%;max-width:580px">${form}</div></div></div>`;
// Keep the left panel and the visible fields in step with the chosen role; hidden fields are disabled so they are not required or sent.
const bindRole = () => {
  const box = document.querySelector(".auth"); if (!box) return;
  const apply = () => {
    const r = box.querySelector('input[name="role"]:checked')?.value || "none";
    box.dataset.role = r;
    box.querySelectorAll("fieldset[data-for]").forEach((f) => { f.disabled = !(f.dataset.for.split(" ").includes(r) || (f.dataset.for === "any" && r !== "none")); });
    // Students describe themselves differently: the title placeholder follows the role.
    const head = box.querySelector('input[name="headline"]');
    if (head) head.placeholder = t(r === "student" ? "e.g. Law student" : "e.g. Finance consultant, UX researcher");
    const next = box.querySelector("form[data-form=signin]"); if (next && r !== "none") next.dataset.role = r;
  };
  box.addEventListener("change", (ev) => { if (ev.target.name === "role") apply(); });
  apply();
};

// ---------- students: university and studies ----------
// Used at sign-up and in the profile. Universities with a signed agreement are suggested; any other name is accepted.
const sameName = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const STUDY_STAGES = EXPERIENCE_LEVELS.filter(([k]) => isStudentLevel(k));
const END_YEARS = Array.from({ length: 9 }, (_, i) => String(new Date().getFullYear() + i));
// Month names in the reader's language, from the browser.
const monthNames = () => Array.from({ length: 12 }, (_, i) => { const n = new Date(2000, i, 15).toLocaleDateString(locale(), { month: "long" }); return [String(i + 1).padStart(2, "0"), n.charAt(0).toUpperCase() + n.slice(1)]; });
export function studyFields(v = {}, unis = [], { locked = false, signup = false, required = true } = {}) {
  const partner = unis.find((u) => u.id === v.university_id) || unis.find((u) => sameName(u.name, v.university));
  const [ey, em] = String(v.end || "").split("-");
  return `<div class="form-grid study-fields">
    <label class="field full" for="f-university"><span id="f-university-l">University or college <span class="req" aria-hidden="true"${required ? "" : " hidden"}>*</span></span><input id="f-university" name="university" list="uni-list"${required ? " required" : ""} maxlength="200" autocomplete="off" value="${e(partner?.name || v.university || "")}" aria-labelledby="f-university-l" aria-describedby="f-university-h" placeholder="Start typing its name"${locked ? " readonly" : ""}><span class="hint" id="f-university-h">${locked ? "Filled in from your university’s link." : "If your university works with Handova, choose it from the list. Otherwise, type its full name."}</span></label>
    <datalist id="uni-list">${unis.map((u) => `<option value="${e(u.name)}" data-id="${e(u.id)}"></option>`).join("")}</datalist>
    <input type="hidden" name="university_id" value="${e(partner?.id || "")}">
    ${signup ? dropdown("study_stage", "Where you are in your studies", STUDY_STAGES, v.experience_level || "", { required: true, empty: "Choose" }) : ""}
    ${dropdown("study_level", "Level of study", STUDY_LEVELS, v.level || "", { required, empty: "Choose" })}
    ${field("programme", "What you study", { value: v.programme || "", full: !signup, attrs: 'maxlength="160" placeholder="e.g. MA African Studies, Law, Computer science"', hint: "Optional." })}
    <div class="field"><span>Expected end of studies</span><div class="date-pair">${`<select name="study_end_m" data-no-i18n aria-label="Expected end of studies: month"><option value="">Month</option>${monthNames().map(([k, n]) => `<option value="${k}" ${k === em ? "selected" : ""}>${n}</option>`).join("")}</select><select name="study_end_y" aria-label="Expected end of studies: year"><option value="">Year</option>${[...new Set([...(ey && !END_YEARS.includes(ey) ? [ey] : []), ...END_YEARS])].map((y) => `<option ${y === ey ? "selected" : ""}>${y}</option>`).join("")}</select>`}</div><span class="hint">Optional.</span></div>
    <div class="full checkbox-box uni-partner"${partner ? "" : " hidden"}>${check("share_university", "Share my progress on Handova with my university: contributions, hours and reviews. Optional. You can stop sharing at any time in your profile.", !!v.share)}</div>
    <div class="full">${check("show_university", "Show my university and what I study on my public profile.", !!v.show)}</div>
  </div>`;
}
// Link the typed name to a partner university (from the list's options), and offer sharing only then. Also run on input (app.js).
export function syncStudy(form) {
  const input = form?.querySelector('input[name="university"]'), hid = form?.querySelector('input[name="university_id"]');
  if (!input || !hid) return;
  const opt = [...form.querySelectorAll("#uni-list option")].find((o) => sameName(o.value, input.value));
  hid.value = opt?.dataset.id || "";
  const box = form.querySelector(".uni-partner"); if (box) box.hidden = !opt;
  if (!opt) { const c = form.querySelector('input[name="share_university"]'); if (c) c.checked = false; }
  // Profile: the studies section shows for students and recent graduates; university and level are required for students.
  const lvl = form.querySelector('select[name="experience_level"]');
  const set = form.querySelector(".pf-study");
  if (lvl && set) {
    set.disabled = !/^(student_|graduate)/.test(lvl.value);
    const student = isStudentLevel(lvl.value);
    set.querySelectorAll('[name="university"], [name="study_level"]').forEach((el) => { el.required = student; });
    set.querySelectorAll('[name="university"], [name="study_level"]').forEach((el) => el.closest(".field")?.querySelector(".req")?.toggleAttribute("hidden", !student));
  }
}
// What the form holds about a student's studies, as save_experience and the sign-up details expect it.
export function studyValues(fd) {
  const m = val(fd, "study_end_m"), y = val(fd, "study_end_y");
  return { university: val(fd, "university"), university_id: val(fd, "university_id"), programme: val(fd, "programme"), level: val(fd, "study_level"), end: m && y ? `${y}-${m}` : "", share: fd.has("share_university"), show: fd.has("show_university") };
}

// The newsletter tick box wording, saved with the consent (Brevo list shared by Ethical Bridge and Handova).
const NEWSLETTER_WORDING = "Send me the Ethical Bridge and Handova newsletter: news, new needs and stories from the field. Optional, and you can unsubscribe at any time.";
// Hidden from people (and screen readers); bots that fill every field fill it, and are quietly ignored.
const honeypot = `<div class="hp-field" aria-hidden="true"><label>Leave this empty<input type="text" name="hv_check" tabindex="-1" autocomplete="off"></label></div>`;
// A colleague invited to an organisation's team: just their own sign-in details (O2).
function teamJoin() {
  const form = `<form class="form" data-form="signup" novalidate>
    <div class="row between"><h2 style="font-size:2.3rem">Join your organisation’s team</h2><a href="#signin" style="font-weight:600">I already have an account</a></div>
    <p class="muted">Use the email address your colleague invited. Once you confirm it and sign in, you can accept the invitation and open your organisation’s workspace.</p>
    <input type="hidden" name="role" value="organisation"><input type="hidden" name="team" value="1">${honeypot}
    <div class="form-grid">${field("contact_name", "Your full name", { required: true, full: true, attrs: 'autocomplete="name" maxlength="120"' })}${field("email", "Email address", { type: "email", required: true, full: true, attrs: 'autocomplete="email" maxlength="254"' })}${field("password", "Password", { type: "password", required: true, attrs: 'autocomplete="new-password" minlength="12" maxlength="128"', hint: "At least 12 characters." })}${field("password2", "Repeat password", { type: "password", required: true, attrs: 'autocomplete="new-password" minlength="12" maxlength="128"' })}</div>
    <div class="checkbox-box" style="margin-top:18px">${check("adult", "I am 18 or older.", false, true)}${check("terms", `I agree to the <a href="#terms" target="_blank">Terms of use <span class="visually-hidden">(opens in a new tab)</span></a> and have read the <a href="#privacy" target="_blank">Privacy notice <span class="visually-hidden">(opens in a new tab)</span></a>.`, false, true)}${check("newsletter", NEWSLETTER_WORDING)}</div>
    <div style="margin-top:18px">${formEnd("Create account")}</div>
  </form>`;
  return { title: "Join your organisation’s team", description: "Create a free Handova account to join your organisation’s team.", html: authShell("join", "organisation", form) };
}

export async function join(params) {
  if (state.user) return { redirect: homeFor() };
  if (params.get("team")) return teamJoin();
  // Partner universities (signed agreement) for the student field; a university's own link fills it in and locks it.
  const unis = await result(db.rpc("partner_universities")).catch(() => []) || [];
  const linked = params.get("uni") ? unis.find((u) => u.code === params.get("uni")) : null;
  const r = linked ? "student" : ["organisation", "professional", "student"].includes(params.get("role")) ? params.get("role") : "";
  const form = `<form class="form" data-form="signup" novalidate>${honeypot}
    <div class="row between"><h2 style="font-size:2.3rem">Create your account</h2><a href="#signin" style="font-weight:600">I already have one</a></div>
    <fieldset><legend>I am joining as</legend>${roleTabs(r, "I am joining as")}</fieldset>
    <p class="small muted only-student" style="margin:-4px 0 0">Do you work at a university? <a href="#universities">See how we work with universities</a>.</p>
    <fieldset data-for="organisation" class="only-organisation"><legend class="visually-hidden">Your organisation</legend><div class="form-grid">
      ${field("org_name", "Organisation name", { required: true, full: true, attrs: 'maxlength="160" autocomplete="organization"' })}
      ${countrySelect("org_country", "Country where your organisation is based", "", { required: true, full: true, remote: false, hint: "Where your office or main team is. If you have no office, choose the country where you are registered or fiscally hosted." })}
      ${field("org_role", "Your role in the organisation", { required: true, attrs: 'maxlength="120" placeholder="e.g. Director, Coordinator"' })}
      ${field("contact_name", "Your full name", { required: true, attrs: 'autocomplete="name" maxlength="120"' })}
      ${field("eb_url", "Your Ethical Bridge directory page", { type: "url", required: true, full: true, attrs: 'maxlength="300" placeholder="https://ethicalbridge.org/organisations/…"', hint: `Handova is extra support for non-profit organisations in the Ethical Bridge directory. Not listed yet? <a href="https://ethicalbridge.org/organisation-register.html" target="_blank" rel="noopener">Join the directory first <span class="visually-hidden">(opens in a new tab)</span></a>, it is free.` })}
    </div></fieldset>
    <fieldset data-for="professional student" class="only-person"><legend class="visually-hidden">About you</legend><div class="form-grid">
      ${field("name", "Full name", { required: true, attrs: 'autocomplete="name" maxlength="120" placeholder="First and last name"' })}
      ${field("headline", `<span class="only-professional">Your professional title</span><span class="only-student">Your title</span>`, { attrs: 'maxlength="160" placeholder="e.g. Finance consultant, UX researcher"', hint: "Optional. You can change it later." })}
    </div></fieldset>
    <fieldset data-for="student" class="only-student"><legend class="visually-hidden">Your studies</legend><p class="uni-status small" style="margin:0 0 4px">Students join a waiting list. We review your profile, then open places in phases from January 2027, in the order students registered, so there is a real project for everyone who starts.</p>${studyFields({ university: linked?.name || "", university_id: linked?.id || "" }, unis, { locked: !!linked, signup: true })}</fieldset>
    <fieldset data-for="any" class="only-any"><legend class="visually-hidden">Sign-in details</legend>
      <div class="form-grid">${field("email", "Email address", { type: "email", required: true, attrs: 'autocomplete="email" maxlength="254"' })}${field("password", "Password", { type: "password", required: true, attrs: 'autocomplete="new-password" minlength="12" maxlength="128"', hint: "At least 12 characters." })}${field("password2", "Repeat password", { type: "password", required: true, attrs: 'autocomplete="new-password" minlength="12" maxlength="128"' })}</div>
      <div class="checkbox-box" style="margin-top:18px">
        ${check("adult", "I am 18 or older.", false, true)}
        ${check("terms", `I agree to the <a href="#terms" target="_blank">Terms of use <span class="visually-hidden">(opens in a new tab)</span></a> and have read the <a href="#privacy" target="_blank">Privacy notice <span class="visually-hidden">(opens in a new tab)</span></a>.`, false, true)}
        ${check("newsletter", NEWSLETTER_WORDING)}
      </div>
      <div style="margin-top:18px">${formEnd("Create account")}</div>
      <p class="small muted" style="margin-top:12px"><span class="only-organisation">Next, we will email you a confirmation link. Then you complete your organisation details, and we review them before your needs go public.</span><span class="only-person">Next, we will email you a confirmation link. Then you complete your profile, and we review it before it is public.</span></p>
    </fieldset>
  </form>`;
  return { title: "Join", description: "Create a free Handova account as an organisation, a professional or a student.", html: authShell("join", r, form), after: () => { bindRole(); syncStudy(document.querySelector('form[data-form="signup"]')); } };
}

export async function signin(params) {
  if (state.user) return { redirect: params.get("next") || homeFor() };
  const r = params.get("role") === "organisation" ? "organisation" : params.get("role") === "professional" ? "professional" : "";
  const form = `<form class="form" data-form="signin" data-next="${e(params.get("next") || "")}">
    <div class="row between"><h2 style="font-size:2.3rem">Sign in</h2><a href="#join" style="font-weight:600">Create an account</a></div>
    <fieldset><legend class="visually-hidden">Sign-in details</legend><div class="stack" style="--gap:18px">
      ${field("email", "Email address", { type: "email", required: true, attrs: 'autocomplete="email"' })}
      ${field("password", "Password", { type: "password", required: true, attrs: 'autocomplete="current-password"' })}
      ${formEnd("Sign in", `<a href="#reset" style="font-weight:600;min-height:44px;display:inline-flex;align-items:center">Forgot your password?</a>`)}
    </div></fieldset>
  </form>`;
  return { title: "Sign in", html: authShell("signin", "", form), after: () => { bindRole(); try { const em = sessionStorage.getItem("hv-prefill-email"); const f = document.getElementById("f-email"); if (em && f && !f.value) { f.value = em; sessionStorage.removeItem("hv-prefill-email"); document.getElementById("f-password")?.focus(); } } catch {} } };
}

// The form that asks for a reset link; also offered when a reset link has expired.
const resetRequestForm = (heading = true) => `<form class="form" data-form="reset">
    ${heading ? `<h2 style="font-size:2.3rem">Reset your password</h2><p class="muted">We will email you a link to choose a new password.</p>` : ""}
    ${field("email", "Email address", { type: "email", required: true, attrs: `autocomplete="email"${heading ? " autofocus" : ""}` })}
    ${formEnd(heading ? "Send reset link" : "Send a new reset link", heading ? `<a href="#signin" style="font-weight:600;min-height:44px;display:inline-flex;align-items:center">Back to sign in</a>` : "")}
  </form>`;
const newPasswordFields = () => `${field("password", "New password", { type: "password", required: true, attrs: 'autocomplete="new-password" minlength="12" maxlength="128" autofocus', hint: "At least 12 characters." })}${field("password2", "Repeat new password", { type: "password", required: true, attrs: 'autocomplete="new-password" minlength="12" maxlength="128"' })}`;
const resetExpired = () => ({ title: "Link expired", html: shell("This reset link has expired.", "Reset links work once and for one hour. Ask for a new one below; it can be opened on any device or browser.", `<div class="stack" style="--gap:18px"><h2 style="font-size:2.3rem">Send a new reset link</h2><p class="muted">Type the email address on your account and we’ll send a new link to choose a password.</p>${resetRequestForm(false)}<a href="#signin" style="font-weight:600">Back to sign in</a></div>`) });
// Password reset (W1). The email links to #reset?token_hash=…&type=recovery, which works in any browser or device
// (unlike the older code link, which only works in the browser that asked for it). The new password is chosen on this page.
export async function reset(params = new URLSearchParams()) {
  const th = params.get("token_hash");
  if (th) {
    const { error } = await db.auth.verifyOtp({ token_hash: th, type: "recovery" });
    // Either way, the one-time code leaves the address, so a reload or "back" never tries it twice.
    if (error) { try { history.replaceState(null, "", location.pathname + location.search + "#reset?expired=1"); } catch {} return resetExpired(); }
    await loadSession();
    return { redirect: "#reset?new=1" };
  }
  if (params.get("expired")) return resetExpired();
  if (params.get("new") && state.user) {
    return { title: "Choose a new password", html: shell("Choose a new password.", "You are signed in with the link we emailed. Choose a password of at least 12 characters.", `<form class="form" data-form="new-password" data-page="1" novalidate><h2 style="font-size:2.3rem">Choose a new password</h2><p class="muted">${tf("For {email}", { email: `<span data-no-i18n>${e(state.user.email || "")}</span>` })}</p>${newPasswordFields()}${formEnd("Save new password", `<a href="${homeFor()}" style="font-weight:600;min-height:44px;display:inline-flex;align-items:center">Skip for now</a>`)}</form>`) };
  }
  return { title: "Reset your password", html: shell("Forgotten your password?", "It happens. We will send a secure link to the email address on your account.", resetRequestForm()) };
}

// Older reset links (and links opened in the browser that asked for them) arrive as a sign-in event: ask for the new
// password in a box that Esc or a click outside can't close by accident. "Skip for now" closes it on purpose.
export function newPasswordDialog() {
  // The #reset page (token link) asks for the password on the page itself.
  if (/^#reset\b/.test(location.hash)) return;
  const d = document.getElementById("dialog");
  openDialog("Choose a new password", `<form class="form" data-form="new-password" novalidate><p class="muted">You opened a password reset link, so you are signed in. Choose a new password now, or skip and change it later in Account and privacy.</p>${newPasswordFields()}${formEnd("Save new password", `<button class="btn secondary" type="button" data-pw-skip>Skip for now</button>`)}</form>`);
  d.setAttribute("data-dirty", "1");
  d.setAttribute("data-locked", "1");
  const block = (ev) => { if (d.hasAttribute("data-locked")) ev.preventDefault(); };
  const skip = (ev) => { if (!ev.target.closest("[data-pw-skip]")) return; d.removeAttribute("data-locked"); closeDialog(); toast("You can change your password at any time in Account and privacy."); };
  d.addEventListener("cancel", block);
  d.addEventListener("click", skip);
  d.addEventListener("close", () => {
    d.removeEventListener("cancel", block); d.removeEventListener("click", skip);
    // Closed without saving or skipping (for example the browser forced it): ask again.
    if (d.hasAttribute("data-locked")) { d.removeAttribute("data-locked"); setTimeout(newPasswordDialog, 50); }
  }, { once: true });
}

// ---------- onboarding ----------
export async function onboarding() {
  if (!state.user) return { redirect: /[?&]code=/.test(location.search) ? "#email-confirmed" : "#join" };
  const r = state.user.user_metadata?.role;
  // Invited to an organisation's team (O2)? The person accepts or declines first.
  if (!state.memberships.length) {
    const invites = await result(db.rpc("my_org_invites")).catch(() => []);
    if (invites?.length) return { redirect: "#team-invites" };
  }
  if (state.memberships.length && (r === "organisation" || !r)) return { redirect: "#org" };
  if (state.profile && r !== "organisation") return { redirect: "#workspace" };
  const name = state.user.user_metadata?.full_name || "";
  if (state.user.user_metadata?.team && r === "organisation" && !state.memberships.length) {
    return { title: "Join your organisation’s team", html: `<div class="wrap" style="max-width:720px;padding-block:var(--page-top) var(--section-gap)"><div class="card stack" style="--gap:18px"><span class="icon-tile lg">${icon("people", 28, "#0f6f63")}</span><h1 style="font-size:clamp(2rem,4vw,2.8rem)">We couldn’t find your invitation yet</h1><p class="lead">${tf("There is no team invitation for {email}.", { email: `<strong data-no-i18n>${e(state.user.email || "")}</strong>` })} Ask your colleague to add this exact email address under Organisation profile › Team, then reload this page.</p><div class="row"><button class="btn" type="button" data-action="reload">Check again</button><button class="btn secondary" type="button" data-team-new-org>Set up a new organisation instead</button></div></div></div>` };
  }
  await loadAgreementCopy();
  // Students arrive with their studies from sign-up; the profile form starts from them.
  const m = state.user.user_metadata || {};
  const partnerUnis = r === "organisation" ? [] : await result(db.rpc("partner_universities")).catch(() => []) || [];
  const adminNote = state.isAdmin ? `<div class="banner">${icon("shield", 22, "#0f6f63")}<p><strong>You are an administrator.</strong> You don’t need a profile to run Handova. <a href="#admin">Go to Admin</a></p></div>` : "";
  if (r === "organisation") {
    return { title: "Set up your organisation", html: `<div class="wrap" style="max-width:820px;padding-block:var(--page-top) var(--section-gap)"><div class="stack" style="--gap:24px">${eyebrow("Step 2 of 2")}<h1 style="font-size:clamp(2.2rem,4vw,3.4rem)">Tell us about your organisation.</h1><p class="lead">We review every organisation before its needs go public, usually within two working days.</p>${orgForm({ name: state.user.user_metadata?.org_name || "", country: state.user.user_metadata?.org_country || "", ethical_bridge_url: state.user.user_metadata?.ethical_bridge_url || "" }, name, state.user.user_metadata?.org_role || "")}<p class="small muted">Joining as a professional instead? <button class="link-btn" type="button" data-action="switch-role" data-id="professional">Create a professional profile</button></p></div></div>` };
  }
  return { title: "Create your profile", html: `<div class="wrap" style="max-width:820px;padding-block:var(--page-top) var(--section-gap)"><div class="stack" style="--gap:24px">${adminNote}${eyebrow("Last step")}<h1 style="font-size:clamp(2.2rem,4vw,3.4rem)">${isStudentLevel(m.experience_level) ? "Create your profile." : "Create your professional profile."}</h1><p class="lead">Describe what you can offer. Your profile stays private until you publish it and we approve it.</p>${profileForm({ name, headline: m.headline || "", experience_level: m.experience_level || "", student: m.student || {}, partnerUnis })}<p class="small muted">Here for an organisation? <button class="link-btn" type="button" data-action="switch-role" data-id="organisation">Set up an organisation</button></p></div></div>` };
}

// "Set up a new organisation instead" on the team-invitation page: forget the team sign-up and show the organisation form.
document.addEventListener("click", async (ev) => {
  if (!ev.target.closest?.("[data-team-new-org]") || !state.user) return;
  await db.auth.updateUser({ data: { team: false } });
  await loadSession();
  go("#onboarding");
});

// Logo: optional, fitted inside a 200px square PNG and stored in the person's own folder (see fittedPng).
const logoField = (o = {}) => `<div class="full orglogo-field" data-orglogo><span class="orglogo-label">Logo <span class="muted">(optional)</span></span><div class="row" style="--gap:18px;align-items:center;flex-wrap:nowrap"><span class="orglogo-preview">${o.logo_url ? `<img src="${e(o.logo_url)}" width="80" height="80" alt="">` : avatar(o.name || "Organisation", 80)}</span><div class="stack" style="--gap:8px"><div class="row" style="--gap:10px"><label class="btn secondary sm orglogo-pick">${icon("plus", 16)}<span>${o.logo_url ? "Change logo" : "Upload a logo"}</span><input type="file" class="orglogo-file visually-hidden" accept="image/png,image/jpeg,image/webp"></label><button type="button" class="link-btn orglogo-edit" ${o.logo_url ? "" : "hidden"}>Adjust</button><button type="button" class="link-btn orglogo-remove" ${o.logo_url ? "" : "hidden"}>Remove</button></div><span class="small muted orglogo-status" aria-live="polite">PNG, JPG or WebP. A square logo works best. It appears on your public page and your needs.</span></div></div><input type="hidden" name="logo_url" value="${e(o.logo_url || "")}"></div>`;
// "www.org.org" or "facebook.com/x" become https:// addresses.
const withScheme = (v) => (v && !/^[a-z]+:\/\//i.test(v) ? "https://" + v : v);

export function orgForm(o = {}, fullName = "", role = "") {
  const edit = !!o.id;
  return `<form class="form card" data-form="${edit ? "org-edit" : "org-create"}" data-id="${e(o.id || "")}"><div class="form-grid">
    ${logoField(o)}
    ${field("name", "Organisation name", { value: o.name, required: true, attrs: 'maxlength="160"', full: true })}
    ${countrySelect("country", "Country where your organisation is based", o.country || "", { required: true, remote: false, hint: "Where your office or main team is. If you have no office, choose the country where you are registered or fiscally hosted." })}
    ${field("city", "City or region", { value: o.city, attrs: 'maxlength="120"' })}
    ${select("org_type", "Type of organisation", ORG_TYPES, o.org_type || ORG_TYPES[0])}
    ${select("staff_size", "Paid staff", [["", "Choose…"], ...STAFF_SIZES], o.staff_size || "", { required: true })}
    ${field("website", "Website or social page", { value: o.website, attrs: 'maxlength="300" inputmode="url" autocomplete="url" placeholder="e.g. www.yourorganisation.org"', hint: "Optional. A website, Facebook or Instagram page." })}
    ${field("ethical_bridge_url", "Ethical Bridge directory page", { value: o.ethical_bridge_url, type: "url", required: true, full: true, attrs: 'maxlength="300" placeholder="https://ethicalbridge.org/organisations/…"', hint: `Handova supports organisations listed in the Ethical Bridge directory. Not listed yet? <a href="${"https://ethicalbridge.org/organisation-register.html"}" target="_blank" rel="noopener">Join the directory <span class="visually-hidden">(opens in a new tab)</span></a>, it is free.` })}
    ${field("summary", "What your organisation does", { value: o.summary, type: "textarea", required: true, full: true, attrs: 'maxlength="600" minlength="20"', hint: "Two or three sentences. This appears on your needs." })}
    ${edit ? "" : field("full_name", "Your name", { value: fullName, required: true, attrs: 'maxlength="120" autocomplete="name"' })}
    ${edit ? "" : `<div class="full form-sec"><h2>Organisation agreement</h2><p class="muted small">Please read it in full. It covers safeguarding, data, how you work with professionals and what you can expect from us.</p></div>
    <div class="full agreement">${agreementBody(ORG_AGREEMENT, "Handova organisation agreement")}
      <div class="checkbox-box">${check("locally_led", "We are a locally led non-profit organisation listed in the Ethical Bridge directory: our leadership is based where we work, we don’t distribute profits to owners, and we are registered, or fiscally hosted by a registered non-profit that manages our funds.", false, true)}${check("authorised", "I am authorised to represent this organisation and to sign this agreement on its behalf.", false, true)}${check("org_declare", "Our organisation, its leaders and partners are not involved in any of the activities listed in section 1.", false, true)}${check("org_agree", `On behalf of the organisation, I have read and agree to the Handova organisation agreement and the <a href="#policies" target="_blank">Code of Conduct and policies <span class="visually-hidden">(opens in a new tab)</span></a> it refers to, including its safeguarding and reporting duties.`, false, true)}${termsTick()}</div>
      <div class="form-grid">${field("sign_role", "Your role in the organisation", { value: role, required: true, attrs: 'maxlength="120" placeholder="e.g. Director"' })}${field("sign_name", "Type your full name to sign", { required: true, attrs: 'maxlength="160" autocomplete="name"', hint: "Your electronic signature. We store it with your role, the date and time and the exact text agreed to." })}</div>
    </div>`}
  </div>${formEnd(edit ? "Save changes" : "Submit for review")}</form>`;
}

// The edit page is laid out like the public profile: the header first, then About and Skills on the left,
// Experience and Education on the right, then links and the agreement.
export function profileForm(p = {}) {
  const edit = !!p.user_id;
  const head = (title, sub = "") => `<div class="pf-cardhead">${eyebrow(title)}${sub ? `<p class="muted small" style="margin:0">${sub}</p>` : ""}</div>`;
  // Older profiles wrote experience as free text; keep showing it until the person moves it into entries.
  const oldXp = !(p.experience_items || []).length && p.experience ? `<div class="notice" role="note"><span>Your earlier experience text: “${e(p.experience.slice(0, 600))}${p.experience.length > 600 ? "…" : ""}”. Add it as roles below; this text is no longer shown once you add a role.</span></div>` : "";
  // First-time set-up runs in two steps (profile, then agreement) inside one form, so nothing typed is lost.
  const steps = !edit && !signedCurrent();
  return `<form class="form pf" data-form="profile" data-edit="${edit ? 1 : 0}"${steps ? ' data-step="1"' : ""} novalidate>
    ${steps ? `<ol class="pf-steps" aria-label="Set-up steps"><li data-step-label="1" aria-current="step"><span>1</span>Your profile</li><li data-step-label="2"><span>2</span>Agreement</li></ol>` : ""}
    ${p.closed_reason === "inactive" && !p.published ? `<div class="banner warn" role="note">${icon("eye", 22)}<p>Your profile was closed because there was no activity for six months. Check your details, then publish it again: we will review it and it goes back online.</p></div>` : ""}
    ${p.inactive_since && p.published ? `<div class="banner warn" role="note">${icon("clock", 22)}<p>Your profile has been marked inactive since ${new Date(p.inactive_since).toLocaleDateString(locale(), { day: "numeric", month: "long" })}. <a href="#needs">Apply to a need</a> or accept an invitation to become active again. Without activity, it closes three months after that date.</p></div>` : ""}
    ${edit ? identityCard(p) : ""}

    <div class="pf-part" data-part="1">
    <section class="card pf-head">
      <div class="photo-field pf-photo" data-photo-field>
        <span class="photo-preview">${avatarFor({ name: p.name || "You", photo_url: p.photo_url || p.photo }, 150)}</span>
        <div class="row" style="--gap:8px;justify-content:center"><label class="btn secondary sm photo-pick">${icon("plus", 16)}<span>${p.photo_url ? "Change photo" : "Upload a photo"}</span><input type="file" accept="image/jpeg,image/png,image/webp" class="visually-hidden photo-file"></label><button type="button" class="link-btn photo-remove" ${p.photo_url ? "" : "hidden"}>Remove</button></div>
        <span class="small photo-status" role="status"></span>
        <input type="hidden" name="photo_url" value="${e(p.photo_url || "")}">
      </div>
      <div class="stack pf-main" style="--gap:14px">
        ${eyebrow("Impact CV")}
        ${field("name", "Full name", { value: p.name, required: true, attrs: 'maxlength="120" autocomplete="name" class="pf-name"' })}
        ${field("headline", "Title", { value: p.headline, required: true, attrs: 'maxlength="160" placeholder="e.g. Lawyer · strategist · organisation builder"', hint: "One line under your name." })}
        <div class="pf-meta">
          ${countrySelect("country", "Country", p.country || "", { required: true })}
          ${zoneSelect("time_zone", "Time zone", state.timeZone || guessZone(p.location), { required: true, hint: p.location && !state.timeZone && !guessZone(p.location) ? tf("Your profile said {label}. Choose the city you live in.", { label: `<span data-no-i18n>${e(p.location)}</span>` }) : "" })}
          ${dropdown("hours_available", "Hours you commit each month", HOURS_MONTH, String(Math.max(Number(p.hours_available) || 4, 4)), { required: true, empty: "", hint: "At least 4. Organisations plan around it." })}
        </div>
        ${dropdown("experience_level", "Experience", EXPERIENCE_LEVELS, p.experience_level || "", { required: true, empty: "Choose your experience level", hint: "Shown on your profile. Organisations can filter by it." })}
        <fieldset class="pf-study"${/^(student_|graduate)/.test(p.experience_level || "") ? "" : " disabled"}><legend class="visually-hidden">Your studies</legend>${studyFields(p.student || {}, p.partnerUnis || [], { required: p.experience_level !== "graduate" })}<p class="small muted" style="margin:8px 0 0">${icon("lock", 14, "#0f6f63")} Your study details are private to you and Handova unless you choose to show them. We use them, without names, to report who contributes.</p></fieldset>
        ${languagePicker("languages", "Languages you can work in", p.languages || [], { hint: "Pick all that apply. Add local or sign languages with “Another language”." })}
        <p class="small muted" style="margin:0">${icon("globe", 16, "#0f6f63")} All contributions on Handova are remote.</p>
      </div>
    </section>

    <div class="split left pf-cols">
      <aside class="stack" style="--gap:18px">
        <div class="card stack" style="--gap:12px">${head("About", "What you do and how you like to help.")}${field("bio", "Introduction", { value: p.bio, type: "textarea", required: true, attrs: 'maxlength="4000" minlength="30" rows="8"', hint: "Don’t include personal contact details." })}</div>
        <div class="card stack" style="--gap:12px">${head("Skills", "Grouped by professional area. Organisations find you by these.")}${skillPicker("skills", "Skills you can offer", p.skills || [], {})}</div>
        <div class="card stack" style="--gap:12px">${head("Links")}${field("linkedin", "LinkedIn profile", { value: p.linkedin, type: "url", required: true, attrs: 'maxlength="300" placeholder="https://www.linkedin.com/in/your-name"', hint: "Required. We check it before approving you; organisations see a “View on LinkedIn” button." })}${field("website", "Other professional website", { value: p.website, type: "url", attrs: 'maxlength="300" placeholder="https://"', hint: "Optional, for example a portfolio." })}</div>
      </aside>
      <section class="stack" style="--gap:18px">
        <div class="card stack" style="--gap:12px">${head("Experience", "Required. One box per role, most recent first. Use Move up or down to reorder.")}${oldXp}${entryEditor("experience", "Roles", p.experience_items || [])}</div>
        <div class="card stack" style="--gap:12px">${head("Education", "Required. One box per qualification.")}${entryEditor("education", "Qualifications", p.education_items || [])}</div>
      </section>
    </div>
    </div>

    <section class="card stack" style="--gap:14px">
      ${head("Agreement", "Handova only works if organisations can count on the people they find here.")}
      ${steps ? `<p class="muted small pf-step-note" data-part="1">Next, you read and sign the Handova professional agreement. Your profile details stay as you typed them.</p>` : ""}
      <div class="pf-part" data-part="2"${steps ? " hidden" : ""}>
      ${steps ? `<button type="button" class="link-btn small" data-action="pf-back" style="align-self:flex-start">← Back to your profile</button>` : ""}
      ${agreementBlock()}
      ${state.suspension ? `${p.published ? '<input type="hidden" name="published" value="on">' : ""}<p class="small muted" id="publish-box" tabindex="-1">Your account is suspended, so your profile can’t be sent for review or published until Handova lifts the suspension.</p>` : `<div class="checkbox-box" id="publish-box" tabindex="-1">${check("published", "<strong>Send my profile for review and publish it.</strong> Handova checks it, usually within two working days. Once approved, organisations can find and invite you, and anyone with the link can see it (search engines may show it too). You can unpublish at any time.", p.published)}</div>`}
      </div>
      ${formEnd(steps ? "Continue to the agreement" : edit ? "Save profile" : "Create profile")}
    </section>
  </form>`;
}

// Identity check (Didit): passport or ID card plus a live selfie. Handova only receives the result and the name on the document.
export function identityCard(p) {
  const st = p.id_status || "";
  const text = {
    "": ["Verify your identity", `Organisations trust verified profiles. It takes about three minutes: a photo of your passport or ID card and a short selfie, on our provider Didit’s secure page. Handova only receives the result and the name on your document, never the images.${state.idRequired ? " <strong>Required before you sign your first contribution agreement.</strong>" : ""}`],
    started: ["Finish your identity check", "You started a check but it isn’t finished yet. Continue where you left off, or start again."],
    in_review: ["Your identity check is being reviewed", "This usually takes less than a day. We will notify you."],
    name_mismatch: ["We are checking your identity", "The name on your document is different from your profile name. An administrator will review it shortly."],
    declined: ["Your identity check did not go through", "Please try again with a clear photo of a valid passport or ID card, in good light."],
    approved: ["Identity verified", p.id_verified_at ? `Verified on ${new Date(p.id_verified_at).toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" })}. Your profile shows “ID verified”.` : "Verified. Your profile shows “ID verified”."],
  }[st] || ["Verify your identity", ""];
  const canStart = ["", "started", "declined"].includes(st);
  // Asked for a video call instead of Didit (T15): say so, and keep Didit as a quieter option.
  if (canStart && state.idVideo) return `<div class="full id-card hero wait"><span class="id-icon">${icon("clock", 30, "currentColor")}</span><div class="stack" style="--gap:8px"><span class="id-step">In progress</span>${idVideoText()}</div></div>`;
  if (st === "approved") return `<div class="full id-card ok"><span class="icon-tile">${icon("check", 22, "#0f6f63")}</span><div class="stack" style="--gap:6px"><strong>${text[0]}</strong><p class="small muted" style="margin:0">${text[1]}</p></div></div>`;
  return `<div class="full id-card hero ${canStart ? "" : "wait"}"><span class="id-icon">${icon(canStart ? "lock" : "clock", 30, "currentColor")}</span><div class="stack" style="--gap:8px"><span class="id-step">${canStart ? "Next step" : "In progress"}</span><strong>${text[0]}</strong><p>${text[1]}</p>${canStart ? `<div><button type="button" class="btn id-btn" data-action="verify-id">${st === "started" ? "Continue identity check" : st === "declined" ? "Try again" : "Verify my identity"} ${icon("arrow", 18)}</button></div>` : ""}</div></div>`;
}
// The video-call request, as shown wherever we would otherwise say "Verify your identity".
const vidDate = () => new Date(state.idVideo.requested_at).toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" });
export const idVideoText = () => `<strong>${tf("Video call requested on {date}.", { date: vidDate() })}</strong><p style="margin:0">We’ll email you to agree a time.</p><div><button type="button" class="link-btn" data-action="verify-id">Use Didit instead</button></div>`;
// Read this person's own suspension and video-call request (both visible only to them and Handova).
export async function loadPersonState() {
  if (!state.user) { state.suspension = null; state.idVideo = null; return; }
  const uid = state.user.id;
  const [sus, vid] = await Promise.all([
    // Only these columns: the reason is Handova's internal note.
    result(db.from("user_suspensions").select("user_id,removed,suspended_at").eq("user_id", uid).is("lifted_at", null).maybeSingle()).catch(() => null),
    result(db.from("id_video_requests").select("requested_at,status").eq("user_id", uid).maybeSingle()).catch(() => null),
  ]);
  state.suspension = sus || null;
  state.idVideo = vid?.status === "requested" ? vid : null;
  state.personFor = uid;
}
// A suspended or removed person sees why their tools stopped working (A15).
export const suspendedBanner = () => (state.suspension ? `<div class="banner alert" role="status">${icon("alert", 22)}<p><strong>Your account is suspended while Handova looks into a concern.</strong> <span>Write to safeguarding@handova.org.</span></p></div>` : "");
export async function idNudgeDialog() {
  // Already asked for a video call: no reminder to use Didit.
  if (/^#(reset|account)\b/.test(location.hash)) return;
  if (state.personFor !== state.user?.id) await loadPersonState().catch(() => {});
  if (state.idVideo || state.suspension) return;
  openDialog("Verify your identity", `<div class="stack" style="--gap:14px"><p class="lead" style="font-size:1.15rem">Organisations trust verified professionals. It takes about three minutes: a photo of your passport or ID card and a short selfie.</p><p class="small muted">Handled by our provider Didit. Handova only receives the result and the name on your document, never the images.${state.idRequired ? " <strong>Required before you sign your first contribution agreement.</strong>" : ""}</p><div class="row"><button type="button" class="btn" data-action="verify-id">${icon("lock", 18)}Verify my identity now</button><button type="button" class="btn secondary" data-action="close">Later</button></div></div>`);
}
// The selfie comparison uses biometric data, so we ask for explicit consent before sending anyone to Didit.
const ID_CONSENT = "I consent to Didit comparing a photo of my passport or ID card with a selfie, which uses biometric data, to verify my identity for Handova. Didit keeps the session for up to one year, or less if I delete my account. Handova receives only the result and the name on my document. I can withdraw this consent at any time.";
export async function requestIdVideo() {
  try {
    await result(db.rpc("request_id_video_call"));
    closeDialog();
    state.idVideo = { requested_at: new Date().toISOString(), status: "requested" };
    state.personFor = state.user?.id;
    toast("Thank you. Handova will email you to agree a time for a short video call.");
    go(location.hash);
  } catch (err) { toast(errorMessage(err)); }
}
export async function startIdCheck(el) {
  if (el?.dataset.consented) {
    // Record the consent (time, the exact sentence shown and the notice version) before going to Didit (T16).
    // The sentence is saved in the language it was shown in. If it can't be saved, we stop here.
    const shown = t(ID_CONSENT);
    el.setAttribute("disabled", "");
    try { await result(db.from("id_consents").insert({ wording: shown, notice_version: config.privacyVersion })); }
    catch (err) {
      el.removeAttribute("disabled");
      const box = document.getElementById("id-consent-error");
      const msg = t("We couldn’t save your consent, so the identity check hasn’t started. Please try again in a moment, or write to hello@handova.org.");
      if (box) box.textContent = msg; else toast(msg, true);
      void err;
      return;
    }
  }
  if (!el?.dataset.consented) {
    openDialog("Before you start", `<div class="stack" style="--gap:14px"><p>Our provider <strong>Didit</strong> will ask for a photo of your passport or ID card and a short selfie, and compare the two. Comparing faces uses biometric data.</p><p class="small muted">Didit keeps the verification session for up to one year under our current setting, or deletes it sooner if you delete your Handova account. Its face template is deleted with the session. Handova receives only the result and the name on your document, which only our administrators can see. You can withdraw your consent at any time by writing to ${e(config.contactEmail)}. See the <a href="#privacy">privacy notice</a>.</p><div class="consent-quote"><span class="small" style="font-weight:700">What you consent to (we save this sentence with the date and time):</span><blockquote class="small" data-no-i18n>${e(t(ID_CONSENT))}</blockquote></div><p class="form-error" id="id-consent-error" role="alert"></p><div class="row"><button type="button" class="btn" data-action="verify-id" data-consented="1">I consent, continue to Didit</button><button type="button" class="btn secondary" data-action="close">Not now</button></div><p class="small muted">Prefer not to use Didit? <button type="button" class="link-btn" data-action="id-video">Ask for a short video call instead</button>, where you show your ID to Handova on camera.</p></div>`);
    return;
  }
  el?.setAttribute("disabled", "");
  try {
    const { data, error } = await db.functions.invoke("id-verify", { body: { action: "start" } });
    if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch {} throw Error(msg); }
    if (data?.url) location.href = data.url; else throw Error(data?.error || "The identity check could not start.");
  } catch (err) { toast(err.message || "The identity check could not start. Please try again."); el?.removeAttribute("disabled"); }
}
// Where the confirmation email lands. The link confirms the address whatever happens next;
// if it was opened in another browser or app there is no session here, so we ask them to sign in.
export function emailConfirmed(params = new URLSearchParams()) {
  const sp = new URLSearchParams(location.search);
  const err = params.get("error_code") || params.get("error") || sp.get("error_code") || sp.get("error") || "";
  if (/[?&]code=/.test(location.search) || location.search.includes("error")) try { history.replaceState(null, "", location.pathname + location.hash); } catch {}
  const wrap = (inner) => `<div class="wrap" style="max-width:640px;padding-block:var(--page-top) var(--section-gap)"><div class="card stack" style="--gap:18px;padding:clamp(28px,5vw,48px)">${inner}</div></div>`;
  if (err) {
    // Supabase doesn't say which kind of link expired. A reset asked for in this browser in the last day → offer a reset link.
    let wasReset = false;
    try { wasReset = Date.now() - Number(localStorage.getItem("hv-reset-asked") || 0) < 864e5; } catch {}
    if (wasReset && params.get("kind") !== "signup") return { title: "Link expired", html: wrap(`<span class="icon-tile lg">${icon("clock", 28, "#0f6f63")}</span><h1 style="font-size:clamp(2rem,4vw,2.8rem)">This reset link has expired or was already used.</h1><p class="lead">Reset links work once and for one hour. We can send you a new one.</p>${resetRequestForm(false)}<p class="small muted">Were you confirming a new account instead? <a href="#signin?next=%23onboarding">Sign in</a>, or <a href="#email-confirmed?error=expired&amp;kind=signup">send a new confirmation link</a>.</p>`) };
    return { title: "Link expired", html: wrap(`<span class="icon-tile lg">${icon("clock", 28, "#0f6f63")}</span><h1 style="font-size:clamp(2rem,4vw,2.8rem)">This link has expired or was already used.</h1><p class="lead">If you already confirmed your email, just sign in. Otherwise, we can send you a new link.</p><div class="row">${btn("Sign in", "#signin?next=%23onboarding")}</div><form class="form" data-form="resend-confirm" novalidate><div class="form-grid">${field("email", "Your email address", { type: "email", required: true, full: true, attrs: 'autocomplete="email" maxlength="254"' })}</div>${formEnd("Send a new link")}</form><p class="small muted">Was it a password reset link? <a href="#reset?expired=1">Send a new reset link</a>.</p>`) };
  }
  if (state.user) {
    const r = state.user.user_metadata?.role;
    const next = homeFor();
    const label = next === "#onboarding" ? (r === "organisation" ? "Set up your organisation" : "Create your profile") : "Go to your workspace";
    return { title: "Email confirmed", html: wrap(`<span class="icon-tile lg">${icon("check", 28, "#0f6f63")}</span><h1 style="font-size:clamp(2rem,4vw,2.8rem)">Your email is confirmed.</h1><p class="lead">Welcome to Handova${state.user.user_metadata?.full_name ? `, ${e(String(state.user.user_metadata.full_name).split(" ")[0])}` : ""}. One more step and you are ready.</p><div class="row">${btn(`${label} ${icon("arrow", 18)}`, next)}</div>`) };
  }
  return { title: "Email confirmed", html: wrap(`<span class="icon-tile lg">${icon("check", 28, "#0f6f63")}</span><h1 style="font-size:clamp(2rem,4vw,2.8rem)">Your email is confirmed.</h1><p class="lead">Thank you. Sign in with the email and password you chose to finish setting up.</p><div class="row">${btn(`Sign in ${icon("arrow", 18)}`, "#signin?next=%23onboarding")}</div>`) };
}

export async function verifyDone() {
  if (!state.user) return { redirect: "#signin?next=%23verify-done" };
  let st = "";
  try { const { data } = await db.functions.invoke("id-verify", { body: { action: "check" } }); st = data?.status || ""; } catch {}
  await loadSession();
  const msg = {
    approved: ["Your identity is verified", "Thank you. Your profile now shows “ID verified”."],
    in_review: ["Thank you, your check is being reviewed", "This usually takes less than a day. We will notify you."],
    name_mismatch: ["Thank you, we are reviewing it", "The name on your document is different from your profile name, so an administrator will confirm it shortly."],
    declined: ["The check did not go through", "Please try again with a clear photo of a valid passport or ID card, in good light."],
  }[st] || ["Thank you", "We are processing your check. You will get a notification as soon as it is done."];
  // Most people verify in the middle of signing: take them straight back to the agreement.
  const toSign = await result(db.from("engagements").select("id,scope").eq("user_id", state.user.id).eq("status", "awaiting_signatures").is("talent_signed_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle()).catch(() => null);
  return { title: "Identity check", html: `<div class="wrap" style="max-width:720px;padding-block:var(--page-top) var(--section-gap)"><div class="card stack" style="--gap:16px"><span class="icon-tile lg">${icon(st === "approved" ? "check" : "clock", 28, "#0f6f63")}</span><h1 style="font-size:clamp(2rem,4vw,2.8rem)">${msg[0]}</h1><p class="lead">${msg[1]}</p><div class="row">${toSign ? btn(tf("Back to your agreement with {org}", { org: toSign.scope?.organisation || t("the organisation") }), `#agreement/${toSign.id}`) : btn("Back to my profile", "#workspace/profile")}${toSign ? btn("My workspace", "#workspace", "secondary") : btn("Find a need", "#needs", "secondary")}</div></div></div>` };
}

// The professional agreement: read in full, then signed by typing your name. Shown signed once the current version is signed.
// Switch the first-time profile form between step 1 (profile) and step 2 (agreement).
export function profileStep(form, n) {
  form.dataset.step = String(n);
  form.querySelectorAll("[data-part]").forEach((el) => { el.hidden = el.dataset.part !== String(n); });
  form.querySelectorAll("[data-step-label]").forEach((li) => { if (li.dataset.stepLabel === String(n)) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current"); });
  const btn = form.querySelector("[type=submit]");
  // withForm restores the button text from data-label when it finishes.
  if (btn) { const label = n === 2 ? "Create profile" : "Continue to the agreement"; btn.dataset.label = label; btn.textContent = label; }
  form.querySelector(".pf-steps")?.scrollIntoView({ block: "start", behavior: "smooth" });
}
// Signing a Handova agreement also records acceptance of the current Terms of use and Privacy notice (L20), so the
// signing steps ask for it explicitly (L28). The agreement text itself is unchanged.
const termsTick = () => check("terms_ok", `I agree to the <a href="#terms" target="_blank">Terms of use <span class="visually-hidden">(opens in a new tab)</span></a> and have read the <a href="#privacy" target="_blank">Privacy notice <span class="visually-hidden">(opens in a new tab)</span></a>.`, false, true);
const signedCurrent = () => state.proAgreement?.version === PRO_AGREEMENT_VERSION;
// Organisations that signed an older organisation agreement sign the new one here (from the organisation workspace),
// with the same three-line "What changed" note professionals see (O17).
const ORG_CHANGES = ["It is now an agreement with Ethical Bridge LLC, and it includes the Handova Code of Conduct and policies.", "Your organisation gets a free, permanent right to use, adapt and share the work professionals hand over, instead of owning it.", "Clearer safety rules: no contact between professionals and the people you serve, no personal data in AI tools, conflicts declared in writing, and concerns sent to safeguarding@handova.org within 24 hours."];
export function orgResignForm(o) {
  return `<form class="form" data-form="org-resign" data-id="${e(o.id)}" novalidate>
    <p class="notice" role="note">We updated the Handova organisation agreement on 20 October 2026. Please read it and sign the new version for ${e(o.name)}. Until then you can keep working on contributions in progress, but you can’t send new needs for review.</p>
    <div class="notice resign-what" role="note"><strong>What changed on 20 October 2026</strong><ul class="bullets">${ORG_CHANGES.map((c) => `<li>${c}</li>`).join("")}</ul></div>
    <div class="full agreement">${agreementBody(ORG_AGREEMENT, "Handova organisation agreement")}
      <div class="checkbox-box">${check("authorised", "I am authorised to represent this organisation and to sign this agreement on its behalf.", false, true)}${check("org_declare", "Our organisation, its leaders and partners are not involved in any of the activities listed in section 1.", false, true)}${check("org_agree", `On behalf of the organisation, I have read and agree to the Handova organisation agreement and the <a href="#policies" target="_blank">Code of Conduct and policies <span class="visually-hidden">(opens in a new tab)</span></a> it refers to, including its safeguarding and reporting duties.`, false, true)}${termsTick()}</div>
      <div class="form-grid">${field("sign_role", "Your role in the organisation", { required: true, attrs: 'maxlength="120" placeholder="e.g. Director"' })}${field("sign_name", "Type your full name to sign", { required: true, attrs: 'maxlength="160" autocomplete="name"', hint: "Your electronic signature. We store it with your role, the date and time and the exact text agreed to." })}</div>
    </div>${formEnd("Sign the new agreement")}</form>`;
}
// The platform agreement on the page: plain summary, full text (English, with a reading copy when the site is in another
// language) and Download PDF. The English text is what is signed.
export const agreementBody = (sections = PRO_AGREEMENT, label = "Handova professional agreement") => platformAgreementView(sections === ORG_AGREEMENT ? "organisation" : "professional", e, { title: label, id: sections === ORG_AGREEMENT ? "agr-organisation" : "agr-professional" });
// Professionals who signed an older professional agreement sign the new one here (T13): what changed, the agreement,
// the four confirmations and the name. Nothing else on the profile is saved, so no profile field can block it.
export function proResignForm(next = "") {
  const changes = ["It is now an agreement with Ethical Bridge LLC, and it includes the Handova Code of Conduct and policies.", "You give the organisation a right to use the work you hand over, instead of transferring ownership. You keep your earlier work and know-how.", "Clearer safety rules: no contact with the people organisations serve, no personal data in AI tools, conflicts declared in writing, and concerns sent to safeguarding@handova.org."];
  return `<form class="form" data-form="pro-resign" data-next="${e(next)}" novalidate>
    <div class="notice resign-what" role="note"><strong>What changed on 20 October 2026</strong><ul class="bullets">${changes.map((c) => `<li>${c}</li>`).join("")}</ul></div>
    <div class="full agreement">${agreementBody()}
      <div class="checkbox-box">
        ${check("age_confirmed", "I am 18 or older.", false, true)}
        ${check("unpaid_confirmed", "I understand contributions are unpaid, voluntary and remote.", false, true)}
        ${check("declare_conduct", "I confirm the declaration in section 1: I have never been dismissed or convicted for sexual exploitation, abuse or harassment or for an offence against a child or adult at risk, and I am not barred from working with them.", false, true)}
        ${check("agree_rules", `I have read and agree to the Handova professional agreement and the <a href="#policies" target="_blank">Code of Conduct and policies <span class="visually-hidden">(opens in a new tab)</span></a> it refers to, including my monthly commitment, and that my profile is marked inactive after three months without activity and closed after six.`, false, true)}
        ${termsTick()}
      </div>
      ${field("sign_name", "Type your full name to sign", { required: true, value: "", attrs: 'maxlength="160" autocomplete="name"', hint: "This is your electronic signature. We store it with your email address, the date and time, your IP address and browser, the hours you commit and the exact text you agreed to." })}
    </div>${formEnd("Sign the new agreement", `<a href="${next && /^#agreement\//.test(next) ? e(next) : "#workspace"}" class="btn secondary">Not now</a>`)}</form>`;
}
// Signed an older version: the new one is signed on its own page (T13), not by re-saving the whole profile.
export const needsResign = () => !!state.proAgreement && !signedCurrent();
function agreementBlock() {
  if (needsResign()) return `<div class="full agreement"><p class="notice" role="note"><span>We updated the Handova professional agreement. <a href="#workspace/agreement" style="font-weight:700">Read and sign the new version</a> before you publish your profile again or sign a new contribution agreement.</span></p></div>`;
  if (signedCurrent()) {
    const a = state.proAgreement;
    return `<div class="full agreement signed"><p>${icon("check", 20, "#0f6f63", 2.4)}<span>You signed the Handova professional agreement as <strong>${e(a.full_name)}</strong> on ${new Date(a.signed_at).toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" })}.</span></p><details><summary>Read the agreement again</summary>${agreementBody()}</details></div>`;
  }
  return `<div class="full agreement">
    ${state.proAgreement ? `<p class="notice" role="note">We updated the agreement. Please read it and sign again.</p>` : ""}
    <p class="muted">Please read the whole agreement. It includes your monthly commitment and the three-month activity rule.</p>
    ${agreementBody()}
    <div class="checkbox-box">
      ${check("age_confirmed", "I am 18 or older.", false, true)}
      ${check("unpaid_confirmed", "I understand contributions are unpaid, voluntary and remote.", false, true)}
      ${check("declare_conduct", "I confirm the declaration in section 1: I have never been dismissed or convicted for sexual exploitation, abuse or harassment or for an offence against a child or adult at risk, and I am not barred from working with them.", false, true)}
      ${check("agree_rules", `I have read and agree to the Handova professional agreement and the <a href="#policies" target="_blank">Code of Conduct and policies <span class="visually-hidden">(opens in a new tab)</span></a> it refers to, including my monthly commitment, and that my profile is marked inactive after three months without activity and closed after six.`, false, true)}
        ${termsTick()}
    </div>
    ${field("sign_name", "Type your full name to sign", { required: true, attrs: 'maxlength="160" autocomplete="name"', hint: "This is your electronic signature. We store it with your email address, the date and time, your IP address and browser, the hours you commit and the exact text you agreed to." })}
  </div>`;
}

// Profile photo: cropped to a 480px square and re-encoded as JPEG in the browser (this also drops
// EXIF data such as GPS location), then uploaded to the person's own folder in the avatars bucket.
async function squareJpeg(file, size = 480) {
  const bmp = await createImageBitmap(file).catch(() => { throw Error("That file could not be read as an image."); });
  const s = Math.min(bmp.width, bmp.height), c = document.createElement("canvas");
  c.width = c.height = Math.min(size, s);
  c.getContext("2d").drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(Error("Could not prepare the photo."))), "image/jpeg", 0.86));
}
const ownAvatarPath = (url) => { const m = String(url || "").match(/\/object\/public\/avatars\/(.+)$/); return m && m[1].startsWith(state.user?.id + "/") ? decodeURIComponent(m[1]) : null; };
// Organisation logos: fitted inside a 200px square, kept as PNG so transparent backgrounds stay transparent.
async function fittedPng(file, size = 200) {
  const bmp = await createImageBitmap(file).catch(() => { throw Error("That file could not be read as an image."); });
  const k = Math.min(size / bmp.width, size / bmp.height, 1), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const c = document.createElement("canvas"); c.width = c.height = Math.max(w, h);
  c.getContext("2d").drawImage(bmp, (c.width - w) / 2, (c.height - h) / 2, w, h);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(Error("Could not prepare the logo."))), "image/png"));
}
setEntryLogoUpload(async (file) => {
  if (!state.user) throw Error("Sign in to add a logo.");
  if (file.size > 10 * 1024 * 1024) throw Error("That image is over 10 MB. Try a smaller one.");
  const blob = await fittedPng(file), path = `${state.user.id}/logos/${Date.now()}.png`;
  const up = await db.storage.from("avatars").upload(path, blob, { contentType: "image/png", cacheControl: "31536000" });
  if (up.error) throw up.error;
  return db.storage.from("avatars").getPublicUrl(path).data.publicUrl;
});
// Organisation logo picker (sign-up step 2 and Organisation profile).
// Every logo goes through a small editor: drag (or arrow keys) to move it, the slider to resize it.
// The square that people see is saved as a 400px PNG; the original is kept beside it so it can be adjusted later.
function cropLogo(src) {
  return new Promise((resolve) => {
    const S = 260;
    openDialog("Adjust your logo", `<div class="crop-wrap"><div class="crop-frame" tabindex="0" role="img" aria-label="Logo preview. Drag the image or use the arrow keys to move it."><img class="crop-img" alt="" draggable="false"></div><label class="crop-zoom"><span>Size</span><input type="range" min="0.2" max="4" step="0.01" value="1" class="crop-range" aria-label="Logo size"></label><p class="small muted">Drag the image to move it and use the slider to make it bigger or smaller. The square shows exactly what people will see.</p><div class="row"><button type="button" class="btn crop-ok">Use this logo</button><button type="button" class="btn secondary crop-cancel">Cancel</button><button type="button" class="link-btn crop-reset">Reset</button></div></div>`);
    const d = document.getElementById("dialog"), frame = d.querySelector(".crop-frame"), img = d.querySelector(".crop-img"), range = d.querySelector(".crop-range");
    let done = false, base = 1, z = 1, x = 0, y = 0, iw = 0, ih = 0, drag = null;
    const finish = (v) => { if (done) return; done = true; d.removeEventListener("close", onClose); if (d.open) closeDialog(); resolve(v); };
    const onClose = () => finish(null);
    d.addEventListener("close", onClose);
    const draw = () => { const w = iw * base * z, h = ih * base * z; img.style.width = w + "px"; img.style.height = h + "px"; img.style.transform = `translate(${(S - w) / 2 + x}px, ${(S - h) / 2 + y}px)`; };
    img.crossOrigin = "anonymous";
    img.onload = () => { iw = img.naturalWidth; ih = img.naturalHeight; base = Math.min(S / iw, S / ih); draw(); };
    img.onerror = () => { finish(null); toast("That image could not be opened. Try uploading it again."); };
    img.src = src;
    range.addEventListener("input", () => { z = Number(range.value); draw(); });
    frame.addEventListener("pointerdown", (ev) => { drag = { sx: ev.clientX - x, sy: ev.clientY - y }; frame.setPointerCapture(ev.pointerId); frame.classList.add("dragging"); });
    frame.addEventListener("pointermove", (ev) => { if (!drag) return; x = ev.clientX - drag.sx; y = ev.clientY - drag.sy; draw(); });
    const stop = () => { drag = null; frame.classList.remove("dragging"); };
    frame.addEventListener("pointerup", stop); frame.addEventListener("pointercancel", stop);
    frame.addEventListener("keydown", (ev) => { const k = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[ev.key]; if (!k) return; ev.preventDefault(); x += k[0]; y += k[1]; draw(); });
    frame.addEventListener("wheel", (ev) => { ev.preventDefault(); z = Math.min(4, Math.max(0.2, z * (ev.deltaY < 0 ? 1.06 : 0.94))); range.value = z; draw(); }, { passive: false });
    d.querySelector(".crop-reset").onclick = () => { z = 1; x = 0; y = 0; range.value = 1; draw(); };
    d.querySelector(".crop-cancel").onclick = () => finish(null);
    d.querySelector(".crop-ok").onclick = () => {
      const out = 400, k = out / S, c = document.createElement("canvas"), w = iw * base * z, h = ih * base * z;
      c.width = c.height = out;
      try { c.getContext("2d").drawImage(img, ((S - w) / 2 + x) * k, ((S - h) / 2 + y) * k, w * k, h * k); c.toBlob((b) => finish(b), "image/png"); }
      catch { finish(null); toast("This logo can't be adjusted. Upload the file again instead."); }
    };
  });
}
// A large copy of the original, so the logo can be re-adjusted without losing quality.
async function originalPng(file) {
  const bmp = await createImageBitmap(file).catch(() => { throw Error("That file could not be read as an image."); });
  const k = Math.min(1200 / bmp.width, 1200 / bmp.height, 1), c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(Error("Could not prepare the logo."))), "image/png"));
}
const putLogo = async (path, blob) => {
  const up = await db.storage.from("avatars").upload(path, blob, { contentType: "image/png", cacheControl: "31536000" });
  if (up.error) throw up.error;
  return db.storage.from("avatars").getPublicUrl(path).data.publicUrl;
};
function showLogo(box, url, msg) {
  box.querySelector('input[name="logo_url"]').value = url;
  box.querySelector(".orglogo-preview").innerHTML = url ? `<img src="${e(url)}" width="80" height="80" alt="">` : avatar(box.closest("form")?.querySelector('[name="name"]')?.value || "Organisation", 80);
  box.querySelector(".orglogo-pick span").textContent = url ? "Change logo" : "Upload a logo";
  box.querySelector(".orglogo-remove").hidden = !url;
  box.querySelector(".orglogo-edit").hidden = !url;
  box.querySelector(".orglogo-status").textContent = msg;
}
document.addEventListener("change", async (ev) => {
  if (!ev.target.matches?.(".orglogo-file")) return;
  const box = ev.target.closest("[data-orglogo]"), file = ev.target.files?.[0], status = box.querySelector(".orglogo-status");
  ev.target.value = "";
  if (!file || !state.user) return;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { status.textContent = "Use a PNG, JPG or WebP image."; return; }
  if (file.size > 10 * 1024 * 1024) { status.textContent = "That image is over 10 MB. Try a smaller one."; return; }
  // A data: address, because the site's security rules don't allow blob: images.
  const local = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(""); r.readAsDataURL(file); });
  const blob = local ? await cropLogo(local) : null;
  if (!blob) { status.textContent = "Logo not changed."; return; }
  status.textContent = "Uploading…";
  try {
    const stamp = `${state.user.id}/logos/${Date.now()}`;
    putLogo(`${stamp}-original.png`, await originalPng(file)).catch(() => {});
    showLogo(box, await putLogo(`${stamp}.png`, blob), "Logo ready. Save to keep it.");
  } catch (err) { status.textContent = err.message || "The logo could not be uploaded. Try again."; }
});
document.addEventListener("click", async (ev) => {
  const rm = ev.target.closest?.(".orglogo-remove");
  if (rm) { showLogo(rm.closest("[data-orglogo]"), "", "Logo removed. Save to confirm."); return; }
  const ed = ev.target.closest?.(".orglogo-edit");
  if (!ed || !state.user) return;
  const box = ed.closest("[data-orglogo]"), status = box.querySelector(".orglogo-status"), current = box.querySelector('input[name="logo_url"]').value;
  if (!current) return;
  // Start from the original when we kept one, otherwise from the logo itself.
  const original = /\/logos\/\d+\.png$/.test(current) ? current.replace(/\.png$/, "-original.png") : "";
  const src = original && (await fetch(original, { method: "HEAD" }).then((r) => r.ok).catch(() => false)) ? original : current;
  const blob = await cropLogo(src);
  if (!blob) return;
  status.textContent = "Uploading…";
  try {
    const stamp = `${state.user.id}/logos/${Date.now()}`;
    if (src === original) { const b = await fetch(original).then((r) => r.blob()).catch(() => null); if (b) putLogo(`${stamp}-original.png`, b).catch(() => {}); }
    showLogo(box, await putLogo(`${stamp}.png`, blob), "Logo updated. Save to keep it.");
  } catch (err) { status.textContent = err.message || "The logo could not be uploaded. Try again."; }
});

let photoBound = false;
// One click from the workspace: send a private profile for review (the database moves it to "pending").
export async function publishNow() {
  if (needsResign()) { go("#workspace/agreement"); toast("Sign the new Handova agreement first, then send your profile for review."); return; }
  await result(db.from("profiles").update({ published: true }).eq("user_id", state.user.id));
  await loadSession();
  toast("Sent. Handova will review your profile, usually within two working days.");
  go(location.hash);
}

export function bindPhotoFields() {
  if (photoBound) return; photoBound = true;
  const set = (box, url, msg) => {
    box.querySelector('input[name="photo_url"]').value = url;
    const name = box.closest("form")?.querySelector('[name="name"]')?.value || "You";
    box.querySelector(".photo-preview").innerHTML = avatarFor({ name, photo_url: url }, 96);
    box.querySelector(".photo-remove").hidden = !url;
    box.querySelector(".photo-pick span").textContent = url ? "Change photo" : "Upload a photo";
    box.querySelector(".photo-status").textContent = msg;
  };
  document.addEventListener("change", async (ev) => {
    if (!ev.target.matches(".photo-file")) return;
    const box = ev.target.closest("[data-photo-field]"), file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file || !state.user) return;
    const status = box.querySelector(".photo-status");
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { status.textContent = "Use a JPG, PNG or WebP image."; return; }
    if (file.size > 15 * 1024 * 1024) { status.textContent = "That image is over 15 MB. Try a smaller one."; return; }
    status.textContent = "Uploading…";
    try {
      const blob = await squareJpeg(file);
      const path = `${state.user.id}/${Date.now()}.jpg`;
      const up = await db.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
      if (up.error) throw up.error;
      const { data } = db.storage.from("avatars").getPublicUrl(path);
      set(box, data.publicUrl, "Photo ready. Save your profile to keep it.");
    } catch (err) { status.textContent = err.message || "The photo could not be uploaded. Try again."; }
  });
  document.addEventListener("click", (ev) => {
    const rm = ev.target.closest(".photo-remove");
    if (rm) set(rm.closest("[data-photo-field]"), "", "Photo removed. Save your profile to confirm.");
  });
}

// ---------- account settings ----------
// Two-step sign-in for admins (Data Protection Policy, security): a 6-digit code from an authenticator app.
const codeField = () => field("code", "6-digit code from your authenticator app", { required: true, attrs: 'inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" autofocus' });
export function mfaDialog(next = "") {
  openDialog("Enter your sign-in code", `<form class="form" data-form="mfa-verify" data-next="${e(next)}"><p class="muted">Your account uses two-step sign-in. Open your authenticator app and type the current code.</p>${codeField()}${formEnd("Continue")}</form>`);
}
export async function mfaEnroll() {
  try {
    const listed = await db.auth.mfa.listFactors();
    for (const f of listed?.data?.all || []) if (f.status !== "verified") await db.auth.mfa.unenroll({ factorId: f.id }).catch(() => {});
    const { data, error } = await db.auth.mfa.enroll({ factorType: "totp", friendlyName: `Handova admin ${new Date().toISOString().slice(0, 10)}` });
    if (error) throw error;
    openDialog("Set up two-step sign-in", `<form class="form" data-form="mfa-enroll-verify" data-id="${e(data.id)}"><ol class="bullets"><li>Install an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator or 1Password.</li><li>Scan this code with the app.</li><li>Type the 6-digit code the app shows.</li></ol><div style="text-align:center"><img src="${e(data.totp.qr_code)}" width="200" height="200" alt="QR code for your authenticator app"></div><p class="small muted">Can’t scan? Enter this key in the app: <code data-no-i18n>${e(data.totp.secret)}</code></p>${codeField()}${formEnd("Turn on two-step sign-in", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
  } catch (err) { toast(errorMessage(err)); }
}

export async function account() {
  if (!state.user) return { redirect: "#signin?next=%23account" };
  const pref = await result(db.from("user_settings").select("email_notifications,time_zone").eq("user_id", state.user.id).maybeSingle()).catch(() => null);
  if (pref) state.timeZone = pref.time_zone || "";
  const emailOn = pref ? pref.email_notifications !== false : true;
  const mfaOn = (state.isAdmin || state.needsMfa) ? await db.auth.mfa?.listFactors?.().then((r) => (r?.data?.totp || []).some((f) => f.status === "verified")).catch(() => false) : false;
  const mfaCard = state.isAdmin || state.needsMfa ? `<div class="card stack"><h2 style="font-size:1.6rem">Two-step sign-in</h2>${mfaOn ? `<p>${icon("check", 18, "#0f6f63")} <strong>On.</strong> Admin access needs a code from your authenticator app each time you sign in.</p>` : `<p class="muted">Protect admin access with a 6-digit code from an app on your phone, so a password alone isn’t enough. Once it is on, Handova asks for the code every time you sign in.</p><div><button class="btn" type="button" data-action="mfa-enroll">Set up two-step sign-in</button></div>`}</div>` : "";
  const html = `<div class="wrap" style="max-width:820px;padding-block:var(--page-top) var(--section-gap)"><div class="stack" style="--gap:28px">
    ${eyebrow("Account and privacy")}<h1 style="font-size:clamp(2.2rem,4vw,3.4rem)">Your account</h1>
    <div class="card stack"><h2 style="font-size:1.6rem">Sign-in details</h2><p><strong>Email:</strong> ${e(state.user.email)}</p><form class="form" data-form="change-password">${field("password", "New password", { type: "password", required: true, attrs: 'autocomplete="new-password" minlength="12" maxlength="128"', hint: "At least 12 characters." })}${field("password2", "Repeat new password", { type: "password", required: true, attrs: 'autocomplete="new-password" minlength="12" maxlength="128"' })}${formEnd("Change password")}</form></div>
    ${mfaCard}
    ${timeZoneCard(pref?.time_zone || "")}
    <div class="card stack"><h2 style="font-size:1.6rem">Email notifications</h2><p class="muted">We email you when something needs your attention: a new application or invitation, a decision, an agreement to sign, hours to review, a new message (at most one message email every 30 minutes), a new need that matches your skills and, for organisations, the six-month check-in. Emails show a short title, a one-line summary and a link. They never include what people write in Messages.</p><form class="form" data-form="email-settings">${check("email_notifications", "Send me email notifications", emailOn)}${state.isAdmin ? `<p class="small muted">As an admin, you always get report and identity-check alerts by email.</p>` : ""}${formEnd("Save email preference")}</form></div>
    <div class="card stack"><h2 style="font-size:1.6rem">Your data</h2><p class="muted">Your profile is public only when you publish it and it is approved. Applications, messages and agreements are visible only to you and the organisation involved. Read the <a href="#privacy">privacy notice</a>.</p><p class="muted">Download a copy of the information Handova holds about you, as a file you can open or keep. For any other privacy request, write to <a href="mailto:${e(config.contactEmail)}">${e(config.contactEmail)}</a>.</p><div><button class="btn secondary" type="button" data-action="export-data">${icon("download", 16)} Download my data</button></div></div>
    <div class="card stack" style="border-color:#e6b9a6"><h2 style="font-size:1.6rem">Delete your account</h2>${deleteWording()}${state.profile ? `<p><a href="#profile/${e(state.user.id)}" style="font-weight:700">Save your impact CV as PDF first</a> <span class="small muted">Open it and choose Save as PDF.</span></p>` : ""}<div><button class="btn danger" type="button" data-action="delete-account">Delete my account</button></div></div>
  </div></div>`;
  return { title: "Account and privacy", html };
}

// Time zone (14 Dec 2026): a city for the person, and one for each organisation they manage.
function timeZoneCard(tz) {
  const mine = tz || guessZone(state.profile?.location);
  const dz = deviceZone();
  const orgs = (state.memberships || []).filter((m) => m.organisation);
  return `<div class="card stack" id="time-zone" tabindex="-1"><h2 style="font-size:1.6rem">Time zone</h2><p class="muted">Call times are shown in your time zone, with the other person's time beside it. Choose a city: it follows summer time on its own.</p>
    <form class="form" data-form="time-zone" novalidate><div class="stack" style="--gap:14px">
      ${zoneSelect("time_zone", "Your time zone", mine, { required: true, hint: dz && dz !== mine ? tf("This device is set to {city}.", { city: `<span data-no-i18n>${e(cityName(dz))}</span>` }) : "" })}
      ${orgs.map((m) => zoneSelect(`org_tz_${m.organisation_id}`, tf("Time zone of {org}", { org: `<span data-no-i18n>${e(m.organisation.name)}</span>` }), m.organisation.time_zone || "", { empty: "Choose a city", hint: "Shown to professionals beside call times. Anyone on your team can change it." })).join("")}
    </div>${formEnd("Save time zone")}</form></div>`;
}

// ---------- submissions ----------
export async function submitAccount(kind, form) {
  if (kind === "signup") return withForm(form, async (fd) => {
    const checkEmail = () => `<div class="stack card" role="status"><span class="icon-tile lg">${icon("inbox", 28, "#0f6f63")}</span><h2 style="font-size:2rem">Check your email</h2><p>We sent a confirmation link to <strong>${e(val(fd, "email"))}</strong>. Open it to confirm your email, then sign in to finish setting up. It can take a few minutes; check your spam folder too.</p>${btn("Back to sign in", "#signin", "secondary")}</div>`;
    // Bot trap (B7): look exactly like success, create nothing.
    if (val(fd, "hv_check")) { await new Promise((r) => setTimeout(r, 600)); form.outerHTML = checkEmail(); return; }
    if (!form.checkValidity()) { form.reportValidity(); throw Error(invalidMessage(form, "Please complete the required fields.")); }
    const picked = val(fd, "role"), team = !!val(fd, "team");
    if (!picked) throw Error("Choose whether you are joining as an organisation, a professional or a student.");
    // Students are professionals on Handova, with their studies attached.
    const role = picked === "student" ? "professional" : picked;
    const student = picked === "student" ? studyValues(fd) : null;
    if (String(fd.get("password")) !== String(fd.get("password2"))) throw fieldError(form.querySelector('[name="password2"]'), "The two passwords don’t match.");
    if (role === "organisation" && !team && !EB_URL.test(val(fd, "eb_url"))) throw Error("Add the address of your organisation’s page in the Ethical Bridge directory, starting with https://ethicalbridge.org/");
    // Proof of what was accepted at sign-up: the Terms and privacy notice versions, when, and the 18+ confirmation.
    const accepted = { terms_version: config.termsVersion, privacy_version: config.privacyVersion, terms_accepted_at: new Date().toISOString(), adult_confirmed: fd.has("adult"), ...(fd.has("newsletter") ? { newsletter: true, newsletter_consent_at: new Date().toISOString(), newsletter_wording: NEWSLETTER_WORDING } : {}) };
    const meta = team ? { role, full_name: val(fd, "contact_name"), team: true, lang: getLang(), ...accepted }
      : role === "organisation" ? { role, full_name: val(fd, "contact_name"), org_name: val(fd, "org_name"), org_country: val(fd, "org_country"), org_role: val(fd, "org_role"), ethical_bridge_url: val(fd, "eb_url"), lang: getLang(), ...accepted } : { role, full_name: val(fd, "name"), headline: val(fd, "headline"), lang: getLang(), ...(student ? { experience_level: val(fd, "study_stage"), student } : {}), ...accepted };
    const { data, error } = await db.auth.signUp({ email: val(fd, "email"), password: String(fd.get("password")), options: { emailRedirectTo: config.siteUrl + "#email-confirmed", data: meta } });
    if (error) throw error;
    if (data.session) { await loadSession(); go("#onboarding"); return; }
    // An address that already has an account gets no new email (Supabase answers with no identities). Say so, kindly.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      try { sessionStorage.setItem("hv-prefill-email", val(fd, "email")); } catch {}
      form.outerHTML = `<div class="stack card" role="status"><span class="icon-tile lg">${icon("user", 28, "#0f6f63")}</span><h2 style="font-size:2rem">You already have an account</h2><p><span>There is already a Handova account for ${e(val(fd, "email"))}, so we didn’t send a new confirmation email.</span> <span>Sign in with your password to continue. If your organisation was removed, you can set it up again after signing in.</span></p><div class="row" style="--gap:10px">${btn("Sign in", `#signin?role=${encodeURIComponent(role)}`, "")}${btn("Forgot your password?", "#reset", "secondary")}</div></div>`;
      return;
    }
    form.outerHTML = checkEmail();
  });
  if (kind === "resend-confirm") return withForm(form, async (fd) => {
    if (!form.checkValidity()) { form.reportValidity(); throw Error(invalidMessage(form, "Add your email address.")); }
    const { error } = await db.auth.resend({ type: "signup", email: val(fd, "email"), options: { emailRedirectTo: config.siteUrl + "#email-confirmed" } });
    if (error) throw error;
    form.outerHTML = `<p role="status"><strong>Sent.</strong> If this address has an account waiting for confirmation, a new link is on its way. Check your spam folder too.</p>`;
  });
  if (kind === "signin") return withForm(form, async (fd) => {
    await result(db.auth.signInWithPassword({ email: val(fd, "email"), password: String(fd.get("password")) }));
    await loadSession();
    if (state.needsMfa) return mfaDialog(form.dataset.next || "");
    // No role to choose at sign-in: everyone lands in their own workspace.
    go(form.dataset.next || homeFor());
  });
  if (kind === "mfa-verify") return withForm(form, async (fd) => {
    const { data } = await db.auth.mfa.listFactors();
    const f = (data?.totp || []).find((x) => x.status === "verified");
    if (!f) throw Error("No authenticator app is set up for this account.");
    await result(db.auth.mfa.challengeAndVerify({ factorId: f.id, code: val(fd, "code") }));
    closeDialog();
    await loadSession();
    go(form.dataset.next || homeFor());
  });
  if (kind === "mfa-enroll-verify") return withForm(form, async (fd) => {
    await result(db.auth.mfa.challengeAndVerify({ factorId: form.dataset.id, code: val(fd, "code") }));
    closeDialog();
    await loadSession();
    toast("Two-step sign-in is on. From now on, admin access needs a code from your app.");
    go("#account");
  });
  if (kind === "reset") return withForm(form, async (fd) => {
    if (!form.checkValidity()) { form.reportValidity(); throw Error(invalidMessage(form, "Add your email address.")); }
    await result(db.auth.resetPasswordForEmail(val(fd, "email"), { redirectTo: config.siteUrl }));
    // If an older-style link expires in this browser, the expired page offers a new reset link first.
    try { localStorage.setItem("hv-reset-asked", String(Date.now())); } catch {}
    form.outerHTML = `<div class="stack card" role="status"><h2 style="font-size:2rem">Check your email</h2><p>If an account exists for that address, you will receive a link to choose a new password.</p></div>`;
  });
  if (kind === "email-settings") return withForm(form, async (fd) => {
    const on = fd.has("email_notifications");
    const existing = await result(db.from("user_settings").select("user_id").eq("user_id", state.user.id).maybeSingle());
    if (existing) await result(db.from("user_settings").update({ email_notifications: on, updated_at: new Date().toISOString() }).eq("user_id", state.user.id));
    else await result(db.from("user_settings").insert({ user_id: state.user.id, email_notifications: on }));
    toast(on ? "Email notifications are on." : "Email notifications are off. You will still see updates in the bell.");
  });
  if (kind === "time-zone") return withForm(form, async (fd) => {
    const tz = val(fd, "time_zone");
    if (!tz) throw fieldError(form.querySelector('[name="time_zone"]'), "Choose your time zone.");
    await saveMyZone(tz);
    for (const m of state.memberships || []) {
      const v = fd.get(`org_tz_${m.organisation_id}`);
      if (v != null && String(v) && String(v) !== (m.organisation?.time_zone || "")) await result(db.rpc("set_org_time_zone", { p_org: m.organisation_id, p_tz: String(v) }));
    }
    await loadSession();
    toast(tf("Saved. Your time zone is {city}.", { city: cityName(tz) }));
  });
  if (kind === "new-password" || kind === "change-password") return withForm(form, async (fd) => {
    if (String(fd.get("password")) !== String(fd.get("password2"))) throw fieldError(form.querySelector('[name="password2"]'), "The two passwords don’t match.");
    if (String(fd.get("password")).length < 12) throw fieldError(form.querySelector('[name="password"]'), "Use at least 12 characters.");
    await result(db.auth.updateUser({ password: String(fd.get("password")) }));
    document.getElementById("dialog")?.removeAttribute("data-locked");
    closeDialog();
    toast("Password updated.");
    form.reset();
    if (form.dataset.page) go(homeFor());
  });
  if (kind === "org-create") return withForm(form, async (fd) => {
    if (!form.checkValidity()) { form.reportValidity(); throw Error(invalidMessage(form, "Please complete the required fields and confirmations.")); }
    const website = withScheme(val(fd, "website"));
    if (website && !safeURL(website)) throw Error("Check the website address, for example www.yourorganisation.org");
    if (!EB_URL.test(val(fd, "ethical_bridge_url"))) throw Error("Add your organisation’s Ethical Bridge directory page, starting with https://ethicalbridge.org/");
    if (!["locally_led", "authorised", "org_declare", "org_agree"].every((k) => fd.has(k))) throw Error("Read the organisation agreement and tick all four boxes to sign it.");
    if (!fd.has("terms_ok")) throw fieldError(form.querySelector('[name="terms_ok"]'), "Please tick this box to continue.");
    await result(db.rpc("sign_org_agreement", { p_version: ORG_AGREEMENT_VERSION, p_name: val(fd, "sign_name"), p_role: val(fd, "sign_role"), p_text: orgAgreementText() }));
    const newOrg = await result(db.rpc("create_organisation", { p_name: val(fd, "name"), p_country: val(fd, "country"), p_city: val(fd, "city"), p_website: safeURL(website), p_summary: val(fd, "summary"), p_org_type: val(fd, "org_type"), p_full_name: val(fd, "full_name"), p_locally_led: fd.has("locally_led") }));
    if (newOrg) await result(db.from("organisations").update({ ethical_bridge_url: val(fd, "ethical_bridge_url"), logo_url: val(fd, "logo_url") || null, staff_size: val(fd, "staff_size") || null }).eq("id", newOrg));
    if (state.user.user_metadata?.role !== "organisation") await db.auth.updateUser({ data: { role: "organisation" } });
    await loadSession();
    toast("Submitted for review. You can write your first need now.");
    go("#org");
  });
  if (kind === "org-resign") return withForm(form, async (fd) => {
    const el = invalidMessage(form, "");
    if (el) throw Error(el);
    await result(db.rpc("resign_org_agreement", { p_org: form.dataset.id, p_version: ORG_AGREEMENT_VERSION, p_name: val(fd, "sign_name"), p_role: val(fd, "sign_role"), p_text: orgAgreementText() }));
    toast("Thank you. The new agreement is signed.");
    go("#org");
  });
  if (kind === "pro-resign") return withForm(form, async (fd) => {
    const q = (n) => form.querySelector(`[name="${n}"]`);
    const problems = ["age_confirmed", "unpaid_confirmed", "declare_conduct", "agree_rules", "terms_ok"].filter((k) => !fd.has(k)).map((k) => [q(k), "Please tick this box to continue."]);
    if (val(fd, "sign_name").length < 2) problems.push([q("sign_name"), "Type your full name to sign the agreement."]);
    if (problems.length) throw fieldErrors(problems);
    const hours = Math.max(4, Number(state.profile?.hours_available) || 4);
    await result(db.rpc("sign_agreement", { p_kind: "professional", p_version: PRO_AGREEMENT_VERSION, p_name: val(fd, "sign_name"), p_text: proAgreementText(), p_hours: hours }));
    await loadSession();
    toast("Thank you. The new agreement is signed.");
    const next = form.dataset.next || "";
    go(/^#agreement\/[\w-]+$/.test(next) ? next : "#workspace");
  });
  if (kind === "org-edit") return withForm(form, async (fd) => {
    const website = withScheme(val(fd, "website"));
    if (website && !safeURL(website)) throw Error("Check the website address, for example www.yourorganisation.org");
    const ebu = val(fd, "ethical_bridge_url");
    if (ebu && !EB_URL.test(ebu)) throw Error("Use your organisation’s Ethical Bridge directory page, starting with https://ethicalbridge.org/");
    await result(db.from("organisations").update({ name: val(fd, "name"), country: val(fd, "country"), city: val(fd, "city"), website: safeURL(website), summary: val(fd, "summary"), org_type: val(fd, "org_type"), ethical_bridge_url: ebu, logo_url: val(fd, "logo_url") || null, ...(val(fd, "staff_size") ? { staff_size: val(fd, "staff_size") } : {}) }).eq("id", form.dataset.id));
    const wasAsked = state.memberships.find((m) => m.organisation_id === form.dataset.id)?.organisation?.status === "changes_requested";
    await loadSession();
    const held = await result(db.from("organisation_changes").select("changes").eq("organisation_id", form.dataset.id).maybeSingle()).catch(() => null);
    toast(wasAsked ? "Thank you. Your organisation is back with Handova for review." : held?.changes && Object.keys(held.changes).length ? "Saved. Handova will review your changes; your current details stay public until then." : "Organisation profile saved.");
    if (wasAsked) go("#org");
  });
  if (kind === "profile") return withForm(form, async (fd) => {
    // Collect every problem, so people can fix the whole form in one pass.
    const problems = [], q = (n) => form.querySelector(`[name="${n}"]`);
    form.querySelectorAll("input:invalid, textarea:invalid, select:invalid").forEach((el) => { if (!el.closest(".entry-editor") && !["agree_rules", "age_confirmed", "unpaid_confirmed", "declare_conduct", "terms_ok", "sign_name"].includes(el.name)) problems.push([el, fieldProblem(el)]); });
    const website = val(fd, "website");
    if (website && !safeURL(website)) problems.push([q("website"), "Use a full web address starting with https://"]);
    const linkedin = val(fd, "linkedin");
    if (!linkedin) problems.push([q("linkedin"), "Add your LinkedIn profile. We use it to check who you are before approving your profile."]);
    else if (!/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/\S+$/i.test(linkedin)) problems.push([q("linkedin"), "Use your LinkedIn profile address, starting with https://www.linkedin.com/"]);
    const entries = (kind) => { try { return readEntries(form, kind); } catch (err) { problems.push([err.field || form.querySelector(`[data-entry-editor="${kind}"]`), err.message]); return null; } };
    const xp = entries("experience"), ed = entries("education");
    const row = { linkedin, user_id: state.user.id, name: val(fd, "name"), headline: val(fd, "headline"), bio: val(fd, "bio"), experience_items: xp || [], education_items: ed || [], photo_url: val(fd, "photo_url"), skills: list(val(fd, "skills"), 200), languages: (() => { try { return languages(val(fd, "languages")); } catch (err) { if (val(fd, "languages")) problems.push([q("languages"), err.message]); return []; } })(), location: labelFor(val(fd, "time_zone")), country: val(fd, "country"), arrangement: "Remote", hours_available: Number(val(fd, "hours_available") || 0), website: safeURL(website), age_confirmed: signedCurrent() || needsResign() ? true : fd.has("age_confirmed"), unpaid_confirmed: signedCurrent() || needsResign() ? true : fd.has("unpaid_confirmed"), published: fd.has("published") };
    if (!val(fd, "time_zone")) problems.push([q("time_zone"), "Choose your time zone."]);
    if (!row.skills.length) problems.push([q("skills"), "Add at least one skill."]);
    if (!row.languages.length) problems.push([q("languages"), "Choose at least one language you can work in."]);
    if (xp && !xp.length) problems.push([form.querySelector('[data-entry-editor="experience"] button') || form.querySelector('[data-entry-editor="experience"]'), "Add at least one role under Experience."]);
    if (ed && !ed.length) problems.push([form.querySelector('[data-entry-editor="education"] button') || form.querySelector('[data-entry-editor="education"]'), "Add at least one qualification under Education."]);
    if (row.hours_available < 4) problems.push([q("hours_available"), "Choose at least 4 hours a month."]);
    if (!val(fd, "experience_level")) problems.push([q("experience_level"), "Choose your experience level."]);
    if (needsResign() && fd.has("published") && !state.profile?.published) problems.push([q("published"), "Sign the new Handova agreement first: open “Read and sign the new version” above. Then publish your profile."]);
    if (!signedCurrent() && !needsResign()) {
      if (!fd.has("agree_rules") || !fd.has("age_confirmed") || !fd.has("unpaid_confirmed") || !fd.has("declare_conduct")) problems.push([["agree_rules", "age_confirmed", "unpaid_confirmed", "declare_conduct"].map(q).find((el) => el && !el.checked), "Read the agreement and tick all four boxes to sign it."]);
      if (!fd.has("terms_ok")) problems.push([q("terms_ok"), "Please tick this box to continue."]);
      if (val(fd, "sign_name").length < 2) problems.push([q("sign_name"), "Type your full name to sign the agreement."]);
    }
    if (form.dataset.step === "1") {
      // Step 1 only checks the profile; the agreement is checked once it is shown.
      const own = problems.filter(([el]) => el && !el.closest('[data-part="2"]'));
      if (own.length) throw fieldErrors(own);
      profileStep(form, 2);
      return;
    }
    const found = problems.filter(([el]) => el);
    if (form.dataset.step === "2" && found.some(([el]) => el.closest('[data-part="1"]'))) profileStep(form, 1);
    if (found.length) throw fieldErrors(found);
    if (problems.length) throw Error(problems[0][1]);
    if (!signedCurrent() && !needsResign()) {
      const signName = val(fd, "sign_name");
      await result(db.rpc("sign_agreement", { p_kind: "professional", p_version: PRO_AGREEMENT_VERSION, p_name: signName, p_text: proAgreementText(), p_hours: row.hours_available }));
      state.proAgreement = { version: PRO_AGREEMENT_VERSION, signed_at: new Date().toISOString(), full_name: signName, hours_committed: row.hours_available };
    }
    const exists = !!state.profile;
    const oldPhoto = state.profile?.photo_url;
    if (exists) { const { user_id, ...upd } = row; await result(db.from("profiles").update(upd).eq("user_id", state.user.id)); }
    else await result(db.from("profiles").insert(row));
    if (!exists && state.user.user_metadata?.role !== "professional") await db.auth.updateUser({ data: { role: "professional" } });
    // The city behind the profile's "UTC+8" label, used for call times.
    if (val(fd, "time_zone") !== state.timeZone) await saveMyZone(val(fd, "time_zone"));
    // Experience level, studies and the private career stage are saved together.
    await result(db.rpc("save_experience", { p_level: val(fd, "experience_level"), p_student: studyValues(fd) }));
    // Tidy up the previous photo once the new one is saved (best effort).
    const oldPath = oldPhoto && oldPhoto !== row.photo_url ? ownAvatarPath(oldPhoto) : null;
    if (oldPath) db.storage.from("avatars").remove([oldPath]).catch(() => {});
    await loadSession();
    const p = state.profile;
    toast(p.published && p.review_status === "pending" ? "Saved. Your profile is now awaiting approval." : p.published ? "Profile saved." : "Profile saved, but it’s private: Handova hasn’t received it for review yet.");
    go("#workspace");
  });
}

// What deletion removes and what is kept, in the privacy notice's words (T19).
const deleteWording = () => `<p class="muted">This permanently removes your account, profile, photos, applications, saved needs, notifications and identity checks held by Handova and Didit, and your other messages. If a provider deletion fails, we stop and ask you to contact us.</p><p class="muted"><strong>Kept for six years, then deleted:</strong> your messages in conversations linked to a contribution or a reported concern, shown as “Former member”; organisations’ private record of completed work, with your name replaced by “Former member”; and your signed Handova and contribution agreements. See the <a href="#privacy">privacy notice</a>. This cannot be undone.</p>`;
// Download my data (L18): everything export_my_data returns, saved as a JSON file.
export async function exportMyData(el) {
  const data = await result(db.rpc("export_my_data"));
  const blob = new Blob([JSON.stringify(data ?? {}, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = "handova-my-data.json"; a.hidden = true;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast("Your data is downloading as handova-my-data.json.");
  el?.blur?.();
}

export async function deleteAccount() {
  // Open work can't be left stranded: the server says if something must be finished first (see account_deletion_blocker).
  const blocker = await result(db.rpc("account_deletion_blocker")).catch(() => null);
  if (blocker) return openDialog("Finish your open work first", `<p data-no-i18n>${e(blocker)}</p><div class="row"><button class="btn" type="button" data-action="close">OK</button></div>`);
  openDialog("Delete your account?", `${deleteWording()}${state.profile ? `<p><a href="#profile/${e(state.user.id)}" style="font-weight:700">Save your impact CV as PDF first</a></p>` : ""}<form class="form" data-form="confirm-delete">${field("confirm", "Type DELETE to confirm", { required: true, attrs: 'autocomplete="off" autofocus' })}${formEnd("Delete my account", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function confirmDelete(form) {
  await withForm(form, async (fd) => {
    if (val(fd, "confirm") !== "DELETE") throw Error("Type DELETE in capital letters to confirm.");
    const { data, error } = await db.functions.invoke("account-delete", { body: {} });
    if (error) throw error;
    if (!data?.ok) throw Error(data?.error || "Could not delete your account. Please write to hello@handova.org.");
    await db.auth.signOut().catch(() => {});
    closeDialog();
    await loadSession();
    toast("Your account has been deleted.");
    go("#home");
  });
}

// ---------- team invitations (O2, consent) ----------
export async function teamInvites() {
  if (!state.user) return { redirect: "#signin?next=%23team-invites" };
  const invites = await result(db.rpc("my_org_invites")).catch(() => []);
  const rows = (invites || []).map((i) => `<div class="list-row team-row"><span class="stack" style="--gap:2px;min-width:0"><strong data-no-i18n>${e(i.organisation_name)}</strong><span class="small muted">${tf("Invited on {date}", { date: date(i.created_at) })}</span></span><span class="row" style="--gap:8px"><form data-form="team-invite" data-id="${e(i.id)}" data-accept="1"><button class="btn sm" type="submit">Accept</button></form><form data-form="team-invite" data-id="${e(i.id)}" data-accept="0"><button class="btn secondary sm" type="submit">Decline</button></form></span></div>`).join("");
  const html = `<div class="wrap" style="max-width:720px;padding-block:var(--page-top) var(--section-gap)"><div class="card stack" style="--gap:16px"><span class="icon-tile lg">${icon("people", 28, "#0f6f63")}</span><h1 style="font-size:clamp(2rem,4vw,2.8rem)">Team invitations</h1>${rows ? `<p class="lead">If you accept, you can help manage the organisation on Handova: post needs, reply to applicants, sign agreements and review hours. You can leave at any time.</p><div>${rows}</div>` : `<p class="lead">You have no open invitations. Invitations last 30 days.</p>${btn("Go to my workspace", "#workspace", "secondary")}`}</div></div>`;
  return { title: "Team invitations", html };
}
export async function submitTeamInvite(form) {
  const accept = form.dataset.accept === "1";
  await withForm(form, async () => {
    await result(db.rpc("respond_org_invite", { p_id: form.dataset.id, p_accept: accept }));
    await loadSession();
    toast(accept ? "Welcome. You now have access to your organisation’s workspace." : "Invitation declined.");
    go(accept ? "#org" : "#team-invites");
  });
}
