// Templates (21 Dec 2026): the templates Julieta uses for her own contributions, made generic so every professional
// prepares, runs and hands over the work the same way. The files live in assets/templates and are made by
// scripts/templates (Word: templates.cjs, PowerPoint: deck.cjs); each has yellow fill-ins, explanations (margin
// comments in Word, speaker notes in PowerPoint) and a "How to use" part at the top.
// After a review by an organisation and a professional (21 Dec), the page says who leads, what the organisation
// does with each one, that the templates are optional, which three are enough for a small job, and what the
// Handova words mean. The file numbers follow the order on this page.
import { icon, eyebrow } from "../ui.js";
import { e } from "../core.js";

const DIR = "assets/templates/";
const KIND = { private: ["Private", "grey"], send: ["Sent to the organisation", ""], show: ["Shown on the call", "ochre"] };
// [file, title, kind, when, what the organisation does with it, what is inside, size, recommended, note]
const STAGES = [
  ["Before a call", "The professional prepares, and tells the organisation what the call is for.", [
    ["handova-template-1-meeting-prep.docx", "Meeting prep", "private", "Before the first call, once you have both signed.", "Nothing.", "The need at a glance, a timed agenda, the questions to ask, what to propose (timeline, how the hours split, what isn’t included) and a table for “Record what we agreed”.", "5 pages", true],
    ["handova-template-2-call-agenda.docx", "Call agenda", "send", "A day or two before any call.", "Reads it, and prepares what it asks for.", "When and where, what the call is for, a timed agenda and what to prepare. One page.", "1 page"],
  ]],
  ["During calls", "The professional shares their screen on the first call, and on the debrief call at the end.", [
    ["handova-template-3-call-presentation.pptx", "Call presentation", "show", "On the first call, and on the debrief call at the end.", "Follows along and joins in. The professional can send a copy afterwards.", "Slides for the first call (agenda, introductions, the need, questions, what is and isn’t included, timeline, hours, how you work together, next steps), and optional slides for the debrief. What to say is in each slide’s speaker notes.", "18 slides"],
  ]],
  ["After the first call", "The professional writes down what you agreed, and asks for what they still need.", [
    ["handova-template-4-first-call-notes.docx", "First-call notes", "send", "Within one working day of the first call.", "Checks them and replies if something is missing or wrong.", "Key points, the team, the context, what will be delivered and what isn’t included, a timeline, how you work together and the actions.", "3 pages", true],
    ["handova-template-5-questionnaire.docx", "Questionnaire and documents", "send", "After the first call, only if the professional needs more information before starting.", "Answers the questions (about 30–60 minutes) and sends the documents asked for, by the date agreed.", "Numbered questions with what is already known filled in, and a list of documents to share.", "3 pages"],
  ]],
  ["While you work", "Keep both sides on the same page.", [
    ["handova-template-6-check-in-notes.docx", "Check-in notes", "send", "After any call between the first call and the end.", "Reads them and sends what is asked for.", "Where each part of the work stands, hours so far, decisions, changes, what is needed and the next steps.", "2 pages"],
  ]],
  ["Handing over the work", "The professional finishes so the organisation can keep using what was made.", [
    ["handova-template-7-review-and-recommendations.docx", "Review and recommendations", "send", "Only if the work is a review: of a proposal, plan, report, website or tool.", "Reads it and decides what to change.", "A summary, what works well, the five most important changes in order, a check against the funder’s or brief’s criteria, detailed comments and next steps.", "2 pages", false, "Only for review work"],
    ["handova-template-8-handover-note.docx", "Handover note", "send", "With the finished work, at the end of the contribution.", "Keeps it. Then confirms on Handova that the work was delivered and writes a short endorsement.", "What was asked and delivered, where each file is, how to keep using it, recommendations, the hours and the copies deleted.", "2 pages", true],
  ]],
];

export function templatesPage() {
  let n = 0;
  const card = ([file, title, kind, when, org, inside, size, rec, note]) => {
    n++;
    const [label, tone] = KIND[kind];
    return `<article class="card tpl-card">
      <div class="tpl-top"><span class="tpl-num" aria-hidden="true">${n}</span><div class="stack" style="--gap:6px;min-width:0"><h3>${title}</h3><span class="tpl-tags"><span class="pill ${tone}">${label}</span>${rec ? `<span class="pill tpl-rec">${icon("check", 13)}<span>Recommended</span></span>` : ""}${note ? `<span class="pill clay">${note}</span>` : ""}</span></div></div>
      <dl class="tpl-dl"><dt>When</dt><dd>${when}</dd><dt>Filled in by</dt><dd>${/questionnaire/.test(file) ? "The professional prepares it. The organisation answers it" : "The professional"}</dd><dt>The organisation</dt><dd>${org}</dd></dl>
      <p class="small muted">${inside}</p>
      <div class="tpl-actions"><a class="btn sm" href="${DIR}${e(file)}" download>${icon("download", 16)}<span>Download</span></a><span class="small muted">${/\.pptx$/.test(file) ? "PowerPoint" : "Word"} · <span>${size}</span></span></div>
    </article>`;
  };
  return `<div class="stack" style="--gap:26px">
    <div class="stack" style="--gap:12px">${eyebrow("Templates")}<h1 class="ws-title">Templates for your contribution</h1>
      <p class="lead">Word and PowerPoint templates to prepare, run and hand over a contribution. Organisations get documents they recognise from every Handova professional, and you never start from a blank page.</p></div>
    <section class="card tpl-intro" aria-labelledby="tpl-who-h">
      <h2 id="tpl-who-h">Who does what</h2>
      <div class="tpl-cols">
        <div><h3>${icon("user", 17)}<span>The professional leads</span></h3><p>The professional plans each call, leads it and fills in every template. Using them is optional: they are there to save time, not to add work. For a small piece of work, three are usually enough: <strong>Meeting prep</strong>, <strong>First-call notes</strong> and the <strong>Handover note</strong>.</p></div>
        <div><h3>${icon("people", 17)}<span>The organisation’s part is small</span></h3><p>Read the agenda and notes, answer the questions, send the documents asked for, approve the hours on Handova and, at the end, confirm the work was delivered and write a short endorsement. Only the Meeting prep stays private: it is the professional’s own checklist, not notes about the organisation.</p></div>
      </div>
    </section>
    <section class="card tpl-how" aria-labelledby="tpl-how-h"><h2 id="tpl-how-h">How the templates work</h2>
      <ul class="tpl-keys">
        <li><span class="tpl-swatch hl" aria-hidden="true" data-no-i18n>[Abc]</span><span><strong>Yellow text in brackets</strong> is for you to fill in or adjust. Replace it, then remove the highlight.</span></li>
        <li><span class="tpl-swatch cm" aria-hidden="true">${icon("chat", 16)}</span><span><strong>Comments in the margin</strong> (Word) and <strong>speaker notes</strong> (PowerPoint) explain each part. Delete all the comments before you send a document: they are written for you, not for the organisation.</span></li>
        <li><span class="tpl-swatch box" aria-hidden="true"></span><span><strong>The “How to use” box</strong> at the top is for you too. Delete it before sending.</span></li>
      </ul>
      <p class="small muted">They open in Microsoft Word, PowerPoint, LibreOffice and Google Docs or Slides (upload the file to Google Drive, then open it there). The templates are in English. Keep personal data about the people the organisation serves out of every document. Send files by email or a shared folder, as agreed on the first call, not in chat apps.</p>
    </section>
    ${STAGES.map(([h, sub, items]) => `<section class="stack" style="--gap:12px"><div><h2 class="tpl-stage">${h}</h2><p class="muted small" style="margin:2px 0 0">${sub}</p></div><div class="tpl-grid">${items.map(card).join("")}</div></section>`).join("")}
    <section class="card tpl-words" aria-labelledby="tpl-words-h"><h2 id="tpl-words-h">Words you’ll see in the templates</h2>
      <dl>
        <dt>Record what we agreed</dt><dd>A button on the agreement page in Handova. After the first call, one of you writes down eight points there: the goal, timing, the contact person, how reviews work, what isn’t included, how you keep in touch, how information is shared, and who to contact about a safeguarding concern.</dd>
        <dt>Focal point</dt><dd>The one person at the organisation who answers questions and approves the work.</dd>
        <dt>Safeguarding</dt><dd>Keeping people safe from harm. Every contribution names who to contact if anyone has a concern, and Handova is told within 24 hours.</dd>
        <dt>Check-in</dt><dd>A short call or message during the work to say how it is going.</dd>
        <dt>Debrief call</dt><dd>A short call at the end where the professional walks the organisation through the finished work.</dd>
        <dt>Handover</dt><dd>The moment the professional gives the finished work to the organisation, so they can keep using it.</dd>
        <dt>Endorsement</dt><dd>A few lines the organisation writes about the work when they confirm it on Handova. If something isn’t right, they can say so to the professional or to Handova first.</dd>
      </dl>
    </section>
  </div>`;
}
