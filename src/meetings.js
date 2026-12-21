// Calls planned in the conversation (14 Dec 2026). Either side of a signed contribution proposes a day and time;
// each person sees it in their own time zone with the other person's time beside it. The other side confirms,
// suggests another time or says they can't make it. Confirmed calls can be joined and added to a calendar.
// Data: the meetings table (read by the two sides only) and the server functions in 20261214120620_meetings.sql.
// Each change posts a Handova line in the conversation (messages.meeting_id), so chats refresh on their own.
import { db, state, result, e, openDialog, closeDialog, toast, go, withForm, val, fieldError } from "./core.js";
import { icon, field, formEnd } from "./ui.js";
import { t, tf, locale } from "./i18n.js";
import { deviceZone, offsetMinutes, cityName, zonedToUtc, wallClock, utcLabel } from "./tzmath.js";
import { zoneSelect } from "./tz.js";

// Only links from these services are accepted for calls, and become clickable in Messages.
export const CALL_HOSTS = ["meet.google.com", "zoom.us", "teams.microsoft.com", "teams.live.com", "meet.jit.si", "whereby.com"];
const SERVICE = { "meet.google.com": "Google Meet", "zoom.us": "Zoom", "teams.microsoft.com": "Microsoft Teams", "teams.live.com": "Microsoft Teams", "meet.jit.si": "Jitsi", "whereby.com": "Whereby" };
const hostOf = (url) => { try { const u = new URL(url); return u.protocol === "https:" && !u.username && !u.password ? u.hostname.toLowerCase() : ""; } catch { return ""; } };
const callHost = (url) => { const h = hostOf(url); return CALL_HOSTS.find((c) => h === c || h.endsWith("." + c)) || ""; };
export const callLinkOk = (url) => String(url).length <= 300 && !!callHost(url);
export const serviceName = (url) => SERVICE[callHost(url)] || "";

// ---------- times ----------
export const okZone = (tz) => !!tz && offsetMinutes(tz) != null;
const zone = (tz) => (okZone(tz) ? tz : "UTC");
export const fmt = (at, tz, o) => new Intl.DateTimeFormat(locale(), { timeZone: zone(tz), ...o }).format(new Date(at));
export const dayShort = (at, tz) => fmt(at, tz, { weekday: "short", day: "numeric", month: "short" });
export const dayLong = (at, tz) => fmt(at, tz, { weekday: "long", day: "numeric", month: "long" });
export const hhmm = (at, tz) => fmt(at, tz, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const endOf = (m) => new Date(Date.parse(m.starts_at) + m.duration_min * 6e4);
const span = (m, tz) => `${hhmm(m.starts_at, tz)}–${hhmm(endOf(m), tz)}`;
export const place = (tz) => (okZone(tz) ? cityName(tz) : "UTC");
const isFuture = (m) => endOf(m).getTime() > Date.now();
const firstName = (s) => String(s || "").split(" ")[0];
// The other side, as written in short: a person by first name, an organisation by its full name.
const short = (ctx) => (ctx.side === "organisation" ? firstName(ctx.otherName) : ctx.otherName || "");

// ---------- one conversation's calls ----------
// ctx: { id, side, myTz, otherTz, otherName, live, list }
export async function loadCalls(c, { live = null, tzs = null } = {}) {
  const side = c.user_id === state.user?.id ? "professional" : "organisation";
  const [list, z, eng] = await Promise.all([
    result(db.from("meetings").select("*").eq("conversation_id", c.id).order("starts_at")).catch(() => []),
    tzs || result(db.rpc("party_time_zones", { p_conversation: c.id })).then((r) => (Array.isArray(r) ? r[0] : r) || {}).catch(() => ({})),
    live === null ? result(db.from("engagements").select("id,status,first_call_at").eq("need_id", c.need_id).eq("user_id", c.user_id).eq("status", "active").maybeSingle()).catch(() => null) : null,
  ]);
  const otherName = side === "professional" ? c.need?.organisation?.name || t("the organisation") : c.person?.name || t("the professional");
  return { id: c.id, side, list: list || [], tzs: z, myTz: okZone(z.mine) ? z.mine : deviceZone() || "UTC", otherTz: side === "professional" ? z.organisation : z.professional,
    otherName, live: live === null ? !!eng : live, engagement: eng };
}

// The call to show in the "Next call" bar: one waiting for my answer, then the next confirmed one, then mine waiting.
export function nextCall(ctx) {
  const open = ctx.list.filter((m) => isFuture(m));
  return open.find((m) => m.status === "proposed" && m.proposed_side !== ctx.side)
    || open.filter((m) => m.status === "confirmed").sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0]
    || open.find((m) => m.status === "proposed");
}

const pillHtml = (text, tone) => `<span class="call-pill ${tone}">${text}</span>`;
function heading(m, ctx) {
  const other = `<span data-no-i18n>${e(short(ctx))}</span>`, mine = m.proposed_side === ctx.side;
  const now = Date.parse(m.starts_at) <= Date.now() && isFuture(m);
  switch (m.status) {
    case "proposed": return mine ? [t("You proposed a call"), pillHtml(tf("Waiting for {name}", { name: other }), "wait")] : [m.replaces_id ? tf("{name} suggested a new time", { name: other }) : tf("{name} proposed a call", { name: other }), pillHtml(t("Waiting for you"), "you")];
    case "confirmed": return isFuture(m) ? [t("Call confirmed"), pillHtml(now ? t("Happening now") : t("Confirmed"), "ok")] : [t("Call held"), pillHtml(t("Held"), "past")];
    case "held": return [t("Call held"), pillHtml(t("Held"), "past")];
    case "declined": return [t("Proposed time declined"), pillHtml(t("Declined"), "past")];
    case "replaced": return [t("Replaced by a new time"), pillHtml(t("Replaced"), "past")];
    case "cancelled": return [t("Call cancelled"), pillHtml(t("Cancelled"), "past")];
    case "expired": return [t("Not answered in time"), pillHtml(t("Expired"), "past")];
    case "not_held": return [t("The call didn’t happen"), pillHtml(t("Didn’t happen"), "past")];
    default: return [t("Call"), ""];
  }
}
// Your time and the other side's, side by side. The other side's day is marked when it differs.
function zonesHtml(m, ctx) {
  const myDay = dayShort(m.starts_at, ctx.myTz);
  const me = `<div class="call-zone me"><span class="call-zone-who">${tf("Your time · {city}", { city: `<span data-no-i18n>${e(place(ctx.myTz))}</span>` })}</span><strong>${span(m, ctx.myTz)}</strong><span class="call-zone-day">${e(myDay)}</span></div>`;
  if (!okZone(ctx.otherTz) || offsetMinutes(ctx.otherTz, new Date(m.starts_at)) === offsetMinutes(ctx.myTz, new Date(m.starts_at)) && place(ctx.otherTz) === place(ctx.myTz)) {
    const note = okZone(ctx.otherTz) ? "" : `<p class="call-zone-note small muted">${tf("{name} hasn’t set a time zone yet, so only your time is shown.", { name: `<span data-no-i18n>${e(short(ctx))}</span>` })}</p>`;
    return `<div class="call-zones one">${me}</div>${note}`;
  }
  const theirDay = dayShort(m.starts_at, ctx.otherTz);
  return `<div class="call-zones">${me}<div class="call-zone"><span class="call-zone-who"><span data-no-i18n>${e(short(ctx))} · ${e(place(ctx.otherTz))}</span></span><strong>${span(m, ctx.otherTz)}</strong><span class="call-zone-day${theirDay !== myDay ? " shift" : ""}">${e(theirDay)}</span></div></div>`;
}
// The call link itself, clickable for both sides as soon as it is added, even before the time is confirmed.
const shortLink = (url) => url.replace(/^https:\/\//, "").replace(/\/$/, "");
const linkFact = (m) => (m.link && callLinkOk(m.link)
  ? `<span class="call-link">${icon("video", 16)}<a href="${e(m.link)}" target="_blank" rel="noopener noreferrer" data-no-i18n>${e(serviceName(m.link))} · ${e(shortLink(m.link))}</a><span class="visually-hidden">${t("(opens in a new tab)")}</span></span>`
  : m.link ? `<span>${icon("video", 16)}<span data-no-i18n>${e(serviceName(m.link))}</span></span>` : `<span>${icon("video", 16)}<span>No call link yet</span></span>`);
const joinBtn = (m, cls = "btn sm") => (m.link && callLinkOk(m.link) ? `<a class="${cls}" href="${e(m.link)}" target="_blank" rel="noopener noreferrer">${icon("video", 16)}<span>${tf("Join {service}", { service: `<span data-no-i18n>${e(serviceName(m.link))}</span>` })}</span><span class="visually-hidden">${t("(opens in a new tab)")}</span></a>` : "");

// The full card, in the conversation page.
export function callCard(m, ctx, { compact = false } = {}) {
  if (compact) return compactCard(m, ctx);
  const [title, pill] = heading(m, ctx), active = ["proposed", "confirmed"].includes(m.status) && isFuture(m), mine = m.proposed_side === ctx.side;
  if (!active) return `<article class="call-card past" aria-label="${e(t("Call"))}"><div class="call-top"><span>${icon("calendar", 16)}<span>${title}</span></span>${pill}</div><div class="call-body"><p class="call-line">${e(dayShort(m.starts_at, ctx.myTz))}, ${span(m, ctx.myTz)} <span class="muted">${t("your time")}</span></p></div></article>`;
  let actions = "";
  if (m.status === "proposed" && !mine && ctx.live) actions = `<button class="btn sm" type="button" data-action="meeting-confirm" data-id="${e(m.id)}">${icon("check", 16)}<span>Confirm this time</span></button><button class="btn secondary sm" type="button" data-action="plan-call" data-id="${e(ctx.id)}" data-replaces="${e(m.id)}">Suggest another time</button><button class="link-btn" type="button" data-action="meeting-decline" data-id="${e(m.id)}">I can’t make it</button>`;
  else if (m.status === "proposed" && ctx.live) actions = `<button class="btn secondary sm" type="button" data-action="plan-call" data-id="${e(ctx.id)}" data-replaces="${e(m.id)}">Change the time</button><button class="link-btn" type="button" data-action="meeting-link" data-id="${e(m.id)}">${m.link ? "Change the link" : "Add a call link"}</button><button class="link-btn" type="button" data-action="meeting-cancel" data-id="${e(m.id)}" data-proposal="1">Withdraw</button>`;
  else if (m.status === "confirmed") actions = `${joinBtn(m)}${ctx.live ? `<button class="btn secondary sm" type="button" data-action="plan-call" data-id="${e(ctx.id)}" data-replaces="${e(m.id)}">Change the time</button><button class="link-btn" type="button" data-action="meeting-link" data-id="${e(m.id)}">${m.link ? "Change the link" : "Add a call link"}</button>` : ""}<button class="link-btn" type="button" data-action="meeting-cancel" data-id="${e(m.id)}">Cancel the call</button>`;
  const cal = m.status === "confirmed" ? `<div class="call-cal"><span class="small muted">Add to calendar:</span> ${calendarLinks(m, ctx)}</div><p class="call-remind small muted">${icon("bell", 14)} <span>We’ll email you both 24 hours and 1 hour before.</span></p>` : "";
  return `<article class="call-card ${m.status}${m.status === "proposed" && !mine ? " for-you" : ""}" aria-label="${e(t("Call"))}">
    <div class="call-top"><span>${icon("calendar", 16)}<span>${title}</span></span>${pill}</div>
    <div class="call-body"><p class="call-day">${e(dayLong(m.starts_at, ctx.myTz))}</p>${zonesHtml(m, ctx)}
      <p class="call-facts"><span>${icon("clock", 16)}<span>${tf("{n} minutes", { n: String(m.duration_min) })}</span></span>${linkFact(m)}</p>
      ${m.note ? `<p class="call-note" data-no-i18n>${e(m.note)}</p>` : ""}
      ${actions ? `<div class="call-actions">${actions}</div>` : ""}${cal}</div></article>`;
}

// The small card in a chat window (336 px wide): the essentials and one or two buttons.
function compactCard(m, ctx) {
  const [title, pill] = heading(m, ctx), active = ["proposed", "confirmed"].includes(m.status) && isFuture(m), mine = m.proposed_side === ctx.side;
  const their = okZone(ctx.otherTz) && place(ctx.otherTz) !== place(ctx.myTz) ? `<span class="call-their">${tf("Your time · {time} for {name}", { time: `${hhmm(m.starts_at, ctx.otherTz)}${dayShort(m.starts_at, ctx.otherTz) !== dayShort(m.starts_at, ctx.myTz) ? ` (${e(dayShort(m.starts_at, ctx.otherTz))})` : ""}`, name: `<span data-no-i18n>${e(short(ctx))}</span>` })}</span>` : `<span class="call-their">${t("Your time")}</span>`;
  let actions = "";
  if (active && m.status === "proposed" && !mine && ctx.live) actions = `<button class="btn sm" type="button" data-action="meeting-confirm" data-id="${e(m.id)}">${icon("check", 15)}<span>Confirm</span></button><button class="btn secondary sm" type="button" data-action="plan-call-open" data-id="${e(ctx.id)}" data-replaces="${e(m.id)}">Other time</button>`;
  else if (active && m.status === "confirmed") actions = `${joinBtn(m, "btn sm")}<button class="btn secondary sm" type="button" data-action="meeting-ics" data-id="${e(m.id)}" data-conversation="${e(ctx.id)}">${icon("calendar", 15)}<span>Calendar</span></button>`;
  return `<article class="call-card compact ${m.status}${active ? "" : " past"}${m.status === "proposed" && !mine ? " for-you" : ""}" aria-label="${e(t("Call"))}"><div class="call-top"><span><span>${title}</span></span>${active ? "" : pill}</div>
    <div class="call-body"><strong class="call-when">${e(dayShort(m.starts_at, ctx.myTz))}, ${span(m, ctx.myTz)}</strong>${active ? `${their}<span class="call-facts">${linkFact(m)}<span>${tf("{n} min", { n: String(m.duration_min) })}</span></span>` : ""}${actions ? `<div class="call-actions">${actions}</div>` : ""}</div></article>`;
}

// One line for each later change, in Handova's voice.
export function callLine(msg, timeText) {
  return `<div class="chat-system call-line"><span class="small"><strong>Handova</strong> · ${e(timeText)}</span><p>${icon("calendar", 15)}<span>${e(t(msg.body || ""))}</span></p></div>`;
}

// The bar under the conversation's title: the one call that matters now.
export function nextBar(ctx, { compact = false } = {}) {
  const m = nextCall(ctx);
  if (!m) return "";
  const when = `${e(dayShort(m.starts_at, ctx.myTz))}, ${span(m, ctx.myTz)}`;
  const theirs = okZone(ctx.otherTz) && place(ctx.otherTz) !== place(ctx.myTz) ? ` <span class="muted">· ${tf("{time} for {name}", { time: hhmm(m.starts_at, ctx.otherTz), name: `<span data-no-i18n>${e(short(ctx))}</span>` })}</span>` : "";
  if (compact) {
    const text = m.status === "confirmed" ? tf("Next call: {when}", { when }) : m.proposed_side !== ctx.side ? tf("Call proposed: {when}. Needs your answer", { when }) : tf("You proposed {when}", { when });
    return `<div class="cw-next ${m.status === "proposed" && m.proposed_side !== ctx.side ? "you" : ""}">${icon("calendar", 14)}<span>${text}</span></div>`;
  }
  const lead = m.status === "confirmed" ? tf("Next call: {when}", { when: `<strong>${when}</strong>` }) : m.proposed_side !== ctx.side ? tf("{name} proposed a call: {when}", { name: `<span data-no-i18n>${e(short(ctx))}</span>`, when: `<strong>${when}</strong>` }) : tf("You proposed a call: {when}", { when: `<strong>${when}</strong>` });
  const acts = m.status === "confirmed" ? `${joinBtn(m)}<button class="btn secondary sm" type="button" data-action="meeting-ics" data-id="${e(m.id)}" data-conversation="${e(ctx.id)}">${icon("calendar", 15)}<span>Add to calendar</span></button>`
    : m.proposed_side !== ctx.side && ctx.live ? `<button class="btn sm" type="button" data-action="meeting-confirm" data-id="${e(m.id)}">${icon("check", 15)}<span>Confirm</span></button>` : `<span class="small muted">${tf("Waiting for {name}", { name: `<span data-no-i18n>${e(short(ctx))}</span>` })}</span>`;
  return `<div class="call-next ${m.status}${m.status === "proposed" && m.proposed_side !== ctx.side ? " for-you" : ""}"><p>${icon("calendar", 18)}<span>${lead} <span class="muted">${t("your time")}</span>${theirs}</span></p><div class="call-next-acts">${acts}</div></div>`;
}

// ---------- calendars ----------
const icsStamp = (d) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsText = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const site = () => `${location.origin}${location.pathname}`;
function calendarInfo(m, ctx) {
  const title = tf("Handova call: {name}", { name: ctx.otherName }), messages = `${site()}#conversation/${ctx.id}`;
  return { title, details: `${t("Planned on Handova.")}${m.link ? ` ${t("Join:")} ${m.link}` : ""} ${t("Messages:")} ${messages}`, start: new Date(m.starts_at), end: endOf(m) };
}
function calendarLinks(m, ctx) {
  const c = calendarInfo(m, ctx), where = m.link ? { location: m.link } : {};
  const google = "https://calendar.google.com/calendar/render?" + new URLSearchParams({ action: "TEMPLATE", text: c.title, dates: `${icsStamp(c.start)}/${icsStamp(c.end)}`, details: c.details, ...where });
  const outlook = "https://outlook.live.com/calendar/0/action/compose?" + new URLSearchParams({ rru: "addevent", subject: c.title, startdt: c.start.toISOString(), enddt: c.end.toISOString(), body: c.details, ...where });
  const ext = `<span class="visually-hidden">${t("(opens in a new tab)")}</span>`;
  return `<a class="chip-link" href="${e(google)}" target="_blank" rel="noopener noreferrer">Google Calendar${ext}</a><a class="chip-link" href="${e(outlook)}" target="_blank" rel="noopener noreferrer">Outlook${ext}</a><button class="chip-link" type="button" data-action="meeting-ics" data-id="${e(m.id)}" data-conversation="${e(ctx.id)}">Apple or other (.ics)</button>`;
}
export async function downloadIcs(id, conversationId) {
  const m = await result(db.from("meetings").select("*").eq("id", id).maybeSingle());
  if (!m) return toast(t("This call isn’t available."), true);
  const c = await result(db.from("conversations").select("id,user_id,need_id, need:needs(organisation:organisations(name)), person:profiles(user_id,name)").eq("id", conversationId || m.conversation_id).maybeSingle());
  const ctx = { id: c.id, otherName: c.user_id === state.user.id ? c.need?.organisation?.name || "" : c.person?.name || "" };
  const info = calendarInfo(m, ctx);
  const fold = (l) => (l.length <= 74 ? l : l.match(/.{1,74}/g).join("\r\n "));
  const text = ["BEGIN:VCALENDAR", "PRODID:-//Handova//Calls//EN", "VERSION:2.0", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT", `UID:${m.ics_uid}@handova.org`, `SEQUENCE:${m.sequence}`,
    `DTSTAMP:${icsStamp(new Date())}`, `DTSTART:${icsStamp(info.start)}`, `DTEND:${icsStamp(info.end)}`, `SUMMARY:${icsText(info.title)}`, `DESCRIPTION:${icsText(info.details)}`,
    ...(m.link ? [`LOCATION:${icsText(m.link)}`, `URL:${m.link}`] : []), `STATUS:${m.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`, "END:VEVENT", "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "handova-call.ics" });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast(t("Calendar file downloaded. Open it to add the call to your calendar."));
}

// ---------- planning a call ----------
const PLAN_KEY = "hv-plan-call";
// Links elsewhere (workspace, agreement, chat windows) open the conversation with the form ready.
export function askToPlan(replaces = "") { try { sessionStorage.setItem(PLAN_KEY, JSON.stringify({ replaces })); } catch {} }
export function takePlanRequest() { try { const v = sessionStorage.getItem(PLAN_KEY); sessionStorage.removeItem(PLAN_KEY); return v ? JSON.parse(v) : null; } catch { return null; } }

let planCtx = null;
export async function openPlanForm(conversationId, replacesId = "") {
  const c = await result(db.from("conversations").select("id,user_id,need_id,status, need:needs(title,organisation:organisations(name)), person:profiles(user_id,name)").eq("id", conversationId).maybeSingle()).catch(() => null);
  if (!c) return toast(t("This conversation isn’t available."), true);
  const ctx = await loadCalls(c);
  if (!ctx.live) return toast(t("You can plan calls once you have both signed."), true);
  const old = replacesId ? ctx.list.find((m) => m.id === replacesId) : null;
  planCtx = ctx;
  const other = short(ctx), otherOk = okZone(ctx.otherTz);
  const start = old ? wallClock(old.starts_at, ctx.myTz) : { day: wallClock(Date.now() + 864e5, ctx.myTz).day, time: "" };
  const dur = old?.duration_min || (ctx.engagement?.first_call_at ? 30 : 45);
  const today = wallClock(Date.now(), ctx.myTz).day, last = wallClock(Date.now() + 89 * 864e5, ctx.myTz).day;
  const radio = (name, value, label, checked, extra = "") => `<label class="seg-opt"><input type="radio" name="${name}" value="${e(value)}"${checked ? " checked" : ""}${extra}><span>${label}</span></label>`;
  openDialog(old ? (old.proposed_side === ctx.side ? t("Change the time") : t("Suggest another time")) : t("Plan a call"), `<form class="form plan-form" data-form="plan-call" data-id="${e(ctx.id)}" data-replaces="${e(old?.id || "")}" novalidate>
    <p class="small muted">${tf("With {name}. Each of you sees the time in your own time zone.", { name: `<span data-no-i18n>${e(ctx.otherName)}</span>` })}</p>
    <div class="plan-two">${field("day", "Day", { type: "date", required: true, value: start.day, attrs: `min="${today}" max="${last}"` })}${field("time", "Start time", { type: "time", required: true, value: start.time, attrs: 'step="300"' })}</div>
    <fieldset class="seg"><legend>This time is in</legend><div class="seg-row">
      ${radio("entered", "mine", tf("My time · {city}", { city: `<span data-no-i18n>${e(place(ctx.myTz))}</span>` }), true)}
      ${otherOk ? radio("entered", "other", tf("{name}’s time · {city}", { name: `<span data-no-i18n>${e(other)}</span>`, city: `<span data-no-i18n>${e(place(ctx.otherTz))}</span>` }), false) : ""}
      ${radio("entered", "another", t("Another city"), false)}</div>
      <div class="plan-another" hidden>${zoneSelect("plan_tz", "City", "", { empty: "Choose a city" })}</div></fieldset>
    <fieldset class="seg"><legend>How long</legend><div class="seg-row">${[30, 45, 60, 90].map((n) => radio("duration", String(n), n === 60 ? t("1 hour") : n === 90 ? t("1 hour 30") : tf("{n} min", { n: String(n) }), n === dur)).join("")}</div></fieldset>
    <div class="plan-preview" aria-live="polite"></div>
    ${field("link", "Video call link", { type: "url", value: old?.link || "", attrs: 'maxlength="300" inputmode="url" placeholder="https://meet.google.com/…"', hint: `${t("Google Meet, Zoom, Microsoft Teams, Jitsi or Whereby. Optional: you can add it later.")} <a href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer">${t("Create a Google Meet link")}<span class="visually-hidden"> ${t("(opens in a new tab)")}</span></a>` })}
    ${field("note", "What you want to cover", { type: "textarea", value: old?.note || "", attrs: 'maxlength="300" rows="2"', hint: "Optional, up to 300 characters." })}
    <p class="small muted plan-priv">${icon("lock", 14, "#0f6f63")} <span>${tf("Only you, {name} and the people on each side’s Handova account can see this. Keep phone numbers and personal details out of the note.", { name: `<span data-no-i18n>${e(other)}</span>` })}</span></p>
    ${formEnd(old ? "Send the new time" : "Send proposal", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
  const form = document.querySelector('#dialog form[data-form="plan-call"]');
  if (!form) return;
  const update = () => planPreview(form);
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  update();
}
// The moment the form describes, and the time zone it was typed in.
function planMoment(form) {
  const ctx = planCtx, entered = form.querySelector('input[name="entered"]:checked')?.value || "mine";
  const tz = entered === "other" ? ctx.otherTz : entered === "another" ? form.elements.plan_tz.value : ctx.myTz;
  form.querySelector(".plan-another").hidden = entered !== "another";
  const at = tz && okZone(tz) ? zonedToUtc(form.elements.day.value, form.elements.time.value, tz) : null;
  return { at, tz, duration: Number(form.querySelector('input[name="duration"]:checked')?.value || 45) };
}
function planPreview(form) {
  const box = form.querySelector(".plan-preview"), ctx = planCtx;
  const { at, duration } = planMoment(form);
  if (!at) { box.innerHTML = `<p class="small muted">${t("Choose a day and a start time to see it for each of you.")}</p>`; return; }
  const m = { starts_at: at.toISOString(), duration_min: duration };
  const late = (tz) => { const h = Number(hhmm(at, tz).slice(0, 2)); return h < 7 || h >= 21; };
  const warn = [];
  if (at.getTime() < Date.now() + 30 * 6e4) warn.push(t("Choose a time at least 30 minutes from now."));
  if (okZone(ctx.otherTz) && late(ctx.otherTz)) warn.push(tf("That’s {time} for {name}. Is that all right for them?", { time: hhmm(at, ctx.otherTz), name: `<span data-no-i18n>${e(short(ctx))}</span>` }));
  if (late(ctx.myTz)) warn.push(tf("That’s {time} for you.", { time: hhmm(at, ctx.myTz) }));
  box.innerHTML = `<p class="plan-preview-h">${t("How it looks for each of you")}</p>${zonesHtml(m, ctx)}${warn.length ? warn.map((w) => `<p class="plan-warn">${icon("alert", 15)}<span>${w}</span></p>`).join("") : okZone(ctx.otherTz) ? `<p class="plan-ok">${icon("check", 15)}<span>${t("Between 7:00 and 21:00 for both of you.")}</span></p>` : ""}`;
}
export async function submitPlan(form) {
  await withForm(form, async (fd) => {
    const { at, tz, duration } = planMoment(form);
    if (!form.elements.day.value) throw fieldError(form.elements.day, "Choose a day.");
    if (!form.elements.time.value) throw fieldError(form.elements.time, "Choose a start time.");
    if (!tz) throw fieldError(form.elements.plan_tz, "Choose the city this time is in.");
    if (!at || at.getTime() < Date.now() + 30 * 6e4) throw fieldError(form.elements.time, "Choose a time at least 30 minutes from now.");
    const link = val(fd, "link");
    if (link && !callLinkOk(link)) throw fieldError(form.elements.link, "Use a call link from Google Meet, Zoom, Microsoft Teams, Jitsi or Whereby, starting with https://");
    await result(db.rpc("propose_meeting", { p_conversation: form.dataset.id, p_starts_at: at.toISOString(), p_duration: duration, p_entered_tz: tz, p_link: link, p_note: val(fd, "note"), p_replaces: form.dataset.replaces || null }));
    closeDialog();
    toast(tf("Sent. {name} can confirm it or suggest another time.", { name: short(planCtx || {}) }));
    await afterChange();
  });
}

// ---------- answering, cancelling, links ----------
export async function respond(id, answer) {
  try {
    await result(db.rpc("respond_meeting", { p_meeting: id, p_answer: answer }));
    toast(answer === "confirm" ? t("Confirmed. You’ll both get an email with a calendar file.") : t("Answered. You can suggest another time in the conversation."));
  } catch (err) { const { errorMessage } = await import("./core.js"); toast(t(errorMessage(err)), true); }
  await afterChange();
}
export function cancelDialog(id, proposal) {
  openDialog(proposal ? t("Withdraw this proposal?") : t("Cancel this call?"), `<form class="form" data-form="meeting-cancel" data-id="${e(id)}"><p>${proposal ? t("The other side is told that you withdrew it.") : t("The other side is told by email, and the call is taken out of calendars that added it from our email.")}</p>${formEnd(proposal ? "Withdraw" : "Cancel the call", `<button class="btn secondary" type="button" data-action="close">Keep it</button>`)}</form>`);
}
export async function submitCancel(form) {
  await withForm(form, async () => {
    await result(db.rpc("cancel_meeting", { p_meeting: form.dataset.id }));
    closeDialog();
    toast(t("Done. The other side has been told."));
    await afterChange();
  });
}
export async function linkDialog(id) {
  const m = await result(db.from("meetings").select("id,link").eq("id", id).maybeSingle()).catch(() => null);
  if (!m) return toast(t("This call isn’t available."), true);
  openDialog(m.link ? t("Change the call link") : t("Add a call link"), `<form class="form" data-form="meeting-link" data-id="${e(id)}" novalidate>${field("link", "Video call link", { type: "url", value: m.link || "", attrs: 'maxlength="300" inputmode="url" placeholder="https://meet.google.com/…"', hint: `${t("Google Meet, Zoom, Microsoft Teams, Jitsi or Whereby.")} <a href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer">${t("Create a Google Meet link")}<span class="visually-hidden"> ${t("(opens in a new tab)")}</span></a>` })}${formEnd("Save the link", `<button class="btn secondary" type="button" data-action="close">Cancel</button>`)}</form>`);
}
export async function submitLink(form) {
  await withForm(form, async (fd) => {
    const link = val(fd, "link");
    if (link && !callLinkOk(link)) throw fieldError(form.elements.link, "Use a call link from Google Meet, Zoom, Microsoft Teams, Jitsi or Whereby, starting with https://");
    await result(db.rpc("update_meeting_link", { p_meeting: form.dataset.id, p_link: link }));
    closeDialog();
    toast(t("Saved. The other side has been told."));
    await afterChange();
  });
}

// After a change: the conversation page and any chat windows show it at once; other pages are drawn again.
let refreshers = [];
export const onCallsChanged = (fn) => { refreshers = refreshers.filter((f) => f !== fn).concat(fn); };
async function afterChange() {
  for (const f of refreshers) { try { await f(); } catch {} }
  if (!location.hash.startsWith("#conversation/")) go(location.hash);
}

// ---------- workspace ----------
// Rows from my_upcoming_calls(): my time zone falls back to this device's.
export async function upcomingCalls() {
  const rows = await result(db.rpc("my_upcoming_calls")).catch(() => []);
  return (rows || []).map((r) => ({ ...r, my_tz: okZone(r.my_tz) ? r.my_tz : deviceZone() || "UTC" }));
}
const rowCtx = (r) => ({ id: r.conversation_id, side: r.my_side, myTz: r.my_tz, otherTz: r.other_tz, otherName: r.other_name, live: true, list: [] });
export const waitingForMe = (r) => r.status === "proposed" && r.proposed_side !== r.my_side;
// The "Upcoming calls" box beside the workspace.
export function upcomingBox(rows, { limit = 5 } = {}) {
  if (!rows.length) return "";
  const li = rows.slice(0, limit).map((r) => {
    const mon = fmt(r.starts_at, r.my_tz, { month: "short" }).replace(/\.$/, ""), day = fmt(r.starts_at, r.my_tz, { day: "numeric" });
    const state = r.status === "confirmed" ? t("Confirmed") : waitingForMe(r) ? t("Needs your answer") : t("Waiting for them");
    const their = okZone(r.other_tz) && place(r.other_tz) !== place(r.my_tz) ? `<span class="up-their">${tf("{time} in {city}", { time: `${dayShort(r.starts_at, r.other_tz) !== dayShort(r.starts_at, r.my_tz) ? `<b>${e(dayShort(r.starts_at, r.other_tz))}</b>, ` : ""}${hhmm(r.starts_at, r.other_tz)}`, city: `<span data-no-i18n>${e(place(r.other_tz))}</span>` })}</span>` : "";
    return `<li class="up-row${r.status === "proposed" ? " prop" : ""}"><span class="up-tile" aria-hidden="true"><span class="up-mon">${e(mon)}</span><span class="up-day">${e(day)}</span></span><a class="up-text" href="#conversation/${e(r.conversation_id)}"><strong>${span(r, r.my_tz)} · <span class="up-state">${state}</span></strong><span class="up-who" data-no-i18n>${e(r.other_name)}</span>${their}<span class="visually-hidden">${e(dayLong(r.starts_at, r.my_tz))}</span></a></li>`;
  }).join("");
  return `<section class="card jw-box up-box"><h2>Upcoming calls</h2><ul class="up-list">${li}</ul><p class="up-foot small muted">${icon("globe", 14)} <span>${tf("Times in your time zone: {city}.", { city: `<span data-no-i18n>${e(place(rows[0].my_tz))} (${e(utcLabel(offsetMinutes(rows[0].my_tz)))})</span>` })}</span> <a href="#account" data-action="goto-focus" data-href="#account" data-target="time-zone">${t("Change")}</a></p></section>`;
}
// Both times for one call, for workspace items.
export function slotHtml(r) { return zonesHtml(r, rowCtx(r)); }
export function confirmActions(r) {
  return `<button class="btn sm" type="button" data-action="meeting-confirm" data-id="${e(r.id)}">${icon("check", 16)}<span>Confirm</span></button><button class="btn secondary sm" type="button" data-action="plan-call-open" data-id="${e(r.conversation_id)}" data-replaces="${e(r.id)}">Suggest another time</button>`;
}
export const whenText = (r) => `${dayShort(r.starts_at, r.my_tz)}, ${hhmm(r.starts_at, r.my_tz)}`;
export const joinLink = (r) => joinBtn(r);
