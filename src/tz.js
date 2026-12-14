// Time zones as cities (14 Dec 2026). A fixed "UTC+2" label can't follow summer time, so each person keeps a city
// time zone (for example Asia/Singapore) in user_settings, and each organisation one on its record. Profiles and
// needs still show a "UTC+8" style label, worked out from the city when the form is saved.
// On the first page after signing in, a person without a time zone gets the one this device uses: saved quietly when
// it matches their profile, or asked about (at most once a week) when it doesn't.
import { db, state, result, e, openDialog, closeDialog, toast, withForm } from "./core.js";
import { t, tf } from "./i18n.js";
import { formEnd } from "./ui.js";

import { deviceZone, offsetMinutes, utcLabel, labelMinutes, cityName, zoneLabel, labelFor } from "./tzmath.js";
export { deviceZone, offsetMinutes, utcLabel, labelMinutes, cityName, zoneLabel, labelFor };

// Regions shown as groups in the list, in this order.
const REGION_NAMES = { Africa: "Africa", America: "Americas", Asia: "Asia", Australia: "Australia", Europe: "Europe", Atlantic: "Atlantic Ocean", Indian: "Indian Ocean", Pacific: "Pacific Ocean" };
const REGIONS = Object.entries(REGION_NAMES);
// Used only where the browser can't list its time zones.
const FALLBACK = ["Africa/Abidjan", "Africa/Accra", "Africa/Addis_Ababa", "Africa/Blantyre", "Africa/Cairo", "Africa/Dar_es_Salaam", "Africa/Freetown", "Africa/Harare", "Africa/Johannesburg", "Africa/Kampala", "Africa/Kigali", "Africa/Lagos", "Africa/Lusaka", "Africa/Monrovia", "Africa/Nairobi",
  "America/Bogota", "America/Chicago", "America/Guatemala", "America/La_Paz", "America/Lima", "America/Los_Angeles", "America/Mexico_City", "America/New_York", "America/Sao_Paulo", "America/Argentina/Buenos_Aires", "America/Toronto",
  "Asia/Bangkok", "Asia/Dhaka", "Asia/Dubai", "Asia/Jakarta", "Asia/Kathmandu", "Asia/Kolkata", "Asia/Makassar", "Asia/Manila", "Asia/Singapore", "Asia/Tokyo", "Australia/Perth", "Australia/Sydney",
  "Europe/Amsterdam", "Europe/Berlin", "Europe/Copenhagen", "Europe/Lisbon", "Europe/London", "Europe/Madrid", "Europe/Paris", "Europe/Rome", "Europe/Stockholm", "Pacific/Auckland"];
let zones = null;
export function allZones() {
  if (zones) return zones;
  let list = [];
  try { list = Intl.supportedValuesOf?.("timeZone") || []; } catch {}
  if (!list.length) list = FALLBACK;
  zones = list.filter((z) => REGIONS.some(([r]) => z.startsWith(r + "/")));
  return zones;
}

// A drop-down of cities grouped by region, written like the site's other drop-downs (ui.js dropdown).
// extra: [[value, label]] for a saved value that isn't a city (an older "UTC+2" label on a need).
export function zoneSelect(name, label, value = "", { required = false, empty = "Choose your city", hint = "", extra = [], full = false } = {}) {
  const now = new Date();
  const list = allZones().slice();
  for (const z of [value, deviceZone()]) if (z && z.includes("/") && !list.includes(z)) list.push(z);
  const opt = (z) => `<option value="${e(z)}"${z === value ? " selected" : ""} data-no-i18n>${e(`${cityName(z)} (${utcLabel(offsetMinutes(z, now))})`)}</option>`;
  const groups = REGIONS.map(([r, title]) => {
    const inR = list.filter((z) => z.startsWith(r + "/")).sort((a, b) => cityName(a).localeCompare(cityName(b)));
    return inR.length ? `<optgroup label="${e(t(title))}">${inR.map(opt).join("")}</optgroup>` : "";
  }).join("");
  const extras = extra.map(([v, l]) => `<option value="${e(v)}"${v === value ? " selected" : ""} data-no-i18n>${e(l)}</option>`).join("");
  return `<label class="field${full ? " full" : ""}" for="f-${name}"><span>${label}${required ? ' <span class="req" aria-hidden="true">*</span>' : ""}</span><select id="f-${name}" name="${name}"${required ? " required" : ""}><option value="">${empty}</option>${extras}${groups}</select>${hint ? `<span class="hint">${hint}</span>` : ""}</label>`;
}

// The city for an existing profile label: this device's time zone when its offset matches the label.
export function guessZone(label) {
  const dz = deviceZone(), lm = labelMinutes(label);
  return dz && (lm == null || lm === offsetMinutes(dz)) ? dz : "";
}

export async function saveMyZone(tz) {
  await result(db.rpc("set_my_time_zone", { p_tz: tz || "" }));
  state.timeZone = tz || "";
}

// Once per visit, after sign-in: make sure the person has a time zone.
const ASKED = "hv-tz-asked";
let checked = "";
export async function checkTimeZone() {
  if (!state.user || checked === state.user.id) return;
  checked = state.user.id;
  let row;
  try { row = await result(db.from("user_settings").select("time_zone").eq("user_id", state.user.id).maybeSingle()); } catch { return; }
  state.timeZone = row?.time_zone || "";
  if (state.timeZone) return;
  const dz = deviceZone();
  if (!dz || offsetMinutes(dz) == null) return;
  const label = state.profile?.location || "";
  if (labelMinutes(label) == null || labelMinutes(label) === offsetMinutes(dz)) {
    try { await saveMyZone(dz); } catch { return; }
    // Never over another message that is showing.
    if (!document.querySelector("#toast.show")) toast(tf("We set your time zone to {city}.", { city: cityName(dz) }), false, { href: "#account", label: t("Change"), focus: "time-zone" });
    return;
  }
  // The device and the profile disagree (travelling, or an old label): ask, at most once a week.
  try { if (Date.now() - Number(localStorage.getItem(ASKED) || 0) < 7 * 864e5) return; localStorage.setItem(ASKED, String(Date.now())); } catch {}
  if (document.querySelector("#dialog")?.open) return;
  openDialog("Which time zone are you in?", `<form class="form" data-form="time-zone-ask" novalidate>
    <p>${tf("This device is set to {city}, but your profile says {label}. Choose the city whose time you live by, so calls show at the right time.", { city: `<strong data-no-i18n>${e(zoneLabel(dz))}</strong>`, label: `<strong data-no-i18n>${e(label.replace(/^.*?(UTC)/, "$1"))}</strong>` })}</p>
    ${zoneSelect("ask_time_zone", "Your time zone", dz, { required: true })}
    ${formEnd("Save", `<button class="btn secondary" type="button" data-action="close">Not now</button>`)}</form>`);
}
export async function submitTimeZoneAsk(form) {
  await withForm(form, async (fd) => {
    const tz = String(fd.get("ask_time_zone") || "");
    if (!tz) throw Error("Choose your time zone.");
    await saveMyZone(tz);
    closeDialog();
    toast(tf("Your time zone is now {city}.", { city: cityName(tz) }));
  });
}
