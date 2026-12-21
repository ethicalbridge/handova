// "How Handova works for organisations": from joining to the endorsement. Fictional data on the test copy of the site.
const { Rec } = require("./rec.cjs");
const NEED = "00000000-0000-4000-8000-0000000000bb", TAL = "00000000-0000-4000-8000-00000000000c", ORG = "00000000-0000-4000-8000-0000000000aa";

(async () => {
  const r = new Rec("org"); await r.init(); const p = r.page;

  // ---- Opening
  await r.go("#home", 1500);
  r.caption("This video shows how Handova works for organisations, from joining to the end of the work.");
  await r.chapter("For organisations", "How Handova works for your organisation", "From joining to the finished work. About 4 minutes.", 5);
  r.caption("Handova connects local organisations with professionals who give a few hours of their skills, remotely and for free.");
  await r.snap(4.5);

  // ---- 1. Join
  await r.chapter("Step 1", "Join and set up your organisation");
  await r.go("#join", 1200);
  r.caption("Choose “Organisation” and create your account with your work email.");
  const orgRole = "form[data-form=signup] [name=role][value=organisation]";
  if (await p.locator(orgRole).count()) { await r.click(orgRole, 0.6); }
  await r.snap(1.5);
  await r.type("form[data-form=signup] [name=org_name]", "Community Research Lab");
  await r.type("form[data-form=signup] [name=contact_name]", "Wanjiru Kamau");
  await r.snap(1.2);
  r.caption("Then add your organisation: what you do, where, your logo, and the link to your page in the Ethical Bridge directory.");
  await r.signIn("org@example.test");
  await r.db(([need]) => { const d = JSON.parse(localStorage.getItem("ia-mock-db-v1")); const org = d.needs.find((n) => n.id === need).organisation_id; d.agreement_signatures = d.agreement_signatures || []; if (!d.agreement_signatures.some((s) => s.kind === "organisation")) d.agreement_signatures.push({ id: "sig-org", organisation_id: org, kind: "organisation", version: "organisation-2026-10-20-v3", signed_at: new Date().toISOString() }); localStorage.setItem("ia-mock-db-v1", JSON.stringify(d)); }, [NEED]);
  await r.go("#org/details", 1500);
  await r.ring("form [name=summary], form textarea").catch(() => {});
  await r.snap(4);
  await r.ring(null);
  await r.scroll(500, 12); await r.snap(2.5);
  r.caption("Handova checks every organisation before it can post needs. We usually reply within two working days.");
  await r.scroll(0, 8); await r.snap(4);

  // ---- 2. Write a good need
  await r.chapter("Step 2", "Write a need professionals can say yes to", "One clear task, with one clear result.");
  await r.go("#org/need", 1500);
  r.caption("A need is one task a professional can finish in a few hours. Start from a template if it helps, then make it yours.");
  await r.ring(".need-templates"); await r.snap(4);
  await r.ring(null);
  await r.click("[data-need-template=proposal]", 1.2);
  r.caption("The title says the task, not the project. Start with a verb: review, write, build, plan.");
  await r.note("Good titles", ["Review our funding proposal to the Green Futures Fund", "Find 10 funders for youth farming in East Africa", "Set up a simple way to measure our results"], true);
  await r.type("form[data-form=need] [name=title]", "Review our proposal to the Green Futures Fund before we submit it", { every: 4 });
  await r.snap(3.5);
  await r.note("Titles that don’t work", ["Support for our organisation", "Our youth project", "Funding needed"]);
  r.caption("Vague titles get no applications: a professional can’t tell what you want them to do.");
  await r.snap(4.5); await r.unnote();
  r.caption("The challenge: a few lines on the situation, the deadline and any links. Never names of the people you support.");
  await r.ring("form[data-form=need] [name=description]"); await r.snap(5);
  r.caption("What you will receive: the concrete things you get at the end, one per line. Choose one result, not everything.");
  await r.ring("form[data-form=need] [name=output]"); await r.snap(5);
  await r.ring(null);
  await r.scrollToEl("form[data-form=need] [name=hours]", 160);
  r.caption("Pick the 3 to 5 skills that matter most, and realistic hours: 16 at most. A review takes 2–6 hours.");
  await r.ring("form[data-form=need] [name=hours]"); await r.snap(5);
  r.caption("Apply by: at least two weeks from today. Post it four weeks before you really need the work.");
  await p.locator("form[data-form=need] [name=deadline]").fill(new Date(Date.now() + 21 * 864e5).toISOString().slice(0, 10));
  await r.ring("form[data-form=need] [name=deadline]"); await r.snap(5);
  await p.evaluate(() => { const f = document.querySelector("form[data-form=need]"); f.querySelectorAll(".sg-box input[type=checkbox]").forEach((c) => (c.checked = true)); f.querySelectorAll(".sg-q").forEach((q) => { const r = q.querySelector("input[type=radio]"); if (r) r.checked = true; }); });
  await r.ring(null);
  r.caption("For now most professionals work in English, so needs in English find someone faster.");
  await r.snap(3.5);
  await r.note("What Handova can’t publish", ["Requests for money, equipment, building work or buying things", "Big projects: a full strategic plan with workshops is a month of work", "Services that need a licence, such as medical or legal advice", "Anything with personal data about the people you serve"]);
  r.caption("These needs can’t be published. Split big work into one piece, for example a review of your draft plan.");
  await r.snap(7); await r.unnote();
  await r.scrollToEl(".sg-box", 100, 12);
  r.caption("Answer the safety questions honestly. A “yes” doesn’t stop a need: it helps us make it safe.");
  await r.snap(5);
  await r.scrollToEl("form[data-form=need] [data-set-status=pending]", 380, 10);
  r.caption("Send it for review. If something needs changing, Handova tells you exactly what and why.");
  await r.ring("form[data-form=need] [data-set-status=pending]"); await r.snap(4.5); await r.ring(null);

  // ---- 3. Choose
  await r.db(([need, tal]) => { const d = JSON.parse(localStorage.getItem("ia-mock-db-v1")); if (!d.conversations.some((c) => c.need_id === need && c.user_id === tal)) { d.conversations.push({ id: "conv-1", need_id: need, user_id: tal, status: "open", closed_reason: "", closed_at: null, created_at: new Date(Date.now() - 2 * 864e5).toISOString() }); d.messages.push({ id: "m-1", conversation_id: "conv-1", sender_id: tal, body: "Hello Wanjiru, I’ve applied. Happy to answer any questions about how I would work on this.", kind: "user", sender_closed_at: null, created_at: new Date(Date.now() - 2 * 864e5).toISOString() }); }
    if (!d.applications.some((a) => a.need_id === need)) d.applications.push({ id: "app-1", need_id: need, user_id: tal, status: "pending", message: "I have reviewed more than 20 proposals for climate and youth funds. I would send written comments within a week, with the five most important changes first, and go through them with you on a call.", conflict: "no", created_at: new Date(Date.now() - 2 * 864e5).toISOString() }); localStorage.setItem("ia-mock-db-v1", JSON.stringify(d)); }, [NEED, TAL]);
  await r.chapter("Step 3", "Choose your professional");
  await r.go(`#org/needs/${NEED}`, 1600);
  r.caption("When professionals apply, you get an email. Read each application and open their profile and impact CV.");
  await r.scrollToEl("[data-action=app-accept]", 260, 10);
  await r.snap(5);
  r.caption("You can ask questions in Messages before you decide. One need is for one professional.");
  await r.snap(4);
  await r.click("[data-action=app-accept]", 1.2);
  r.caption("Accepting closes the need to new applications, and the contribution agreement is ready to sign.");
  await r.snap(4);
  await p.locator("form[data-form=app-accept] [type=submit]").click(); await p.waitForTimeout(900);
  const agreement = await p.locator("a[href^='#agreement/']").first().getAttribute("href");

  // ---- 4. Sign
  await r.chapter("Step 4", "Sign the agreement");
  await r.go(agreement, 1600);
  r.caption("The agreement sets out the task, the hours and how you work together. Both of you sign before any work starts.");
  await r.snap(5);
  await r.scrollToEl("form[data-form=sign]", 120, 12);
  r.caption("Read it, tick the boxes and sign with your name and role.");
  const form = p.locator("form[data-form=sign]");
  for (const box of await form.locator("input[type=checkbox][required]").all()) await box.check();
  for (const input of await form.locator("input[type=text][required]").all()) if (!(await input.inputValue())) await input.fill((await input.getAttribute("name")) === "role" ? "Programme director" : "Wanjiru Kamau");
  await r.snap(4);
  await form.locator("[type=submit]").click(); await p.waitForTimeout(1000);
  // The professional signs too (off camera).
  await r.db(([tal]) => { const d = JSON.parse(localStorage.getItem("ia-mock-db-v1")); const x = d.engagements.find((e) => e.user_id === tal); Object.assign(x, { status: "active", talent_signed_at: new Date().toISOString(), talent_signed_name: "Amina Okoro" }); Object.assign(d.profiles.find((pp) => pp.user_id === tal), { id_status: "approved" }); localStorage.setItem("ia-mock-db-v1", JSON.stringify(d)); }, [TAL]);

  // ---- 5. First call
  await r.chapter("Step 5", "Meet: the first call", "30 to 45 minutes to agree how you’ll work.");
  await r.go(`#org/needs/${NEED}`, 1600);
  r.caption("Once you have both signed, plan a first call. Your professional usually proposes it; you can too.");
  const plan = "[data-action=plan-call-for]";
  if (await p.locator(plan).count()) { await r.scrollToEl(plan, 240, 8); await r.click(plan, 1.5); }
  await p.locator("#dialog input[type=time]").first().fill("10:00").catch(() => {}); await p.locator("#dialog input[type=time]").first().dispatchEvent("input").catch(() => {}); await p.waitForTimeout(300);
  r.caption("Each of you sees the time in your own time zone, and the video link stays with the call.");
  await r.snap(5);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  r.caption("On the call you agree the goal, dates, your contact person, reviews, what isn’t included, and how you keep in touch.");
  await r.snap(5.5);
  r.caption("Your professional sends short notes afterwards, and one of you records what you agreed on Handova.");
  await r.snap(4.5);

  // ---- 6. During the work
  await r.db(([tal]) => { const d = JSON.parse(localStorage.getItem("ia-mock-db-v1")); const x = d.engagements.find((e) => e.user_id === tal); x.first_call_at = new Date(Date.now() - 3 * 864e5).toISOString(); if (!d.hours.some((h) => h.engagement_id === x.id)) d.hours.push({ id: "h-1", engagement_id: x.id, user_id: tal, work_date: new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10), hours: 3, description: "Read the draft and the fund’s guidelines; wrote comments on sections 1–3", status: "pending", created_at: new Date().toISOString() }); localStorage.setItem("ia-mock-db-v1", JSON.stringify(d)); }, [TAL]);
  await r.chapter("Step 6", "While the work happens");
  await r.go("#conversation/conv-1", 1600);
  r.caption("Keep decisions in Handova Messages, and share files by email or a shared folder, as agreed. Never personal data.");
  await r.scroll(400, 10); await r.snap(4);
  await r.go(`#org/needs/${NEED}`, 1600);
  const appr = "[data-action=hours-approve]";
  if (await p.locator(appr).count()) { await r.scrollToEl(appr, 260, 8); await r.ring(appr); }
  r.caption("Your professional logs their time. Check each entry and approve it, or ask for a correction, within 14 days.");
  await r.snap(5.5); await r.ring(null);
  if (await p.locator(appr).count()) await r.click(appr, 1.2);

  // ---- 7. Finish
  await r.db(([tal]) => { const d = JSON.parse(localStorage.getItem("ia-mock-db-v1")); const x = d.engagements.find((e) => e.user_id === tal); x.talent_delivered_at = new Date().toISOString(); localStorage.setItem("ia-mock-db-v1", JSON.stringify(d)); }, [TAL]);
  await r.chapter("Step 7", "Finish and endorse");
  await r.go(agreement, 1600);
  r.caption("When the work is delivered, you get a handover note: what was made, where the files are and how to keep using them.");
  await r.snap(5);
  const fin = "[data-action=complete], [data-action=mark-complete], [data-action=finish]";
  if (await p.locator(fin).count()) { await r.scrollToEl(fin, 260, 10); await r.ring(fin); }
  r.caption("Then confirm it was delivered and write a short endorsement. It appears on their impact CV if they choose to show it.");
  await r.snap(4); await r.ring(null);
  if (await p.locator(fin).count()) await r.click(fin, 1.2);
  await r.type("[name=deliverables]", "Written comments on our draft proposal\nThe five most important changes, in order\nA 45-minute call to go through them", { every: 6 });
  await r.snap(2);
  await r.type("[name=endorsement]", "Amina’s comments were clear and practical. We used her five priority changes and submitted on time.", { every: 6 });
  await r.snap(3);
  r.caption("Not happy with something? Tell your professional first, or write to Handova. You can always report a concern.");
  await r.snap(4.5);

  // ---- End
  await r.go("#home", 1200);
  r.caption("Thank you for the work you do. We’re glad to help.");
  await r.chapter("You’re ready", "Post your first need", "Questions? See FAQ & safety, or write to hello@handova.org.", 5.5);
  await r.close();
  console.log(r.render((process.env.OUTDIR || "/tmp/guide-out") + "/handova-guide-organisations.mp4"));
})();
