// For students, graduates and career changers (19 Dec 2026): the career case for Handova, written with marketing, design
// and HR (talent acquisition) reviews. It is a real page at /students/ (rendered at build time into students/index.html so
// search engines read the full text) and the #students route inside the app. Honest by design: Handova is short, unpaid
// volunteering; it gives people verified work to point to, never a promise of a job.
import { icon, eyebrow, btn, exampleBadge } from "../ui.js";
import { exampleCvCard, MS_STATS } from "./public.js";

const EB_JOBS = "https://ethicalbridge.org/opportunities";

// Who it is for. Students start from the waiting list (places open in phases from January 2027); everyone else can join now.
const AUDIENCES = [
  ["ochre", "Students", "Put what you are studying to work for a real organisation, remotely and around your classes. You finish with a reviewed record that shows employers more than a grade can.", "Join the student waiting list", "#join?role=student", "Places open in phases from January 2027, in the order students register."],
  ["clay", "Recent graduates", "Many entry-level jobs ask for experience you can’t get without a first job. A short, defined contribution gives you a recent example an employer can check, to use in applications and interviews.", "Offer your skills", "#join?role=professional", ""],
  ["mint", "Career changers", "Your skills in finance, data, communications, law or design are needed in the non-profit sector, but recruiters want to see that you understand it. One contribution shows you can use them with a local team.", "Offer your skills", "#join?role=professional", ""],
  ["sand", "Returning to work", "Rebuild confidence and fill a gap on your CV with focused work that fits around caring or other commitments. Start with a few hours a month and leave with recent, endorsed work.", "Offer your skills", "#join?role=professional", ""],
];

// What a contribution leaves you with (HR review): concrete and checkable, nothing that depends on luck.
const GAINS = [
  ["shield", "An endorsement a recruiter can check", "The organisation confirms your hours and writes what you did in its own words, on a public record with a link."],
  ["doc", "A piece for your portfolio", "One finished output, such as a template, a training or a policy draft, that you can describe, and show if the organisation agrees."],
  ["globe", "International experience, no flight needed", "Real work with a team in another country, the way head offices and country teams work together every day."],
  ["check", "Skills confirmed by someone else", "At the end, the organisation confirms one to three skills you used. Not self-reported."],
  ["people", "A possible referee", "Someone who has seen your work and may agree to speak for you. Ask at the handover."],
  ["pen", "A CV line and an interview story", "A specific, recent example of delivering under real conditions, ready for your CV, LinkedIn and interviews."],
];

const STEPS = [
  ["Choose a need and apply with a short plan", "Locally led organisations publish one specific need: the challenge, the output, the skills and up to 16 hours. Pick one that fits the job you want next."],
  ["Agree, then deliver remotely", "If the organisation chooses you, you both sign an agreement on scope, hours and confidentiality. Then you do the work from wherever you are and log your hours."],
  ["Leave with a reviewed record", "The organisation approves your hours, confirms your skills and writes an endorsement. You decide whether it appears on your public impact CV."],
];

const TIPS = [
  ["Choose needs that fit your next job", "Two related contributions tell a clearer story than five unrelated ones."],
  ["Keep evidence as you go", "Note your decisions, what changed and what you learned. You will use it in interviews."],
  ["Ask at the handover", "Ask whether your contact would act as a referee, and whether you can show the output or only describe it."],
  ["Put the record where recruiters look", "Add it to your CV, the Volunteering section of LinkedIn and your cover letter, with the link. Name the skill, the country and the result."],
];

// Shown on the page and given to search engines as FAQPage data (scripts/build.mjs).
export const STUDENT_FAQ = [
  ["How can students get non-profit experience remotely?", "Join Handova for free and apply to a need posted by a locally led organisation in the Ethical Bridge directory. You do one defined piece of work, up to 16 hours, from wherever you are, and the organisation reviews and endorses it. Student places open in phases from January 2027; register now to join the waiting list."],
  ["Does volunteering count as work experience on a CV?", "Yes, if you present it well. Put it under volunteering or relevant experience, name the organisation, the country, what you delivered and the hours, and link to your impact CV so a recruiter can check the organisation’s endorsement."],
  ["How do I change careers into the non-profit sector?", "Start by using the skills you already have where they are needed. A short contribution to a local organisation shows recruiters that you understand the sector and can work with its teams, and gives you a recent example and a possible referee."],
  ["What is skills-based volunteering?", "Giving your professional skills rather than general help, for a defined piece of work. On Handova, the organisation describes exactly what it needs, and you agree the scope before you start."],
  ["Can I gain international experience without travelling?", "Yes. You work remotely with a team in another country, such as Indonesia, Kenya or Peru, with no flight, visa or travel budget."],
  ["Is Handova free? Is the work paid?", "Handova is free for everyone. Contributions are voluntary and unpaid. They are not a job or an internship."],
  ["How much time do I need?", "At least 4 hours a month of availability. Each need takes at most 16 hours, agreed up front and logged as you go."],
  ["Does Handova guarantee a job?", "No. It gives you real, verified work to point to. Organisations choose who they work with, so you may not be selected for the first need you apply to."],
];

export function students() {
  const stats = MS_STATS.slice(0, 2);
  const html = `
  <section class="st-hero">
    <div class="wrap st-hero-grid">
      <div class="stack" style="--gap:18px">
        ${eyebrow("For students, graduates and career changers")}
        <h1>Remote volunteering that builds your ethical career.</h1>
        <p class="lead">Every job in the sector asks for experience. Handova is a free way to get it: do one real piece of work for a locally led organisation, remotely, and leave with a reviewed record on your impact CV that employers can check.</p>
        <div class="tags st-tags"><span class="tag">Students</span><span class="tag">Recent graduates</span><span class="tag">Career changers</span><span class="tag">Returning to work</span></div>
        <div class="row">${btn(`Join the student waiting list ${icon("arrow", 18)}`, "#join?role=student", "lg")}${btn("I’m a graduate or professional", "#join?role=professional", "secondary lg")}</div>
        <p class="small muted">Free. From 4 hours a month. Anywhere in the world, aged 18 or over. <a href="#needs">See the open needs</a>.</p>
      </div>
      <div class="st-hero-cv">${exampleCvCard()}</div>
    </div>
  </section>
  <div class="wrap">
    <section class="stack home-sec st-sec" style="--gap:28px" aria-labelledby="st-who">
      <div class="hv-head"><div class="stack">${eyebrow("Who it is for")}<h2 id="st-who">A way into ethical work, at any stage.</h2></div><p class="lead">Whether you are studying, looking for your first job, moving from the private sector or coming back after a break, one real contribution gives you something to show.</p></div>
      <div class="ms-boxes">${AUDIENCES.map(([cls, h, p, cta, href, note]) => `<article class="ms-box ${cls} st-aud"><h3>${h}</h3><p>${p}</p>${note ? `<p class="small st-note">${note}</p>` : ""}<a class="st-go" href="${href}">${cta} ${icon("arrow", 16)}</a></article>`).join("")}</div>
    </section>
    <section class="stack home-sec st-sec" style="--gap:28px" aria-labelledby="st-gain">
      <div class="hv-head"><div class="stack">${eyebrow("What you leave with")}<h2 id="st-gain">Volunteer experience for your CV that employers can check.</h2></div><p class="lead">Recruiters in the sector look for understanding of the work, experience with teams in other countries, concrete outputs and references. Each contribution gives you evidence of all four.</p></div>
      <ul class="st-gains">${GAINS.map(([ic, h, p]) => `<li><span class="icon-tile">${icon(ic, 22, "#0f6f63")}</span><div><strong>${h}</strong><p class="small muted">${p}</p></div></li>`).join("")}</ul>
    </section>
    <section class="stack home-sec st-sec" style="--gap:28px" aria-labelledby="st-how">
      <div class="hv-head"><div class="stack">${eyebrow("How it works")}<h2 id="st-how">From one need to a reviewed record, in three steps.</h2></div><p class="lead">No long commitment and no travel: a defined piece of work, agreed before you start. <a href="#how">See all six steps</a>.</p></div>
      <ol class="fs-beats">${STEPS.map(([h, p], i) => `<li class="fs-beat${i === STEPS.length - 1 ? " final" : ""}"><span class="fs-n">${i + 1}</span><strong>${h}</strong><p>${p}</p></li>`).join("")}</ol>
    </section>
    <section class="stack home-sec st-sec" style="--gap:28px" aria-labelledby="st-show">
      <div class="hv-head"><div class="stack">${eyebrow("Make it count")}<h2 id="st-show">How to present it to an employer.</h2></div><p class="lead">A careers adviser’s view: name the skill, the country and the result, not just “volunteered”.</p></div>
      <div class="grid-2 st-example">
        <figure class="st-ex" aria-label="Example of a CV line">
          <div class="row between"><span class="eyebrow">A CV line</span>${exampleBadge()}</div>
          <p class="serif">Volunteer M&amp;E support (remote, skills-based), community health organisation, Kenya, via Handova, March 2027. Designed an offline data-collection template and trained 6 field officers; 14 hours approved and endorsed by the organisation.</p>
        </figure>
        <figure class="st-ex" aria-label="Example of an interview answer">
          <div class="row between"><span class="eyebrow">An interview answer</span>${exampleBadge()}</div>
          <dl class="st-star"><div><dt>Situation</dt><dd>A community health organisation in Kenya collected data on paper, which slowed down its reports.</dd></div><div><dt>Task</dt><dd>Build an offline digital template and train the field team, in 16 hours.</dd></div><div><dt>Action</dt><dd>I agreed the indicators with the coordinator, built and tested the form, ran a training and adapted it after the team’s feedback.</dd></div><div><dt>Result</dt><dd>The team used it the following week, and the coordinator endorsed the work.</dd></div></dl>
        </figure>
      </div>
      <ul class="st-tips">${TIPS.map(([h, p], i) => `<li><span class="fs-n">${i + 1}</span><div><strong>${h}</strong><p class="small muted">${p}</p></div></li>`).join("")}</ul>
    </section>
    <section class="ms-why st-why" aria-labelledby="st-why">
      <div class="ms-why-head"><span class="eyebrow">Why now</span><h3 id="st-why">The first step into work is getting harder to reach.</h3>
        <p>AI is taking over the tasks that used to give graduates their first job, and employers hire fewer juniors. Verified, real-world experience matters more than ever.</p></div>
      <ul class="ms-stats">${stats.map(([n, what, src]) => `<li><strong data-no-i18n>${n}</strong><span>${what}</span><cite>${src}</cite></li>`).join("")}</ul>
      <p class="small muted">The evidence is early: these studies describe a trend, not proven causes.</p>
    </section>
    <section class="block grid-2 st-honest" aria-labelledby="st-honest">
      <div class="stack" style="--gap:12px">${eyebrow("Good to know")}<h2 id="st-honest">What Handova is, and what it isn’t.</h2></div>
      <ul class="st-list">
        <li>${icon("check", 20, "#0f6f63", 2.4)}<span>Short, unpaid, skills-based volunteering: not a job or an internship.</span></li>
        <li>${icon("check", 20, "#0f6f63", 2.4)}<span>It strengthens your applications; it doesn’t guarantee a job.</span></li>
        <li>${icon("check", 20, "#0f6f63", 2.4)}<span>Organisations choose who they work with, so you may not be selected for the first need you apply to.</span></li>
        <li>${icon("check", 20, "#0f6f63", 2.4)}<span>Student places open in phases from January 2027. Graduates and professionals can join now.</span></li>
      </ul>
    </section>
    <section class="stack home-sec st-sec" style="--gap:24px" aria-labelledby="st-next">
      <div class="stack" style="--gap:10px">${eyebrow("Your next step")}<h2 id="st-next">From experience to your first, or next, ethical job.</h2></div>
      <div class="grid-2 st-next">
        <a class="st-link" href="${EB_JOBS}" target="_blank" rel="noopener"><span class="icon-tile">${icon("globe", 22, "#0f6f63")}</span><span><strong>Ethical Bridge Jobs &amp; Internships</strong><span class="small muted">Paid jobs, internships and volunteer roles with verified organisations. Phase 1 pilot from January 2027.</span></span>${icon("arrow", 18)}<span class="visually-hidden">(opens in a new tab)</span></a>
        <a class="st-link" href="#universities"><span class="icon-tile">${icon("doc", 22, "#0f6f63")}</span><span><strong>For universities</strong><span class="small muted">Universities can reserve places and match projects to their courses.</span></span>${icon("arrow", 18)}</a>
      </div>
    </section>
    <section class="block grid-2 faq-grid" aria-labelledby="st-faq">
      <div class="stack">${eyebrow("Questions")}<h2 id="st-faq">Questions students and career changers ask.</h2></div>
      <div data-faq>${STUDENT_FAQ.map(([q, a], i) => `<details class="faq" ${i === 0 ? "open" : ""}><summary>${q}<span class="faq-icon" aria-hidden="true"></span></summary><p>${a}</p></details>`).join("")}</div>
    </section>
  </div>
  <section class="hv-cta"><span class="hv-orb o1" aria-hidden="true"></span><span class="hv-orb o2" aria-hidden="true"></span>
    <div class="wrap hv-cta-grid">
      <div class="stack" style="--gap:18px">${eyebrow("Start with one real project")}<h2>Your way into ethical work.</h2><p class="lead">Free, remote and reviewed by the organisation you work with. Register today and be part of the founding group.</p><div class="row">${btn("Join the student waiting list", "#join?role=student", "light lg")}${btn("Offer your skills", "#join?role=professional", "ghost-light lg")}</div></div>
    </div>
  </section>`;
  return { title: "Remote volunteering for students and career changers", description: "Build non-profit experience for your CV, remotely and free. Short, defined projects with locally led NGOs worldwide, endorsed by the organisation. Student places open in phases from January 2027.", html };
}
