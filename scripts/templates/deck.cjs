// Makes the PowerPoint template for presenting during a call (21 Dec 2026): first call, then optional debrief slides.
// Needs pptxgenjs, react-icons, react, react-dom and sharp. Run from the repo root:
//   node scripts/templates/deck.cjs assets/templates
// Fill-ins are yellow-highlighted text in [brackets]; the explanations are in each slide's speaker notes.
const pptxgen = require("pptxgenjs");
const React = require("react");
const RDS = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
const fs = require("fs");
const path = require("path");

const OUT = process.argv[2] || "out";
const SKILL = process.env.PPTX_SKILL || "";
const LOGO = "image/png;base64," + fs.readFileSync(path.join(__dirname, "logo.png")).toString("base64");

const THEME = { name: "Handova", headFontFace: "Cambria", bodyFontFace: "Arial", colors: {
  dk1: "10302C", lt1: "FFFFFF", dk2: "123E3A", lt2: "F4F0E6", accent1: "0F6F63", accent2: "C68A2E", accent3: "B85C38",
  accent4: "E8A27C", accent5: "DCEBE6", accent6: "55625F", hlink: "0F6F63", folHlink: "123E3A" } };
const HEX = THEME.colors;

async function iconPng(Icon, color) {
  const svg = RDS.renderToStaticMarkup(React.createElement(Icon, { color: "#" + color, size: 256 }));
  return "image/png;base64," + (await sharp(Buffer.from(svg)).png().toBuffer()).toString("base64");
}

(async () => {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  pres.title = "Handova template: call presentation";
  pres.author = "Handova";
  const C = pres.SchemeColor;
  const W = 13.333, M = 0.6;

  // Layouts
  pres.defineSlideMaster({ title: "DARK_TITLE", background: { color: C.text2 }, objects: [
    { image: { data: LOGO, x: M, y: 0.55, w: 0.42, h: 0.42 } },
    { text: { text: "Handova", options: { x: M + 0.5, y: 0.52, w: 3, h: 0.48, fontFace: "Cambria", fontSize: 22, bold: true, color: C.background1, margin: 0 } } },
    { placeholder: { options: { name: "eyebrow", type: "body", x: M, y: 2.25, w: 11.5, h: 0.45, fontSize: 14, bold: true, color: C.accent4, charSpacing: 3, margin: 0 }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", x: M, y: 2.75, w: 11.8, h: 1.6, fontFace: "Cambria", fontSize: 46, color: C.background1, valign: "top", align: "left", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: M, y: 4.55, w: 11.8, h: 1.5, fontSize: 18, color: C.accent5, valign: "top", margin: 0 }, text: "" } },
    { text: { text: "handova.org · Skills handed over. Capability that stays.", options: { x: M, y: 6.75, w: 8, h: 0.35, fontSize: 11, color: C.accent5, margin: 0 } } },
  ] });
  pres.defineSlideMaster({ title: "CONTENT", background: { color: C.background1 }, margin: [0.4, 0.6, 0.7, 0.6], objects: [
    { placeholder: { options: { name: "eyebrow", type: "body", x: M, y: 0.45, w: 9, h: 0.35, fontSize: 12, bold: true, color: C.accent1, charSpacing: 3, margin: 0 }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.8, w: 12.1, h: 0.85, fontFace: "Cambria", fontSize: 34, color: C.text2, valign: "top", align: "left", margin: 0 }, text: "" } },
    { image: { data: LOGO, x: M, y: 6.92, w: 0.22, h: 0.22 } },
    { text: { text: "Handova", options: { x: M + 0.28, y: 6.88, w: 1.4, h: 0.3, fontFace: "Cambria", fontSize: 11, bold: true, color: C.text2, margin: 0 } } },
  ], slideNumber: { x: 12.2, y: 6.88, w: 0.55, h: 0.3, fontSize: 10, color: C.accent6, align: "right" } });

  // Text helpers: a string, or arrays of parts where {f:"..."} is a yellow fill-in and {b:"..."} is bold.
  const runs = (parts, base = {}) => [].concat(parts).flatMap((p) => typeof p === "string" ? [{ text: p, options: { ...base } }]
    : p.f != null ? [{ text: `[${p.f}]`, options: { ...base, highlight: "FFFF00", color: "10302C" } }]
    : p.b != null ? runs(p.b, { ...base, bold: true }) : []);
  const para = (parts, base = {}, brk = true) => { const r = runs(parts, base); if (brk && r.length) r[r.length - 1].options.breakLine = true; return r; };
  const F = (f) => ({ f });
  const B = (b) => ({ b });
  const card = (s, x, y, w, h, fill = "F4F0E6") => s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { color: "E4DED0", width: 0.75 } });
  const circle = (s, x, y, d, n, fill = HEX.accent1) => {
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill } });
    s.addText(String(n), { x, y, w: d, h: d, align: "center", valign: "middle", fontFace: "Cambria", fontSize: Math.round(d * 30), color: "FFFFFF", margin: 0, isTextBox: true });
  };
  const head = (s, eyebrow, title) => { s.addText(eyebrow, { placeholder: "eyebrow" }); s.addText(runs(title), { placeholder: "title" }); };
  const footerOrg = (s) => s.addText(runs(["  ×  ", F("Organisation")], { fontSize: 11, color: "55625F" }), { x: M + 1.15, y: 6.88, w: 4, h: 0.3, margin: 0, isTextBox: true });
  const icons = {};
  for (const [k, I, col] of [["user", fa.FaUserFriends, "FFFFFF"], ["check", fa.FaCheck, HEX.accent1], ["times", fa.FaTimes, HEX.accent3], ["comments", fa.FaComments, "FFFFFF"], ["folder", fa.FaFolderOpen, "FFFFFF"], ["shield", fa.FaShieldAlt, "FFFFFF"], ["robot", fa.FaRobot, "FFFFFF"], ["eye", fa.FaEye, "FFFFFF"], ["phone", fa.FaHeadset, "FFFFFF"], ["flag", fa.FaFlagCheckered, "FFFFFF"], ["q", fa.FaQuestion, "FFFFFF"], ["bulb", fa.FaLightbulb, "FFFFFF"]]) icons[k] = await iconPng(I, col);
  const iconDot = (s, key, x, y, d = 0.62, fill = HEX.accent1) => { s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill } }); s.addImage({ data: icons[key], x: x + d * 0.25, y: y + d * 0.25, w: d * 0.5, h: d * 0.5 }); };

  // ---------------------------------------------------------------- How to use (delete before presenting)
  pres.addSection({ title: "How to use" });
  let s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "How to use" });
  head(s, "TEMPLATE · DELETE THIS SLIDE BEFORE PRESENTING", "How to use this call presentation");
  card(s, M, 1.95, 12.1, 4.55, "F6E8CC");
  s.addText([
    ...para([F("Yellow text in brackets"), " is for you to fill in or adjust. Replace it, then remove the highlight (Home › Text highlight colour › No colour)."], { paraSpaceAfter: 12 }),
    ...para(["The speaker notes under each slide explain what goes there and why. Open them with View › Notes. They are only for you."], { paraSpaceAfter: 12 }),
    ...para([B("Slides 2–12: first call."), " Present them during the first call, 45–60 minutes. Keep it a conversation: one slide every few minutes, and stop for questions."], { paraSpaceAfter: 12 }),
    ...para([B("Slides 13–18: debrief call."), " Optional, for the call where you walk through the finished work. Delete them for the first call, and delete slides 2–12 for the debrief."], { paraSpaceAfter: 12 }),
    ...para(["Delete slides you don’t need, and this slide. Keep personal data about the people the organisation serves off every slide. Share the deck afterwards through the channel you agreed, never in chat."], {}, false),
  ], { x: M + 0.45, y: 2.2, w: 11.2, h: 4.1, fontSize: 16, color: "10302C", valign: "top", margin: 0, isTextBox: true });
  s.addNotes("This slide is only for you. Delete it before you share your screen.");

  // ---------------------------------------------------------------- First call
  pres.addSection({ title: "First call" });
  s = pres.addSlide({ masterName: "DARK_TITLE", sectionTitle: "First call" });
  s.addText("FIRST CALL", { placeholder: "eyebrow" });
  s.addText([{ text: "Handova × ", options: {} }, ...runs([F("Organisation")], { italic: true })], { placeholder: "title" });
  s.addText([...para([F("Need title")]), ...para([F("Day, date"), " · ", F("time, their time zone"), " (", F("time, your time zone"), ")"], { fontSize: 15 }, false)], { placeholder: "body" });
  s.addNotes("Fill in the organisation, the need title as written on Handova, and the call time in both time zones (copy them from the Handova call card). Open with thanks: they chose you and signed the agreement.");

  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "First call" });
  head(s, "TODAY", "What we’ll cover in the next hour");
  const agenda = [["Introductions", "Who we are", "0:00"], ["Your work and this need", "What it is for, and the context", "0:05"], ["What you’ll get", "Deliverables and what is not included", "0:30"], ["Plan and timeline", "Dates and how the hours split", "0:38"], ["How we work together", "Contact, reviews, channels, safeguarding", "0:43"], ["Next steps", "Who does what, by when", "0:55"]];
  agenda.forEach(([t, d, tm], i) => {
    const x = M + (i % 3) * 4.1, y = 2.0 + Math.floor(i / 3) * 2.3;
    card(s, x, y, 3.85, 2.0);
    circle(s, x + 0.3, y + 0.3, 0.55, i + 1);
    s.addText(runs([F(tm)], { fontSize: 13, color: "55625F" }), { x: x + 2.6, y: y + 0.38, w: 1.05, h: 0.4, align: "right", margin: 0, isTextBox: true });
    s.addText(t, { x: x + 0.3, y: y + 1.0, w: 3.3, h: 0.45, fontSize: 17, bold: true, color: "123E3A", margin: 0, isTextBox: true });
    s.addText(d, { x: x + 0.3, y: y + 1.42, w: 3.3, h: 0.45, fontSize: 13, color: "55625F", margin: 0, isTextBox: true });
  });
  footerOrg(s);
  s.addNotes("Times are a guide for a 60-minute call. For 30–45 minutes, keep every item but shorten each one. If time runs short, protect 'Your work and this need' and 'Plan and timeline': the rest can be confirmed in writing in Handova Messages. Ask at the start whether anyone wants to record the call or use an AI notetaker, and only do it if everyone agrees.");

  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "First call" });
  head(s, "INTRODUCTIONS", "Who’s on this call");
  [[["Organisation"], ["Name, role"], ["Name, role"], ["Name, role"]], [["Your name"], ["Your role today, e.g. fundraising consultant"], ["Years of experience in this field"], ["Why you chose this need"]]].forEach((col, i) => {
    const x = M + i * 6.15;
    card(s, x, 1.95, 5.95, 4.55, i ? "DCEBE6" : "F4F0E6");
    iconDot(s, "user", x + 0.35, 2.25, 0.7, i ? HEX.accent1 : HEX.dk2);
    s.addText(i ? runs([F(col[0][0]), " · Handova professional"], { fontSize: 20, bold: true, color: "123E3A" }) : runs([F(col[0][0]), " team"], { fontSize: 20, bold: true, color: "123E3A" }), { x: x + 1.25, y: 2.3, w: 4.4, h: 0.6, margin: 0, isTextBox: true });
    s.addText(col.slice(1).flatMap((c, j) => para([F(c[0])], { bullet: true, paraSpaceAfter: 10 }, j < 2)), { x: x + 0.4, y: 3.25, w: 5.2, h: 3.0, fontSize: 16, color: "10302C", valign: "top", margin: 0, isTextBox: true });
  });
  footerOrg(s);
  s.addNotes("Keep it short: one or two lines each. Ask everyone on their side to say their role in this work, and note who will be the contact person. Say briefly why you chose their need: it builds trust quickly.");

  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "First call" });
  head(s, "WHAT WE UNDERSTOOD", ["The need: ", F("short version of the need title")]);
  card(s, M, 1.95, 5.6, 4.55, "123E3A");
  s.addText([...para("WHAT IT IS FOR", { fontSize: 12, bold: true, color: "E8A27C", charSpacing: 3 }), ...para([F("The goal in one or two sentences, in their words")], { fontSize: 20, color: "FFFFFF", paraSpaceAfter: 24 }),
    ...para("SUCCESS LOOKS LIKE", { fontSize: 12, bold: true, color: "E8A27C", charSpacing: 3 }), ...para([F("Copy “success looks like” from the need")], { fontSize: 16, color: "DCEBE6" }, false)], { x: M + 0.4, y: 2.25, w: 4.8, h: 4.0, valign: "top", margin: 0, isTextBox: true });
  ["Deliverable 1", "Deliverable 2", "Deliverable 3"].forEach((d, i) => {
    const y = 1.95 + i * 1.18;
    card(s, M + 5.85, y, 6.25, 1.0);
    circle(s, M + 6.1, y + 0.23, 0.55, i + 1, HEX.accent3);
    s.addText(runs([F(d)], { fontSize: 16, color: "10302C" }), { x: M + 6.85, y: y + 0.15, w: 5.1, h: 0.7, valign: "middle", margin: 0, isTextBox: true });
  });
  card(s, M + 5.85, 5.5, 6.25, 1.0, "DCEBE6");
  s.addText(runs([B([F("12"), " hours"]), " · ", F("Remote"), " · ", F("Language"), " · real deadline: ", F("date and time zone")], { fontSize: 15, color: "123E3A" }), { x: M + 6.1, y: 5.62, w: 5.8, h: 0.75, valign: "middle", margin: 0, isTextBox: true });
  footerOrg(s);
  s.addNotes("Read this back to them and ask: did we get it right? Correct it on the spot. Take the goal and deliverables from the need and the agreement on Handova. The date on the need page is the apply-by date, not the deadline: confirm the real deadline here.");

  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "First call" });
  head(s, "QUESTIONS FOR YOU", "What we need to understand before starting");
  ["The real deadline, with time and time zone", "The criteria or standards the result must meet", "What exists already, and what you are least sure about", "Who will use the result, and how", "Your own question", "Your own question"].forEach((q, i) => {
    const x = M + (i % 2) * 6.15, y = 1.95 + Math.floor(i / 2) * 1.55;
    card(s, x, y, 5.95, 1.35);
    iconDot(s, "q", x + 0.3, y + 0.35, 0.62, i < 4 ? HEX.accent1 : HEX.accent2);
    s.addText(runs([F(q)], { fontSize: 16, color: "10302C" }), { x: x + 1.15, y: y + 0.2, w: 4.6, h: 0.95, valign: "middle", margin: 0, isTextBox: true });
  });
  footerOrg(s);
  s.addNotes("Put your four to six most important questions here, adapted to the type of work: for a proposal review, the funder and the call; for a website, the current site and hosting; for a plan, the decisions it must support. The meeting prep template has a full list. Ask, listen, and write the answers in your meeting prep.");

  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "First call" });
  head(s, "WHAT YOU’LL GET", "Included, and not included");
  [["Included", "check", HEX.accent1, "DCEBE6", ["Deliverable 1, and in what form", "Deliverable 2", "Deliverable 3", "One revision round, if hours allow"]],
   ["Not included", "times", HEX.accent3, "F8E4DA", ["Doing your part of the work for you", "Contacting funders, partners or authorities on your behalf", "Any guarantee of a result", "Anything with personal data about the people you serve"]]].forEach(([t, ic, col, bg, items], i) => {
    const x = M + i * 6.15;
    card(s, x, 1.95, 5.95, 4.55, bg);
    s.addText(t, { x: x + 0.4, y: 2.2, w: 5, h: 0.55, fontSize: 22, bold: true, color: col, margin: 0, isTextBox: true });
    items.forEach((it, j) => {
      s.addImage({ data: icons[ic], x: x + 0.45, y: 3.02 + j * 0.85, w: 0.3, h: 0.3 });
      s.addText(i === 0 || j === 3 ? runs([F(it)]) : runs(it), { x: x + 0.95, y: 2.9 + j * 0.85, w: 4.75, h: 0.6, fontSize: 15, color: "10302C", valign: "middle", margin: 0, isTextBox: true });
    });
  });
  footerOrg(s);
  s.addNotes("Say the 'not included' column plainly and kindly. It prevents most misunderstandings later. Under the contribution agreement, professionals advise and deliver what was agreed; they don't act on the organisation's behalf. Adapt the last item if personal data is genuinely not involved.");

  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "First call" });
  head(s, "PLAN AND TIMELINE", "From today to handover");
  const steps = [["Today", "First call"], ["Day, date", "You send the material"], ["Day, date", "I share the first draft"], ["Day, date", "Your feedback; debrief call"], ["Day, date", "Handover, and you confirm on Handova"]];
  s.addShape(pres.shapes.LINE, { x: M + 1.0, y: 3.05, w: 10.1, h: 0, line: { color: HEX.accent5, width: 4 } });
  steps.forEach(([d, t], i) => {
    const x = M + i * 2.5;
    circle(s, x + 0.72, 2.65, 0.8, i + 1, i === steps.length - 1 ? HEX.accent3 : HEX.accent1);
    s.addText(i ? runs([F(d)], { fontSize: 15, bold: true, color: "123E3A" }) : runs(d, { fontSize: 15, bold: true, color: "123E3A" }), { x, y: 3.7, w: 2.25, h: 0.5, align: "center", margin: 0, isTextBox: true });
    s.addText(i === 2 ? runs(["I share ", F("the first draft")]) : runs(t), { x, y: 4.2, w: 2.25, h: 1.0, align: "center", valign: "top", fontSize: 14, color: "55625F", margin: 0, isTextBox: true });
  });
  card(s, M, 5.55, 12.1, 0.95, "F4F0E6");
  s.addText(runs([B("Check-ins: "), F("e.g. a short update in Handova Messages every Friday"), ". Every call is planned with “Plan a call” in Handova, so it is in both calendars."], { fontSize: 14, color: "10302C" }), { x: M + 0.35, y: 5.62, w: 11.4, h: 0.8, valign: "middle", margin: 0, isTextBox: true });
  footerOrg(s);
  s.addNotes("Propose a clear plan and agree the dates together. If their deadline is earlier, work back from it. Change the steps to fit the work. Leave a buffer before their real deadline.");

  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "First call" });
  head(s, "THE HOURS", ["How the ", F("12"), " hours are used"]);
  card(s, M, 1.95, 4.0, 4.55, "123E3A");
  s.addText(runs([F("12")], { fontSize: 72, fontFace: "Cambria", color: "FFFFFF" }), { x: M + 0.4, y: 2.4, w: 3.2, h: 1.4, margin: 0, isTextBox: true });
  s.addText("hours agreed on Handova", { x: M + 0.4, y: 3.85, w: 3.2, h: 0.5, fontSize: 16, color: "DCEBE6", margin: 0, isTextBox: true });
  s.addText("I log them as I go, and you approve them on Handova.", { x: M + 0.4, y: 4.9, w: 3.2, h: 1.2, fontSize: 14, color: "E8A27C", margin: 0, isTextBox: true });
  [["First call and preparation", "1.5"], ["Reading your material", "2"], ["The main work", "6"], ["Debrief call", "0.5"], ["Second look or buffer", "2"]].forEach(([t, h], i) => {
    const y = 1.95 + i * 0.93;
    card(s, M + 4.25, y, 7.85, 0.78, i % 2 ? "FFFFFF" : "F4F0E6");
    s.addText(i === 2 ? runs([F(t)]) : runs(t), { x: M + 4.55, y: y + 0.1, w: 5.6, h: 0.58, fontSize: 16, color: "10302C", valign: "middle", margin: 0, isTextBox: true });
    s.addText(runs([F(h), " h"], { bold: true }), { x: M + 10.3, y: y + 0.1, w: 1.55, h: 0.58, fontSize: 16, color: "123E3A", align: "right", valign: "middle", margin: 0, isTextBox: true });
  });
  footerOrg(s);
  s.addNotes("The parts must add up to the hours on the need. If the work clearly needs more, say so now: extra hours are agreed on Handova before you do them.");

  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "First call" });
  head(s, "HOW WE WORK TOGETHER", "So nothing gets lost");
  [["phone", "Contact person", ["Name"], " answers questions and approves the work"], ["eye", "Reviews", ["How and when you review drafts"], ""], ["comments", "Keeping in touch", ["Channel for quick questions"], ". Decisions are written in Handova Messages"],
   ["folder", "Files and information", ["Secure channel for files"], ". No personal data about the people you serve. I delete my copies at handover"], ["robot", "AI tools", ["Agreed or not used"], ". Only on text without personal data, and I check everything"], ["shield", "Safeguarding", ["Focal point"], " for any concern, and Handova within 24 hours"]].forEach(([ic, t, f, rest], i) => {
    const x = M + (i % 3) * 4.1, y = 1.95 + Math.floor(i / 3) * 2.3;
    card(s, x, y, 3.85, 2.1);
    iconDot(s, ic, x + 0.3, y + 0.3, 0.6, i === 5 ? HEX.accent3 : HEX.accent1);
    s.addText(t, { x: x + 1.05, y: y + 0.35, w: 2.6, h: 0.5, fontSize: 17, bold: true, color: "123E3A", margin: 0, isTextBox: true });
    s.addText(runs([F(f[0]), rest]), { x: x + 0.3, y: y + 1.05, w: 3.3, h: 0.95, fontSize: 13, color: "10302C", valign: "top", margin: 0, isTextBox: true });
  });
  footerOrg(s);
  s.addNotes("These are points 3, 4, 6, 7 and 8 of 'Record what we agreed' on Handova. Agree each one, fill it in here or in your meeting prep, and paste them into Handova the same day.");

  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "First call" });
  head(s, "NEXT STEPS", "Who does what, by when");
  const rows = [["Action", "Who", "When"], ["Send the meeting notes and questionnaire", "Your name", "Date"], ["Record what we agreed on Handova", "Your name", "Today"], ["Send the material through the agreed channel", "Organisation", "Date"], ["Action", "Name", "Date"]];
  s.addTable(rows.map((r, i) => r.map((c, j) => ({ text: i === 0 ? c : (j === 0 && i < 4 ? c : `[${c}]`), options: i === 0 ? { bold: true, color: "123E3A", fill: { color: "DCEBE6" } } : (j === 0 && i < 4 ? {} : { highlight: "FFFF00" }) }))),
    { x: M, y: 1.95, w: 12.1, colW: [7.1, 2.6, 2.4], fontSize: 16, color: "10302C", border: { type: "solid", pt: 0.75, color: "E4DED0" }, rowH: 0.62, valign: "middle", margin: [0, 0.15, 0, 0.15] });
  card(s, M, 5.4, 12.1, 1.1, "123E3A");
  s.addText(runs([B("Next call: "), F("day, date, time in both time zones"), " · planned with “Plan a call” in Handova"], { fontSize: 16, color: "FFFFFF" }), { x: M + 0.4, y: 5.5, w: 11.3, h: 0.9, valign: "middle", margin: 0, isTextBox: true });
  footerOrg(s);
  s.addNotes("Agree every action with a name and a date before you hang up. Then send the meeting notes (template 4) within one working day.");

  s = pres.addSlide({ masterName: "DARK_TITLE", sectionTitle: "First call" });
  s.addText("THANK YOU", { placeholder: "eyebrow" });
  s.addText("Let’s make this useful for years, not weeks", { placeholder: "title" });
  s.addText(runs([F("Your name"), " · Handova professional · questions any time in Handova Messages"]), { placeholder: "body" });
  s.addNotes("Close warmly. Remind them how to reach you: Handova Messages, or the channel you agreed.");

  // ---------------------------------------------------------------- Debrief call (optional)
  pres.addSection({ title: "Debrief call (optional)" });
  s = pres.addSlide({ masterName: "DARK_TITLE", sectionTitle: "Debrief call (optional)" });
  s.addText("DEBRIEF CALL", { placeholder: "eyebrow" });
  s.addText([{ text: "Handova × ", options: {} }, ...runs([F("Organisation")], { italic: true })], { placeholder: "title" });
  s.addText([...para(["What we made together: ", F("Need title")]), ...para([F("Day, date"), " · ", F("time, their time zone"), " (", F("time, your time zone"), ")"], { fontSize: 15 }, false)], { placeholder: "body" });
  s.addNotes("Use slides 13 to 18 for the call where you walk through the finished work, usually 30 minutes. Delete them for the first call.");

  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Debrief call (optional)" });
  head(s, "WHAT YOU ASKED · WHAT WE DID", "From the goal to the result");
  card(s, M, 1.95, 5.95, 4.55, "F4F0E6");
  card(s, M + 6.15, 1.95, 5.95, 4.55, "DCEBE6");
  s.addText([...para("YOU ASKED FOR", { fontSize: 12, bold: true, color: "B85C38", charSpacing: 3 }), ...para([F("The goal as agreed on the first call")], { fontSize: 18, color: "10302C" }, false)], { x: M + 0.4, y: 2.25, w: 5.2, h: 4.0, valign: "top", margin: 0, isTextBox: true });
  s.addText([...para("WHAT WE DID", { fontSize: 12, bold: true, color: "0F6F63", charSpacing: 3 }), ...["Deliverable 1, and where it is", "Deliverable 2, and where it is", "Deliverable 3, and where it is"].flatMap((d, j) => para([F(d)], { bullet: true, paraSpaceAfter: 10 }, j < 2))], { x: M + 6.55, y: 2.25, w: 5.2, h: 4.0, fontSize: 16, color: "10302C", valign: "top", margin: 0, isTextBox: true });
  footerOrg(s);
  s.addNotes("Start from what was agreed, so the result is measured against it. Say where each file is: the shared folder, an email, a link. Never only in chat.");

  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Debrief call (optional)" });
  head(s, "WHAT WE FOUND", "The three things that matter most");
  ["Finding or recommendation 1", "Finding or recommendation 2", "Finding or recommendation 3"].forEach((t, i) => {
    const x = M + i * 4.1;
    card(s, x, 1.95, 3.85, 4.55, i === 0 ? "123E3A" : "F4F0E6");
    iconDot(s, "bulb", x + 0.35, 2.3, 0.7, i === 0 ? HEX.accent3 : HEX.accent1);
    s.addText(runs([F(t)], { fontSize: 18, bold: true, color: i === 0 ? "FFFFFF" : "123E3A" }), { x: x + 0.35, y: 3.2, w: 3.15, h: 1.2, valign: "top", margin: 0, isTextBox: true });
    s.addText(runs([F("Why it matters, in one or two lines")], { fontSize: 14, color: i === 0 ? "DCEBE6" : "55625F" }), { x: x + 0.35, y: 4.5, w: 3.15, h: 1.7, valign: "top", margin: 0, isTextBox: true });
  });
  footerOrg(s);
  s.addNotes("Three is enough for a call; the full list is in your review or handover document. Put the most important one first: it is highlighted on the dark card.");

  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Debrief call (optional)" });
  head(s, "HOW TO KEEP USING IT", "After today, without me");
  ["Step", "Step", "Step", "Step"].forEach((t, i) => {
    const y = 1.95 + i * 1.15;
    circle(s, M, y + 0.15, 0.7, i + 1);
    card(s, M + 0.95, y, 11.15, 0.98);
    s.addText(runs([F(`${t} ${i + 1}: what to do, and who does it`)], { fontSize: 16, color: "10302C" }), { x: M + 1.25, y: y + 0.1, w: 10.6, h: 0.78, valign: "middle", margin: 0, isTextBox: true });
  });
  footerOrg(s);
  s.addNotes("Write for the person in their team who wasn't on the calls. These are the same steps as in the handover note (template 8).");

  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Debrief call (optional)" });
  head(s, "LAST STEPS", "Closing the contribution");
  [["flag", "Your next steps", ["What the organisation does next, by when"]], ["folder", "Information and access", ["I deleted my copies on date. Shared access can now be removed"]], ["check", "Confirm on Handova", ["Open the agreement and select “Mark complete and endorse”. It takes two minutes and helps other organisations find professionals"]]].forEach(([ic, t, f], i) => {
    const x = M + i * 4.1;
    card(s, x, 1.95, 3.85, 4.55, i === 2 ? "DCEBE6" : "F4F0E6");
    if (ic === "check") { s.addShape(pres.shapes.OVAL, { x: x + 0.35, y: 2.3, w: 0.7, h: 0.7, fill: { color: "FFFFFF" }, line: { color: HEX.accent1, width: 1.5 } }); s.addImage({ data: icons.check, x: x + 0.52, y: 2.47, w: 0.36, h: 0.36 }); }
    else iconDot(s, ic, x + 0.35, 2.3, 0.7, HEX.accent1);
    s.addText(t, { x: x + 0.35, y: 3.25, w: 3.15, h: 0.5, fontSize: 18, bold: true, color: "123E3A", margin: 0, isTextBox: true });
    s.addText(i === 2 ? runs(f[0]) : runs([F(f[0])]), { x: x + 0.35, y: 3.85, w: 3.15, h: 2.4, fontSize: 14, color: "10302C", valign: "top", margin: 0, isTextBox: true });
  });
  footerOrg(s);
  s.addNotes("The endorsement appears on your impact CV only if you choose to show it. Ask kindly, and thank them for their time.");

  s = pres.addSlide({ masterName: "DARK_TITLE", sectionTitle: "Debrief call (optional)" });
  s.addText("THANK YOU", { placeholder: "eyebrow" });
  s.addText(runs(["It was a pleasure working with ", F("Organisation")]), { placeholder: "title" });
  s.addText(runs([F("Your name"), " · Handova professional"]), { placeholder: "body" });
  s.addNotes("Close warmly, and say what you enjoyed about the work.");

  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, "handova-template-3-call-presentation.pptx");
  await pres.writeFile({ fileName: file });
  if (SKILL) { const { applyTheme } = require(path.join(SKILL, "scripts/apply_theme.js")); await applyTheme(file, THEME); }
  console.log("written", file);
})();
