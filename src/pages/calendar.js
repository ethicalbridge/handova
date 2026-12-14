// Calendar (14 Dec 2026): every call the person takes part in, on a month grid in their own time zone, with the
// upcoming calls listed below, and a private link that adds all their Handova calls to Google Calendar, Outlook or
// Apple Calendar (the calendar-feed edge function). Professionals see it at #workspace/calendar; organisations at
// #org/calendar, with their organisation's calls. Data: my_calls(), my_calendar_token(), get_or_create_calendar_token()
// and reset_calendar_token() (20261214130804_calendar_page_and_feed.sql).
import { db, result, e, openDialog, closeDialog, toast, withForm, go } from "../core.js";
import { icon, empty, formEnd, eyebrow } from "../ui.js";
import { t, tf } from "../i18n.js";
import { config } from "../config.js";
import { deviceZone, offsetMinutes, utcLabel, wallClock } from "../tzmath.js";
import { okZone, place, fmt, dayShort, dayLong, hhmm, joinLink, confirmActions, waitingForMe } from "../meetings.js";

const endOf = (m) => Date.parse(m.starts_at) + m.duration_min * 6e4;
const span = (m, tz) => `${hhmm(m.starts_at, tz)}–${hhmm(endOf(m), tz)}`;
const isPast = (m) => endOf(m) <= Date.now();
// ochre: waiting for an answer; teal: confirmed and still to come; grey: everything else.
function stateOf(m) {
  if (m.status === "proposed" && !isPast(m)) return ["prop", waitingForMe(m) ? t("Needs your answer") : t("Waiting for them")];
  if (m.status === "confirmed" && !isPast(m)) return ["ok", t("Confirmed")];
  if (m.status === "confirmed" || m.status === "held") return ["past", t("Held")];
  if (m.status === "not_held") return ["past", t("Didn’t happen")];
  if (m.status === "cancelled") return ["past", t("Cancelled")];
  if (m.status === "declined") return ["past", t("Declined")];
  return ["past", t("Expired")];
}

export async function calendarPage({ organisationId = null } = {}) {
  // The subscription link was taken off the page on 14 Dec 2026 (Julieta): calls are added one by one with
  // "Add to calendar" and the confirmation email's calendar file. subscribeCard() stays below, unused.
  const rows = await result(db.rpc("my_calls")).catch(() => []);
  const tz = (rows || []).map((r) => r.my_tz).find(okZone) || deviceZone() || "UTC";
  const calls = (rows || []).filter((r) => (organisationId ? r.organisation_id === organisationId && r.my_side === "organisation" : r.my_side === "professional")).map((r) => ({ ...r, my_tz: tz, day: wallClock(r.starts_at, tz).day }));
  const html = `<div class="stack cal-page" style="--gap:22px">
    <div class="stack" style="--gap:10px">${eyebrow("Calendar")}<h1 class="ws-title">${t("Your calls")}</h1>
      <p class="muted small cal-tz">${icon("globe", 15)} <span>${tf("Times in your time zone: {city}.", { city: `<span data-no-i18n>${e(place(tz))} (${e(utcLabel(offsetMinutes(tz)))})</span>` })}</span> <a href="#account" data-action="goto-focus" data-href="#account" data-target="time-zone">${t("Change")}</a></p></div>
    <section class="card cal-month" aria-labelledby="cal-title"><div class="cal-bar"><button class="cal-nav" type="button" data-cal="prev" aria-label="${e(t("Previous month"))}">${icon("back", 18)}</button><h2 id="cal-title" aria-live="polite"></h2><button class="cal-nav" type="button" data-cal="next" aria-label="${e(t("Next month"))}">${icon("arrow", 18)}</button><button class="btn secondary sm cal-today" type="button" data-cal="today">${t("Today")}</button></div><div class="cal-grid" role="group" aria-labelledby="cal-title"></div></section>
    <section class="cal-list-wrap" aria-live="polite"></section>
  </div>`;
  return { html, after: () => wire(calls, tz) };
}

function wire(calls, tz) {
  const page = document.querySelector(".cal-page");
  if (!page) return;
  const now = wallClock(Date.now(), tz).day;
  let [y, mo] = now.split("-").map(Number), pick = "";
  const draw = () => {
    page.querySelector("#cal-title").textContent = fmt(Date.UTC(y, mo - 1, 15, 12), "UTC", { month: "long", year: "numeric" });
    page.querySelector(".cal-grid").innerHTML = grid(calls, y, mo, now, pick, tz);
    page.querySelector(".cal-list-wrap").innerHTML = list(calls, pick, tz);
  };
  page.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-cal]");
    if (!b) return;
    const k = b.dataset.cal;
    if (k === "prev" || k === "next") { mo += k === "next" ? 1 : -1; if (mo < 1) { mo = 12; y--; } if (mo > 12) { mo = 1; y++; } }
    else if (k === "today") { [y, mo] = now.split("-").map(Number); pick = ""; }
    else if (k === "day") { pick = pick === b.dataset.day ? "" : b.dataset.day; }
    else if (k === "all") { pick = ""; }
    else if (k === "setup") return setUp(b);
    else if (k === "copy") return copyLink(b.dataset.url);
    else if (k === "reset") return resetDialog();
    else return;
    draw();
    if (k === "day" || k === "all") page.querySelector(".cal-list-wrap h2")?.focus({ preventScroll: false });
  });
  draw();
}

// Monday-first month grid. Days with calls are buttons that show only that day's calls below.
function grid(calls, y, mo, today, pick, tz) {
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate(), lead = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7;
  const names = Array.from({ length: 7 }, (_, i) => fmt(Date.UTC(2024, 0, 1 + i, 12), "UTC", { weekday: "short" }));
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(`<span class="cal-day blank" aria-hidden="true"></span>`);
  for (let d = 1; d <= days; d++) {
    const key = `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`, mine = calls.filter((c) => c.day === key);
    const cls = `cal-day${key === today ? " today" : ""}${mine.length ? " has" : ""}${pick === key ? " picked" : ""}`;
    const label = dayLong(Date.UTC(y, mo - 1, d, 12), "UTC");
    if (!mine.length) { cells.push(`<span class="${cls}"${key === today ? ' aria-current="date"' : ""}><span class="cal-num">${d}</span></span>`); continue; }
    const chips = mine.slice(0, 2).map((c) => `<span class="cal-chip ${stateOf(c)[0]}">${hhmm(c.starts_at, tz)} <span data-no-i18n>${e(c.other_name.split(" ")[0])}</span></span>`).join("") + (mine.length > 2 ? `<span class="cal-more">${tf("+{n} more", { n: String(mine.length - 2) })}</span>` : "");
    const dots = mine.slice(0, 4).map((c) => `<i class="cal-dot ${stateOf(c)[0]}"></i>`).join("");
    cells.push(`<button type="button" class="${cls}" data-cal="day" data-day="${key}" aria-pressed="${pick === key}"${key === today ? ' aria-current="date"' : ""} aria-label="${e(`${label}: ${mine.length === 1 ? t("1 call") : tf("{n} calls", { n: String(mine.length) })}`)}"><span class="cal-num">${d}</span><span class="cal-chips">${chips}</span><span class="cal-dots" aria-hidden="true">${dots}</span></button>`);
  }
  while (cells.length % 7) cells.push(`<span class="cal-day blank" aria-hidden="true"></span>`);
  return `<div class="cal-head" aria-hidden="true">${names.map((n) => `<span>${e(n)}</span>`).join("")}</div><div class="cal-cells">${cells.join("")}</div>`;
}

function row(c, tz) {
  const [cls, label] = stateOf(c), past = cls === "past";
  const theirs = okZone(c.other_tz) && place(c.other_tz) !== place(tz)
    ? `<span class="cal-their">${tf("{time} for {name}, in {city}", { time: `${dayShort(c.starts_at, c.other_tz) !== dayShort(c.starts_at, tz) ? `<b>${e(dayShort(c.starts_at, c.other_tz))}</b>, ` : ""}${hhmm(c.starts_at, c.other_tz)}`, name: `<span data-no-i18n>${e(c.other_name)}</span>`, city: `<span data-no-i18n>${e(place(c.other_tz))}</span>` })}</span>` : "";
  const acts = [
    !past && c.status === "confirmed" ? joinLink(c) : "",
    !past && waitingForMe(c) ? confirmActions(c) : "",
    `<a class="btn secondary sm" href="#conversation/${e(c.conversation_id)}">${t("Open the conversation")}</a>`,
    !past ? `<button class="link-btn" type="button" data-action="meeting-ics" data-id="${e(c.id)}" data-conversation="${e(c.conversation_id)}">${icon("calendar", 15)} <span>${t("Add to calendar")}</span></button>` : "",
  ].join("");
  return `<li class="cal-row ${cls}"><span class="up-tile" aria-hidden="true"><span class="up-mon">${e(fmt(c.starts_at, tz, { month: "short" }).replace(/\.$/, ""))}</span><span class="up-day">${e(fmt(c.starts_at, tz, { day: "numeric" }))}</span></span>
    <div class="cal-row-main"><p class="cal-when"><strong>${e(dayShort(c.starts_at, tz))}, ${span(c, tz)}</strong> <span class="muted">${t("your time")}</span> <span class="cal-pill ${cls}">${label}</span></p>${theirs}
      <span class="cal-who"><span data-no-i18n>${e(c.other_name)}</span> · <span data-no-i18n>${e(c.need_title)}</span></span><div class="cal-acts">${acts}</div></div></li>`;
}

function list(calls, pick, tz) {
  if (!calls.length) return `<div class="card">${empty(t("No calls yet"), t("Calls appear here once you plan one in a conversation, after you have both signed the agreement."))}</div>`;
  if (pick) {
    const day = calls.filter((c) => c.day === pick);
    return `<div class="cal-list-head"><h2 tabindex="-1">${tf("Calls on {date}", { date: e(dayLong(`${pick}T12:00:00Z`, "UTC")) })}</h2><button class="link-btn" type="button" data-cal="all">${t("Show all upcoming calls")}</button></div><ul class="cal-list card">${day.map((c) => row(c, tz)).join("")}</ul>`;
  }
  const next = calls.filter((c) => !isPast(c) && ["proposed", "confirmed", "cancelled"].includes(c.status));
  const before = calls.filter((c) => !next.includes(c)).reverse().slice(0, 20);
  return `<div class="cal-list-head"><h2 tabindex="-1">${t("Upcoming calls")}</h2></div>${next.length ? `<ul class="cal-list card">${next.map((c) => row(c, tz)).join("")}</ul>` : `<div class="card">${empty(t("Nothing planned"), t("Calls appear here once you plan one in a conversation, after you have both signed the agreement."))}</div>`}
    ${before.length ? `<details class="cal-earlier"><summary>${tf("Earlier calls ({n})", { n: String(before.length) })}</summary><ul class="cal-list card">${before.map((c) => row(c, tz)).join("")}</ul></details>` : ""}`;
}

// ---------- the subscription link ----------
const feedUrl = (token) => `${config.supabaseUrl}/functions/v1/calendar-feed?t=${token}`;
function subscribeCard(token) {
  const head = `<h2>${t("Add all my Handova calls to Google Calendar, Outlook or Apple")}</h2><p class="muted">${t("Your calendar app keeps them up to date: new, changed and cancelled calls appear on their own.")}</p>`;
  if (!token) return `${head}<p class="small muted">${t("This makes a private link to your calls. Anyone with the link can see their times, who they are with, and the call links, so keep it to yourself.")}</p><div><button class="btn sm" type="button" data-cal="setup">${icon("calendar", 16)}<span>${t("Set up my calendar link")}</span></button></div>`;
  const https = feedUrl(token), webcal = https.replace(/^https:/, "webcal:");
  const ext = `<span class="visually-hidden"> ${t("(opens in a new tab)")}</span>`;
  return `${head}<div class="cal-sub-btns">
      <a class="btn sm" href="${e(`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`)}" target="_blank" rel="noopener noreferrer">${t("Add to Google Calendar")}${ext}</a>
      <a class="btn secondary sm" href="${e(webcal)}">${t("Outlook")}</a>
      <a class="btn secondary sm" href="${e(webcal)}">${t("Apple / other")}</a></div>
    <p class="small muted">${t("Outlook on the web: choose Add calendar, then Subscribe from web, and paste the link.")}</p>
    <div class="cal-sub-link"><label class="visually-hidden" for="cal-feed">${t("Your calendar link")}</label><input id="cal-feed" type="text" readonly value="${e(https)}" data-no-i18n><button class="btn secondary sm" type="button" data-cal="copy" data-url="${e(https)}">${t("Copy link")}</button><button class="link-btn" type="button" data-cal="reset">${t("Reset link")}</button></div>
    <p class="small muted">${t("Google checks for changes every few hours. The email for each confirmed call adds it straight away.")}</p>
    <p class="small muted">${icon("lock", 14, "#0f6f63")} <span>${t("Anyone with this link can see your calls. If you shared it by mistake, reset it.")}</span></p>`;
}
async function setUp(btn) {
  btn.disabled = true;
  try {
    const token = await result(db.rpc("get_or_create_calendar_token"));
    document.getElementById("cal-sub").innerHTML = subscribeCard(token);
    toast(t("Your calendar link is ready."));
  } catch { btn.disabled = false; toast(t("Something went wrong. Please try again."), true); }
}
async function copyLink(url) {
  try { await navigator.clipboard.writeText(url); toast(t("Link copied.")); }
  catch { const i = document.getElementById("cal-feed"); i?.select(); toast(t("Select the link and copy it.")); }
}
function resetDialog() {
  openDialog(t("Reset your calendar link?"), `<form class="form" data-form="calendar-reset"><p>${t("You get a new link. Calendars subscribed with the old one stop updating, so add the new link to them again.")}</p>${formEnd("Reset link", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitReset(form) {
  await withForm(form, async () => {
    await result(db.rpc("reset_calendar_token"));
    closeDialog();
    toast(t("Done. Your calendar link has changed."));
    go(location.hash);
  });
}
