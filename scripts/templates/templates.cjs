// Makes the Word templates in assets/templates (21 Dec 2026). Needs the npm package docx (v9).
// Run from the repo root: node scripts/templates/templates.cjs assets/templates
// The seven Handova templates for professionals. Run: node templates.js <outdir>
const { makeDoc } = require("./lib.cjs");
const OUT = process.argv[2] || "out";
require("fs").mkdirSync(OUT, { recursive: true });
const F = (fill) => ({ fill });
const N = (note, ...parts) => ({ note, parts });
const B = (b) => ({ b });
const I = (i) => ({ i });

const EIGHT = [
  ["1. Goal", "What the work is for, and what the organisation will have at the end"],
  ["2. Timing", "Key dates: when material arrives, when work comes back, the handover date"],
  ["3. Contact person", "One named person on their side who answers questions and approves"],
  ["4. Reviews", "How and when they review your work, and who gives the final approval"],
  ["5. Out of scope", "What you will not do, said plainly and kindly"],
  ["6. Keeping in touch", "Which channel for what. Decisions are always written in Handova Messages"],
  ["7. Information and access", "How files are shared, no personal data, when you delete copies, use of AI tools"],
  ["8. Safeguarding", "Who either side contacts if there is a concern, and Handova within 24 hours"],
];

// ---------------------------------------------------------------- 1. Meeting prep (for you)
function meetingPrep() {
  const x = makeDoc({ title: "Handova template: meeting prep", description: "Prepare your first call with an organisation", header: "Template · Meeting prep (for you, not to share)" });
  const { P, H1, H2, bullet, num, check, table, band, howTo, box } = x;
  const kids = [
    ...band({ eyebrow: "Meeting prep · for you", title: "Handova × ", accent: [F("Organisation")], subtitle: [F("Need title")], metaRows: [["Call", [F("Day, date"), ", ", F("start–end"), " ", F("their time zone"), " (", F("your time"), " your time)"]], ["Prepared by", [F("Your name")]]] }),
    ...howTo([["This document is just for you. Fill it in before the call, keep it open during the call, and use the last pages to write down what you agree."]]),

    H1("The need at a glance"),
    P(["This is your first call as the professional on ", F("Organisation"), "’s need ", F("need title"), ". It runs on ", F("day, date"), ", ", F("time"), " ", F("their time zone"), ", which is ", F("time"), " for you. ",
      N("Check both times on the call card in Handova: it shows the time for each of you. A wrong time zone is the most common reason a first call is missed.", "Both sides signed the contribution agreement"), " on ", F("dates"), "."]),
    ...table(["Item", "Detail"], [
      ["Organisation", [F("Name, town, country"), ". ", F("Type of organisation, year founded, team size")]],
      ["Their work", [N("Take this from their organisation page on Handova and their website. Two or three lines are enough.", F("What they do, for whom, where"))]],
      ["Signed for them", [F("Name"), " (", F("date"), "). You signed on ", F("date")]],
      ["Safeguarding focal point", [N("You find this on the agreement page. If it is missing, add it to your questions.", F("Name and how to reach them"))]],
      ["The need", [F("Need title"), ": ", F("one-line summary of what they asked for")]],
      ["Success looks like", [F("Copy “success looks like” from the need")]],
      ["Deliverables", [F("1. … 2. … 3. …")]],
      ["Hours", [F("Number"), " hours, ", F("remote or on site"), ", ", F("language")]],
      ["Date on the need", [N("On the need page this is the “Apply by” date, not the date the work must be finished. Always confirm the real deadline on the call.", F("Date")), ". Confirm the real deadline"]],
      ["Data", [F("Personal data: yes or no. Contact with the people they serve: yes or no"), ". Files go through a secure channel they choose, never Handova Messages or chat apps"]],
    ], [28, 72], { firstBold: true }),
    P([B("Things to settle early: "), N("Write the one or two things that, if wrong, would change the whole plan. For example the real deadline, missing material, or a request to use WhatsApp.", F("the one or two most important open points"))]),

    H1("Agenda (60 min)"),
    P(["The agenda covers all eight points Handova asks you to agree, in an order that gets the most important facts first. Times are in ", F("their time zone"), "."], { keep: true }),
    ...table(["Time", "Item", "What you leave with", "Handova point"], [
      [[F("0:00")], "Welcome and introductions. Ask if anyone wants to record or use an AI notetaker (only if everyone agrees)", "Names and roles of everyone on the call", "—"],
      [[F("0:05")], ["The organisation and the work: what it is for, for whom, where"], "One-line summary", "1. Goal"],
      [[F("0:15")], [N("Change this row to fit the work. For a proposal review: the funder and the call. For a website: the current site and hosting. For a plan: the strategy and the decisions it supports.", F("The context: the funder, the current system, the plan…"))], [F("The facts you need, e.g. real deadline")], "1. Goal, 2. Timing"],
      [[F("0:30")], "What the finished work looks like, and what it doesn’t cover", "Agreed deliverables and exclusions", "1. Goal, 5. Out of scope"],
      [[F("0:38")], "Timeline and check-ins", "Dates material reaches you, work goes back, handover", "2. Timing"],
      [[F("0:43")], "Who does what: contact person, who approves", "Named contact person and final approver", "3. Contact, 4. Reviews"],
      [[F("0:48")], "How we work: channels, file sharing, AI tools, when access ends", "Agreed channel for files and for quick questions", "6. Keeping in touch, 7. Information"],
      [[F("0:53")], "Safeguarding: how either side raises a concern", ["Agreed route via ", F("focal point")], "8. Safeguarding"],
      [[F("0:56")], "Recap and next steps; who clicks “Record what we agreed”", "Agreed actions with dates", "All"],
    ], [10, 36, 32, 22]),
    P([N("A 60-minute first call is a guide. If the need is small, 30–45 minutes is enough: keep every row, just shorter.", "If time runs short, protect the context and timeline items."), " The rest can be confirmed in writing in Handova Messages."]),

    H1("Questions to ask"),
    P(["Must-ask questions are marked (must). Tick each one off as you get the answer."]),
    H2("The organisation and the work"),
    check(["What is this work for, in one or two sentences? (must)"]),
    check(["Who will use what you deliver, and how?"]),
    check(["Who prepared what exists so far, and which parts are they least confident about? (must)"]),
    check(["Are partners or other people involved that I should know about?"]),
    H2([N("Replace these questions with the ones that matter for this type of work. Keep the ones marked (must) in some form: deadline, criteria and format come up in almost every need.", "The context"), " (adapt to the work)"]),
    check(["What is the real deadline, with the time and time zone? (must)"]),
    check(["What criteria, rules or standards does the result have to meet? (must)"]),
    check(["Is there a required format, template or length?"]),
    check(["Is the material complete, or are parts still missing?"]),
    check(["Have you done this before? What happened?"]),
    check([F("Your own question")]),
    H2("The work"),
    check(["How do you want my work: comments in the document, a separate note, a new file? (must)"]),
    check(["Is there time for a second look at a revised version?"]),
    H2("Who does what"),
    check(["Who is my contact person for questions, and how fast can they reply? (must)"]),
    check(["Who approves the final version?"]),
    H2("How we work"),
    check(["Which secure channel do you want for files (for example a shared folder or an email to an organisational address)?"]),
    check(["Does the material include personal details about the people you serve? If yes, can they be removed before you send it?"]),
    check(["Are you OK with me using AI tools on parts of the work? If yes, only on text with no personal data, and I check everything."]),
    check(["When should I delete my copies? (Suggest: at handover.)"]),
    H2("Safeguarding"),
    check(["If either of us has a concern, who do we contact, and how?"]),

    H1("What to propose"),
    P(["Propose a clear plan. Adjust the dates if their deadline is earlier."]),
    H2("Proposed timeline"),
    num([F("Day, date"), ": first call. They send the material the same day, through the agreed channel."], "nums"),
    num([F("Days"), ": you work on it."], "nums"),
    num([F("Day, date"), ": you send ", F("the deliverable"), "."], "nums"),
    num([F("Day, date"), ": a short debrief call, if useful."], "nums"),
    num([F("Day, date"), ": handover. They confirm delivery and write the endorsement on Handova."], "nums"),
    H2([N("The hours must add up to the hours on the need. Keep a small buffer: questions and a second look always take time.", "How the "), F("number"), " hours split"]),
    ...table(["Part", "Hours"], [["First call and preparation", [F("1.5")]], ["Reading the material", [F("…")]], [F("The main work"), [F("…")]], ["Debrief call", [F("0.5")]], ["Second look or buffer", [F("…")]]], [80, 20]),
    H2("Out of scope (say it plainly and kindly)"),
    bullet(["Doing their part of the work for them. You advise, review or build what was agreed, and they decide."]),
    bullet([N("The contribution agreement says professionals don’t act on the organisation’s behalf. If they ask, explain kindly and suggest what you can do instead.", "Contacting funders, partners or authorities on their behalf, or submitting anything for them.")]),
    bullet(["Any promise of a result (funding won, traffic reached, approval granted)."]),
    bullet(["Anything with personal data about the people they serve."]),
    bullet([F("Anything else specific to this need")]),
    ...box([x.P([B("Handova tips, if they are new to it")], { after: 60 }),
      x.bullet(["Messages keeps the written record. A short note there after each WhatsApp or email decision is enough."]),
      x.bullet(["Plan every call with “Plan a call” in Handova: it shows the time for both of you, keeps the video link and sends reminders."]),
      x.bullet(["After this call, one of you selects “Record what we agreed”. Offer to do it yourself, the same day."]),
      x.bullet(["You log your hours, and they approve them. At the end they confirm delivery and write the endorsement."])], "EAF3EF", "0F6F63"),

    H1("What we agreed"),
    P(["Fill in the right-hand column during the call, then paste it into ", N("On the agreement page, the button is “Record what we agreed”. Paste the agreed column point by point. Both sides then see the same record.", "“Record what we agreed”"), " on Handova. The middle column is your suggestion, to confirm or change."], { keep: true }),
    ...table(["Point", "Suggested", "Agreed"], EIGHT.map(([k, v]) => [k, [F(v)], ""]), [22, 48, 30], { firstBold: true }),
    H2("Straight after the call"),
    check(["Click “Record what we agreed” in Handova and paste the table above"]),
    check(["Send a short thank-you message in Handova Messages with the dates"]),
    check(["Log the hours for the call and preparation"]),
    check(["Check the material has arrived through the agreed channel"]),
    check(["Send the meeting notes (Handova template 4) within a day"]),
    H1("Notes during the call"),
    bullet(["Context:"]), bullet(["Real deadline:"]), bullet(["Summary of the work:"]), bullet(["Their main worries:"]), bullet(["Anything else:"]),
  ];
  return x.build(kids, `${OUT}/handova-template-1-meeting-prep.docx`);
}

// ---------------------------------------------------------------- 2. Questionnaire (to the organisation)
function questionnaire() {
  const x = makeDoc({ title: "Handova template: questionnaire and documents", description: "Questions and document list to send to the organisation after the first call", header: "Template · Questionnaire and documents (to send)" });
  const { P, H1, H2, bullet, table, band, howTo, box } = x;
  const q = (rows, start) => table(["#", "Question", "Your answer"], rows.map(([qq, a], i) => [{ b: String(start + i) }, qq, a || [{ i: "[Please add]" }]]), [7, 46, 47], { answerCol: 2 });
  const kids = [
    ...howTo([
      ["Send this after the first call, so the organisation can give you what you need in one go. Shorten it: only ask what you really need for this work."],
      [{ b: "Two kinds of marking. " }, "Yellow is for you and disappears before sending. The green answer column and ", { i: "[Please add]" }, " stay: they show the organisation what you already know and what is missing."],
    ]),
    ...band({ eyebrow: "Questionnaire and documents", title: [F("Organisation"), ": "], accent: [F("short topic, e.g. your funding picture")], subtitle: [F("Need title"), " · Handova"], metaRows: [["For", [F("Name, team")]], ["From", [F("Your name")]], ["Please return by", [N("Give them at least two or three working days, and say how to return it (the agreed channel). Copy anyone they asked you to copy.", F("Day, date")), ", ", F("by email or the agreed channel")]]] }),
    P(["Thank you for our call ", F("today / on date"), ". Your answers will shape the work, so the more complete they are, the better the result will be. It should take about ", N("Be honest about the time. Small teams are busy: if it would take more than an hour, cut questions.", F("30–60 minutes")), ". If you can’t answer something, leave it blank and we’ll talk about it."]),
    H2([N("Keep this short section as it is: it tells the organisation how to answer. It is meant for them, so it stays in.", "How to fill this in")]),
    bullet([B("Shaded answers"), " are what we already know from our call and your messages. Please check them and add anything relevant. A comment in the margin says what is missing."]),
    bullet([{ i: "[Please add]" }, " marks the questions we have no answer to yet."]),
    bullet(["Short answers are fine. If a document already answers a question, just name the document."]),
    bullet(["Please don’t include personal information about the people you serve."]),

    H1("1. About your organisation"),
    ...q([
      ["What does your organisation do, for whom, and where?", [N("Pre-fill answers you already have from the call or the organisation’s Handova page. It shows you listened and saves them time.", F("What you already know"))]],
      ["How is your organisation registered, and since when?"],
      ["How many people work or volunteer with you?"],
      ["What are your main programmes or areas of work?"],
    ], 1),
    H1("2. This work"),
    ...q([
      ["In your words, what should this work achieve?", [F("What they said on the call")]],
      ["Who will use the result, and how?"],
      ["What has been done on this so far, by whom?"],
      ["What worries you most about it?"],
      ["What would make you say, at the end, that this was worth it?"],
    ], 5),
    H1([N("Replace this whole section with the questions that are specific to this type of work. A few examples below. Delete the examples you don’t use.", F("3. Topic-specific questions"))]),
    H2("Examples"),
    bullet([B("Fundraising: "), "current and past funders, budget and funding gap, applications sent this year and their results, types of funding wanted."]),
    bullet([B("Proposal review: "), "funder, call link, real deadline, criteria, required annexes, page limits."]),
    bullet([B("Website or digital tool: "), "current site and hosting, who manages it, domain, content management system, logins kept by whom (never send passwords), branding guidelines."]),
    bullet([B("Strategy or plan: "), "the current plan, the decisions it must support, who approves it, previous evaluations."]),
    bullet([B("Monitoring and evaluation: "), "what you report and to whom, the indicators you use today, how you collect data."]),
    ...q([[F("Question")], [F("Question")], [F("Question")]], 10),
    H1([N("Knowing who will work with you, and how much time they have, helps you plan something they can really keep using after handover.", "4. Your team and tools")]),
    ...q([
      ["Who will work on this with me, and how much time can they give?"],
      ["Which tools do you already use for this (spreadsheets, software, templates)?"],
      ["Are there rules or limits I should know (for example policies, approvals, languages)?"],
    ], 13),
    H1([N("These match points 3, 6, 7 and 8 of “Record what we agreed”. Pre-fill what was agreed on the call, so they only confirm it.", "5. Working together")]),
    ...q([
      ["Who is the focal point for this work?", [F("Name and channel agreed on the call")]],
      ["How do we communicate, and how do we share files?", [F("Channel agreed on the call")]],
      ["If a safeguarding concern came up, who should I contact?"],
      ["Is there anything else I should know before starting?"],
    ], 16),
    H1("6. Documents to share"),
    P(["Please send these by ", F("day, date"), ", through ", F("the agreed channel"), ". Mark what you have sent, and leave the rest blank."], { keep: true }),
    ...table(["Document", "Sent", "Not available"], [
      [[N("List only documents you will really read. Every extra document costs them time to find.", F("Strategic plan (current version)"))], "", ""],
      [[F("Organisational profile or annual report")], "", ""],
      [[F("The main document this work is about")], "", ""],
      [[F("Guidelines, criteria or examples to follow")], "", ""],
      [[F("Branding guidelines, if the work is visual")], "", ""],
      ["Any other relevant document", "", ""],
    ], [70, 15, 15]),
    ...box([P(["Thank you. I’ll share the final timeline once your answers and documents arrive. ", F("Your name"), ", Handova"], { after: 0 })], "EAF3EF", "0F6F63"),
  ];
  return x.build(kids, `${OUT}/handova-template-5-questionnaire.docx`);
}

// ---------------------------------------------------------------- 3. Call agenda (to share)
function agenda() {
  const x = makeDoc({ title: "Handova template: call agenda", description: "A one-page agenda to send before any call", header: "Template · Call agenda (to send before a call)" });
  const { P, H1, H2, bullet, table, band, howTo } = x;
  const kids = [
    ...howTo([["Send this a day or two before any call: the first call, a check-in or the debrief. One page is enough. Plan the call itself with “Plan a call” in Handova, so the time and video link are in both calendars."]]),
    ...band({ eyebrow: [F("First call / Check-in / Debrief")], title: "Handova × ", accent: [F("Organisation")], subtitle: [F("Need title")], metaRows: [
      ["When", [N("Give the time in both time zones. The Handova call card shows both: copy them from there.", F("Day, date")), ", ", F("start–end"), " ", F("their time zone"), " · ", F("start–end"), " ", F("your time zone")]],
      ["Where", [F("Video call link, from the Handova call card")]],
      ["Who", [F("Names and roles, both sides")]],
    ] }),
    H1("Purpose"),
    P([N("One or two sentences. What should be different after this call? For a first call: agree the plan. For a check-in: review progress and unblock. For a debrief: walk through the work and next steps.", F("What this call is for, in one or two sentences"))]),
    H1("Agenda"),
    ...table(["Time", "Topic", "Lead"], [
      [[F("0:00")], "Welcome and introductions", [F("Name")]],
      [[F("0:05")], [F("Topic 1")], [F("Name")]],
      [[F("0:20")], [F("Topic 2")], [F("Name")]],
      [[F("0:35")], [F("Topic 3")], [F("Name")]],
      [[F("0:50")], "Next steps, owners and dates", [F("Name")]],
    ], [14, 66, 20]),
    H1("Please prepare"),
    bullet([N("Ask only for what you will use on the call. People attend better prepared when the list is short.", F("Document or answer to bring"))]),
    bullet([F("Question to think about beforehand")]),
    H1("After the call"),
    P(["I’ll send short notes with what we agreed within one working day, and record the key points in Handova Messages. Can’t make it? Please suggest another time from the call card in Handova. ", F("Your name"), ", Handova"]),
  ];
  return x.build(kids, `${OUT}/handova-template-2-call-agenda.docx`);
}

// ---------------------------------------------------------------- 4. First-call notes
function firstCallNotes() {
  const x = makeDoc({ title: "Handova template: first-call notes", description: "Notes and agreements to send after the first call", header: "Template · Meeting notes, first call (to send)" });
  const { P, H1, H2, bullet, num, table, band, howTo, box } = x;
  const kids = [
    ...howTo([["Send these within one working day of the first call. Keep them factual and short: they become the shared memory of what you agreed. Then paste the agreements into “Record what we agreed” on Handova."]]),
    ...band({ eyebrow: "Meeting notes · first call", title: "Handova × ", accent: [F("Organisation")], subtitle: [F("Need title")], metaRows: [
      ["Date", [F("Day, date, time and time zone"), " (", F("about 45 minutes, online"), ")"]],
      [{ fill: "Organisation" }, [F("Names of the people on the call")]],
      ["Handova", [F("Your name"), ", professional on this need"]],
      ["Apologies", [N("People who were invited but couldn’t join. Delete the line if nobody.", F("Name, role"))]],
    ] }),
    P(["Thank you, ", F("names"), ", for a clear and open conversation. These notes record what we discussed and agreed. Please reply if anything is missing or needs correcting."]),
    H1("Key points"),
    bullet([B([F("Topic"), ": "]), N("Three to five points. Lead each with a bold label so it can be scanned. Use their numbers and their words.", F("The most important fact or decision"))]),
    bullet([B([F("Topic"), ": "]), F("Point")]),
    bullet([B([F("Topic"), ": "]), F("Point")]),
    bullet([B("Next step: "), F("Who sends what, by when")]),
    H1([F("Organisation"), " team"]),
    ...table(["Name", "Role", "In this work"], [
      [[F("Name")], [F("Role")], [N("Say who is the focal point, who signed the agreement, and who just needs to be copied.", F("Focal point for this work"))]],
      [[F("Name")], [F("Role")], [F("Signed the contribution agreement. Copied on all emails")]],
      [[F("Name")], [F("Role")], [F("Supports …")]],
    ], [28, 36, 36], { firstBold: true }),
    H1([N("Rename this section to the context of the work, e.g. “LICO’s funding picture”, “The current website”, “How you monitor results today”. Use tables and short headings for anything with several items.", [F("Organisation"), "’s ", F("context")])]),
    P([F("Two or three sentences of background that matters for the work.")]),
    H2([F("Sub-heading, e.g. current situation")]),
    ...table([F("Item"), F("What it is"), F("Status")], [[[F("…")], [F("…")], [F("…")]], [[F("…")], [F("…")], [F("…")]]], [30, 46, 24], { firstBold: true }),
    H2([F("Sub-heading, e.g. plans and documents")]),
    bullet([F("Point")]), bullet([F("Point")]),
    H1(["What ", F("your name"), " will deliver"]),
    P(["Within the ", N("Use the hours on the need. If the work clearly needs more, say so here and agree extra hours on Handova before starting.", [F("number"), " hours"]), " agreed on Handova:"]),
    num([F("Deliverable 1")], "nums"), num([F("Deliverable 2")], "nums"), num([F("Deliverable 3")], "nums"),
    P([F("In what form it is handed over, e.g. a spreadsheet they can keep using")]),
    H2("Not included"),
    bullet([F("What you won’t do, e.g. writing full applications")]),
    bullet(["Acting on ", F("Organisation"), "’s behalf, for example contacting funders or partners. ", F("Organisation"), "’s team does this."]),
    bullet(["Any guarantee of a result."]),
    H1([N("If you are still waiting for documents or answers, call it tentative and say when you will confirm it.", "Tentative timeline")]),
    ...table(["Date", "What happens"], [
      [[F("Day, date")], ["First call (done). ", F("Your name"), " sends these notes ", F("and the questionnaire")]],
      [[F("Day, date")], [F("Organisation"), " returns ", F("answers and documents")]],
      [[F("Day, date")], [F("Your name"), " shares ", F("first deliverable")]],
      [[F("Day, date")], [F("Debrief or check-in")]],
      [[F("Day, date")], ["Handover. ", F("Organisation"), " confirms delivery and endorses the work on Handova"]],
    ], [24, 76], { firstBold: true }),
    H1("How we work together"),
    ...table(null, [
      ["Focal point", [F("Name"), ". ", F("Back-up person, if any")]],
      ["Channel", [F("Email / shared folder"), " for documents. Key decisions are also noted in Handova Messages"]],
      ["Information", ["No personal data about the people ", F("Organisation"), " serves. ", F("Your name"), " deletes copies of documents at handover"]],
      ["AI tools", [N("Write what was agreed. If nobody asked, delete this row.", F("Agreed / not used"))]],
      ["Safeguarding", ["Any concern can be raised with ", F("focal point"), " and through Handova"]],
    ], [24, 76], { firstBold: true }),
    H1("Actions"),
    ...table(["Action", "Who", "When"], [
      ["Send meeting notes", [F("Your name")], [F("Date")]],
      ["Record what we agreed on Handova", [F("Your name")], [F("Date")]],
      [[F("Action")], [F("Name")], [F("Date")]],
      [[F("Action")], [F("Name")], [F("Date")]],
    ], [56, 20, 24]),
    ...box([P(["Questions about these notes? Reply to the message they came with. ", F("Your name"), ", Handova"], { after: 0 })]),
  ];
  return x.build(kids, `${OUT}/handova-template-4-first-call-notes.docx`);
}

// ---------------------------------------------------------------- 5. Check-in notes
function checkIn() {
  const x = makeDoc({ title: "Handova template: check-in notes", description: "Short notes after a check-in call", header: "Template · Check-in notes (to send)" });
  const { P, H1, bullet, table, band, howTo } = x;
  const kids = [
    ...howTo([["Use this after any call between the first call and the handover. Half a page is often enough. Send it the same day."]]),
    ...band({ eyebrow: "Check-in notes", title: "Handova × ", accent: [F("Organisation")], subtitle: [F("Need title")], metaRows: [["Date", [F("Day, date, time")]], ["On the call", [F("Names, both sides")]]] }),
    H1("Where we are"),
    ...table(["Part of the work", "Status", "Note"], [
      [[F("Deliverable 1")], [N("Use the same three words every time: Done, In progress, Not started. It keeps updates easy to compare.", F("Done"))], [F("Shared on date")]],
      [[F("Deliverable 2")], [F("In progress")], [F("What is left")]],
      [[F("Deliverable 3")], [F("Not started")], [F("Starts when …")]],
    ], [40, 18, 42], { firstBold: true }),
    P([B("Hours so far: "), F("number"), " of ", F("number"), " hours logged on Handova. ", N("If the work will go over the agreed hours, say it here and agree it on Handova before you continue. Don’t work unlogged hours.", F("On track / likely to need more"))]),
    H1([N("Only what was decided or what changes the work. Not a transcript of the call.", "What we discussed and decided")]),
    bullet([B([F("Topic"), ": "]), F("Decision or main point")]),
    bullet([B([F("Topic"), ": "]), F("Decision or main point")]),
    H1("Changes"),
    P([N("Any change to the goal, the deliverables or the dates. Write “No changes” if there are none. Bigger changes also go into Handova Messages so both sides keep the same record.", F("Changes to scope or timeline, or “No changes”"))]),
    H1([N("Be specific and give a date. If you are blocked, say what happens to the timeline if it arrives late.", "What I need from you")]),
    bullet([F("Document, answer or decision"), " by ", F("date")]),
    H1("Next steps"),
    ...table(["Action", "Who", "When"], [[[F("Action")], [F("Name")], [F("Date")]], [[F("Action")], [F("Name")], [F("Date")]], ["Next check-in or debrief", "Both", [F("Date")]]], [56, 20, 24]),
    P([F("Your name"), ", Handova"]),
  ];
  return x.build(kids, `${OUT}/handova-template-6-check-in-notes.docx`);
}

// ---------------------------------------------------------------- 6. Review and recommendations
function review() {
  const x = makeDoc({ title: "Handova template: review and recommendations", description: "Written feedback on a document, plan or tool", header: "Template · Review and recommendations (work done)" });
  const { P, H1, H2, bullet, num, table, band, howTo, box } = x;
  const kids = [
    ...howTo([["Use this when the work is a review: of a proposal, a plan, a report, a website or a tool. If you also commented inside their file, this is the summary that goes with it."]]),
    ...band({ eyebrow: "Review and recommendations", title: [F("Document or tool reviewed")], accent: [], subtitle: ["For ", F("Organisation"), " · ", F("Need title")], metaRows: [["Version reviewed", [F("File name and date")]], ["Reviewed by", [F("Your name"), ", ", F("date")]]] }),
    H1("Summary"),
    P([N("Three or four sentences: how good it is overall, the one thing that matters most, and whether it is ready. Be honest and kind: start with what works.", F("Overall assessment in three or four sentences"))]),
    H2("What works well"),
    bullet([F("Strength")]), bullet([F("Strength")]),
    H1(["The ", N("Keep this to the few changes that make the biggest difference. Most people act on five changes; they get lost in fifty.", F("five")), " most important changes"]),
    P(["In priority order. If you only have time for a few, start at the top."], { keep: true }),
    ...table(["#", "Change", "Why it matters", "Where"], [1, 2, 3, 4, 5].map((n) => [{ b: String(n) }, [F("What to change")], [F("Effect on the result, e.g. a scoring criterion")], [F("Section / page")]]), [6, 40, 36, 18]),
    H1([N("Use the funder’s criteria, the brief, a standard (e.g. accessibility), or what was agreed on the first call. Delete the section if no criteria apply.", "Against the criteria")]),
    ...table(["Criterion", "Met?", "Note"], [[[F("Criterion")], [F("Yes / Partly / No")], [F("Short note")]], [[F("Criterion")], [F("Yes / Partly / No")], [F("Short note")]], [[F("Criterion")], [F("Yes / Partly / No")], [F("Short note")]]], [40, 16, 44], { firstBold: true }),
    H1("Detailed comments"),
    P([N("Say where the detailed comments are: in their file as comments, or in the table below. Don’t repeat them in both places.", F("My detailed comments are in the document as comments. / Detailed comments by section:"))]),
    ...table(["Section", "Comment", "Suggestion"], [[[F("Section")], [F("What you noticed")], [F("What to do")]], [[F("Section")], [F("…")], [F("…")]]], [22, 39, 39], { firstBold: true }),
    H1("Next steps"),
    num([F("What they do next, e.g. revise sections 2 and 4")], "nums"),
    num([F("Second look, if hours remain: send the revised version by date")], "nums"),
    num(["Handover: please confirm delivery and write your endorsement on Handova."], "nums"),
    H2("What this review didn’t cover"),
    bullet([N("Be clear about the limits, so nobody assumes something was checked when it wasn’t.", F("e.g. the budget figures, legal compliance, translation"))]),
    ...box([P(["Thank you for trusting me with this work. ", F("Your name"), ", Handova"], { after: 0 })], "EAF3EF", "0F6F63"),
  ];
  return x.build(kids, `${OUT}/handova-template-7-review-and-recommendations.docx`);
}

// ---------------------------------------------------------------- 7. Handover note
function handover() {
  const x = makeDoc({ title: "Handova template: handover note", description: "What was delivered and how to keep using it", header: "Template · Handover note (work done)" });
  const { P, H1, H2, bullet, num, check, table, band, howTo, box } = x;
  const kids = [
    ...howTo([["Send this with your final work. It is the last document of the contribution: it should let the organisation keep using what you made without you."]]),
    ...band({ eyebrow: "Handover note", title: "Handova × ", accent: [F("Organisation")], subtitle: [F("Need title")], metaRows: [["Handed over", [F("Day, date")]], ["By", [F("Your name"), ", professional on this need"]], ["To", [F("Focal point, role")]]] }),
    H1("What you asked for"),
    P([N("Copy the goal from “What we agreed” on Handova, so the handover is measured against what you both agreed.", F("The goal as agreed on the first call"))]),
    H1("What I delivered"),
    ...table(["Deliverable", "File or link", "How to use it"], [
      [[F("Deliverable 1")], [N("Say exactly where each file is: the shared folder, an email of date, a link. Never only in chat.", F("File name and where it is"))], [F("One line")]],
      [[F("Deliverable 2")], [F("File name and where it is")], [F("One line")]],
      [[F("Deliverable 3")], [F("File name and where it is")], [F("One line")]],
    ], [30, 36, 34], { firstBold: true }),
    H1("How to keep using it"),
    P([N("The heart of the handover: the steps someone in their team can follow next month, without you. Write for the person who wasn’t on the calls.", F("Short instructions, in steps"))]),
    num([F("Step")], "nums"), num([F("Step")], "nums"), num([F("Step")], "nums"),
    H1("My recommendations"),
    bullet([F("What to do next, in priority order, and by when")]),
    bullet([F("Recommendation")]),
    H2("What wasn’t included"),
    bullet([F("As agreed on the first call, e.g. contacting donors, writing full applications")]),
    H1("Hours"),
    ...table(["", "Hours"], [["Agreed on Handova", [F("number")]], ["Logged on Handova", [F("number")]]], [70, 30], { firstBold: true }),
    P([N("If you used fewer hours, that’s fine: say so. If you went over, it should already be agreed as extra hours on Handova.", F("A sentence if the hours differ from what was agreed"))]),
    H1("Information and access"),
    check(["I deleted my copies of ", F("Organisation"), "’s documents on ", F("date"), "."]),
    check([F("Access to shared folders or tools can now be removed"), "."]),
    check(["No personal data about the people ", F("Organisation"), " serves was used."]),
    H1("Last step on Handova"),
    P(["Please confirm what was delivered and write a short endorsement on Handova: open the agreement and select ", N("The endorsement appears on the professional’s impact CV only if the professional chooses to show it.", "“Mark complete and endorse”"), ". It takes two minutes and helps other organisations find professionals like me."]),
    ...box([P(["Thank you, ", F("names"), ". It was a pleasure working with you. ", F("Your name"), ", Handova"], { after: 0 })], "EAF3EF", "0F6F63"),
  ];
  return x.build(kids, `${OUT}/handova-template-8-handover-note.docx`);
}

Promise.all([meetingPrep(), questionnaire(), agenda(), firstCallNotes(), checkIn(), review(), handover()]).then(() => console.log("done"));
