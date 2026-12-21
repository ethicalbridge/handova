// Guide videos (21 Dec 2026): two walkthroughs, one for organisations and one for professionals, from joining to
// the finished work. They were filmed on the test copy of Handova with invented people and organisations, so no
// real data shows. Captions are separate tracks in English, Spanish, Portuguese and French (they start in the site
// language, like the home demo); only the chapter cards are part of the picture. Made by scripts/guide-videos; if a
// screen changes a lot, record again and replace the files in assets/guides (and the chapter times below).
// Where they appear: the Guide page at the top of both workspace menus (your own video first, the other side's
// folded), each path on How it works, and a "New here?" card on the first workspace page until you post a need or
// apply.
import { icon } from "./ui.js";
import { e } from "./core.js";

const DIR = "assets/guides/";
export const GUIDES = {
  organisations: {
    file: "handova-guide-organisations", length: "4:02", minutes: 4, mb: 3,
    title: "How Handova works for organisations",
    chapters: [[11.6, "Join and set up your organisation"], [34.1, "Write a need professionals can say yes to"], [110.8, "Choose your professional"], [131.7, "Sign the agreement"], [147.1, "Meet: the first call"], [177.7, "While the work happens"], [195.1, "Finish and endorse"]],
  },
  professionals: {
    file: "handova-guide-professionals", length: "3:48", minutes: 4, mb: 4,
    title: "How Handova works for professionals",
    chapters: [[11.6, "Join and build your profile"], [45.5, "Find a need that fits"], [69.8, "Apply well"], [97.9, "Chosen? Sign the agreement"], [114, "Lead the first call"], [147.2, "Do the work well"], [171.6, "Deliver and hand over"], [194.6, "Your impact CV"]],
  },
};
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// One player with its subtitle switch and a list of chapters that jump to that point (data-action="video-seek").
export function guideVideo(kind, { heading = "h3" } = {}) {
  const g = GUIDES[kind];
  const forOrg = kind === "organisations";
  return `<figure class="gv${forOrg ? " gv-org" : ""}">
    <div class="gv-head"><span class="gv-tag">${icon("youtube", 16)}<span>${forOrg ? "For organisations" : "For professionals"}</span><span aria-hidden="true">·</span><span>${g.length}</span></span><${heading} class="gv-title">${g.title}</${heading}></div>
    <div class="gv-body">
      <div class="gv-player">
        <video controls preload="none" playsinline width="1280" height="720" poster="${DIR}${g.file}-poster.jpg" aria-label="${e(g.title)}, ${g.minutes} minutes, with captions" data-demo-video>
          <source src="${DIR}${g.file}.mp4" type="video/mp4">
          ${["en|English", "es|Español", "pt|Português", "fr|Français"].map((x) => { const [l, name] = x.split("|"); return `<track kind="subtitles" src="${DIR}${g.file}.${l}.vtt" srclang="${l}" label="${name}">`; }).join("")}
        </video>
        <figcaption class="hv-subs" role="group" aria-label="Subtitles">
          <span class="hv-subs-label">${icon("doc", 16)}<span>Subtitles</span></span>
          <button type="button" data-subs="en" lang="en" aria-pressed="false">English</button>
          <button type="button" data-subs="es" lang="es" aria-pressed="false">Español</button>
          <button type="button" data-subs="pt" lang="pt" aria-pressed="false">Português</button>
          <button type="button" data-subs="fr" lang="fr" aria-pressed="false">Français</button>
          <button type="button" data-subs="off" aria-pressed="false">Off</button>
        </figcaption>
      </div>
      <div class="gv-side">
        <p class="gv-side-head">Chapters</p>
        <ol class="gv-chapters">${g.chapters.map(([t, title], i) => `<li><button type="button" data-action="video-seek" data-t="${t}"><span class="gv-n">${i + 1}</span><span class="gv-ch">${title}</span><span class="gv-time">${clock(t)}</span></button></li>`).join("")}</ol>
        <a class="small gv-dl" href="${DIR}${g.file}.mp4" download>${icon("download", 15)}<span>Download the video (MP4, ${g.mb} MB)</span></a>
      </div>
    </div>
  </figure>`;
}

// The rules both sides agree to, in short. The full text stays in the agreements and policies (linked below).
const RULES = [
  ["clock", "Up to 16 hours", "Each need is one task a professional can finish in 16 hours at most."],
  ["pen", "Sign before you share", "No files, access or work until both of you have signed the contribution agreement."],
  ["lock", "No personal data", "Never share names, photos or details of the people the organisation serves. Use anonymised or summary data."],
  ["shield", "No direct contact", "Professionals never contact the people the organisation serves, and never children or adults at risk."],
  ["check", "Hours reviewed within 14 days", "The professional logs time as they go; the organisation approves it or asks for a correction."],
  ["x", "Either side can stop", "Use “End this contribution” on the agreement, with a short reason. Work in progress is handed over if the organisation asks."],
];

const ORG_YES = ["Reviewing a funding proposal or report you have drafted", "A plan, framework or policy for one part of your work", "A simple M&E framework, survey or dashboard from summary data", "A website, brand or social media plan", "Financial procedures, templates or a budget format", "Finding funders, with their deadlines and amounts in a table"];
const ORG_NO = ["Money, equipment, building work or buying things", "Consultancy-size work, such as a full strategic plan with consultations and a validation workshop: pick one piece", "Services that need a licence, such as medical, legal or tax advice", "Direct work with the people you serve, or anything with their personal data", "Ongoing roles or staff cover"];
const PRO_DO = ["Apply only to needs you can finish in the hours given", "Write a specific application: how, similar work, when", "Lead the first call and record what you agreed", "Stick to the agreed task; agree any extra work first", "Explain your choices so the team can keep going without you", "Hand over the files, a short note and a session"];

// The Guide page in both workspaces. kind = "organisations" or "professionals".
export function guidePage(kind) {
  const org = kind === "organisations";
  const other = org ? "professionals" : "organisations";
  const lists = org
    ? `<div class="grid-2 guide-lists"><section class="card stack" style="--gap:12px"><h2 class="h3">${icon("check", 22, "#0f6f63", 2.2)} Needs Handova publishes</h2><ul class="checks">${ORG_YES.map((x) => `<li>${icon("check", 20, "#0f6f63", 2.2)}${x}</li>`).join("")}</ul><p class="small muted">Write the title as the task, not the project, and start with a verb: “Review our proposal to the Green Futures Fund before we submit it”. <a href="#need/example-data-tools">See an example need</a></p></section>
      <section class="card stack guide-no" style="--gap:12px"><h2 class="h3">${icon("x", 22, "#9c3d1f", 2.2)} Needs we can’t publish</h2><ul class="checks">${ORG_NO.map((x) => `<li>${icon("x", 20, "#9c3d1f", 2.2)}${x}</li>`).join("")}</ul><p class="small muted">Post at least four weeks before you need the work, and give professionals at least two weeks to apply. For now, needs in English find someone fastest.</p></section></div>`
    : `<section class="card stack" style="--gap:12px"><h2 class="h3">A proper job, in six points</h2><ol class="guide-steps">${PRO_DO.map((x) => `<li>${x}</li>`).join("")}</ol><p class="small muted">Meeting templates help with the first call, the notes and the handover. <a href="#workspace/templates">Open the templates</a></p></section>`;
  const links = [
    ...(org ? [["doc", "See an example need", "#need/example-data-tools"]] : [["doc", "Meeting templates", "#workspace/templates"]]),
    ["shield", "FAQ & safety", "#safety"],
    ["doc", "Agreements and policies", "#agreements"],
    ["flag", "Report a concern", "#report"],
  ];
  return `<div class="stack guide" style="--gap:28px">
    <div class="stack" style="--gap:12px"><span class="eyebrow">Guide</span><h1 style="font-size:clamp(2rem,3.6vw,3rem)">How Handova works</h1><p class="lead" style="max-width:760px">Every step, from joining to the finished work, in a ${GUIDES[kind].minutes}-minute video. Captions are in English, Spanish, Portuguese and French; open a chapter to jump to it.</p></div>
    ${guideVideo(kind, { heading: "h2" })}
    <section class="stack" style="--gap:14px"><h2 class="h3">The rules, in short</h2><ul class="guide-rules">${RULES.map(([ic, t, d]) => `<li><span class="icon-tile">${icon(ic, 20, "#0f6f63")}</span><span><strong>${t}</strong><span class="small muted">${d}</span></span></li>`).join("")}</ul></section>
    ${lists}
    <details class="card guide-other"><summary><span class="stack" style="--gap:4px"><strong>${org ? "What the professional sees" : "What the organisation sees"}</strong><span class="small muted">The other side’s video, ${GUIDES[other].length}. Useful to know what they do at each step.</span></span>${icon("plus", 20)}</summary>${guideVideo(other)}</details>
    <nav class="guide-links" aria-label="More help">${links.map(([ic, t, h]) => `<a href="${h}">${icon(ic, 18)}<span>${t}</span>${icon("arrow", 16)}</a>`).join("")}</nav>
    <p class="small muted"><span>Questions?</span> <a href="mailto:hello@handova.org">hello@handova.org</a> · <span>Last updated 21 December 2026</span></p>
  </div>`;
}

// "New here?" card on the first workspace page, until the person posts a need or applies, or closes it.
const SEEN = (kind) => `hv-guide-seen-${kind}`;
export function guideNudge(kind, href) {
  try { if (localStorage.getItem(SEEN(kind))) return ""; } catch { /* storage off: show it */ }
  return `<div class="banner guide-nudge">${icon("youtube", 24, "#0f6f63")}<p style="flex:1"><strong>New here?</strong> Watch the ${GUIDES[kind].minutes}-minute guide: every step, with captions in four languages.</p><a class="btn sm" href="${href}">Watch the guide</a><button type="button" class="link-btn small" data-action="guide-dismiss" data-kind="${kind}">Hide</button></div>`;
}
export function dismissGuide(el) {
  try { localStorage.setItem(SEEN(el.dataset.kind), "1"); } catch { /* nothing to keep */ }
  el.closest(".guide-nudge")?.remove();
}
export function seekVideo(el) {
  const v = el.closest(".gv")?.querySelector("video");
  if (!v) return;
  const t = Number(el.dataset.t) || 0;
  // The video only loads on first play (preload="none"), so wait for its length before jumping.
  const jump = () => { v.currentTime = t; };
  if (v.readyState >= 1) jump(); else v.addEventListener("loadedmetadata", jump, { once: true });
  v.play().catch(() => {});
}
