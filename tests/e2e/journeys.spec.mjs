// The main journeys, end to end, on the test copy: sign up, apply, accept, sign (both sides), log hours, approve.
// Each test gets a fresh browser, so a fresh fake database seeded by tests/mock-supabase.js.
import { test, expect } from "playwright/test";

const NEED = "00000000-0000-4000-8000-0000000000bb";
const TALENT = "00000000-0000-4000-8000-00000000000c";
const PASSWORD = "a-long-test-password";

// No page may throw or log an error while a journey runs.
let problems;
test.beforeEach(async ({ page }) => {
  problems = [];
  page.on("pageerror", (err) => problems.push(String(err)));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
});
test.afterEach(() => expect(problems, "browser errors").toEqual([]));

const mockDb = (page, fn, arg) => page.evaluate(fn, arg);
async function signIn(page, email) {
  await page.goto("/#signin");
  // The weekly "Verify your identity" prompt opens a moment after sign-in and would sit over the next click.
  await page.evaluate((id) => localStorage.setItem("hv-id-nudge-" + id, String(Date.now())), TALENT);
  const form = page.locator("form[data-form=signin]");
  await form.locator("input[type=email]").fill(email);
  await form.locator("input[type=password]").fill(PASSWORD);
  await form.locator("[type=submit]").click();
  await expect(page).not.toHaveURL(/#signin/);
}
async function signOut(page) {
  await page.evaluate(() => localStorage.removeItem("ia-mock-session-v1"));
  await page.goto("/#home");
  await page.reload();
}
// Tick every required box and fill every empty required text field, then sign.
async function signAgreement(page) {
  const form = page.locator("form[data-form=sign]");
  await expect(form).toBeVisible();
  for (const box of await form.locator("input[type=checkbox][required]").all()) await box.check();
  for (const input of await form.locator("input[type=text][required]").all()) {
    if (!(await input.inputValue())) await input.fill((await input.getAttribute("name")) === "role" ? "Programme director" : "Wanjiru Kamau, wk@example.test");
  }
  await form.locator("[type=submit]").click();
}
const toast = (page) => page.locator("#toast");

test("a professional signs up, then signs in to finish their profile", async ({ page }) => {
  await page.goto("/#join");
  const form = page.locator("form[data-form=signup]");
  await form.locator("[name=role][value=professional]").check();
  await form.locator("[name=name]").fill("Lucía Fernández");
  await form.locator("[name=headline]").fill("Monitoring and evaluation");
  await form.locator("[name=email]").fill("lucia@example.test");
  await form.locator("[name=password]").fill(PASSWORD);
  await form.locator("[name=password2]").fill(PASSWORD);
  await form.locator("[name=adult]").check();
  await form.locator("[name=terms]").check();
  await form.locator("[type=submit]").click();
  await expect(page.getByText(/check your (email|inbox)/i).first()).toBeVisible();
  await signIn(page, "lucia@example.test");
  await expect(page).toHaveURL(/#onboarding/);
});

test("apply, accept, both sign, log hours and approve them", async ({ page }) => {
  // The professional applies.
  await signIn(page, "talent@example.test");
  await page.goto(`/#need/${NEED}`);
  await page.locator("[data-action=apply]:visible").first().click();
  const apply = page.locator("form[data-form=apply]");
  await apply.locator("[name=message]").fill("I would build the template in week one and run the handover session in week two.");
  await apply.locator("[name=conflict][value=no]").check();
  await apply.locator("[type=submit]").click();
  await expect(toast(page)).toContainText("Application sent");

  // The organisation accepts and signs.
  await signOut(page);
  await signIn(page, "org@example.test");
  await page.goto(`/#org/needs/${NEED}`);
  await page.locator("[data-action=app-accept]").click();
  await page.locator("form[data-form=app-accept] [type=submit]").click();
  await expect(toast(page)).toContainText("Application accepted");
  const agreement = await page.locator("a[href^='#agreement/']").first().getAttribute("href");
  await page.goto("/" + agreement);
  await signAgreement(page);
  await expect(toast(page)).toContainText("Signed");

  // The professional (identity already checked) signs and logs time.
  await signOut(page);
  await mockDb(page, (id) => {
    const d = JSON.parse(localStorage.getItem("ia-mock-db-v1"));
    Object.assign(d.profiles.find((p) => p.user_id === id), { id_status: "approved", id_verified_at: new Date().toISOString() });
    localStorage.setItem("ia-mock-db-v1", JSON.stringify(d));
  }, TALENT);
  await signIn(page, "talent@example.test");
  await page.goto("/" + agreement);
  await signAgreement(page);
  await expect(toast(page)).toContainText("Signed by both");
  const hours = page.locator("form[data-form=log-hours]");
  await hours.locator("[name=hours]").fill("2.5");
  await hours.locator("[name=description]").fill("Drafted the report template and shared it for comments.");
  await hours.locator("[type=submit]").click();
  await expect(toast(page)).toContainText("Time submitted for review");
  // Right under the time log, the professional says the work is delivered (no need to go back to the workspace).
  await page.locator(".deliver-box [data-action=mark-delivered]").click();
  await page.locator("form[data-form=mark-delivered] [type=submit]").click();
  await expect(toast(page)).toContainText("asked to finish and endorse");
  await expect(page.locator(".deliver-box")).toContainText("everything is delivered");

  // The organisation approves, with an impatient double click: it must count once.
  await signOut(page);
  await signIn(page, "org@example.test");
  await page.goto("/" + agreement);
  await expect(page.locator(".deliver-box")).toContainText("says everything is delivered");
  await page.goto(`/#org/needs/${NEED}`);
  await page.locator("[data-action=hours-approve]").dblclick();
  await expect(toast(page)).toContainText("Hours approved");
  const rows = await mockDb(page, () => JSON.parse(localStorage.getItem("ia-mock-db-v1")).hours.map((h) => [h.status, h.hours]));
  expect(rows).toEqual([["approved", 2.5]]);
});

test("a double click on Save need saves it once (it does not save and then remove it)", async ({ page }) => {
  await signIn(page, "talent@example.test");
  await page.goto(`/#need/${NEED}`);
  await page.locator("[data-action=save-need]:visible").first().dblclick();
  await expect(toast(page)).toContainText("Saved");
  await page.waitForTimeout(500);
  const saved = await mockDb(page, () => JSON.parse(localStorage.getItem("ia-mock-db-v1")).saved_needs.length);
  expect(saved).toBe(1);
});

test("?lang= in a link chooses the language and is remembered", async ({ page }) => {
  await page.goto("/?lang=pt#needs");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt");
  await expect(page).toHaveURL(/\/#needs$/);
  expect(await page.evaluate(() => localStorage.getItem("hv-lang"))).toBe("pt");
  await page.goto("/#how?lang=fr");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page).toHaveURL(/\/#how$/);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
});

test("inside another site's frame, Handova shows only a link to open it normally", async ({ page, baseURL }) => {
  await page.setContent(`<iframe src="${baseURL}" style="width:800px;height:600px"></iframe>`);
  const frame = page.frameLocator("iframe");
  const link = frame.locator(".hv-framed-note a");
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("target", "_top");
  await expect(frame.locator("#main")).toBeHidden();
});

test("a university with an agreement, and a student who signs up through its link", async ({ page }) => {
  // Handova records the agreement: places and period.
  await signIn(page, "admin@example.test");
  await page.goto("/#admin-list/universities");
  await page.locator("[data-action=admin-uni]").first().click();
  const uni = page.locator("form[data-form=admin-uni]");
  await uni.locator("[name=name]").fill("University of Nairobi");
  await uni.locator("[name=country]").fill("Kenya");
  await uni.locator("[name=status]").selectOption("partner");
  await uni.locator("[name=agreement_signed_on]").fill("2026-11-01");
  await uni.locator("[name=seats]").fill("5");
  await uni.locator("[type=submit]").click();
  await expect(page.locator(".al-row").filter({ hasText: "University of Nairobi" })).toContainText("0 of 5 places used");

  // The student opens the university's link: the university is filled in and locked.
  await signOut(page);
  await page.goto("/#join?role=student&uni=university-of-nairobi");
  const form = page.locator("form[data-form=signup]");
  await expect(form.locator("[name=role][value=student]")).toBeChecked();
  await expect(form.locator("[name=university]")).toHaveValue("University of Nairobi");
  await expect(form.locator("[name=university]")).toHaveAttribute("readonly", "");
  await expect(form.locator("[name=share_university]")).toBeVisible();
  await form.locator("[name=name]").fill("Achieng Otieno");
  await form.locator("[name=study_stage]").selectOption("student_final");
  await form.locator("[name=study_level]").selectOption("master");
  await form.locator("[name=programme]").fill("MA Development Studies");
  await form.locator("[name=share_university]").check();
  await form.locator("[name=email]").fill("achieng@example.test");
  await form.locator("[name=password]").fill(PASSWORD);
  await form.locator("[name=password2]").fill(PASSWORD);
  await form.locator("[name=adult]").check();
  await form.locator("[name=terms]").check();
  await form.locator("[type=submit]").click();
  await expect(page.getByText(/check your (email|inbox)/i).first()).toBeVisible();

  // Her profile starts from what she gave at sign-up.
  await signIn(page, "achieng@example.test");
  await expect(page).toHaveURL(/#onboarding/);
  const profile = page.locator("form[data-form=profile]");
  await expect(profile.locator("[name=experience_level]")).toHaveValue("student_final");
  await expect(profile.locator("[name=university]")).toHaveValue("University of Nairobi");
  await expect(profile.locator("[name=study_level]")).toHaveValue("master");

  // She is counted against the university's places.
  await signOut(page);
  await signIn(page, "admin@example.test");
  await page.goto("/#admin-list/universities");
  await expect(page.locator(".al-row").filter({ hasText: "University of Nairobi" })).toContainText("1 of 5 places used");
  await page.goto("/#admin-list/students");
  await expect(page.locator(".al-row").filter({ hasText: "MA Development Studies" })).toContainText("Shares progress");
});

test("the talent directory filters by experience", async ({ page }) => {
  await page.goto("/#talent");
  const f = page.locator("#filters");
  if (await f.locator(".f-toggle").isVisible()) await f.locator(".f-toggle").click();
  await expect(f.locator("[name=experience] option")).toHaveCount(9);
  await f.locator("[name=experience]").selectOption("students");
  await expect(page.locator("#count")).toContainText("0 professionals");
});

test("the For universities page: found from How it works, and a university registers its interest", async ({ page }) => {
  await page.goto("/#how");
  await page.locator(".path-switch a[href='#universities']").click();
  await expect(page.locator("h1")).toContainText("Real projects for your students");
  await expect(page.locator(".uni-status")).toContainText("January 2027");
  await expect(page.locator("a[download][href$='handova-for-universities.pdf']").first()).toBeVisible();
  const f = page.locator("form[data-form=uni-interest]");
  await f.locator("[name=name]").fill("Ama Mensah");
  await f.locator("[name=university]").fill("University of Cape Coast");
  await f.locator("[name=country]").selectOption("Ghana");
  await f.locator("[name=email]").fill("ama@example.test");
  await f.locator("[name=interest]").selectOption("pilot");
  await f.locator("[type=submit]").click();
  await expect(page.getByText("Thank you. Your interest is registered.")).toBeVisible();
  // Handova sees it in Admin, under Expressed interest, with everything they sent.
  await signIn(page, "admin@example.test");
  await page.goto("/#admin-list/universities?show=interest");
  const row = page.locator(".al-row", { hasText: "University of Cape Coast" });
  await expect(row).toContainText("#1");
  await row.locator(".al-interest summary").click();
  await expect(row.locator(".al-interest")).toContainText("ama@example.test");
  await expect(row.locator(".al-interest")).toContainText("A Founding Partner pilot from January 2027");
});

test("a student on the waiting list sees when they can apply", async ({ page }) => {
  await page.goto("/#join?role=student");
  await expect(page.locator("form[data-form=signup] .uni-status")).toContainText("waiting list");
  await expect(page.locator("a[href='#universities']").first()).toBeAttached();
});

test("Handova rejects a need with a message, and the organisation sees why and can't send it again", async ({ page }) => {
  const ID = "00000000-0000-4000-8000-0000000000d1";
  await signIn(page, "admin@example.test");
  // A copy of the seeded need, waiting for review.
  await mockDb(page, ({ src, id }) => {
    const db = JSON.parse(localStorage.getItem("ia-mock-db-v1"));
    const base = db.needs.find((n) => n.id === src);
    const later = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
    db.needs.push({ ...base, id, title: "Review our grant proposal before submission", status: "pending", deadline: later, approved_at: null, review_note: null, declined_at: null });
    localStorage.setItem("ia-mock-db-v1", JSON.stringify(db));
  }, { src: NEED, id: ID });
  await page.goto("/#admin");
  await page.reload();
  const card = page.locator(".review-row").filter({ hasText: "Review our grant proposal before submission" });
  await card.locator("[data-action=admin-need][data-decision=rejected]").click();
  const form = page.locator("form[data-form=admin-need]");
  await expect(form).toContainText("can’t send it for review again");
  await form.locator("[name=note]").fill("The apply-by date leaves no time for the work. Post needs at least four weeks ahead.");
  await form.locator("[type=submit]").click();
  await expect(toast(page)).toContainText("Decision saved");
  await expect(page.locator(".review-row").filter({ hasText: "Review our grant proposal before submission" })).toHaveCount(0);

  await signOut(page);
  await signIn(page, "org@example.test");
  await page.goto(`/#org/needs/${ID}`);
  await expect(page.locator(".next-box")).toContainText("Handova couldn’t accept this need");
  await expect(page.locator(".next-box")).toContainText("leaves no time for the work");
  await expect(page.locator("[data-action=need-submit]")).toHaveCount(0);
  // Editing a declined need goes back to its page.
  await page.goto(`/#org/need/${ID}`);
  await expect(page).toHaveURL(new RegExp(`#org/needs/${ID}`));
});

test("after both sign, the organisation proposes a call and the professional confirms it in their own time", async ({ page }) => {
  const CONV = "00000000-0000-4000-8000-0000000000c1", ENG = "00000000-0000-4000-8000-0000000000e1";
  await signIn(page, "org@example.test");
  // A signed contribution between the seeded organisation and professional, with its conversation.
  await mockDb(page, ({ need, talent, conv, eng }) => {
    const db = JSON.parse(localStorage.getItem("ia-mock-db-v1"));
    const now = new Date().toISOString(), org = db.organisations[0];
    db.conversations.push({ id: conv, need_id: need, user_id: talent, status: "open", closed_reason: "", closed_at: null, created_at: now });
    db.engagements.push({ id: eng, need_id: need, organisation_id: org.id, user_id: talent, terms_version: "contribution-2026-10-v3", scope: { need_title: "Create an accessible outcome report", hours: 8, organisation: org.name, talent: "Amina Okoro" }, talent_signed_at: now, org_signed_at: now, status: "active", first_call_at: null, created_at: now });
    db.user_settings = (db.user_settings || []).filter((r) => r.user_id !== talent).concat({ user_id: talent, email_notifications: true, time_zone: "Asia/Singapore" });
    localStorage.setItem("ia-mock-db-v1", JSON.stringify(db));
  }, { need: NEED, talent: TALENT, conv: CONV, eng: ENG });
  await page.goto(`/#conversation/${CONV}`);
  await page.reload();
  await page.locator("[data-action=plan-call]").first().click();
  const form = page.locator("form[data-form=plan-call]");
  const day = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
  await form.locator("[name=day]").fill(day);
  await form.locator("[name=time]").fill("10:00");
  // Typed in Nairobi time (the browser's), shown for the professional in Singapore: 5 hours later.
  await expect(form.locator(".plan-preview")).toContainText("15:00");
  await form.locator("[name=link]").fill("https://evil.example.com/x");
  await form.locator("[type=submit]").click();
  await expect(form.locator(".field-error")).toContainText("Google Meet");
  await form.locator("[name=link]").fill("https://meet.google.com/abc-defg-hij");
  await form.locator("[type=submit]").click();
  await expect(toast(page)).toContainText("can confirm it or suggest another time");
  await expect(page.locator(".call-card.proposed")).toContainText("You proposed a call");
  // The link shows for both sides while the call is only proposed.
  await expect(page.locator(".call-card.proposed .call-link a")).toHaveAttribute("href", "https://meet.google.com/abc-defg-hij");

  await signOut(page);
  await signIn(page, "talent@example.test");
  await page.goto("/#workspace");
  await page.goto(`/#conversation/${CONV}`);
  await expect(page.locator(".call-card.proposed .call-link")).toContainText("meet.google.com/abc-defg-hij");
  await page.goto("/#workspace");
  const turn = page.locator(".jw-card").filter({ hasText: "Confirm your first call" });
  await expect(turn).toContainText("15:00–15:45");
  await expect(turn.locator("a", { hasText: "Join Google Meet" })).toHaveAttribute("href", "https://meet.google.com/abc-defg-hij");
  await turn.locator("[data-action=meeting-confirm]").click();
  await expect(toast(page)).toContainText("Confirmed");
  await page.goto(`/#conversation/${CONV}`);
  await expect(page.locator(".call-card.confirmed")).toContainText("Join Google Meet");
  await expect(page.locator(".call-next")).toContainText("Next call");
  // The Calendar page: the call on its day, and the list filtered to that day.
  await page.goto("/#workspace/calendar");
  await expect(page.locator(".cal-row.ok")).toContainText("15:00–15:45");
  // At the end of a month the call falls in the next one.
  if (!(await page.locator("button.cal-day.has").count())) await page.locator("[data-cal=next]").click();
  await page.locator("button.cal-day.has").first().click();
  await expect(page.locator(".cal-list-head h2")).toContainText("Calls on");
  // The subscription link was removed from the page (14 Dec 2026).
  await expect(page.locator("#cal-feed")).toHaveCount(0);
});

test("the admin hub: lists, reports, timeline and issue tracker in the left menu, and an issue from start to closed", async ({ page }) => {
  await signIn(page, "admin@example.test");
  await page.goto("/#admin");
  const nav = page.locator("#hub-nav");
  const toggle = page.locator(".hub-toggle");
  const openMenu = async () => { if (await toggle.isVisible() && (await toggle.getAttribute("aria-expanded")) === "false") await toggle.click(); };
  await openMenu();
  await expect(nav.locator(".hub-sub a")).toHaveCount(10);
  for (const [name, title] of [["Reports", "Reports"], ["Timeline", "Timeline"], ["Issue tracker", "Issue tracker"]]) {
    await openMenu();
    await nav.getByRole("link", { name, exact: true }).click();
    await expect(page.locator("#main h1")).toHaveText(title);
    await expect(nav.locator("[aria-current]")).toHaveText(name);
  }
  // Quick add, then every field in the side panel.
  await page.goto("/#admin-issues/list");
  await page.locator("[data-quick] [name=title]").fill("A made-up issue for the test");
  await page.locator("[data-quick] button").click();
  await page.locator(".it-news [data-do=edit]").click();
  const panel = page.locator(".it-panel");
  for (const [name, value] of [["gross_impact", 4], ["gross_likelihood", 4], ["net_impact", 4], ["net_likelihood", 3]]) await panel.locator(`[name=${name}][value="${value}"]`).check();
  await panel.getByRole("button", { name: "Save changes" }).click();
  await expect(panel).toHaveCount(0);
  await page.locator("[data-tab=high]").click();
  const card = page.locator(".it-issue");
  await expect(card).toContainText("A made-up issue for the test");
  // An action: added, reworded where it is, done; still done after a reload.
  await card.locator("[data-do=add]").click();
  await card.locator("[data-add] [name=text]").fill("Do the first thing");
  await card.locator("[data-add] .btn").click();
  await card.locator(".it-text").fill("Do the very first thing");
  await card.locator(".it-text").press("Enter");
  await expect(toast(page)).toContainText("Saved");
  await card.locator("input[type=checkbox]").check();
  await expect(card).toContainText("100%");
  await page.waitForTimeout(300);
  await page.goto("/#admin-issues/list?open=1");
  await page.reload();
  await expect(card.locator(".it-text")).toHaveValue("Do the very first thing");
  await expect(card.locator("input[type=checkbox]")).toBeChecked();
  // A priority has its own tab and comes first on the dashboard while it has something left to do.
  await card.locator("[data-do=priority]").click();
  await page.locator("[data-tab=priority]").click();
  await expect(card).toContainText("Not a priority");
  await card.locator("input[type=checkbox]").uncheck();
  await page.waitForTimeout(300);
  await page.goto("/#admin-issues");
  await expect(page.locator(".it-first li").first()).toContainText("Priority");
  // The risk plan: its square in the matrix, before and today; a new score moves it.
  await page.goto("/#admin-issues/risks");
  await expect(page.locator('[data-cell="4,3"]')).toHaveText("1");
  await page.locator('[data-when=gross]').click();
  await expect(page.locator('[data-cell="4,4"]')).toHaveText("1");
  await page.locator('.it-plan [data-score=net_likelihood]').selectOption("1");
  await page.locator('[data-when=net]').click();
  await expect(page.locator('[data-cell="4,1"]')).toHaveText("1");
  // Closed, then deleted.
  await page.goto("/#admin-issues/list?open=1");
  await card.locator("[data-do=toggle]").click();
  await page.locator(".it-news [data-do=follow]").click();
  await expect(card).toContainText("Closed on");
  await card.locator("[data-do=delete]").click();
  await page.locator(".it-ask [data-yes]").click();
  await expect(card).toHaveCount(0);
  // Nobody else can open it.
  await signOut(page);
  await signIn(page, "org@example.test");
  await page.goto("/#admin-issues");
  await expect(page.locator("#main h1")).toHaveText("Administrators only");
  await expect(page.locator("#hub-nav")).toHaveCount(0);
});
