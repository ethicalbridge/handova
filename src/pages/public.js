import { locale, t, tf } from "../i18n.js";
import { db, state, result, e, openDialog, toast, go, withForm, val, $, PROFILE_COLS, fieldError } from "../core.js";
import { NEED_STATE, waitingBadge, partnerBadge, icon, mark, avatar, avatarFor, handoverStrip, roleTag, handedPill, cover, orgCover, coverKind, COVER_BG, needCard, talentCard, contributionCard, exampleBadge, exampleNotice, tags, pill, eyebrow, empty, btn, back, field, formEnd, safeLink, status, entryList, SKILL_GROUPS } from "../ui.js";
import { exampleNeeds, exampleProfile, exampleContributions, solvedNeeds, handovaOrgs } from "../examples.js";
import { BUILT_SKILLS, filterRecords, professionalAreas, date, plural, today, safeURL, extraThisMonth, monthHours, EXPERIENCE_LEVELS, experienceLabel, waitingState } from "../utils.js";
import { config } from "../config.js";
import { guideVideo } from "../guide.js";
import { workingResponsibly, POLICIES } from "./legal.js";

const NEED_SELECT = "*, organisation:organisations(id,name,city,country,website,summary,org_type,ethical_bridge_url,logo_url,status)";

// null means the list could not be loaded (W4): the page then says so instead of showing examples as if nothing existed.
// Every published need with its state (27 Oct 2026): open ones first, then the ones already underway.
// public_need_progress gives the state (and how many applied) without saying who.
async function publishedNeeds() {
  // public_need_people (14 Dec 2026): who is working on a need underway or handed it over, if their profile is public.
  const [rows, prog, people] = await Promise.all([
    result(db.from("needs").select(NEED_SELECT).in("status", ["open", "closed"]).order("created_at", { ascending: false })).catch(() => null),
    result(db.rpc("public_need_progress")).catch(() => []),
    result(db.rpc("public_need_people")).catch(() => []),
  ]);
  if (!rows) return null;
  const by = Object.fromEntries((prog || []).map((x) => [x.need_id, x]));
  const who = Object.fromEntries((people || []).map((x) => [x.need_id, { name: x.name, photo: x.photo_url, id: x.user_id }]));
  return rows.map((n) => ({ ...n, person: ["chosen", "in_progress", "handed_over"].includes(by[n.id]?.state) ? who[n.id] || null : null, progress: by[n.id]?.state || (n.status === "open" ? (n.deadline && n.deadline < today() ? "deadline_passed" : "open") : "closed"), applicants: by[n.id]?.applicants || 0 }));
}
// open_more (24 Nov 2026): one professional is already chosen or working, and the need has more places.
const isOpen = (n) => ["open", "applications", "open_more"].includes(n.progress);
// The needs list shows open needs first, then needs in progress; needs already closed come in their own section below.
const IN_PROGRESS = ["chosen", "in_progress"];
const CLOSED = ["handed_over", "deadline_passed"];
const loadError = (text) => `<div class="banner warn load-error" role="alert">${icon("alert", 22)}<p>${text}</p><button class="btn secondary sm" type="button" data-action="reload">Try again</button></div>`;

// ---------- Home ----------
// Shared by the early page shell and the interactive home route.
export function homeHero() {
  return `<section class="hv-hero">
    <span class="hv-orb o1" aria-hidden="true"></span><span class="hv-orb o2" aria-hidden="true"></span><span class="hv-orb o3" aria-hidden="true"></span>
    <div class="wrap hv-hero-grid">
      <div class="stack hv-copy hv-top" style="--gap:18px">
        <a class="eb-badge" href="https://ethicalbridge.org/" target="_blank" rel="noopener"><span class="eb-dot" aria-hidden="true"></span><span>An initiative of</span> <strong>Ethical Bridge</strong>${icon("arrow", 15)}<span class="visually-hidden">(opens in a new tab)</span></a>
        ${eyebrow("Free, remote skills-based volunteering")}
        <h1>Skills handed over. <span>Capability that stays.</span></h1>
        <p class="hv-for"><span>Your way into ethical work:</span> <a href="/students/">students, graduates and career changers</a></p>
        <div class="hero-quick"><a class="btn light sm" href="#join?role=organisation">Post a need</a><a class="btn ghost-light sm" href="#join?role=professional">Offer your skills</a>${watchLink()}</div>
      </div>
      <div class="stack hv-copy" style="--gap:24px">
        <p class="lead">Skilled professionals and students volunteer a few focused hours a month, remotely. Locally led organisations get real work done and keep the skills: the team keeps the capability, and the professional keeps a reviewed record on their impact CV.</p>
        <div class="doors">
          <a class="door light" href="#join?role=organisation"><span class="door-icon">${icon("home", 24, "#0f6f63")}</span><span class="door-title">I’m an organisation</span><p>Publish a need and find skilled help, free. For non-profit organisations in the Ethical Bridge directory.</p><span class="door-cta">Post a need ${icon("arrow", 18)}</span></a>
          <a class="door ghost" href="/students/"><span class="door-icon">${icon("user", 24, "#fffdf8")}</span><span class="door-title">I’m a student, graduate or professional</span><p>Get real experience with an ethical organisation, remotely and free, and leave with a reviewed record on your impact CV. Career changers welcome.</p><span class="door-cta">Start your ethical career ${icon("arrow", 18)}</span></a>
        </div>
        <p class="hero-watch">${watchLink()}</p>
        <dl class="hv-facts">
          <div><dt><b>3,300+</b></dt><dd><a class="hv-fact-link" href="https://ethicalbridge.org/" target="_blank" rel="noopener">locally led organisations in the Ethical Bridge directory can post a need<span class="visually-hidden"> (opens in a new tab)</span></a></dd></div>
          <div><dt><b><small class="fact-pre">up to</small> 16</b></dt><dd>hours for each need</dd></div>
          <div><dt><b data-counter="6">6</b></dt><dd>steps from joining to handover</dd></div>
          <div><dt><b data-counter="100" data-suffix="%">100%</b></dt><dd>of profiles reviewed before going public</dd></div>
        </dl>
      </div>
      ${stage()}
    </div>
    <a class="hv-cue" href="#how" data-action="scroll-to" data-id="hv-demo" aria-label="Scroll to the video"><span></span></a>
  </section>`;
}

// "Watch the 1:39 demo": scrolls to the video on the home page (and opens the home page from anywhere else).
const watchLink = () => `<a class="watch-link" href="#home" data-action="scroll-to" data-id="hv-demo">${icon("youtube", 18)}<span>Watch the 1:39 demo</span></a>`;

// The 1:39 demo. Click to play (no autoplay), nothing downloads until then; subtitles are separate tracks
// (English, Spanish, Portuguese and French) so visitors switch them on, off or between languages from the player's CC menu.
// The strongest line of the voice-over sits next to it as text (M6), for people who don't press play.
function demoVideo() {
  return `<div class="video-row"><blockquote class="video-quote"><p>Too much volunteering starts from what the helper wants to give. <span>Handova starts from what the organisation needs.</span></p><footer>From the 1:39 demo</footer></blockquote>
    <figure class="hv-video-frame">
      <video controls preload="none" playsinline width="1280" height="720" poster="assets/handova-demo-poster-720.jpg" aria-label="Handova demo video, 1 minute 39 seconds, in English" data-demo-video>
        <source src="assets/handova-demo-720.mp4" type="video/mp4">
        <track kind="subtitles" src="assets/handova-demo.en.vtt" srclang="en" label="English">
        <track kind="subtitles" src="assets/handova-demo.es.vtt" srclang="es" label="Español">
        <track kind="subtitles" src="assets/handova-demo.pt.vtt" srclang="pt" label="Português">
        <track kind="subtitles" src="assets/handova-demo.fr.vtt" srclang="fr" label="Français">
        <a href="assets/handova-demo-720.mp4">Download the demo video (MP4, 3 MB)</a>
      </video>
      <figcaption class="hv-subs" role="group" aria-label="Subtitles">
        <span class="hv-subs-label">${icon("doc", 16)}<span>Subtitles</span></span>
        <button type="button" data-subs="es" lang="es" aria-pressed="false">Español</button>
        <button type="button" data-subs="en" lang="en" aria-pressed="false">English</button>
        <button type="button" data-subs="pt" lang="pt" aria-pressed="false">Português</button>
        <button type="button" data-subs="fr" lang="fr" aria-pressed="false">Français</button>
        <button type="button" data-subs="off" aria-pressed="false">Off</button>
      </figcaption>
    </figure></div>`;
}

// Safety principles and the questions. Shown on About › FAQ & safety.
function faqAndSafety(middle = "") {
  const faqs = [["Is Handova a volunteering platform?", "Yes. Handova is for skills-based volunteering, sometimes called pro bono work: professionals give their skills, remotely and for free, only to locally led non-profit organisations listed in the Ethical Bridge directory. Each contribution is a short, well-defined piece of work, not an ongoing role."], ["Do professionals verify their identity?", "Yes. Before their first contribution, professionals confirm their identity with our provider, Didit, using a photo of an ID document and a quick selfie. Others only see an “ID verified” badge, never the document."], ["Is it really free?", "Yes. Handova is free for organisations, professionals and students."], ["Who pays for Handova?", "Ethical Bridge, the organisation behind Handova, covers the costs, and we are applying for grant funding to grow it."], ["How is Handova linked to Ethical Bridge?", "Handova is an initiative of Ethical Bridge. Non-profit organisations in the Ethical Bridge directory can use it to get extra support from skilled professionals, free."], ["Is the work paid?", "No. Contributions are voluntary. Any expenses need separate written terms between the two of you."], ["Who can join?", "Non-profit organisations in the Ethical Bridge directory that are locally led, meaning run by people based where they work, and registered, or fiscally hosted by a registered organisation that manages their funds. Businesses and other for-profit organisations can't join. And professionals and students aged 18 or over, anywhere in the world."], ["Can students join?", "Yes. Students and recent graduates aged 18 or over can join for free and do real work for a local organisation, remotely, from wherever they are and around their studies. You build international experience with no flight needed, and a reviewed record on your impact CV. Organisations choose who fits each need, so start with needs that match your skills."], ["Can every student start straight away?", "Students can register now and join the waiting list. We review each profile, then open places in phases from January 2027, in the order students registered, so there is a real project for everyone who starts. Universities can reserve places for their own students by partnering with us: see the page For universities."], ["How long is a contribution?", "Every need takes at most 16 hours, agreed up front and logged as you go."], ["How much time do professionals commit?", "At least 4 hours a month of availability, and each professional chooses how many. We hope that time turns into delivered work. To keep the community active and save organisations’ time, a profile is marked inactive after three months without activity, such as applying to a need, and closed after six. We email you two weeks before each step, so if you are away or busy, just tell us and we will keep your profile open. A closed profile can be published again at any time, after we review it."], ["What does the professional get?", "Real experience in the ethical and non-profit sector, and a reviewed record on their impact CV: what they did, for whom, and the organisation’s endorsement in its own words. For students and career changers, it is a practical way into the sector."], ["Why the name Handova?", "It comes from “hand over”: the moment a piece of work passes to the team that keeps it. Every contribution ends with a handover."], ["What if nobody applies to our need?", "During the founding phase we look at every new need. If nobody has applied within two weeks, we introduce suitable professionals personally. You can also invite approved professionals from the Talent page at any time."], ["What if the professional doesn’t deliver?", "Start with a message through Handova; most delays are solved with a quick check-in. If it still isn’t working, either side can end the contribution at any time. Hours you haven’t approved don’t count, nothing goes on their impact CV without your review, and your need can go back up for someone else. If a professional repeatedly doesn’t deliver, tell us and we can pause their profile."], ["What if the organisation stops replying?", "Send a message through Handova first, and tell us if there is still no answer. If the organisation stays silent for 2 weeks, Handova can close the contribution. The hours it has already approved are kept and can appear on your impact CV, marked “Closed by Handova”."], ["What if something goes wrong?", "Either side can end a contribution, giving a short reason, and anyone can report a concern on the platform or at safeguarding@handova.org. Our safeguarding lead reviews every report; concerns about Handova’s founder go to our independent contact. Messages stay open while a contribution is live, so there is always a written record."]];
  return `  <div class="wrap">
    ${middle}
    <section class="block grid-2 faq-grid" id="faq-questions">
      <div class="stack" data-reveal>${eyebrow("Questions")}<h2>Good to know before you start.</h2></div>
      <div data-faq>${faqs.map(([q, a], i) => `<details class="faq" ${i === 0 ? "open" : ""}><summary>${q}<span class="faq-icon" aria-hidden="true"></span></summary><p>${a}</p></details>`).join("")}</div>
    </section>
  </div>`;
}

// "Ethical work, open to everyone": four boxes on the home page.
const MS_BOXES = [
  ["ochre", "Why it matters", "Experience in the ethical sector shouldn’t depend on who can afford a flight or an unpaid internship. Handova connects skilled people with locally led organisations, remotely and free, so the skills stay where they are needed and everyone who gives them builds a record that counts."],
  ["clay", "Open to everyone", "Most people never get international or non-profit experience, and those who do are mostly the ones who can pay for it. Handova is free, done from home, from 4 hours a month, and fits around classes, paid work and caring."],
  ["mint", "Low-carbon by design", "Work with a team in Indonesia, Kenya or Peru without a long-haul flight. The experience crosses borders; the emissions don’t."],
];
// Why now (University Outreach Strategy, 9 Nov 2026): AI and the first step into work. Figures as cited there.
export const MS_STATS = [
  ["19%", "lower employment for 22 to 25-year-olds in the most AI-exposed US jobs, compared with peers in less-exposed jobs", "Stanford Digital Economy Lab, 2026"],
  ["32%", "fewer entry-level job postings in the UK since ChatGPT launched in November 2022", "Adzuna, 2025"],
  ["67 million", "young people unemployed in 2025, a youth unemployment rate of 12.4%", "ILO, 2026"],
  ["27.5% vs 15.4%", "of working-age people use generative AI in wealthier economies, against developing economies, and the gap is widening", "Microsoft AI Economy Institute, 2026"],
];
// Who Handova helps into work (19 Dec 2026, career review): four short doors to the /students/ guide.
const CAREER_BOXES = [
  ["ochre", "Students", "Put your studies to work for a real organisation, around your classes. Places open in phases from January 2027."],
  ["clay", "Recent graduates", "Get the recent, checkable experience that entry-level jobs ask for."],
  ["mint", "Career changers", "Show recruiters you can use your skills in the non-profit sector, with a local team."],
  ["sand", "Returning to work", "Fill a gap on your CV with focused work that fits around caring or other commitments."],
];
export function home() {
  const trust = [["gift", "Free for everyone", "No fees for organisations, professionals or students."], ["eye", "Approved before going public", "Every organisation and profile is reviewed first."], ["pen", "Agreed before work", "Both sides sign the scope before anything starts."], ["shield", "Reviewed, not claimed", "Hours and outcomes come from the organisation."]];
  const rest = `
  <div class="wrap">
    <div class="trust-strip hv-lift">${trust.map(([ic, t, d]) => `<div><span class="icon-tile">${icon(ic, 22, "#0f6f63")}</span><div><strong>${t}</strong><p class="small muted">${d}</p></div></div>`).join("")}</div>
    <section class="stack home-sec hv-career" style="--gap:28px" aria-labelledby="hv-career-title">
      <div class="hv-head" data-reveal><div class="stack">${eyebrow("Build your ethical career")}<h2 id="hv-career-title">Real experience for your first, or next, ethical job.</h2></div><p class="lead">Every job in the sector asks for experience. Do one real piece of work for a locally led organisation, remotely, and leave with an endorsement an employer can check, a portfolio piece and international experience, with no flight needed.</p></div>
      <div class="ms-boxes" data-reveal>${CAREER_BOXES.map(([cls, h, p]) => `<article class="ms-box ${cls}"><h3>${h}</h3><p>${p}</p></article>`).join("")}</div>
      <p class="hv-career-go" data-reveal><a class="btn" href="/students/">Read the guide for students and career changers ${icon("arrow", 18)}</a> <a class="btn secondary" href="#join?role=student">Join the student waiting list</a></p>
    </section>
    <section class="stack hv-video home-sec" id="hv-demo" style="--gap:28px;scroll-margin-top:96px">
      <div class="stack" data-reveal>${eyebrow("See it in under two minutes")}<h2>From a need to a handover.</h2></div>
      ${demoVideo()}
    </section>
    <section class="stack home-sec" style="--gap:40px">
      <div class="hv-head" data-reveal><div class="stack">${eyebrow("Why Handova")}<h2>Willing hands on one side. Real needs on the other.</h2></div><p class="lead">Around the world, skilled people want to help. But a volunteer role or an internship asks for more time than they have, and they rarely know which organisation needs them. Some give money; many would rather give what they know, a few hours a month. Meanwhile, locally led organisations carry big missions with small teams. Handova, an initiative of Ethical Bridge, builds the bridge between them.</p></div>
      <div class="hb" data-reveal>
        <div class="hb-side pro"><span class="hv-tag">Professionals and students</span><strong class="hb-title">Want to give what they know</strong><ul class="hb-list"><li>${icon("check", 20, "#7c3419", 2.4)}<span>To use their skills where it really counts</span></li><li>${icon("check", 20, "#7c3419", 2.4)}<span>A few hours a month, not a long-term commitment</span></li><li>${icon("check", 20, "#7c3419", 2.4)}<span>An organisation they can trust, without searching for months</span></li><li>${icon("check", 20, "#7c3419", 2.4)}<span>Something real to show for it</span></li></ul></div>
        <div class="hb-bridge"><svg class="hb-arch" viewBox="0 0 300 112" aria-hidden="true" focusable="false"><path d="M20 92 Q150 -10 280 92" fill="none" stroke="#0f6f63" stroke-width="5" stroke-linecap="round"/><g stroke="#7fa99b" stroke-width="3" stroke-linecap="round"><line x1="60" y1="66" x2="60" y2="92"/><line x1="100" y1="49" x2="100" y2="92"/><line x1="150" y1="41" x2="150" y2="92"/><line x1="200" y1="49" x2="200" y2="92"/><line x1="240" y1="66" x2="240" y2="92"/></g><line x1="0" y1="92" x2="300" y2="92" stroke="#123e3a" stroke-width="7" stroke-linecap="round"/><rect x="16" y="92" width="10" height="20" rx="3" fill="#123e3a"/><rect x="274" y="92" width="10" height="20" rx="3" fill="#123e3a"/><circle class="hb-dot" cx="150" cy="80" r="8" fill="#e0a07f"/></svg><span class="hb-name">${mark(36)}<span>Handova</span></span><span class="hb-sub">The bridge</span><ol class="hb-planks"><li>One clear need</li><li>A signed agreement</li><li>A few focused hours, free</li></ol></div>
        <div class="hb-side org"><span class="hv-tag">Locally led organisations</span><strong class="hb-title">Big missions, small teams</strong><ul class="hb-list"><li>${icon("check", 20, "#0f6f63", 2.4)}<span>Expertise they cannot afford to hire</span></li><li>${icon("check", 20, "#0f6f63", 2.4)}<span>Help shaped around their work, not the helper’s</span></li><li>${icon("check", 20, "#0f6f63", 2.4)}<span>Someone who hands the work over, not someone who disappears</span></li><li>${icon("check", 20, "#0f6f63", 2.4)}<span>No fees, no long onboarding</span></li></ul></div>
      </div>
      <div class="ms-open stack" style="--gap:22px" data-reveal>
        <h2 class="ms-title">Ethical work, open to <span class="ms-hl">everyone.</span></h2>
        <div class="ms-message"><span class="eyebrow">Our promise</span><p>Build real experience with a real organisation, from wherever you are. Free, flexible, and no flight needed.</p></div>
        <div class="ms-boxes ms-boxes--3">${MS_BOXES.map(([cls, h, p]) => `<article class="ms-box ${cls}"><h3>${h}</h3><p>${p}</p></article>`).join("")}</div>
        <section class="ms-why" aria-labelledby="ms-why-title">
          <div class="ms-why-head"><span class="eyebrow">Why now</span><h3 id="ms-why-title">A first step into work in the age of AI.</h3>
            <p><span>AI is taking over the tasks that used to give graduates their first job: research, drafting, data entry and admin. Employers hire fewer juniors, so young people struggle to get the experience every job asks for.</span> <span>In developing countries, young people also have the least access to AI tools and training.</span> <span>Handova gives students and people starting out real, verified experience with ethical organisations, so they can enter the job market while contributing to something that matters.</span></p></div>
          <ul class="ms-stats">${MS_STATS.map(([n, what, src]) => `<li><strong data-no-i18n>${n}</strong><span>${what}</span><cite>${src}</cite></li>`).join("")}</ul>
          <p class="small muted">The evidence is early: these studies describe a trend, not proven causes. What they show is that the first step into work is getting harder to reach, especially for young people.</p>
        </section>
      </div>
      <div class="hv-exchange" data-reveal>
        <div class="hv-ex-side pro"><span class="hv-tag">What stays with the professional</span><strong>A lasting record</strong><p>A reviewed record on their impact CV: the need, the output and the organisation’s own words.</p>${exampleCvCard()}</div>
        <div class="hv-ex-mid" aria-hidden="true">${mark(84, true)}<span>Everyone wins</span></div>
        <div class="hv-ex-side"><span class="hv-tag">What stays with the organisation</span><strong>Capability</strong><p>A tool, a process or a trained team they keep using, long after the hours are done.</p></div>
      </div>
    </section>
  </div>
  <section class="hv-cta"><span class="hv-orb o1" aria-hidden="true"></span><span class="hv-orb o2" aria-hidden="true"></span>
    <div class="wrap hv-cta-grid">
      <div class="stack" style="--gap:18px">${eyebrow("Join the founding group")}<h2>Hand over something that lasts.</h2><p class="lead">We are starting with a founding group of organisations, professionals and students. Founding members get personal onboarding from the founder and a direct say in what we build next.</p><div class="row">${btn("Offer your skills", "#join?role=professional", "light lg")}${btn("Post a need", "#join?role=organisation", "ghost-light lg")}</div></div>
      <div class="hv-cta-mark" aria-hidden="true">${mark(220, true, "draw")}</div>
    </div>
  </section>`;
  return { title: "Free remote skills-based volunteering with local NGOs", description: "Gain real non-profit experience from anywhere. Students, graduates, career changers and professionals give a few focused hours, remotely, to locally led NGOs and earn a reviewed record on their impact CV. Free.", html: homeHero() + rest, rest, after: liveStage };
}

// The hero cards show real people, needs and handovers (18 Nov 2026), picked at random on every visit: an approved
// professional (preferably with a photo), a published organisation need with its logo and where it stands, and a public
// endorsement from a handover. The labelled samples stay as the first paint and if anything cannot load.
async function liveStage() {
  const stage = document.querySelector(".hv-stage"); if (!stage) return;
  const pick = (list) => (list.length ? list[Math.floor(Math.random() * list.length)] : null);
  const [people, needsAll, ends] = await Promise.all([
    approvedTalent("user_id,name,headline,photo_url").catch(() => null),
    publishedNeeds().catch(() => null),
    result(db.rpc("public_endorsements")).catch(() => []),
  ]);
  const swap = (sel, html) => { const el = stage.querySelector(sel); if (el && html) el.innerHTML = html; };
  const withPhoto = (people || []).filter((p) => p.photo_url && safeURL(p.photo_url));
  const p = pick(withPhoto.length ? withPhoto : people || []);
  if (p) swap(".f2", `${avatarFor(p, 44)}<div><strong data-no-i18n>${e(p.name)}</strong> ${roleTag("Talent")}<span class="small muted hv-clamp" data-no-i18n>${e(p.headline || "")}</span></div>`);
  const live = (needsAll || []).filter((n) => n.organisation?.name && ["open", "applications", "open_more", "chosen", "in_progress", "handed_over"].includes(n.progress));
  const n = pick(live.filter((x) => x.organisation.logo_url && safeURL(x.organisation.logo_url)).length ? live.filter((x) => x.organisation.logo_url && safeURL(x.organisation.logo_url)) : live);
  if (n) {
    const o = n.organisation, place = [o.city, o.country].filter(Boolean).join(", ");
    const logo = o.logo_url && safeURL(o.logo_url) ? `<img src="${e(safeURL(o.logo_url))}" width="44" height="44" alt="" referrerpolicy="no-referrer">` : avatar(o.name, 44);
    swap(".f1", `<span class="hv-orglogo">${logo}</span><div style="min-width:0"><strong data-no-i18n>${e(o.name)}</strong> ${roleTag("Organisation")}<span class="small muted hv-clamp" data-no-i18n>${e(n.title)}</span><span class="small hv-state"><span>${(NEED_STATE[n.progress] || NEED_STATE.open)[0]}</span>${place ? ` · <span data-no-i18n>${e(place)}</span>` : ""}</span></div>`);
  }
  const q = pick(ends || []);
  if (q) {
    const text = String(q.endorsement).trim(), cut = text.length > 150 ? `${text.slice(0, 150).replace(/\s+\S*$/, "")}…` : text;
    swap(".f4", `<div class="row between" style="gap:10px"><span class="small" style="color:var(--teal);font-weight:700;display:inline-flex;gap:6px">${icon("shield", 16)}<span>${q.still_in_use ? "Handed over · still in use" : "Handed over and endorsed"}</span></span></div><p class="serif" style="font-size:1.02rem;margin-top:6px" data-no-i18n>“${e(cut)}”</p><p class="small muted" style="margin-top:4px"><span data-no-i18n>${e([q.endorsed_by_role, q.organisation].filter(Boolean).join(", "))}</span>${q.organisation_country ? ` · <span data-no-i18n>${e(q.organisation_country)}</span>` : ""}</p>`);
  }
}

// What one entry on an impact CV looks like. Invented and labelled "Example", like the other samples.
export function exampleCvCard() {
  const n = exampleNeeds[0], org = n.organisation || {};
  return `<figure class="ex-cv" aria-label="Example of an impact CV entry">
    <div class="ex-cv-top"><span class="ex-cv-cap">Impact CV entry</span>${exampleBadge()}</div>
    <strong class="ex-cv-title">${e(n.title)}</strong>
    <span class="ex-cv-org"><span data-no-i18n>${e(org.name || "")}</span>${org.country ? ` · <span>${e(org.country)}</span>` : ""}</span>
    <span class="ex-cv-pills">${pill("Reviewed")}<span class="ex-cv-hours"><b>${n.hours}</b> <span>hours approved</span></span></span>
    <blockquote><p>“Our field team now collects data the same way in every village.”</p><footer><span>Programme coordinator</span>, <span data-no-i18n>${e(org.name || "")}</span></footer></blockquote>
  </figure>`;
}

// The hero "handover": the mark draws itself, the dot passes between the curves, and the story floats around it.
function stage() {
  // An example organisation (clearly labelled), never a real partner, until real endorsed work exists.
  const heroOrg = exampleNeeds[0].organisation;
  return `<div class="hv-stage" aria-hidden="true">
    <div class="hv-ring"></div>
    <svg class="hv-big" viewBox="0 0 100 100"><path class="hv-a" d="M18 72 Q18 28 50 28" fill="none" stroke="#fffdf8" stroke-width="9" stroke-linecap="round" pathLength="1"/><path class="hv-b" d="M82 28 Q82 72 50 72" fill="none" stroke="#7fa99b" stroke-width="9" stroke-linecap="round" pathLength="1"/><circle class="hv-dot" cx="50" cy="50" r="9" fill="#e0a07f"/></svg>
    <div class="hv-float f1 row" style="flex-wrap:nowrap"><span class="hv-orglogo"><img src="${e(heroOrg.logo)}" width="44" height="44" alt=""></span><div><strong>${e(heroOrg.name)}</strong> ${roleTag("Organisation")} ${exampleBadge()}<br><span class="small muted">${e(exampleNeeds[0].title)} · handed over</span><br><span class="small muted">${e(heroOrg.city)}, ${e(heroOrg.country)}</span></div></div>
    <div class="hv-float f2 row" style="flex-wrap:nowrap">${avatarFor(exampleProfile, 44)}<div><strong>${e(exampleProfile.name)}</strong> ${roleTag("Talent")}<br><span class="small muted">${e(exampleProfile.headline)}</span></div></div>
    <div class="hv-float f3 hv-pill">${icon("pen", 17, "#fffdf8")}Agreement signed by both</div>
    <div class="hv-float f4"><div class="row between"><span class="small" style="color:var(--teal);font-weight:700;display:inline-flex;gap:6px">${icon("shield", 16)}Handed over · still in use</span>${exampleBadge()}</div><p class="serif" style="font-size:1.02rem;margin-top:6px">“Our field team now collects data the same way in every village.”</p></div>
  </div>`;
}


// ---------- About ----------
const EB = {
  site: "https://ethicalbridge.org/", directory: "https://ethicalbridge.org/directory.html", join: "https://ethicalbridge.org/organisation-register.html", forOrgs: "https://ethicalbridge.org/organisations.html",
  social: [["LinkedIn", "https://www.linkedin.com/company/ethicalbridge/"], ["Instagram", "https://instagram.com/ethical.bridge"], ["Facebook", "https://www.facebook.com/profile.php?id=61588796042823"], ["YouTube", "https://www.youtube.com/@EthicalBridge"], ["TikTok", "https://www.tiktok.com/@ethical.bridge"]],
};
export const ethicalBridgeLinks = EB;
const ext = (href, label, cls = "") => `<a class="${cls}" href="${href}" target="_blank" rel="noopener">${label} <span class="visually-hidden">(opens in a new tab)</span></a>`;

// About is a short menu of separate pages: Our mission (the home page content), Ethical Bridge and Our founder.
export async function about(sub = "mission") {
  if (sub === "ethical-bridge") {
    const html = `<div class="wrap stack about" style="--gap:var(--section-gap);padding-bottom:var(--section-gap)">
    <div class="how-hero">
      <div class="stack" style="--gap:16px"><a class="eb-badge" href="${EB.site}" target="_blank" rel="noopener"><span class="eb-dot" aria-hidden="true"></span>An initiative of <strong>Ethical Bridge</strong>${icon("arrow", 15)}<span class="visually-hidden">(opens in a new tab)</span></a>${eyebrow("About Handova")}<h1>Extra support for the organisations of Ethical Bridge.</h1><p class="lead">Handova is an initiative of Ethical Bridge. Locally led non-profit organisations in the Ethical Bridge directory can ask for skilled help with one specific need, and professionals and students give a few focused hours, free. The work is handed over, so the capability stays with the team.</p><div class="row" style="--gap:12px">${btn(`How it works ${icon("arrow", 18)}`, "#how")}${ext(EB.site, "Visit Ethical Bridge", "btn secondary")}</div></div>
      <div class="about-mark" aria-hidden="true">${mark(200, false, "draw")}<span>Skills handed over.<br><b>Capability that stays.</b></span></div>
    </div>
    <section class="about-flow">
      <div class="stack" style="--gap:10px">${eyebrow("How the two fit together")}<h2>One ecosystem, two kinds of support.</h2></div>
      <ol class="about-steps">
        <li><span class="about-n">1</span><strong>Ethical Bridge directory</strong><p>A global directory of more than 3,300 ethical, locally led organisations in 193 countries. Being listed makes an organisation visible to people, partners and funders.</p>${ext(EB.directory, "Explore the directory")}</li>
        <li><span class="about-n">2</span><strong>Handova</strong><p>Organisations in the directory can go further: publish a specific need and get skilled help from approved professionals and students, under a signed agreement.</p><a href="#how">See how it works</a></li>
        <li><span class="about-n">3</span><strong>What stays, on both sides</strong><p>The organisation keeps a tool, a process or a trained team. The professional keeps a reviewed record on their impact CV. It is an exchange where both sides keep something.</p><a href="#talent">Meet the talent</a></li>
      </ol>
    </section>
    <section class="grid-2" style="gap:24px">
      <div class="card stack" style="--gap:16px;padding:clamp(26px,4vw,40px)">${eyebrow("For organisations")}<h3 class="serif" style="font:500 1.9rem/1.15 var(--serif)">Already in the Ethical Bridge directory?</h3><p class="muted">You can create a Handova account straight away. Add your directory page when you sign up, and we review your organisation before your needs go public.</p><div class="row">${btn("Post a need", "#join?role=organisation")}</div></div>
      <div class="card stack" style="--gap:16px;padding:clamp(26px,4vw,40px);background:var(--mint);border-color:#bcd6cd">${eyebrow("Not listed yet")}<h3 class="serif" style="font:500 1.9rem/1.15 var(--serif)">Join the directory first. It is free.</h3><p class="muted">Apply to the Ethical Bridge directory. Once your organisation is listed, come back to Handova to ask for skilled support.</p><div class="row">${ext(EB.join, `Join the Ethical Bridge directory ${icon("arrow", 18)}`, "btn")}</div></div>
    </section>
    <section class="about-eb">
      <div class="stack" style="--gap:12px"><a class="about-eb-logo" href="${EB.site}" target="_blank" rel="noopener"><img src="assets/ethical-bridge-logo-light.webp" width="220" height="60" alt="Ethical Bridge" loading="lazy" decoding="async"><span class="visually-hidden">(opens in a new tab)</span></a><h2>Follow Ethical Bridge.</h2><p class="lead">News, organisations and opportunities from across the Ethical Bridge community.</p></div>
      <div class="about-links">
        ${ext(EB.site, `${icon("globe", 20)}<span>ethicalbridge.org</span>`, "about-link")}
        ${ext(EB.directory, `${icon("search", 20)}<span>The directory</span>`, "about-link")}
        ${ext(EB.forOrgs, `${icon("home", 20)}<span>For organisations</span>`, "about-link")}
        ${EB.social.map(([n, u]) => ext(u, `${icon(n.toLowerCase(), 20)}<span>${n}</span>`, "about-link")).join("")}
      </div>
    </section>
    <section class="how-concern"><span class="icon-tile lg">${icon("shield", 28, "#0f6f63")}</span><div class="stack" style="--gap:4px"><h2 class="serif" style="font-size:1.6rem;font-weight:500;margin:0">Who runs Handova</h2><p class="muted">Handova is operated by Ethical Bridge, which is responsible for the personal information collected through it. Write to ${e(config.contactEmail)} with any question.</p></div>${btn("Privacy notice", "#privacy", "dark")}</section>
  </div>`;
    return { title: "Ethical Bridge", description: "Handova is an initiative of Ethical Bridge: extra, skilled support for the organisations in its directory.", html };
  }
  if (sub === "founder") {
    const html = `<div class="wrap stack about" style="--gap:var(--section-gap);padding-top:var(--page-top)">    <section class="founder-hero">
      <figure class="fh-photo"><img src="${e(exampleProfile.photo)}" width="480" height="480" alt="Julieta Castiñeira de Dios, founder of Handova" decoding="async"><figcaption>Founder of Ethical Bridge and Handova</figcaption></figure>
      <div class="stack" style="--gap:18px">${eyebrow("Our founder")}<h1>${e(exampleProfile.name)}</h1><span class="fh-role">Lawyer · strategist · organisation builder</span><p class="serif fh-lead">She founded Ethical Bridge and built Handova so the organisations in its directory can reach skilled help for free.</p><p class="muted">She has worked with Save the Children in Australia and Denmark and with AdvocAid in Sierra Leone, and has evaluated programmes for the IMF, after starting her career in Argentina’s public defence service.</p><a href="#profile/${exampleProfile.user_id}" style="font-weight:700">See Julieta’s impact CV ${icon("arrow", 16)}</a></div>
    </section>
    <section class="founder-story stack" style="--gap:28px"><div class="stack" style="--gap:14px">${eyebrow("In her words")}<h2>It started with one conversation, repeated across three countries.</h2><p class="lead">Travelling through Indonesia, Malaysia and Brunei for Ethical Bridge’s first interviews and first mission, I sat down with organisation after organisation. Different missions, different communities. And yet, the same story kept coming back.</p><div class="fs-route" aria-label="Indonesia, Malaysia and Brunei">${icon("map", 18, "#0f6f63")}<span>Indonesia</span><i aria-hidden="true"></i><span>Malaysia</span><i aria-hidden="true"></i><span>Brunei</span></div></div><ol class="fs-beats"><li class="fs-beat"><span class="fs-n">1</span><strong>What I kept hearing</strong><p>Every team had its own specific needs, the kind that quietly slow everything down when you work with limited resources of every kind.</p></li><li class="fs-beat"><span class="fs-n">2</span><strong>Who I already knew</strong><p>So many people with exactly the skills to solve those needs, often in just a few hours. People who kept asking me how to start working in the NGO sector, and who, like me, found that path far harder than it should be.</p></li><li class="fs-beat final"><span class="fs-n">3</span><strong>The bridge</strong><p>The need and the help already existed. They simply had not found each other. Handova is where they meet.</p></li></ol></section>
    <section class="founder-quote"><span class="fq-glyph" aria-hidden="true">“</span><blockquote><p class="fq-big">The responsibility to protect vulnerable people, nature and animals should not rest on <span class="fq-hl">a few shoulders.</span></p><p class="fq-small">I am building an ecosystem where we all carry a little of the weight, support each other easily, and together make this world a better one.</p><footer>${avatarFor(exampleProfile, 52)}<span><strong>Julieta Castiñeira de Dios</strong><span>Founder of Ethical Bridge and Handova</span></span></footer></blockquote><svg class="fq-arch" viewBox="0 0 300 112" aria-hidden="true" focusable="false"><path d="M20 92 Q150 -10 280 92" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><line x1="0" y1="92" x2="300" y2="92" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></svg></section>
  </div>
  <section class="hv-cta"><span class="hv-orb o1" aria-hidden="true"></span><span class="hv-orb o2" aria-hidden="true"></span>
    <div class="wrap hv-cta-grid">
      <div class="stack" style="--gap:18px">${eyebrow("Carry a little of the weight")}<h2>Be part of the bridge.</h2><p class="lead">Give a few hours of your skills, or tell us what your team needs. Either way, the work stays where it is needed.</p><div class="row">${btn("Offer your skills", "#join?role=professional", "light lg")}${btn("Post a need", "#join?role=organisation", "ghost-light lg")}</div></div>
      <div class="hv-cta-mark" aria-hidden="true">${mark(220, true, "draw")}</div>
    </div>
  </section>`;
    return { title: "Our founder", description: "Julieta Castiñeira de Dios founded Ethical Bridge and built Handova.", html };
  }
  if (sub === "faq") {
    // Reporting first (safeguarding reviewers: the way to report must be easy to find), then the rules and the
    // policies behind them, then the questions, and a pointer to Contact at the end.
    const concernBar = `<section class="how-concern concern-bar"><span class="icon-tile lg">${icon("flag", 28, "#0f6f63")}</span><div class="stack" style="--gap:4px"><h2 class="serif" style="font-size:1.45rem;font-weight:500;margin:0">Worried about someone’s safety or conduct?</h2><p class="muted">Report it on any profile, need or conversation, or write to <a href="mailto:${e(config.safeguardingEmail)}">${e(config.safeguardingEmail)}</a>. You don’t need proof, and you can stay anonymous. If someone is in immediate danger, contact local emergency services first.</p></div>${btn("Report a concern", "#report", "dark")}</section>`;
    // All six policies (D18); the privacy notice, terms and cookies stay in the footer.
    const policiesBox = `<section class="how-concern" id="faq-policies" style="scroll-margin-top:96px"><span class="icon-tile lg">${icon("doc", 28, "#0f6f63")}</span><div class="stack" style="--gap:6px"><h2 class="serif" style="font-size:1.6rem;font-weight:500;margin:0">The full rules: our policies</h2><p class="muted">They form part of the agreements everyone signs. Read them on the site or download a PDF.</p><ul class="small policy-list">${POLICIES.map(([slug, title]) => `<li><a href="#policies/${slug}">${title}</a></li>`).join("")}</ul></div>${btn("All our policies", "#policies", "secondary")}</section>`;
    const jumps = `<nav class="jump-links" aria-label="On this page">${[["Questions", "faq-questions"], ["Rules", "working-responsibly"], ["Policies", "faq-policies"]].map(([l, id]) => `<a href="#about/faq" data-action="scroll-to" data-id="${id}">${l}</a>`).join('<span aria-hidden="true">·</span>')}</nav>`;
    const html = `<div><div class="wrap"><div class="page-head">${eyebrow("Questions &amp; safety")}<h1>FAQ &amp; safety</h1><p class="lead">How Handova works day to day, how we keep contributions safe, and how to raise a concern.</p></div>${concernBar}${jumps}</div>${faqAndSafety(`<section class="stack" id="working-responsibly" style="--gap:28px;padding-top:var(--section-gap);scroll-margin-top:96px"><div class="stack" style="--gap:10px">${eyebrow("Working responsibly")}<h2>The rules that keep every contribution safe.</h2><p class="lead" style="max-width:760px">Every organisation, professional and student agrees to these before any work starts.</p></div>${workingResponsibly({ withConcern: false, nested: true, policyLinks: false })}${policiesBox}</section>`)}</div><div class="wrap" style="padding-bottom:var(--section-gap)"><p class="faq-contact">Didn’t find your answer? <a href="#contact">Contact us</a>: we usually reply within two working days. For a safety concern, use <a href="#report">Report a concern</a> instead.</p></div>`;
    return { title: "FAQ & safety", description: "Common questions about Handova, how we keep contributions safe, and our legal terms.", html };
  }
  // Our mission: for now the same content as the home page.
  return { ...home(), title: "Our mission" };
}

// ---------- For organisations ----------
// ---------- Organisation page ----------
// The single home of an organisation's needs on Handova: open needs and needs already handed over.
// The impact CV and the Needs list only link here; nothing is stored twice.
const STAFF_LABEL = { "1-5": "1–5", "6-20": "6–20", "21-50": "21–50", "50+": "More than 50" };
export async function orgPage(id) {
  let o = handovaOrgs.find((x) => x.id === id), open = [], handed = [];
  if (o) handed = solvedNeeds.filter((n) => n.org_id === id);
  else {
    o = await result(db.from("organisations").select("id,name,city,country,website,summary,org_type,ethical_bridge_url,status,logo_url,staff_size").eq("id", id).maybeSingle()).catch(() => null);
    if (o) open = await result(db.from("needs").select(NEED_SELECT).eq("organisation_id", id).eq("status", "open").order("created_at", { ascending: false })).catch(() => []);
  }
  if (!o) return notFound("This organisation isn’t on Handova", "It may not be approved yet, or the link may be wrong.");
  const logoSrc = o.logo || o.logo_url;
  const logo = `<span class="hs-org org-logo">${avatar(o.name, 96)}${logoSrc ? `<img src="${e(logoSrc)}" alt="" referrerpolicy="no-referrer">` : ""}</span>`;
  const hours = handed.reduce((s, n) => s + Number(n.hours || 0), 0);
  const handedBlock = (n) => `<article class="card stack handed-need" id="${e(n.id)}" style="--gap:16px">
      ${handoverStrip(n, 64)}
      <div class="row between" style="align-items:flex-start"><div class="stack" style="--gap:6px"><h3 class="serif" style="font:500 1.7rem/1.15 var(--serif)">${e(n.title)}</h3><span class="small muted">Handed over by <a href="#profile/${e(n.contributor.id)}">${e(n.contributor.name)}</a> · ${plural(n.hours, "hour")} · Remote</span></div>${pill(n.pending ? "Endorsement pending" : "Reviewed", n.pending ? "ochre" : "")}</div>
      <div class="grid-2" style="gap:18px"><div><span class="label-cap">The need</span><p>${e(n.description)}</p></div><div><span class="label-cap">Handed over</span><ul class="bullets">${n.deliverables.map((d) => `<li>${e(d)}</li>`).join("")}</ul></div></div>
      ${tags(n.skills)}
    </article>`;
  const html = `<div class="wrap stack" style="--gap:32px;padding-bottom:var(--section-gap)">
    ${back("All needs", "#needs")}
    <section class="org-head">
      ${logo}
      <div class="stack" style="--gap:10px">${eyebrow("Organisation on Handova")}<h1 style="font-size:clamp(2.4rem,4.6vw,4rem)">${e(o.name)}</h1>${o.city || o.country || o.staff_size ? `<p class="muted org-facts">${o.city || o.country ? `<span>${icon("map", 18, "#0f6f63")} <span data-no-i18n>${e([o.city, o.country].filter(Boolean).join(", "))}</span></span>` : ""}${o.staff_size ? `<span>${icon("people", 18, "#0f6f63")} <span>${o.staff_size === "none" ? "Run by volunteers" : `${STAFF_LABEL[o.staff_size] || e(o.staff_size)} paid staff`}</span></span>` : ""}</p>` : ""}${o.summary ? `<p class="lead" style="max-width:760px">${e(o.summary)}</p>` : ""}
        <div class="row">${safeURL(o.ethical_bridge_url) ? `<a class="btn secondary" href="${e(safeURL(o.ethical_bridge_url))}" target="_blank" rel="noopener">Full profile on Ethical Bridge ${icon("arrow", 18)}<span class="visually-hidden">(opens in a new tab)</span></a>` : `<span class="small muted">Not yet in the Ethical Bridge directory.</span>`}</div></div>
    </section>
    ${handed.length ? `<section class="stats-dark"><div><strong data-counter="${hours}">${hours}</strong><span>hours handed over</span></div><div><strong data-counter="${handed.length}">${handed.length}</strong><span>${handed.length === 1 ? "need solved" : "needs solved"}</span></div><div><strong data-counter="${open.length}">${open.length}</strong><span>open needs</span></div><div><strong data-counter="${new Set(handed.map((n) => n.contributor.id)).size}">${new Set(handed.map((n) => n.contributor.id)).size}</strong><span>${new Set(handed.map((n) => n.contributor.id)).size === 1 ? "professional" : "professionals"}</span></div></section>` : ""}
    <section class="stack" style="--gap:16px"><h2 style="font-size:2.2rem">Open needs</h2>${open.length ? `<div class="grid">${open.map(needCard).join("")}</div>` : empty("No open needs right now", "When this organisation publishes a need, it will appear here and on the Needs page.")}</section>
    ${handed.length ? `<section class="stack" style="--gap:16px"><h2 style="font-size:2.2rem">Needs handed over</h2>${handed.map(handedBlock).join("")}</section>` : ""}
  </div>`;
  return { title: o.name, description: o.summary || `${o.name} on Handova`, html };
}

// "For organisations" now lives inside How it works; the old address opens that section.
export const organisations = () => how("organisations");
export const professionals = () => how("professionals");

function pathSection(kind) {
  const org = kind === "organisations";
  const steps = org
    ? [["Be listed in the Ethical Bridge directory", "Handova is extra support for non-profit organisations in the Ethical Bridge directory. Joining the directory is free."], ["Create your organisation account", "Add your directory page. We check you are locally led and registered or fiscally hosted, usually within two working days."], ["Publish a need", "Describe the challenge, the output, the skills, the working languages and the hours. Up to 3 at a time, counting needs waiting for review, open or in progress."], ["Choose who to work with", "Review applications, or invite approved professionals whose work fits."], ["Sign the agreement", "Confirm scope, access and confidentiality before anything is shared."], ["Review and complete", "Approve logged hours, write an endorsement and mark the contribution complete."]]
    : [["Create your profile", "Your experience, education, skills, working languages and LinkedIn. Offer at least 4 hours a month of availability and sign the professional agreement. We approve every profile before it is public. Before your first contribution, you confirm your identity with an ID photo and a selfie."], ["Find a need", "Browse needs from approved, locally led organisations, or wait to be invited to one that fits."], ["Apply with a plan", "Say how you would approach the output and when you could do it. Only the organisation sees it."], ["Sign the agreement", "Agree the scope, access and confidentiality with the organisation before any work starts."], ["Do the work", "Work to the agreed scope and log your hours as you go. The organisation reviews them."], ["Hand over and build your impact CV", "Hand over the output so the team can keep using it. Reviewed work joins your impact CV."]];
  const who = org
    ? ["Listed in the Ethical Bridge directory (free to join)", "Non-profits only: local NGOs, community groups and non-profit cooperatives", "Led by people based where the organisation works", "Registered, or fiscally hosted (a registered organisation manages your funds)", "Needs that do not involve direct contact with children or adults at risk"]
    : ["Professionals with experience in data, finance, design, communications, policy, technology, law and more", "Students, recent graduates and people changing careers", "Aged 18 or over, anywhere in the world", "Available for at least 4 hours a month, remotely. You only do work you have agreed and signed for"];
  const good = org
    ? [`What a good need looks like`, `<p>One clear output, up to 16 hours, the skills and working languages involved. For example: “A data collection template that works offline, and a 90-minute training session for our six field officers.”</p><a href="#need/example-data-tools">See an example need</a>`]
    : [`What a good application looks like`, `<p>Specific and short: how you would approach the output, what you have done that is similar, and when you can do it. For example: “I have built two offline survey templates in KoboToolbox; I can deliver in two weeks, three hours a week.”</p><a href="#profile/julieta-castineira-de-dios">See a sample impact CV</a>`];
  return `<section class="path-section" id="path-${kind}">
    <div class="row between" style="align-items:flex-end;margin-bottom:22px"><div class="stack" style="--gap:12px"><span class="eyebrow path-eyebrow">${org ? "For organisations" : "For professionals and students"}</span><h2>${org ? "Skilled help for the work you define." : "Meaningful work that fits around your life."}</h2><p class="lead" style="max-width:720px">${org ? "Handova connects locally led organisations with professionals and students who contribute a few focused hours, free. You set the need, the output and what success looks like." : "Give a few focused hours to an organisation that defined exactly what it needs. You gain real experience in the ethical and non-profit sector, and a reviewed record on your impact CV to show future employers. For students and career changers, it is a practical way in."}</p></div><div class="row">${btn(`${org ? "Post a need" : "Offer your skills"} ${icon("arrow", 18)}`, org ? "#join?role=organisation" : "#join?role=professional")}${btn(org ? "Browse talent" : "Browse needs", org ? "#talent" : "#needs", "secondary")}</div>${org ? `<a class="small" style="font-weight:700" href="https://ethicalbridge.org/organisation-register.html" target="_blank" rel="noopener">Not in the Ethical Bridge directory yet? Join it first ${icon("arrow", 15)}<span class="visually-hidden">(opens in a new tab)</span></a>` : ""}</div>
    ${guideVideo(kind)}
    <div class="grid-2" style="gap:24px">
      <div class="card stack" style="--gap:22px;background:var(--deep);color:var(--paper);border-color:var(--deep);padding:clamp(26px,4vw,44px)"><h3 class="serif" style="font:500 2rem/1.15 var(--serif)">How it works for you</h3><ol class="stack" style="list-style:none;margin:0;padding:0;--gap:20px">${steps.map(([t, d], i) => `<li class="row" style="align-items:flex-start;flex-wrap:nowrap"><span style="display:flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:20px;background:#fffdf8;color:#123e3a;font-weight:700;flex-shrink:0">${i + 1}</span><div><strong>${t}</strong><p style="color:var(--on-deep)">${d}</p></div></li>`).join("")}</ol></div>
      <div class="stack" style="--gap:24px">
        <div class="card stack">${eyebrow("Who can join")}<ul class="checks">${who.map((t) => `<li>${icon("check", 22, "#0f6f63", 2.2)}${t}</li>`).join("")}</ul></div>
        <div class="card stack">${eyebrow(good[0])}${good[1]}</div>
        <div class="banner">${icon("gift", 24, "#0f6f63")}<p><strong>Always free.</strong> Contributions are voluntary; no fees are charged to organisations, professionals or students.</p></div>
      </div>
    </div>
  </section>`;
}

// ---------- Needs directory ----------
// Languages offered in both directories: the four main working languages, then any language an approved professional offers.
// Needs and Talent use the same list, built from talent profiles.
function talentLanguages(profiles = []) {
  const MAIN = ["English", "Spanish", "French", "Portuguese"];
  const main = new Set(MAIN.map((l) => l.toLowerCase()));
  const seen = new Map();
  for (const l of profiles.flatMap((p) => p.languages || [])) if (l && !main.has(l.toLowerCase()) && !seen.has(l.toLowerCase())) seen.set(l.toLowerCase(), l);
  return [...MAIN, ...[...seen.values()].sort((a, b) => a.localeCompare(b))];
}
async function approvedTalent(cols) {
  return result(db.from("profiles").select(cols).eq("published", true).eq("review_status", "approved").order("approved_at", { ascending: false })).catch(() => null);
}

function filtersForm(kind, langs) {
  const opts = (arr) => arr.map((x) => (Array.isArray(x) ? `<option value="${e(x[0])}">${e(x[1])}</option>` : `<option>${e(x)}</option>`)).join("");
  // On phones only the search shows, with a "Filters" button that opens the three dropdowns (D11).
  return `<form class="filters${kind === "talent" ? " f4" : ""}" id="filters" role="search" aria-label="Filter ${kind}">
    <div class="f-search"><label>Search<input name="search" type="search" placeholder="${kind === "needs" ? "Skill, organisation or keyword" : "Name, skill or experience"}" autocomplete="off"></label><button class="btn secondary f-toggle" type="button" aria-expanded="false" aria-controls="f-more">${icon("settings", 18)}<span>Filters</span><span class="f-count" hidden></span></button></div>
    <div class="f-more" id="f-more">
    <label class="more">Professional area<select name="area"><option value="">All areas</option>${opts(professionalAreas.map((a) => a.label))}</select></label>
    <label class="more">Working language<select name="language"><option value="">Any language</option>${opts(langs)}</select></label>
    <label class="more">Hours<select name="hours"><option value="">Any hours</option><option value="4">Up to 4 hours</option><option value="8">5 to 8 hours</option><option value="16">9 to 16 hours</option></select></label>
    ${kind === "talent" ? `<label class="more">Experience<select name="experience"><option value="">Any experience</option><option value="students">All students</option>${opts(EXPERIENCE_LEVELS)}</select></label>` : ""}
    </div>
    <div class="actions"><p id="count" class="muted" role="status" aria-live="polite"></p><span class="row" style="--gap:16px"><button class="link-btn" type="reset">Clear filters</button></span></div>
  </form>`;
}

export async function needs() {
  const [all, pros] = await Promise.all([publishedNeeds(), approvedTalent("languages")]);
  const failed = all === null;
  const real = (all || []).filter(isOpen);
  const working = (all || []).filter((n) => IN_PROGRESS.includes(n.progress));
  const closed = (all || []).filter((n) => CLOSED.includes(n.progress));
  // Examples only when there are no real needs at all, never when the list failed to load (W4).
  const noneYet = !real.length && !working.length && !closed.length;
  const rows = failed ? [] : real.length || working.length ? [...real, ...working] : noneYet ? exampleNeeds : [];
  // A signed-in professional already has a profile: point them to it instead of to sign-up (T21).
  const proCard = state.profile
    ? `<div class="card stack" style="--gap:14px;background:var(--mint);border-color:#bcd6cd"><span class="serif" style="font-size:1.8rem">Can’t find the right fit yet?</span><p class="muted">Organisations can invite you to a need that matches your skills. Keep your profile up to date so they find you.</p><div class="row">${btn(`Edit your profile ${icon("arrow", 18)}`, "#workspace/profile")}</div></div>`
    : `<div class="card stack" style="--gap:14px;background:var(--mint);border-color:#bcd6cd"><span class="serif" style="font-size:1.8rem">Can’t find the right fit yet?</span><p class="muted">Publish your profile and organisations can invite you to a need that matches your skills.</p><div class="row">${btn(`Offer your skills ${icon("arrow", 18)}`, "#join?role=professional")}</div></div>`;
  const html = `<div class="wrap stack" style="--gap:28px;padding-bottom:var(--section-gap)">
    <div class="page-head">${eyebrow("Open needs")}<h1>Where your expertise can help.</h1><p class="lead">Every need is written by an approved, locally led organisation: the output they need, the skills involved and a realistic number of hours.</p></div>
    ${filtersForm("needs", talentLanguages([exampleProfile, ...(pros || [])]))}
    ${failed ? loadError("We can’t load needs right now. Please try again in a minute.") : real.length ? "" : noneYet ? exampleNotice("There are no open needs yet, so you are seeing examples. Real needs from approved organisations will appear here.") : `<div class="notice" role="note">${icon("clock", 20, "#0f6f63")}<span>No needs are open for applications right now. New ones appear here as soon as Handova approves them, and professionals with a profile are told by email.</span></div>`}
    <div class="stack" style="--gap:8px;padding-top:12px">${eyebrow("Open and in progress")}<h2>Open needs.</h2><p class="lead" style="max-width:none">Needs open for applications first, then needs a professional is already working on.</p></div>
    <div class="grid" id="results"></div>
    ${closed.length ? `<section class="stack" style="--gap:18px;padding-top:12px">
      <div class="stack" style="--gap:8px">${eyebrow("Closed or handed over")}<h2>Needs already closed or handed over.</h2><p class="lead" style="max-width:none">Needs that were handed over to the organisation, and needs whose apply-by date has passed.</p></div>
      <div class="grid">${closed.map(needCard).join("")}</div>
    </section>` : ""}
    ${solvedNeeds.length ? `<section class="stack" style="--gap:18px;padding-top:24px">
      <div class="row between" style="align-items:flex-end"><div class="stack" style="--gap:8px">${eyebrow("Handed over")}<h2>Needs already handed over.</h2><p class="lead" style="max-width:680px">Work our founder handed over to organisations in the Ethical Bridge network before Handova opened. The organisations have not reviewed it on Handova yet. The capability stays with each team; the record stays on the impact CV. Open one to see it on the organisation’s page.</p></div>${btn(`See the impact CV ${icon("arrow", 18)}`, "#profile/" + exampleProfile.user_id, "secondary")}</div>
      <div class="grid">${solvedNeeds.map(needCard).join("")}</div>
    </section>` : ""}
    <div class="grid-2" style="gap:20px">${proCard}<div class="card stack band-dark" style="--gap:14px;background:var(--deep);border-color:var(--deep);color:var(--paper)"><span class="serif" style="font-size:1.8rem">Have a need of your own?</span><p style="color:var(--on-deep)">Non-profit organisations in the Ethical Bridge directory can publish a need for free and get skilled help.</p><div class="row">${btn(`Post a need ${icon("arrow", 18)}`, "#join?role=organisation", "light")}</div></div></div>
  </div>`;
  return { title: "Open needs", description: "Browse needs published by approved, locally led organisations.", html, after: () => bindFilters(rows, needCard, "need", failed) };
}

const STANDARD = new Set(SKILL_GROUPS.flatMap(([, l]) => l.map((x) => x.toLowerCase())));
function bindFilters(rows, card, noun, failed = false) {
  const f = $("#filters");
  const toggle = f.querySelector(".f-toggle"), badge = f.querySelector(".f-count");
  toggle?.addEventListener("click", () => { const on = f.classList.toggle("show-more"); toggle.setAttribute("aria-expanded", String(on)); if (on) f.querySelector(".f-more select")?.focus(); });
  const draw = () => {
    const active = ["area", "language", "hours", "experience"].filter((k) => f.elements[k]?.value).length;
    if (badge) { badge.hidden = !active; badge.textContent = String(active); }
    if (failed || !rows.length) { $("#count").textContent = ""; $("#results").innerHTML = ""; return; }
    const data = Object.fromEntries(new FormData(f));
    // A professional area matches the skills people pick, which are grouped by the same areas.
    if (data.area) { data.areaSkills = (SKILL_GROUPS.find(([a]) => a === data.area)?.[1] || []).map((x) => x.toLowerCase()); data.standardSkills = STANDARD; }
    const found = filterRecords(rows, data);
    // Two parts, so each is translated (D27); "(examples)" only when something is listed.
    // Real needs: open ones and the ones in progress are counted apart, so "6 open needs" means open (11 Nov 2026).
    const openN = found.filter(isOpen).length, busy = found.length - openN;
    $("#count").innerHTML = noun === "need" && !rows.every((r) => r.example)
      ? `<span>${plural(openN, "open need")}</span>${busy ? ` · ${busy} <span>in progress</span>` : ""}`
      : `<span>${plural(found.length, noun)}</span>${found.length && rows.every((r) => r.example && !r.founder) ? ` <span>(examples)</span>` : ""}`;
    $("#results").innerHTML = found.length ? found.map(card).join("") : empty("No matches", "Try another area or language.", `<button class="btn secondary sm" type="button" data-action="clear-filters">Clear filters</button>`);
  };
  f.addEventListener("input", draw);
  f.addEventListener("reset", () => setTimeout(draw));
  f.addEventListener("submit", (ev) => ev.preventDefault());
  draw();
}

// ---------- Need detail ----------
// Every need shows the same public reminder of how both sides protect the people the organisation serves, with direct
// links to the policies (Safeguarding Policy s.3–4, Data Protection Policy s.6). Founder decision, 11 Nov 2026.
function sensitiveNotice(n) {
  if (n.example) return "";
  return `<section class="card sensitive-note" aria-labelledby="sens-h"><div class="row" style="gap:12px;align-items:center;flex-wrap:nowrap"><span class="icon-tile">${icon("shield", 20, "#0f6f63")}</span><h2 id="sens-h">Sensitive information: handle with care</h2></div>
    <p>This work may involve sensitive information about the people this organisation serves. Both sides agree to:</p>
    <ul class="bullets">
      <li>Work with anonymised or summary information. Never share names, photos, locations or anything else that identifies the people served.</li>
      <li>Keep it private: never post it online, put it in a public link or send it through chat apps. Share files only through a secure channel the organisation chooses, never through Handova Messages.</li>
      <li>Agree in writing first if some personal information is truly needed: what it is, why, how it is shared and when it is deleted.</li>
      <li>Never put sensitive data into AI tools, personal devices or personal accounts, and delete every copy at handover.</li>
      <li>Report a suspected leak to the other side and to Handova within 24 hours.</li>
    </ul>
    <p class="small sensitive-links"><a href="#policies/safeguarding">Safeguarding Policy</a><a href="#policies/data-protection">Data Protection Policy</a><a href="#policies/code-of-conduct">Code of Conduct</a><a href="#policies">All our policies</a></p></section>`;
}

export async function need(id) {
  let failed = false;
  const n = id.startsWith("done-") ? solvedNeeds.find((x) => x.id === id) : id.startsWith("example-") ? exampleNeeds.find((x) => x.id === id) : await result(db.from("needs").select(NEED_SELECT).eq("id", id).maybeSingle()).catch((err) => { failed = !/invalid input syntax|22P02/i.test(String(err?.message || err?.code || "")); return null; });
  if (failed) return { title: "Need", html: `<div class="wrap page-head" style="padding-bottom:120px">${back("All needs", "#needs")}${eyebrow("Open need")}<h1>We can’t load this need right now</h1><p class="lead">Please try again in a minute.</p><div class="row"><button class="btn" type="button" data-action="reload">Try again</button>${btn("Browse needs", "#needs", "secondary")}</div></div>` };
  if (!n) return notFound("This need isn’t available", "It may have been closed, or it may still be a draft.");
  const org = n.organisation || {};
  const isMember = state.memberships.some((m) => m.organisation_id === n.organisation_id);
  const open = n.status === "open" && (!n.deadline || n.deadline >= today());
  const prog = n.example || n.handed || open ? null : (await result(db.rpc("public_need_progress")).catch(() => [])).find((x) => x.need_id === n.id);
  let app = null, saved = false;
  if (state.user && !n.example && !n.handed && !isMember) {
    [app, saved] = await Promise.all([
      result(db.from("applications").select("id,status").eq("need_id", id).eq("user_id", state.user.id).maybeSingle()).catch(() => null),
      result(db.from("saved_needs").select("need_id").eq("need_id", id).eq("user_id", state.user.id).maybeSingle()).then(Boolean).catch(() => false),
    ]);
  }
  // Handova admins see who applied, with their message (12 Nov 2026). The organisation still chooses.
  let adminApps = null;
  if (state.isAdmin && !n.example && !n.handed) {
    const apps = await result(db.from("applications").select("id,user_id,status,message,created_at").eq("need_id", id).order("created_at")).catch(() => []);
    const people = apps.length ? await result(db.from("profiles").select("user_id,name,headline").in("user_id", apps.map((a) => a.user_id))).catch(() => []) : [];
    adminApps = apps.map((a) => ({ ...a, p: people.find((x) => x.user_id === a.user_id) }));
  }
  const deliverables = n.deliverables || n.output.split(/\n|;/).map((s) => s.trim()).filter(Boolean);
  let cta;
  if (n.handed) cta = `<p class="small muted">This need was delivered and handed over by <a href="#profile/${e(n.contributor.id)}">${e(n.contributor.name)}</a>. ${n.pending ? "The organisation’s endorsement is pending." : ""}</p>${btn("See open needs", "#needs", "lg")}`;
  else if (n.example) cta = `<p class="small muted">This is an example need, so you can’t apply to it.</p>${btn("See real needs", "#needs", "lg")}`;
  else if (isMember) cta = `${btn("Manage this need", `#org/needs/${e(n.id)}`, "lg")}`;
  else if (state.isAdmin && n.status === "pending") cta = `${btn("Review it in Admin", "#admin", "lg")}`;
  else if (app) cta = `<p>Your application: ${status(app.status)}</p>${btn("Go to your workspace", "#workspace", "secondary")}`;
  else if (open) cta = `<button class="btn lg" type="button" data-action="apply" data-id="${e(n.id)}">Apply to this need</button>`;
  else cta = `<p class="muted">${{
    chosen: "A professional has been chosen for this need. Applications are closed.",
    in_progress: "A professional is working on this need. Applications are closed.",
    handed_over: "This need has been delivered and handed over to the organisation.",
  }[prog?.state] || (n.status === "open" && n.deadline ? `<span>Applications closed on</span> ${date(n.deadline)}.` : "This need is no longer accepting applications.")}</p>${btn("See open needs", "#needs", "secondary")}`;
  const html = `<div class="wrap stack" style="--gap:28px;padding-bottom:var(--section-gap)">
    ${back("All needs", "#needs")}
    ${n.status === "draft" || n.status === "pending" ? `<div class="notice" role="note">${pill(n.status === "draft" ? "Draft" : "Waiting for review", n.status === "draft" ? "grey" : "ochre")}<span>Not public yet: only your organisation and Handova can see this need.</span></div>` : ""}
    ${n.handed ? `<div class="notice" role="note">${handedPill()}<span>This need has been solved. It is shown so you can see the kind of work Handova is for.</span></div>` : n.example ? exampleNotice() : ""}
    ${prog?.state === "handed_over" ? `<div class="notice solved-note" role="note">${icon("check", 22, "#0f6f63")}<span><strong>A professional already solved this need.</strong> <span>The work was delivered and handed over to the organisation. It stays here so you can see the kind of work Handova is for.</span></span></div>` : ""}
    ${n.example ? ((k) => `<div class="card flush cover-banner" style="background:${COVER_BG[k] || COVER_BG.design}">${cover(k, { fit: "meet" })}</div>`)(coverKind(n.skills, n.title)) : ""}
    <div class="split">
      <div class="stack" style="--gap:22px">
        <section class="need-hero">
          ${((logo, place, id) => `<div class="need-org">${id ? `<a class="need-org-id" href="#organisations/${e(id)}">` : `<span class="need-org-id">`}${logo ? `<img class="need-org-logo" src="${e(logo)}" width="64" height="64" alt="">` : avatar(org.name || "Organisation", 64)}<span class="stack" style="--gap:2px"><strong>${e(org.name || "Organisation")}</strong>${place ? `<span class="small muted">${e(place)}</span>` : ""}</span>${id ? "</a>" : "</span>"}${n.example || n.handed || (org.status && org.status !== "approved") ? "" : pill("Approved organisation")}</div>`)(org.logo || org.logo_url, [org.city, org.country].filter(Boolean).join(", "), !n.example && org.id)}
          <h1 class="need-title">${e(n.title)}</h1>
          <ul class="need-facts">
            <li>${icon("clock", 18)}<span>${n.hours} ${n.hours === 1 ? "hour" : "hours"}${n.handed ? " delivered" : ""}</span></li>
            <li>${icon("globe", 18)}<span>Remote${n.location ? " · " + e(n.location) : ""}</span></li>
            <li>${icon("language", 18)}<span>${e((n.languages || []).map(t).join(" · "))}</span></li>
            ${n.handed ? "" : `<li>${icon("calendar", 18)}<span>${n.deadline ? "Apply by " + date(n.deadline) : "No fixed deadline"}</span></li>`}
          </ul>
          ${n.example || n.handed ? "" : `<div class="mobile-cta">${cta}</div>`}
        </section>
        ${n.safeguarding?.distressing === "yes" || n.safeguarding?.regulated === "yes" ? `<div class="notice" role="note">${icon("alert", 20)}<span>${[n.safeguarding?.distressing === "yes" ? "Heads-up: this work may involve distressing content, such as testimonies of violence. You can pause or stop at any time." : "", n.safeguarding?.regulated === "yes" ? `This work needs a qualification for regulated advice${n.safeguarding?.regulated_note ? ` (<span data-no-i18n>${e(n.safeguarding.regulated_note)}</span>)` : ""}.` : ""].filter(Boolean).join(" ")}</span></div>` : ""}
        ${sensitiveNotice(n)}
        <section class="card need-body">
          <div class="need-sec"><h2>The challenge</h2><p class="prose" data-no-i18n>${e(n.description)}</p></div>
          <div class="need-sec"><h2>${n.handed ? "What was handed over" : "What you would deliver"}</h2><ul class="need-deliver">${deliverables.map((d) => `<li>${icon("check", 20, "#0f6f63", 2.4)}<span data-no-i18n>${e(d)}</span></li>`).join("")}</ul></div>
          ${(n.skills || []).length ? `<div class="need-sec"><h2>Skills involved</h2>${tags(n.skills)}</div>` : ""}
          <div class="need-sec"><h2>Working languages</h2><p>${e((n.languages || []).map(t).join(", "))}. Support in any one of these is welcome.</p></div>
        </section>
        ${n.example || n.handed ? "" : `<section class="card need-steps"><h2>How it works</h2><ol>
          <li><strong>Apply</strong><span>Send a short plan: how you would approach the output, and when you could do it.</span></li>
          <li><strong>Agree</strong><span>If you are chosen, you and the organisation both sign a contribution agreement before any work starts.</span></li>
          <li><strong>Deliver and hand over</strong><span>Do the work within about ${n.hours} hours, hand it over so the team can keep using it, and receive an endorsement for your impact CV.</span></li>
        </ol></section>`}
        <section class="card need-about">${(org.logo || org.logo_url) ? `<img class="need-org-logo" src="${e(org.logo || org.logo_url)}" width="64" height="64" alt="">` : avatar(org.name || "Organisation", 64)}<div class="stack" style="--gap:6px">${eyebrow("About the organisation")}<span class="serif" style="font-size:1.5rem">${e(org.name || "")}</span>${org.summary ? `<p class="muted" data-no-i18n>${e(org.summary)}</p>` : ""}<div class="row" style="--gap:16px">${safeLink(org.website, "Organisation website")}${safeLink(org.ethical_bridge_url, "See it in the Ethical Bridge directory")}${!n.example && org.id ? `<a href="#organisations/${e(org.id)}" style="font-weight:700">See all their needs</a>` : ""}</div></div></section>
      </div>
      <aside class="stack sticky" style="--gap:18px">
        <div class="side-card">
          <div class="row between">${n.handed ? handedPill() : open ? pill("Open for applications") : n.status === "draft" ? pill("Draft", "grey") : n.status === "pending" ? pill("Waiting for review", "ochre") : pill(...(NEED_STATE[prog?.state || (n.status === "open" ? "deadline_passed" : "closed")] || ["Closed", "grey"]))}<span class="small muted">${plural(n.places || 1, "place")}</span></div>
          <div class="stack" style="--gap:12px">
            <span class="row">${icon("clock", 22, "#0f6f63")}<span><strong>${n.hours} ${n.hours === 1 ? "hour" : "hours"}</strong> ${n.handed ? "delivered" : "estimated"}</span></span>
            <span class="row">${icon("globe", 22, "#0f6f63")}Remote${n.location ? " · " + e(n.location) : ""}</span>
            <span class="row">${icon("calendar", 22, "#0f6f63")}${n.handed ? "Delivered and handed over" : n.deadline ? "Apply by " + date(n.deadline) : "No fixed deadline"}</span>
            <span class="row">${icon("language", 22, "#0f6f63")}${e((n.languages || []).map(t).join(" · "))}</span>
          </div>
          ${cta}
          ${!n.example && !n.handed && !isMember && state.user ? `<button class="btn secondary" type="button" data-action="save-need" data-id="${e(n.id)}">${icon("bookmark", 18)}${saved ? "Saved · remove" : "Save for later"}</button>` : ""}
          <p class="small muted">Unpaid, voluntary contribution. You will sign a contribution agreement with the organisation before any work begins.</p>
        </div>
        ${adminApps ? `<div class="side-card admin-apps"><div class="row between"><strong>Applications (${adminApps.length})</strong>${pill("Admin view", "grey")}</div>
          ${adminApps.length ? adminApps.map((a) => `<div class="stack" style="--gap:4px;border-top:1px solid var(--line);padding-top:10px"><div class="row between" style="--gap:8px"><a href="#profile/${e(a.user_id)}" style="font-weight:700" data-no-i18n>${e(a.p?.name || "Professional")}</a>${status(a.status)}</div>${a.p?.headline ? `<span class="small muted" data-no-i18n>${e(a.p.headline)}</span>` : ""}<span class="small muted"><span>Applied</span> ${date(a.created_at)}</span>${a.message ? `<details class="small"><summary>Their message</summary><p style="white-space:pre-line;margin:6px 0 0" data-no-i18n>${e(a.message)}</p></details>` : ""}</div>`).join("") : `<p class="small muted">Nobody has applied yet.</p>`}
          <p class="small muted">Only Handova admins see this. The organisation chooses who to work with.</p></div>` : ""}
        ${open && !n.example && !n.handed ? shareBox(n) : ""}
        ${(n.skills || []).some((k) => BUILT_SKILLS().includes(String(k).toLowerCase())) ? `<div class="banner warn">${icon("alert", 22, "#7a4f0e")}<p class="small"><strong>Advisory work only.</strong> <span>Designs, drawings and calculations shared here must be checked and signed off by a locally licensed professional before anything is built.</span></p></div>` : ""}
        <div class="banner">${icon("lock", 22, "#0f6f63")}<p class="small">Never share passwords, card details or access codes. Confidential information is shared only after the agreement is signed.</p></div>
        ${n.example || n.handed ? "" : `<button class="link-btn" type="button" data-action="report" data-type="need" data-id="${e(n.id)}" style="color:var(--muted);display:inline-flex;gap:8px;align-items:center">${icon("flag", 18)}Report a concern about this need</button>`}
      </aside>
    </div></div>`;
  return { title: n.title, description: n.output, html };
}

// Sharing an open need (M16): organisations forwarding their own need is how it reaches people in the soft launch.
// Shared links are built from scratch with their own campaign tags (M17), never from the visitor's own address, so a
// forwarded need is credited to WhatsApp, LinkedIn or a copied link, not to whatever brought this visitor here.
export const shareURL = (hash, source) => `${location.origin}${location.pathname}?utm_source=${source}&utm_medium=share${hash}`;
function shareBox(n) {
  const text = tf("Skilled volunteers wanted: “{title}” on Handova", { title: n.title });
  const wa = "https://wa.me/?text=" + encodeURIComponent(`${text} ${shareURL(`#need/${n.id}`, "whatsapp")}`);
  const li = "https://www.linkedin.com/sharing/share-offsite/?url=" + encodeURIComponent(shareURL(`#need/${n.id}`, "linkedin"));
  return `<div class="share-box no-print"><span class="label-cap">Share this need</span><div class="row" style="--gap:8px"><button class="btn secondary sm" type="button" data-action="copy-link" data-url="${e(shareURL(`#need/${n.id}`, "copy"))}">${icon("link", 16)}Copy link</button><a class="btn secondary sm" href="${e(wa)}" target="_blank" rel="noopener noreferrer">${icon("chat", 16)}WhatsApp<span class="visually-hidden">(opens in a new tab)</span></a><a class="btn secondary sm" href="${e(li)}" target="_blank" rel="noopener noreferrer">${icon("linkedin", 16)}LinkedIn<span class="visually-hidden">(opens in a new tab)</span></a></div></div>`;
}

// ---------- Talent ----------
export async function talent(params = new URLSearchParams()) {
  // Arriving from the organisation workspace ("Find talent", "Invite a professional"): offer the way back.
  const fromOrg = params.get("from") === "org" && state.memberships?.length;
  const loaded = await approvedTalent("user_id,name,headline,location,country,languages,skills,hours_available,arrangement,bio,photo_url,experience_items,inactive_since,id_status,experience_level,study_label,starts_on,partner_student");
  const failed = loaded === null, real = loaded || [];
  // Active professionals first; inactive ones stay listed, labelled, at the end.
  const fLive = config.founderUserId && real.find((p) => p.user_id === config.founderUserId);
  const founderRow = fLive ? { ...fLive, founder: true, slug: exampleProfile.user_id, contributions: exampleContributions.length || undefined } : exampleProfile;
  const others = real.filter((p) => p.user_id !== config.founderUserId);
  const rows = failed ? [] : [founderRow, ...others.filter((p) => !p.inactive_since), ...others.filter((p) => p.inactive_since)];
  const html = `<div class="wrap stack" style="--gap:28px;padding-bottom:var(--section-gap)">
    <div class="page-head">${fromOrg ? `<div style="margin-bottom:18px">${back("Back to your workspace", "#org")}</div>` : ""}${eyebrow("Talent")}<h1>Find the person behind the skills.</h1><p class="lead">Every profile is approved before it appears. See what people have done, the languages they work in and the time they can realistically give.</p></div>
    ${filtersForm("talent", talentLanguages(rows))}
    ${failed ? loadError("We can’t load professionals right now. Please try again in a minute.") : ""}
    <h2 class="visually-hidden">Results</h2><div class="grid" id="results"></div>
    <div class="card row between band-dark" style="border-color:var(--deep)"><div class="stack" style="--gap:6px"><span class="serif" style="font-size:1.8rem">Are you an organisation?</span><p class="muted">Post a need and invite the people whose work fits. It is free.</p></div>${btn(`Post a need ${icon("arrow", 18)}`, "#join?role=organisation", "light")}</div>
  </div>`;
  return { title: "Talent", description: "Approved professionals and students contributing their skills to locally led organisations.", html, after: () => bindFilters(rows, talentCard, "professional", failed) };
}

// ---------- Profile / impact CV ----------
// CV / Contributions tabs. The stat tiles also open Contributions and bring it into view.
function bindProfileTabs() {
  const tabs = [...document.querySelectorAll('.ptabs [role="tab"]')];
  if (!tabs.length) return;
  const show = (name, { focus = false, scroll = false } = {}) => {
    tabs.forEach((t) => { const on = t.dataset.profileTab === name; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
    document.querySelectorAll('#profile-main [role="tabpanel"]').forEach((pnl) => { pnl.hidden = pnl.id !== `panel-${name}`; if (!pnl.hidden) pnl.querySelectorAll(".reveal").forEach((el) => el.classList.add("in")); });
    if (scroll) document.getElementById("profile-main")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };
  document.querySelectorAll("[data-profile-tab]").forEach((b) => b.addEventListener("click", () => show(b.dataset.profileTab, { scroll: !b.closest(".ptabs") })));
  // Reviewed work is the point of an impact CV, so it opens first when there is some.
  if (Number(document.querySelector("#tab-contributions .ptab-count")?.textContent || 0) > 0) show("contributions");
  tabs.forEach((t, i) => t.addEventListener("keydown", (ev) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (d) { ev.preventDefault(); show(tabs[(i + d + tabs.length) % tabs.length].dataset.profileTab, { focus: true }); }
  }));
}
// Skills grouped under the same areas as the filters; anything else goes under "Other".
function skillsByArea(list) {
  if (list.length <= 12) return tags(list);
  return `${tags(list.slice(0, 12))}<details class="skills-more"><summary>Show all ${list.length} skills</summary>${skillGroups(list)}</details>`;
}
function skillGroups(list) {
  const left = new Set(list), out = [];
  for (const [area, opts] of SKILL_GROUPS) { const hit = opts.filter((o) => left.has(o)); if (hit.length) { out.push([area, hit]); hit.forEach((h) => left.delete(h)); } }
  if (left.size) out.push(["Other", [...left]]);
  return `<div class="skill-areas">${out.map(([a, l]) => `<div><span class="skill-area">${e(a)}</span>${tags(l)}</div>`).join("")}</div>`;
}
export async function profile(id) {
  if (id === "example-maria-lopez") return { redirect: "#profile/" + exampleProfile.user_id };
  // The founder's link keeps working: it shows her live profile once there is one, and the built-in sample until then.
  const fid = config.founderUserId, isSlug = id === exampleProfile.user_id;
  const realId = isSlug ? fid : id;
  let p = realId ? await result(db.from("profiles").select(PROFILE_COLS).eq("user_id", realId).maybeSingle()).catch(() => null) : null;
  const ex = !p && isSlug;
  if (ex) p = exampleProfile;
  if (!p) return notFound("This profile isn’t available", "It may be private, awaiting approval, or no longer published.");
  const founderLive = !ex && fid && p.user_id === fid;
  if (founderLive) p = { ...p, founder: true };
  id = p.user_id;
  const owner = state.user?.id === p.user_id;
  const isPublic = ex || (p.published && p.review_status === "approved");
  // public_contributions_v2 also says when Handova closed a contribution; the older function is the fallback.
  // Contributions both sides have signed and that are under way (28 Oct 2026): public unless the professional hides them.
  // The owner also sees the hidden ones, with a switch. No hours and no endorsement: those come when the work is reviewed.
  const ongoing = ex ? [] : owner
    ? (await result(db.from("engagements").select("id,need_id,scope,show_in_progress,hidden_by_handova,talent_signed_at,org_signed_at,organisation:organisations(id,name,country,logo_url)").eq("user_id", id).eq("status", "active")).catch(() => []))
      .filter((x) => !x.hidden_by_handova).map((x) => ({ id: x.id, need_id: x.need_id, need_title: x.scope?.need_title || "", organisation_id: x.organisation?.id, organisation: x.organisation?.name || x.scope?.organisation || "", organisation_country: x.organisation?.country, logo_url: x.organisation?.logo_url, started: [x.talent_signed_at, x.org_signed_at].sort().pop(), shown: x.show_in_progress !== false }))
    : (await result(db.rpc("public_in_progress", { p_user: id })).catch(() => [])).map((x) => ({ ...x, shown: true }));
  const live = ex ? [] : await result(db.rpc("public_contributions_v2", { p_user: id })).catch(() => result(db.rpc("public_contributions", { p_user: id }))).catch(() => []);
  // Each organisation's own logo and page on its contributions (14 Dec 2026), as on need cards.
  if (live.length) { const orgsOf = await result(db.rpc("public_contribution_orgs", { p_user: id })).catch(() => []); for (const c of live) { const o = (orgsOf || []).find((x) => x.id === c.id); if (o) { c.org_logo = c.org_logo || o.logo_url || ""; c.org_page = c.org_page || (o.organisation_id ? `#organisations/${o.organisation_id}` : ""); } } }
  // Contributions the professional took off their CV: live ones are private, earlier ones are listed in cv_hidden.
  const hiddenIds = new Set(p.cv_hidden || []);
  const vis = owner && live.length ? Object.fromEntries((await result(db.from("engagements").select("id,public").eq("user_id", id)).catch(() => [])).map((x) => [x.id, x.public])) : {};
  const all = (ex ? exampleContributions : founderLive ? [...live, ...exampleContributions] : live)
    .map((c) => (live.includes(c) ? { ...c, live: true, public: owner ? vis[c.id] !== false : true } : { ...c, public: !hiddenIds.has(String(c.id)) }));
  const contributions = all.filter((c) => c.public !== false);
  const hiddenOnes = owner && !ex ? all.filter((c) => c.public === false) : [];
  const hours = contributions.reduce((s, c) => s + Number(c.hours || 0), 0);
  const orgs = new Set(contributions.map((c) => c.organisation)).size;
  const countries = new Set(contributions.map((c) => c.organisation_country).filter(Boolean)).size;
  const canInvite = !ex && !owner && state.memberships.some((m) => m.organisation?.status === "approved") && isPublic;
  // An invitation already waiting for this person replaces the invite button, so it is clear it was sent.
  const invited = canInvite ? await result(db.from("invitations").select("id,need:needs(title)").eq("user_id", id).eq("status", "pending").limit(1)).then((r) => r?.[0] || null).catch(() => null) : null;
  const wide = (title, inner) => `<div class="card stack xp-card" style="--gap:14px"><h2 style="font-size:2rem">${title}</h2>${inner}</div>`;
  const side = (title, inner) => `<div class="card stack" style="--gap:12px">${eyebrow(title)}${inner}</div>`;
  const html = `<div class="wrap stack" style="--gap:32px;padding-bottom:var(--section-gap)">
    ${owner ? back("Back to workspace", "#workspace") : back("All talent", "#talent")}
    ${owner && !isPublic ? `<div class="banner warn">${icon("eye", 22)}<p>Only you can see this page. ${p.review_status === "pending" ? "Your profile is awaiting approval." : "Publish your profile from your workspace when you are ready."}</p></div>` : ""}
    <section class="profile-head">
      ${avatarFor(p, 150)}
      <div class="stack" style="--gap:12px"><div class="row" style="--gap:10px">${eyebrow("Impact CV")}${p.id_status === "approved" ? `<span class="id-badge">${icon("check", 14, "currentColor", 2.6)}ID verified</span>` : ""}${p.inactive_since ? pill("Inactive", "grey") : ""}</div><h1>${e(p.name)}</h1><p class="lead">${e(p.headline || "")}</p>
        <div class="meta">${p.country ? `<span>${icon("map", 19, "#0f6f63")}${e(t(p.country))}</span>` : ""}<span>${icon("globe", 19, "#0f6f63")}${/^UTC/.test(p.location || "") ? `${e(p.location)} · remote` : "Remote"}</span><span>${icon("language", 19, "#0f6f63")}${e((p.languages || []).map(t).join(" · "))}</span><span>${icon("clock", 19, "#0f6f63")}${p.hours_available ? `${p.hours_available} hours a month` : p.founder ? "Availability on request" : "Not available right now"}</span>${experienceLabel(p.experience_level) ? `<span>${icon("chart", 19, "#0f6f63")}${experienceLabel(p.experience_level)}</span>` : ""}${p.study_label ? `<span data-no-i18n>${icon("doc", 19, "#0f6f63")}${e(p.study_label)}</span>` : ""}${partnerBadge(p)}${waitingBadge(p)}</div></div>
      <div class="stack actions-col no-print" style="--gap:10px">
        ${owner ? btn("Edit profile", "#workspace/profile") : canInvite ? (invited ? `<span class="pill invited-pill">${icon("clock", 16)}<span>${e(tf("Invited to {need} · waiting for a reply", { need: `“${invited.need?.title || ""}”` }))}</span></span>` : `<button class="btn invite-btn" type="button" data-action="invite" data-id="${e(p.user_id)}">${icon("plus", 18)}<span>Invite ${e((p.name || "").split(" ")[0])} to help</span></button>`) : state.profile && !state.memberships.length ? "" : `<button class="btn invite-btn" type="button" data-action="invite-cta" data-id="${e(p.user_id)}" data-sample="${ex ? 1 : 0}">${icon("plus", 18)}<span>Invite ${e((p.name || "").split(" ")[0])} to help</span></button>`}${state.isAdmin && !ex && isPublic && !owner ? `<button class="btn secondary" type="button" data-action="introduce" data-id="${e(p.user_id)}" data-name="${e(p.name)}">Introduce to a need</button>` : ""}
        ${safeURL(p.linkedin) ? `<a class="btn linkedin" href="${e(safeURL(p.linkedin))}" target="_blank" rel="noopener noreferrer">${icon("linkedin", 18)}View on LinkedIn <span class="visually-hidden">(opens in a new tab)</span></a>` : ""}
        <button class="btn secondary" type="button" data-action="copy-link" data-url="${e(shareURL(`#profile/${id}`, "copy"))}">${icon("link", 18)}Copy profile link</button>
        <button class="btn secondary" type="button" data-action="print">${icon("download", 18)}Save as PDF</button>
      </div>
    </section>
    <p class="print-only small"><span>Impact CV on Handova</span> · <span data-no-i18n>${e(`${location.origin}${location.pathname}#profile/${founderLive ? exampleProfile.user_id : p.user_id}`)}</span> · <span>${e(tf("Saved on {date}", { date: new Date().toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" }) }))}</span>. <span>Hours and endorsements come from the organisations. The link shows the latest version.</span></p>
    ${(() => { const pending = contributions.filter((c) => c.pending).length;
      // Each number opens the Contributions tab, so the CV stays on top however many contributions are added.
      const tile = (n, label) => `<button type="button" class="stat-btn" data-profile-tab="contributions" aria-controls="panel-contributions" title="See contributions"><strong data-counter="${n}">${n}</strong><span>${label}</span></button>`;
      // Availability is for organisations deciding whom to invite (T18): signed-in organisation members, and the owner.
      const showAvail = owner || (!!state.user && state.memberships.length > 0);
      return `<section class="stats-dark stats-btns${showAvail ? " stats-5" : ""}" aria-label="${showAvail ? "Impact so far and availability" : "Impact so far"}">${contributions.length ? `${tile(hours, "hours handed over")}${tile(contributions.length, pending ? "contributions" : "reviewed contributions")}${tile(orgs, "organisations helped")}${pending ? tile(pending, "awaiting the organisation’s review") : tile(countries, "countries")}` : `<div class="stat-new"><strong>New on Handova</strong><span>Profile reviewed by Handova${p.id_status === "approved" ? " · ID verified" : ""}</span><span class="stat-note">Contributions will appear here once an organisation reviews them.</span></div>`}${(() => {
        // Monthly allowance: hours given this calendar month come off it, and it refills on the 1st.
        const now = new Date(), mh = monthHours(p, contributions.map((c) => ({ at: c.completed || c.completed_at || c.started || c.created_at, hours: c.hours })));
        const per = mh.base + mh.extra, used = mh.used, extra = mh.extra, left = mh.left, next = new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString(locale(), { day: "numeric", month: "long" });
        if (!showAvail) return "";
        return `<div class="stat-avail"><strong data-counter="${left}">${left}</strong><span>${per ? "hours free this month" : "hours available a month"}</span>${extra ? `<span class="stat-note">+${extra} <span>extra hours added this month</span></span>` : ""}<span class="stat-note">${per ? (left > 0 ? "Available now" : tf("Available again from {date}", { date: next })) : "Not available right now"}</span>${used ? `<span class="stat-note">${used} <span>hours handed over this month</span></span>` : ""}${owner ? `<button type="button" class="stat-more" data-action="extra-hours">Add extra hours this month ${icon("arrow", 14)}</button>` : ""}${canInvite && left && !invited ? `<button type="button" class="stat-more" data-action="invite" data-id="${e(p.user_id)}">Invite to a need ${icon("arrow", 14)}</button>` : ""}</div>`;
      })()}</section>`; })()}
    ${contributions.length ? `<p class="small muted" style="margin-top:-18px">${contributions.some((c) => c.pending) ? "Hours and work are as recorded by the professional until each organisation reviews them." : "Only work reviewed by the organisation counts."}</p>` : ""}
    <div class="split left">
      <aside class="stack" style="--gap:18px">
        ${side("About", `${p.bio ? `<p class="prose" style="font-size:1rem" data-no-i18n>${e(p.bio)}</p>` : `<p class="prose" style="font-size:1rem">No introduction yet.</p>`}`)}
        ${side("Skills", skillsByArea(p.skills || []))}
        ${p.website ? side("Elsewhere", `${safeLink(p.website, "Professional profile or website")}<span class="small muted">A link the professional added; not an identity check.</span>`) : ""}
        ${side("How this record is built", `<ol style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px"><li>An organisation defines a need</li><li>Both sign a contribution agreement</li><li>Hours are logged and reviewed</li><li>The organisation writes an endorsement</li><li>The professional chooses to publish it</li></ol>`)}
        ${!ex && !owner && state.user ? `<button class="link-btn" type="button" data-action="report" data-type="profile" data-id="${e(p.user_id)}" style="color:var(--muted);display:inline-flex;gap:8px;align-items:center">${icon("flag", 18)}Report this profile</button>` : ""}
      </aside>
      <section class="stack" style="--gap:16px" id="profile-main">
        ${ongoing.length ? `<div class="card stack in-progress" style="--gap:6px"><div class="row between" style="align-items:baseline"><h2 style="font-size:1.6rem">In progress</h2><span class="small muted">Not reviewed yet: it moves to Contributions once the organisation endorses the work.</span></div>
          ${ongoing.map((x) => `<div class="list-row" style="flex-wrap:wrap;gap:10px"><div class="row" style="--gap:12px;flex-wrap:nowrap;min-width:0">${x.logo_url && safeURL(x.logo_url) ? `<img class="al-logo" src="${e(safeURL(x.logo_url))}" alt="" width="44" height="44" referrerpolicy="no-referrer">` : `<span class="al-logo al-logo-empty">${icon("home", 20)}</span>`}<div class="stack" style="--gap:2px;min-width:0"><a href="#need/${e(x.need_id)}" style="font-weight:700" data-no-i18n>${e(x.need_title)}</a><span class="small muted"><a href="#organisations/${e(x.organisation_id)}" data-no-i18n>${e(x.organisation)}</a>${x.organisation_country ? ` · ${e(t(x.organisation_country))}` : ""}${x.started ? ` · <span>since</span> ${date(x.started, { month: "short", year: "numeric" })}` : ""}</span></div></div>
            <div class="row" style="--gap:8px;flex-wrap:wrap;justify-content:flex-end">${x.shown ? pill("In progress", "ochre") : ""}${owner ? (x.shown ? `<button class="btn secondary sm no-print" type="button" data-action="in-progress-vis" data-id="${e(x.id)}" data-show="">Hide from my profile</button>` : `${pill("Hidden from your profile", "grey")}<button class="btn secondary sm no-print" type="button" data-action="in-progress-vis" data-id="${e(x.id)}" data-show="1">Show on my profile</button>`) : ""}</div></div>`).join("")}
          ${owner ? `<p class="small muted">Shown to everyone who can see your profile, without hours or an endorsement. You can hide any of them.</p>` : ""}</div>` : ""}
        <div class="ptabs" role="tablist" aria-label="Profile sections">
          <button type="button" role="tab" id="tab-cv" aria-controls="panel-cv" aria-selected="true" data-profile-tab="cv">CV</button>
          <button type="button" role="tab" id="tab-contributions" aria-controls="panel-contributions" aria-selected="false" tabindex="-1" data-profile-tab="contributions">Contributions <span class="ptab-count">${contributions.length}</span></button>
        </div>
        <div role="tabpanel" id="panel-cv" aria-labelledby="tab-cv" class="stack" style="--gap:18px">
          ${(p.experience_items || []).length ? wide("Experience", `${entryList(p.experience_items, "experience")}<span class="small muted">Self-described. Contributions are reviewed by organisations.</span>`)
            : p.experience ? wide("Experience", `<ul class="xp" data-no-i18n>${String(p.experience).split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => { const [role, ...rest] = l.split(" · "); return `<li><div class="xp-top"><strong>${e(role)}</strong></div>${rest.length ? `<span>${e(rest.join(" · "))}</span>` : ""}</li>`; }).join("")}</ul><span class="small muted">Self-described. Contributions are reviewed by organisations.</span>`) : ""}
          ${(p.education_items || []).length ? wide("Education", entryList(p.education_items, "education")) : ""}
          ${!(p.experience_items || []).length && !p.experience && !(p.education_items || []).length ? empty("No CV details yet", owner ? "Add your roles and qualifications from Edit profile." : "This professional hasn’t added roles or qualifications yet.") : ""}
        </div>
        <div role="tabpanel" id="panel-contributions" aria-labelledby="tab-contributions" class="stack" style="--gap:14px" hidden>
          <div class="row between" style="align-items:baseline"><p class="muted" style="margin:0">${plural(contributions.length, "contribution")} · ${hours} ${hours === 1 ? "hour" : "hours"} handed over to ${plural(orgs, "organisation")}</p><span class="small muted">Open one to see the details</span></div>
          ${contributions.length || hiddenOnes.length ? [...contributions, ...hiddenOnes].map((c) => contributionCard(c, { example: ex, owner: owner && !ex, cvUrl: `${location.origin}${location.pathname}#profile/${founderLive ? exampleProfile.user_id : p.user_id}` })).join("") : empty(owner ? "Your first contribution will appear here" : "No published contributions yet", owner ? "When an organisation completes and endorses your work, you can publish it here." : "Contributions appear once an organisation has reviewed the work and the professional publishes it.", owner ? btn("Browse needs", "#needs", "secondary sm") : "")}
        </div>
      </section>
    </div></div>`;
  return { title: `${p.name} · impact CV`, description: p.headline || "Impact CV on Handova", html, after: bindProfileTabs };
}

// ---------- How it works ----------
export async function how(focus = "") {
  const stages = [
    ["home", "Join", ["Get listed, then join", "Be listed in the Ethical Bridge directory, then create your Handova account. We check you are locally led and registered, or fiscally hosted."], ["Create your profile", "Experience, skills, working languages and realistic monthly hours. Approved before it is public; 18+."]],
    ["doc", "Need", ["Publish a need", "The challenge, the output, skills, languages and hours. Up to 3 at a time, counting those waiting for review, open or in progress."], ["Apply with a plan", "Say how you would approach the output and when you can do it."]],
    ["people", "Match", ["Choose who to work with", "Review applications, message candidates or invite approved professionals."], ["Hear back or get invited", "Accept an invitation, or wait for the organisation’s decision."]],
    ["pen", "Agree", null, null, ["Both sign the agreement", "Scope, hours, access and confidentiality, built from the need. Nothing confidential is shared before both signatures. Then a short first call to plan the work."]],
    ["check", "Deliver", ["Review and complete", "Approve logged hours, write an endorsement and mark the work complete."], ["Do the work, log your hours", "Then choose which reviewed contributions appear on your impact CV."]],
    ["handover", "Gain", ["Capability that stays", "A tool, a process or a trained team you keep using, and evidence of what changed."], ["A reviewed record on your impact CV", "Real experience and a reviewed record in the organisation’s own words."]],
  ];
  const facts = [["gift", "Free", "for organisations and professionals"], ["clock", "Up to 16 hours", "for each contribution"], ["pen", "Signed first", "before any work or access"], ["shield", "Reviewed", "every organisation and profile"]];
  const cell = (who, [t, d]) => `<div class="j-cell ${who}"><strong>${t}</strong><p>${d}</p></div>`;
  const journey = `<div class="journey" role="list">
      <div class="j-lane-label org" aria-hidden="true">Organisation</div><div class="j-lane-label pro" aria-hidden="true">Professional</div>
      ${stages.map(([ic, name, org, pro, both], i) => `<div class="j-stage" role="listitem" style="--col:${i + 2}"><div class="j-head"><span class="j-num">${i + 1}</span>${icon(ic === "handover" ? "gift" : ic, 20, "#0f6f63")}<span>${name}</span></div>${both ? `<div class="j-cell both"><span class="j-who">Together</span><strong>${both[0]}</strong><p>${both[1]}</p></div>` : `${cell("org", org).replace("<strong>", `<span class="j-who">Organisation</span><strong>`)}${cell("pro", pro).replace("<strong>", `<span class="j-who">Professional</span><strong>`)}`}</div>`).join("")}
    </div>`;
  const vis = [["Your profile (after approval)", "Anyone with the link (search engines may show it too)", "You: unpublish or delete at any time"], ["Open needs and organisation summary", "Anyone", "The organisation"], ["Applications and messages", "You and the organisation", "Both of you; either can end a conversation once no contribution is live"], ["Contribution agreement", "You and the organisation", "Signatures are final"], ["Private note from the organisation", "Only the professional", "Nobody can change it"], ["Would the organisation work with you again?", "Only Handova", "Used for matching; we talk to both sides before acting"], ["Endorsements on an impact CV", "Anyone, once the professional publishes them", "The professional"]];
  const html = `<div class="wrap how stack" style="--gap:var(--section-gap);padding-bottom:var(--section-gap)">
    <div class="how-hero">
      <div class="stack" style="--gap:16px">${eyebrow("How it works")}<h1>Skilled volunteering, with clear expectations.</h1><p class="lead">Short, well-scoped contributions, agreed in writing and reviewed by the organisation. Here is exactly what happens, and what stays private.</p><div class="row" style="--gap:12px">${btn("Post a need", "#join?role=organisation")}${btn("Offer your skills", "#join?role=professional", "secondary")}</div></div>
      <div class="how-facts">${facts.map(([ic, t, d]) => `<div class="how-fact"><span class="icon-tile">${icon(ic, 22, "#0f6f63")}</span><div><strong>${t}</strong><span>${d}</span></div></div>`).join("")}</div>
    </div>
    <section class="stack hv-video" style="--gap:20px">
      <div class="stack" style="--gap:8px">${eyebrow("See it in under two minutes")}<h2>From a need to a handover.</h2></div>
      ${demoVideo()}
    </section>
    <nav class="path-switch" aria-label="Jump to your path"><button type="button" data-action="scroll-to" data-id="path-organisations"><span class="icon-tile">${icon("home", 22, "#0f6f63")}</span><span><strong>I’m an organisation</strong><span class="small muted">Publish needs and find skilled help</span></span>${icon("arrow", 18)}</button><button type="button" data-action="scroll-to" data-id="path-professionals"><span class="icon-tile">${icon("user", 22, "#0f6f63")}</span><span><strong>I’m a professional or student</strong><span class="small muted">Contribute skills and build an impact CV</span></span>${icon("arrow", 18)}</button><a href="#universities"><span class="icon-tile">${icon("doc", 22, "#0f6f63")}</span><span><strong>I work at a university</strong><span class="small muted">Pilots and partnerships for your students</span></span>${icon("arrow", 18)}</a></nav>
    <section class="stack" style="--gap:20px"><div class="row between" style="align-items:flex-end"><div class="stack" style="--gap:8px">${eyebrow("Six steps, side by side")}<h2>What each of you does.</h2></div><p class="muted" style="max-width:420px">Organisations, professionals and students follow the same path. The agreement is the moment you meet; the last step is what you both keep.</p></div>${journey}</section>
    ${pathSection("organisations")}
    ${pathSection("professionals")}
    <section class="stack" style="--gap:20px" id="count-on"><div class="stack" style="--gap:8px">${eyebrow("Before you join")}<h2>What you can both count on.</h2><p class="lead" style="max-width:760px">These promises are written into the agreements each side signs. You can read both before joining.</p></div><div class="grid-2" style="gap:20px"><div class="card stack" style="--gap:16px"><h3 class="serif" style="font:500 1.5rem/1.2 var(--serif);margin:0">Professionals can count on</h3><ul class="checks"><li>${icon("check", 22, "#0f6f63", 2.2)}Real needs with one clear output, never an unpaid job trial or a replacement for paid staff</li><li>${icon("check", 22, "#0f6f63", 2.2)}A reply to applications and messages, usually within a week</li><li>${icon("check", 22, "#0f6f63", 2.2)}Never more than the agreed hours, and you can stop at any time</li><li>${icon("check", 22, "#0f6f63", 2.2)}Hours reviewed within 14 days and a fair, truthful endorsement</li></ul></div><div class="card stack" style="--gap:16px"><h3 class="serif" style="font:500 1.5rem/1.2 var(--serif);margin:0">Organisations can count on</h3><ul class="checks"><li>${icon("check", 22, "#0f6f63", 2.2)}Professionals whose profile we have reviewed and whose identity is verified before their first contribution</li><li>${icon("check", 22, "#0f6f63", 2.2)}Nothing confidential shared, and no access given, before both sides sign</li><li>${icon("check", 22, "#0f6f63", 2.2)}Your organisation owns the work handed over, unless you agree otherwise in writing</li><li>${icon("check", 22, "#0f6f63", 2.2)}Either side can end a contribution, and our safeguarding lead reviews every concern</li></ul></div></div><div class="row">${btn("Read the professional agreement", "#agreements/professional", "secondary")}${btn("Read the organisation agreement", "#agreements/organisation", "secondary")}</div></section>
    <section class="how-agree">
      <div class="stack" style="--gap:14px">${eyebrow("The contribution agreement")}<h2>Nothing starts until both sides sign.</h2><p class="lead">Every match gets its own agreement, built from the need itself. Hours can only be logged once both signatures are in.</p><a href="#safety" style="font-weight:700">How we work responsibly →</a></div>
      <ul class="how-checks">${["The agreed output, hours and working languages", "Timing, contact person and review steps", "Confidentiality, minimum access and data handling", "Who owns the work and what can be shown publicly", "What is out of scope, and how to end safely"].map((t) => `<li>${icon("check", 20, "#0f6f63", 2.2)}<span>${t}</span></li>`).join("")}</ul>
    </section>
    <section class="stack" style="--gap:18px"><div class="row between" style="align-items:flex-end"><div class="stack" style="--gap:8px">${eyebrow("Privacy")}<h2>You choose what becomes public.</h2></div><a href="#privacy" style="font-weight:700">Read the privacy notice →</a></div><div class="table-scroll"><table class="data stack-sm"><thead><tr><th scope="col">Information</th><th scope="col">Who can see it</th><th scope="col">Who controls it</th></tr></thead><tbody>${vis.map((r) => `<tr><td><strong>${r[0]}</strong></td><td data-label="Who can see it">${r[1]}</td><td class="muted" data-label="Who controls it">${r[2]}</td></tr>`).join("")}</tbody></table></div></section>
    <section class="how-concern"><span class="icon-tile lg">${icon("flag", 28, "#0f6f63")}</span><div class="stack" style="--gap:4px"><h2 class="serif" style="font-size:1.6rem;font-weight:500;margin:0">Raise a concern</h2><p class="muted">Use Report a concern on any profile, need or conversation, or write to ${e(config.safeguardingEmail)}. If someone is in immediate danger, contact local emergency services first.</p></div>${btn("Working responsibly", "#safety", "secondary")}</section>
  </div>`;
  const title = focus === "organisations" ? "For organisations" : focus === "professionals" ? "For professionals and students" : "How it works";
  return { title, description: "Short, well-scoped contributions, agreed in writing and reviewed by the organisation.", html, after: focus ? () => setTimeout(() => document.getElementById("path-" + focus)?.scrollIntoView({ block: "start" }), 60) : undefined };
}

export function notFound(title = "Page not found", text = "The page you were looking for doesn’t exist or has moved.") {
  return { title, html: `<div class="wrap page-head" style="padding-bottom:120px">${eyebrow("Not found")}<h1>${e(title)}</h1><p class="lead">${e(text)}</p><div class="row">${btn("Go to the home page", "#home")}${btn("Browse needs", "#needs", "secondary")}</div></div>` };
}

// ---------- actions from public pages ----------
export async function applyDialog(needId) {
  if (!state.user) return go("#signin?next=" + encodeURIComponent("#need/" + needId));
  const p = state.profile;
  if (!p) return go("#onboarding");
  if (!(p.published && p.review_status === "approved")) {
    return openDialog("Your profile needs approval first", `<p>${p.review_status === "pending" ? "Your profile is awaiting approval. We usually review within two working days, and you will get a notification." : "Publish your profile from your workspace. Once approved, you can apply."}</p><div class="row">${btn("Go to your workspace", "#workspace")}</div>`);
  }
  // Students on the waiting list start in phases (16 Nov 2026): say when, instead of a form that would be refused.
  const wait = waitingState(p);
  if (wait) return openDialog(wait === "list" ? "You’re on the waiting list" : "Your place opens soon", `<p>${wait === "list" ? "We open places for students in phases from January 2027, in the order students registered, so there is a real project for everyone who starts. We’ll tell you as soon as your place opens." : `<span>You can apply from</span> <strong data-no-i18n>${date(wait)}</strong>. <span>Until then, keep your profile up to date and save the needs you like.</span>`}</p><div class="row">${btn("Go to your workspace", "#workspace")}</div>`);
  // Whether a video call for the ID check is already requested (T22): read with the person's own state.
  const personState = state.personFor === state.user.id ? null : import("./account.js").then((m) => m.loadPersonState()).catch(() => {});
  const [nd] = await Promise.all([result(db.from("needs").select("languages,organisation:organisations(name)").eq("id", needId).maybeSingle()).catch(() => null), personState]);
  const langs = (nd?.languages || []).map((l) => t(l)).join(", ");
  openDialog("Apply to this need", `<form class="form" data-form="apply" data-id="${e(needId)}">
    <p class="muted">Explain how you would approach the output and when you could do it. Only the organisation will see this.</p>
    ${langs ? `<p class="small" style="font-weight:600">${e(tf("Write in a language the organisation works in: {langs}.", { langs }))}</p>` : ""}
    ${field("message", "Your plan and availability", { type: "textarea", required: true, attrs: 'minlength="30" maxlength="4000" autofocus', hint: "At least 30 characters. Don’t include confidential information." })}
    ${needsIdCheck(p) ? `<p class="notice small" role="note">${icon("lock", 18)}<span>Your identity isn’t verified yet. Right after you apply, we’ll ask you to verify it (about three minutes), so the organisation can accept you without waiting.</span></p>` : videoCallWaiting(p) ? `<p class="notice small" role="note">${icon("clock", 18)}<span>Your video call is requested; the organisation can accept you once it’s done.</span></p>` : ""}
    <fieldset class="field full sg-q" data-sg="conflict"><legend>Do you have a personal, family, financial or work link to this organisation, its staff or funders?</legend><div class="sg-opts"><label class="check"><input type="radio" name="conflict" value="no" required><span>No</span></label><label class="check"><input type="radio" name="conflict" value="yes"><span>Yes, I’ll describe it</span></label></div><div class="field sg-note" data-when="yes" hidden><label for="f-conflict">The link, briefly</label><textarea id="f-conflict" name="conflict_note" rows="2" maxlength="600"></textarea><span class="hint">The organisation and Handova see this. A link doesn’t rule you out; we agree how it is managed.</span></div></fieldset>
    ${formEnd("Send application", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}

export async function submitApply(form) {
  await withForm(form, async (fd) => {
    if (!fd.get("conflict")) throw fieldError(form.querySelector('[name="conflict"]'), "Please answer this question.");
    const conflict_note = fd.get("conflict") === "yes" ? val(fd, "conflict_note") : "";
    if (fd.get("conflict") === "yes" && conflict_note.length < 5) throw fieldError(form.querySelector('[name="conflict_note"]'), "Describe the link briefly.");
    await result(db.from("applications").insert({ need_id: form.dataset.id, user_id: state.user.id, message: val(fd, "message"), conflict_note }));
    document.getElementById("dialog").close();
    toast("Application sent. Organisations usually reply within a week, and we’ll email you when they decide.");
    // T10: someone not yet verified is asked for the ID check as part of applying, not after the organisation accepts.
    if (needsIdCheck(state.profile)) {
      // The weekly reminder would replace this step, so it waits.
      try { localStorage.setItem("hv-id-nudge-" + state.user.id, String(Date.now())); } catch {}
      window.addEventListener("hashchange", () => setTimeout(applyIdStep, 60), { once: true });
    }
    go("#workspace");
  });
}

// Not verified, nothing waiting for review and no video call requested instead: the check can start now.
const unverified = (p) => !!p && !!state.idRequired && ["", "started", "declined"].includes(p.id_status || "");
const needsIdCheck = (p) => unverified(p) && !state.idVideo;
const videoCallWaiting = (p) => unverified(p) && !!state.idVideo;
// The same two routes as Account › identity: Didit (consent first, in account.js) or a short video call.
function applyIdStep() {
  openDialog("Application sent. Now verify your identity", `<div class="stack" style="--gap:14px"><p class="lead" style="font-size:1.15rem">Organisations can only start working with verified professionals. Doing it now means they can accept you without waiting.</p><p class="small muted">It takes about three minutes: a photo of your passport or ID card and a short selfie, handled by our provider Didit. Handova only receives the result and the name on your document, never the images.</p><div class="row"><button type="button" class="btn" data-action="verify-id">${icon("lock", 18)}Verify my identity now</button><button type="button" class="btn secondary" data-action="close">Later</button></div><p class="small muted">Prefer not to use Didit? <button type="button" class="link-btn" data-action="id-video">Ask for a short video call instead</button>, where you show your ID to Handova on camera.</p></div>`);
}
