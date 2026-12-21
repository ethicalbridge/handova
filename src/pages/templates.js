// Templates (21 Dec 2026): the Word templates Julieta uses for her own contributions, made generic so every
// professional prepares, runs and hands over the work the same way. The files live in assets/templates and are made
// by a script outside this repo; each has yellow fill-ins, margin comments and a "How to use" box at the top.
import { icon, eyebrow, pill } from "../ui.js";
import { e } from "../core.js";

const DIR = "assets/templates/";
// [file, title, who it is for, when to use it, what is inside, pages]
const STAGES = [
  ["Before a call", "Prepare, and tell the organisation what the call is for.", [
    ["handova-template-1-meeting-prep.docx", "Meeting prep", "For you", "Before the first call, once you have both signed.", "The need at a glance, a 60-minute agenda that covers the eight points Handova asks you to agree, questions to ask, what to propose (timeline, how the hours split, what is out of scope) and a table for “Record what we agreed”.", 5],
    ["handova-template-3-call-agenda.docx", "Call agenda", "To send", "A day or two before any call: the first call, a check-in or the debrief.", "When and where, the purpose, a timed agenda and what to prepare. One page.", 1],
  ]],
  ["After the first call", "Write down what you agreed, and ask for what you still need.", [
    ["handova-template-4-first-call-notes.docx", "First-call notes", "To send", "Within one working day of the first call.", "Key points, their team, the context, what you will deliver and what is not included, a tentative timeline, how you work together and the actions.", 3],
    ["handova-template-2-questionnaire.docx", "Questionnaire and documents", "To send", "After the first call, when you need more information before you start.", "Numbered questions with what you already know pre-filled, a section to adapt to the type of work, and a checklist of documents to share.", 3],
  ]],
  ["While you work", "Keep both sides on the same page.", [
    ["handova-template-5-check-in-notes.docx", "Check-in notes", "To send", "After any call between the first call and the handover.", "Where each part of the work stands, hours so far, decisions, changes, what you need from them and the next steps.", 2],
  ]],
  ["Handing over the work", "Finish so the organisation can keep using what you made.", [
    ["handova-template-6-review-and-recommendations.docx", "Review and recommendations", "To send", "When the work is a review: of a proposal, plan, report, website or tool.", "A summary, what works well, the five most important changes in priority order, a check against the criteria, detailed comments and next steps.", 2],
    ["handova-template-7-handover-note.docx", "Handover note", "To send", "With your final work, at the end of the contribution.", "What was asked and delivered, where each file is, how to keep using it, your recommendations, the hours, deleted copies and the last step on Handova.", 2],
  ]],
];

export function templatesPage() {
  let n = 0;
  const card = ([file, title, who, when, inside, pages]) => {
    n++;
    return `<article class="card tpl-card">
      <div class="tpl-top"><span class="tpl-num" aria-hidden="true">${n}</span><div class="stack" style="--gap:4px;min-width:0"><h3>${title}</h3><span class="tpl-meta">${pill(who, who === "For you" ? "grey" : "")}<span class="muted small">Word · ${pages === 1 ? "1 page" : `<span>${pages}</span> <span>pages</span>`}</span></span></div></div>
      <p class="tpl-when"><strong>When:</strong> <span>${when}</span></p>
      <p class="small muted">${inside}</p>
      <div class="tpl-actions"><a class="btn sm" href="${DIR}${e(file)}" download>${icon("download", 16)}<span>Download</span></a></div>
    </article>`;
  };
  return `<div class="stack" style="--gap:26px">
    <div class="stack" style="--gap:12px">${eyebrow("Templates")}<h1 class="ws-title">Templates for your contribution</h1>
      <p class="lead" style="max-width:62ch">Word templates to prepare, run and hand over your work. Organisations get documents they recognise from every Handova professional, and you never start from a blank page.</p></div>
    <section class="card tpl-how" aria-labelledby="tpl-how-h"><h2 id="tpl-how-h">How the templates work</h2>
      <ul class="tpl-keys">
        <li><span class="tpl-swatch hl" aria-hidden="true" data-no-i18n>[Abc]</span><span><strong>Yellow text in brackets</strong> is for you to fill in or adjust. Replace it, then remove the highlight.</span></li>
        <li><span class="tpl-swatch cm" aria-hidden="true">${icon("chat", 16)}</span><span><strong>Comments in the margin</strong> explain each part. Read them, then delete them all before you share the document.</span></li>
        <li><span class="tpl-swatch box" aria-hidden="true"></span><span><strong>The “How to use” box</strong> at the top is for you too. Delete it before sharing.</span></li>
      </ul>
      <p class="small muted">They open in Microsoft Word, LibreOffice and Google Docs (upload the file to Google Drive, then open it with Google Docs). The templates are in English. Keep personal data about the people the organisation serves out of every document, and share files through the channel you agreed, never in chat.</p>
    </section>
    ${STAGES.map(([h, sub, items]) => `<section class="stack" style="--gap:12px"><div><h2 class="tpl-stage">${h}</h2><p class="muted small" style="margin:2px 0 0">${sub}</p></div><div class="tpl-grid">${items.map(card).join("")}</div></section>`).join("")}
  </div>`;
}
