// "How Handova works for professionals": from joining to the impact CV. Fictional data on the test copy of the site.
const { Rec } = require("./rec.cjs");
const NEED = "00000000-0000-4000-8000-0000000000bb", TAL = "00000000-0000-4000-8000-00000000000c";
const patch = (r, fn, arg) => r.db(([src, a]) => { const d = JSON.parse(localStorage.getItem("ia-mock-db-v1")); new Function("d", "a", src)(d, a); localStorage.setItem("ia-mock-db-v1", JSON.stringify(d)); }, [fn, arg]);

(async () => {
  const r = new Rec("pro"); await r.init(); const p = r.page;

  // ---- Opening
  await r.go("#home", 1500);
  await r.chapter("For professionals", "How Handova works for professionals", "From joining to your impact CV. About 4 minutes.", 5);
  r.caption("Handova connects you with local organisations that need a few hours of your skills, remotely and for free.");
  await r.go("#professionals", 1400); await r.snap(3);
  await r.scroll(420, 12); await r.snap(2.5);

  if (process.env.SKIP) { r.snap = async () => {}; }
  // ---- 1. Join
  await r.chapter("Step 1", "Join and build your profile");
  await r.go("#join", 1200);
  r.caption("Choose “A professional”, or “A student” if you’re studying, and create your account.");
  await r.click("form[data-form=signup] [name=role][value=professional]", 0.6);
  await r.type("form[data-form=signup] [name=name]", "Amina Okoro");
  await r.type("form[data-form=signup] [name=headline]", "Research and impact measurement");
  await r.snap(1.5);
  await r.signIn("talent@example.test");
  await patch(r, `const pr = d.profiles.find((x) => x.user_id === a); pr.id_status = "none";`, TAL);
  await r.go("#workspace/profile", 1600);
  r.caption("Your profile is how organisations choose you. Say what you do in plain words, and pick your strongest skills.");
  await r.ring("form[data-form=profile] [name=headline]"); await r.snap(4); await r.ring(null);
  await r.scrollToEl("form[data-form=profile] [name=bio]", 140, 12);
  r.caption("In the introduction, name real work you’ve done and the kind of help you can give in a few hours.");
  await r.ring("form[data-form=profile] [name=bio]"); await r.snap(5); await r.ring(null);
  await r.scrollToEl("form[data-form=profile] [name=linkedin]", 160, 12);
  r.caption("Add your LinkedIn. Handova reviews every profile, usually within two working days.");
  await r.ring("form[data-form=profile] [name=linkedin]"); await r.snap(4.5); await r.ring(null);
  await r.go("#workspace", 1600);
  r.caption("Before you sign anything, you also confirm your identity once. It keeps organisations and the people they serve safe.");
  await r.snap(5.5);
  await patch(r, `const pr = d.profiles.find((x) => x.user_id === a); pr.id_status = "approved";`, TAL);

  // ---- 2. Find a need
  await r.chapter("Step 2", "Find a need that fits");
  await r.go("#needs", 1600);
  r.caption("Browse open needs. Filter by skill and language, and pick work you can do well.");
  await r.snap(3.5); await r.scroll(380, 12); await r.snap(2.5);
  await r.go(`#need/${NEED}`, 1600);
  r.caption("Read the whole need: the challenge, the result they expect, the hours and the apply-by date.");
  await r.snap(4); await r.scroll(420, 12); await r.snap(3);
  r.caption("Only apply if you can really do it in the hours given. Saying no is better than stopping halfway.");
  await r.snap(4.5);

  // ---- 3. Apply
  await r.chapter("Step 3", "Apply well", "A short, specific message gets chosen.");
  await r.go(`#need/${NEED}`, 1400);
  await r.click("[data-action=apply]:visible", 1.2);
  r.caption("Tell them how you would do it. Two or three concrete steps are worth more than your whole CV.");
  await r.note("A strong application", ["How you’d approach it, in 2–3 steps", "Similar work you’ve done", "When you could deliver", "A question if anything is unclear"], true);
  await r.type("form[data-form=apply] [name=message]", "I’d start by reading your draft and the fund’s guidelines, then send written comments with the five most important changes first. I reviewed proposals for two climate funds last year. I could deliver within 10 days and talk them through on a call.", { every: 7 });
  await r.snap(4);
  await r.note("Avoid", ["“I’m interested, please choose me”", "Copying your CV", "Promising more than the hours allow"]);
  r.caption("Generic messages rarely get chosen. Write to this organisation about this need.");
  await r.snap(4.5); await r.unnote();
  await p.locator("form[data-form=apply] [name=conflict][value=no]").check();
  r.caption("Declare any conflict of interest honestly, then send. You can ask questions in Messages.");
  await r.ring("form[data-form=apply] [name=conflict][value=no]"); await r.snap(4); await r.ring(null);
  await p.locator("form[data-form=apply] [type=submit]").click(); await p.waitForTimeout(1000);

  // The organisation chooses Amina and signs (off camera).
  await r.signIn("org@example.test");
  await p.goto(r.page.url().split("#")[0] + `#org/needs/${NEED}`); await p.waitForTimeout(1200);
  await p.locator("[data-action=app-accept]").click(); await p.locator("form[data-form=app-accept] [type=submit]").click(); await p.waitForTimeout(900);
  const agreement = await p.locator("a[href^='#agreement/']").first().getAttribute("href");
  await p.goto(p.url().split("#")[0] + agreement); await p.waitForTimeout(1200);
  { const f = p.locator("form[data-form=sign]"); for (const b of await f.locator("input[type=checkbox][required]").all()) await b.check(); for (const i of await f.locator("input[type=text][required]").all()) if (!(await i.inputValue())) await i.fill((await i.getAttribute("name")).includes("role") ? "Programme director" : "Wanjiru Kamau"); await f.locator("[type=submit]").click(); await p.waitForTimeout(1000); }
  await r.signIn("talent@example.test");

  // ---- 4. Sign
  await r.chapter("Step 4", "Chosen? Sign the agreement");
  await r.go(agreement, 1600);
  r.caption("When an organisation chooses you, you get an email. Read the contribution agreement: the task, the hours and the rules.");
  await r.snap(5);
  await r.scrollToEl("form[data-form=sign]", 120, 12);
  r.caption("Sign it. Nothing is shared and no work starts until both of you have signed.");
  { const f = p.locator("form[data-form=sign]"); for (const b of await f.locator("input[type=checkbox][required]").all()) await b.check(); for (const i of await f.locator("input[type=text][required]").all()) if (!(await i.inputValue())) await i.fill("Amina Okoro"); }
  await r.snap(4);
  await p.locator("form[data-form=sign] [type=submit]").click(); await p.waitForTimeout(1000);

  // ---- 5. First call
  await r.chapter("Step 5", "Lead the first call", "You lead it. 30 to 45 minutes.");
  await r.go("#workspace", 1600);
  r.caption("You lead the first call. Propose a time: each of you sees it in your own time zone.");
  const plan = "[data-action=plan-call-for]";
  await r.ring(plan); await r.snap(3); await r.ring(null);
  await r.click(plan, 0.8);
  await p.locator("#dialog input[type=time]").first().fill("10:00").catch(() => {}); await p.locator("#dialog input[type=time]").first().dispatchEvent("input").catch(() => {}); await p.waitForTimeout(300);
  await r.snap(3.5);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  await r.go("#workspace/templates", 1600);
  r.caption("Use the meeting templates: prepare, share an agenda, show the short presentation, and take notes.");
  await r.snap(4); await r.scroll(520, 14); await r.snap(4);
  r.caption("On the call, agree the goal, the delivery date, one contact person, check-ins, and what isn’t included.");
  await r.scroll(1100, 14); await r.snap(5);
  await r.go("#workspace", 1600);
  r.caption("Afterwards, send your notes and record what you agreed on Handova. That becomes the plan you both follow.");
  await r.ring("[data-action=first-call]"); await r.snap(3); await r.ring(null);
  await r.click("[data-action=first-call]", 3.5);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);

  // ---- 6. Do the work well
  await patch(r, `const x = d.engagements.find((e) => e.user_id === a && e.status === "active"); x.first_call_at = new Date(Date.now() - 3 * 864e5).toISOString();`, TAL);
  await r.chapter("Step 6", "Do the work well");
  await r.go(agreement, 1600);
  await r.note("Good practice", ["Stick to the agreed task; note new ideas for later", "Never ask for personal data about the people they serve", "No direct contact with children or adults at risk", "Keep decisions in Messages; say early if you’ll be late"], true);
  r.caption("Do what you agreed, at the quality you’d give a paying client. If the work grows, agree it first.");
  await r.snap(6);
  r.caption("Work with the organisation’s team, not for them: explain your choices so they can keep going without you.");
  await r.snap(5.5); await r.unnote();
  await r.scrollToEl("form[data-form=log-hours]", 160, 14);
  r.caption("Log your hours as you go, with one line on what you did. The organisation reviews them within 14 days.");
  await r.type("form[data-form=log-hours] [name=hours]", "3", { every: 1, cps: 6 });
  await r.type("form[data-form=log-hours] [name=description]", "Read the draft and the fund’s guidelines; wrote comments on sections 1–3", { every: 6 });
  await r.snap(2.5);
  await p.locator("form[data-form=log-hours] [type=submit]").click(); await p.waitForTimeout(900); await r.snap(2);

  // ---- 7. Deliver and hand over
  await r.chapter("Step 7", "Deliver and hand over", "Capability that stays with the team.");
  await r.go(agreement, 1600);
  await r.scrollToEl(".deliver-box", 160, 12);
  r.caption("Hand over the files, a short handover note, and a session to show the team how to use what you made.");
  await r.ring(".deliver-box"); await r.snap(5.5); await r.ring(null);
  r.caption("Then mark it delivered. The organisation confirms and approves your remaining hours.");
  await r.click(".deliver-box [data-action=mark-delivered]", 1.5);
  await p.locator("form[data-form=mark-delivered] [type=submit]").click(); await p.waitForTimeout(900); await r.snap(2.5);


  // The organisation approves hours and writes the endorsement (off camera).
  await r.signIn("org@example.test");
  await p.goto(p.url().split("#")[0] + `#org/needs/${NEED}`); await p.waitForTimeout(1200);
  while (await p.locator("[data-action=hours-approve]").count()) { await p.locator("[data-action=hours-approve]").first().click(); await p.waitForTimeout(700); }
  const engId = agreement.split("/")[1];
  await p.goto(p.url().split("#")[0] + `#org/endorse/${engId}`); await p.waitForTimeout(1400);
  await p.evaluate(() => { const f = document.querySelector("form textarea[name=endorsement]")?.form; if (!f) return; const r = f.querySelector("input[type=radio][value=all]"); if (r) r.checked = true; f.querySelector("[name=deliverables]").value = "Written comments on our draft proposal\nThe five most important changes, in order\nA call to go through them"; f.querySelector("[name=endorsement]").value = "Amina’s comments were clear, kind and practical. We used her five priority changes, our team understood why, and we submitted on time. We would gladly work with her again."; [...f.querySelectorAll("input[name=skill]")].slice(0, 2).forEach((c) => (c.checked = true)); const w = f.querySelector("input[name=work_again][value=yes]"); if (w) w.checked = true; f.querySelectorAll("input[name=confirm], input[name=confirm_independent]").forEach((c) => (c.checked = true)); for (const [n, v] of [["name", "Wanjiru Kamau"], ["role", "Programme director"]]) { const i = f.querySelector(`[name=${n}]`); if (i && !i.value) i.value = v; } });
  await p.locator("form:has(textarea[name=endorsement]) [type=submit]").last().click().catch((e) => console.log("ENDORSE", e.message)); await p.waitForTimeout(1200);
  console.log("after endorse:", await p.evaluate(() => [...document.querySelectorAll("[aria-invalid=true]")].map((x) => x.name + "=" + x.value.length).join(" ") + " " + location.hash));
  await r.signIn("talent@example.test");
  await p.waitForTimeout(2500);
  if (await p.locator("#dialog[open]").count()) {
    r.caption("Handova asks you two minutes of questions about how it went. Your answers are never shown to the organisation.");
    await r.snap(5);
    await p.locator("#dialog button", { hasText: "Skip" }).first().click({ timeout: 3000 }).catch(() => p.keyboard.press("Escape")); await p.waitForTimeout(400);
  }

  // ---- 8. Impact CV
  await r.chapter("Step 8", "Your impact CV");
  await r.go(`#profile/${TAL}`, 1800);
  r.caption("The organisation confirms the work and writes an endorsement. Your reviewed hours and the endorsement go on your impact CV.");
  await r.snap(3.5);
  await r.click("#tab-contributions", 1.2);
  r.caption("You choose what appears on your public CV. Add the contribution to show it.");
  await r.click("details.contrib [data-action=cv-hide]", 1.5);
  await r.click("details.contrib summary", 1.0);
  await r.scrollToEl("details.contrib blockquote, details.contrib .c-quote, details.contrib", 120, 12); await r.snap(3);
  const li = "a[href*='linkedin.com/profile/add']";
  if (await p.locator(li).count()) await r.ring(li);
  r.caption("Add it to LinkedIn in one click, and share your impact CV link with employers.");
  await r.snap(4.5); await r.ring(null);

  // ---- End
  await r.go("#needs", 1200);
  r.caption("Thank you for giving your skills. Find a need that fits you.");
  await r.chapter("You’re ready", "Find your first need", "Questions? See FAQ & safety, or write to hello@handova.org.", 5.5);
  await r.close();
  console.log(r.render((process.env.OUTDIR || "/tmp/guide-out") + "/handova-guide-professionals.mp4"));
})();
