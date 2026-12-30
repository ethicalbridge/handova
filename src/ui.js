import { e, initials, hashOf, date, plural, safeURL, SKILL_GROUPS, experienceLabel, waitingState } from "./utils.js";
import { state } from "./core.js";
import { langMenu, locale, t, tf } from "./i18n.js";

const IC = {
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  shield: '<path d="M12 3l8 3v6c0 4.6-3.4 8.2-8 9-4.6-.8-8-4.4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  doc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9.5" r="2.4"/><path d="M3 20v-1.5a6 6 0 0 1 12 0V20M15.5 14.2a4.6 4.6 0 0 1 5.5 4.3V20"/>',
  pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.6 5.4 3.6 8.5s-1.1 5.9-3.6 8.5c-2.5-2.6-3.6-5.4-3.6-8.5S9.5 6.1 12 3.5z"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  send: '<path d="M4 12 20 4l-6 16-3-7z"/><path d="m11 13 9-9"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  bookmark: '<path d="M7 4h10v17l-5-3.5L7 21z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  chart: '<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M12 9v11M4 13h16M12 9c-1.5-3-5-3.5-5-1.2C7 9 12 9 12 9zM12 9c1.5-3 5-3.5 5-1.2C17 9 12 9 12 9z"/>',
  home: '<path d="M4 11l8-6.5 8 6.5V20h-5v-5.5H9V20H4z"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  inbox: '<path d="M4 13l2.5-8h11L20 13v6H4z"/><path d="M4 13h5l1 2.5h4L15 13h5"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  map: '<path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/>',
  language: '<path d="M4 6h9M8.5 4v2M6 6c.5 3 3 5.5 6 6.5M11 6c-.6 3.4-3.2 6-6.5 7"/><path d="M13 20l3.5-8 3.5 8M14.2 17.3h4.6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  video: '<rect x="2.5" y="6.5" width="13" height="11" rx="2.5"/><path d="M15.5 10.5l6-3.5v10l-6-3.5"/>',
  logout: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/>',
  linkedin: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M8 10.5V16M8 7.6v.3M11.5 16v-5.5M11.5 13.1c0-1.7 1-2.7 2.4-2.7s2.1 1 2.1 2.7V16"/>',
  alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.2v.3"/>',
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.8"/><path d="M17 7v.1"/>',
  facebook: '<path d="M14.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H9.2v3h2.5V21"/>',
  youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10.2 9.3v5.4l4.6-2.7z"/>',
  expand: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
  checklist: '<path d="M4 6.5l1.5 1.5L8 5.5M4 12.5l1.5 1.5L8 11.5M4 18.5l1.5 1.5L8 17.5M12 7h8M12 13h8M12 19h8"/>',
  list: '<path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.5 6.5v.1M4.5 12v.1M4.5 17.5v.1"/>',
  minus: '<path d="M6 12h12"/>',
  tiktok: '<path d="M13.5 3.5v11.6a3.6 3.6 0 1 1-3.1-3.6"/><path d="M13.5 3.5c.4 2.6 2.2 4.4 5 4.7"/>',
};
export const icon = (name, size = 20, color = "currentColor", sw = 1.7) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${IC[name] || ""}</svg>`;

// Handova mark: two curves passing a dot between them (the handover).
export const mark = (size = 34, light = false, cls = "") =>
  `<svg class="hv-mark ${cls}" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path class="hv-a" d="M18 72 Q18 28 50 28" fill="none" stroke="${light ? "#fffdf8" : "#123e3a"}" stroke-width="11" stroke-linecap="round"/><path class="hv-b" d="M82 28 Q82 72 50 72" fill="none" stroke="${light ? "#7fa99b" : "#0f6f63"}" stroke-width="11" stroke-linecap="round"/><circle class="hv-dot" cx="50" cy="50" r="11" fill="${light ? "#e0a07f" : "#b85c38"}"/></svg>`;

const PALETTE = ["#0f6f63", "#123e3a", "#3f7f72", "#b85c38", "#5e8f84"];
export function avatar(name, size = 56) {
  const c = PALETTE[hashOf(name) % PALETTE.length];
  const fs = Math.round(size * 0.38), r = size / 2;
  return `<svg class="avatar" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" focusable="false"><circle cx="${r}" cy="${r}" r="${r}" fill="${c}"/><circle cx="${size * 0.78}" cy="${size * 0.22}" r="${size * 0.3}" fill="#fff" fill-opacity="0.12"/><text x="${r}" y="${r + fs * 0.36}" text-anchor="middle" font-family="Newsreader, Georgia, serif" font-size="${fs}" font-weight="600" fill="#fff">${e(initials(name))}</text></svg>`;
}

// A real photo when the profile has one (only the founder's, a static asset), otherwise initials.
export const avatarFor = (p, size = 56, alt = "") => (p.photo || p.photo_url)
  ? `<img class="avatar photo" src="${e(p.photo || p.photo_url)}" width="${size}" height="${size}" alt="${e(alt)}" loading="lazy" decoding="async">`
  : avatar(p.name, size);

// Illustrations: drawn, not photographed, so no real person or place is implied.
const KINDS = ["data", "fund", "finance", "access", "people", "video", "train", "design"];
export const COVER_BG = { data: "#dcebe6", fund: "#efe6d4", finance: "#e7efe0", access: "#e3ecf2", people: "#f3e2d6", video: "#e9e3f0", train: "#f6e8cc", design: "#e3ecf2" };
export function coverKind(skills = [], text = "") {
  const s = (skills.join(" ") + " " + text).toLowerCase();
  if (/data|mel|evaluat|research|survey|monitor/.test(s)) return "data";
  if (/fundrais|grant|donor/.test(s)) return "fund";
  if (/financ|budget|account/.test(s)) return "finance";
  if (/access|inclus|disab/.test(s)) return "access";
  if (/hr|recruit|people|policy|safeguard|legal/.test(s)) return "people";
  if (/video|film|photo|story/.test(s)) return "video";
  if (/train|facilitat|workshop|coach/.test(s)) return "train";
  if (/design|ux|web|brand/.test(s)) return "design";
  return KINDS[hashOf(s) % KINDS.length];
}
export function cover(kind, { w = 384, h = 176, fit = "slice", cls = "cover" } = {}) {
  const T = "#0f6f63", D = "#123e3a", O = "#c68a2e", S = "#7fa99b", P = "#fffdf8", C = "#b85c38";
  const s = [];
  if (kind === "data") {
    [[40, 70], [82, 104], [124, 52], [166, 120], [208, 88]].forEach(([x, bh]) => s.push(`<rect x="${x}" y="${h - 28 - bh}" width="28" height="${bh}" rx="4" fill="${T}" fill-opacity="${(0.35 + bh / 300).toFixed(2)}"/>`));
    const pts = [[54, h - 110], [96, h - 140], [138, h - 96], [180, h - 150], [222, h - 120]];
    s.push(`<path d="M${pts.map((p) => p.join(" ")).join(" L")}" fill="none" stroke="${O}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`);
    pts.forEach(([x, y]) => s.push(`<circle cx="${x}" cy="${y}" r="6" fill="${P}" stroke="${O}" stroke-width="3"/>`));
    s.push(`<rect x="${w - 120}" y="30" width="84" height="${h - 60}" rx="10" fill="${P}"/><rect x="${w - 106}" y="46" width="56" height="8" rx="4" fill="${D}"/><rect x="${w - 106}" y="64" width="40" height="6" rx="3" fill="${S}"/><rect x="${w - 106}" y="80" width="48" height="6" rx="3" fill="${S}"/><rect x="${w - 106}" y="96" width="32" height="6" rx="3" fill="${S}"/>`);
  } else if (kind === "fund") {
    [[90, h - 60, 40], [140, h - 78, 34], [70, h - 100, 26]].forEach(([cx, cy, r], i) => s.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${O}" fill-opacity="${0.55 + i * 0.15}"/><circle cx="${cx}" cy="${cy}" r="${r - 9}" fill="none" stroke="${P}" stroke-width="3" stroke-opacity="0.7"/>`));
    s.push(`<path d="M200 ${h - 40} L260 ${h - 80} L300 ${h - 64} L350 ${h - 128}" fill="none" stroke="${D}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M330 ${h - 128} H350 V${h - 108}" fill="none" stroke="${D}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`);
  } else if (kind === "finance") {
    s.push(`<rect x="36" y="28" width="170" height="${h - 56}" rx="10" fill="${P}"/>`);
    for (let i = 0; i < 5; i++) s.push(`<rect x="52" y="${46 + i * 20}" width="${70 + ((i * 23) % 60)}" height="8" rx="4" fill="${S}"/><rect x="166" y="${46 + i * 20}" width="24" height="8" rx="4" fill="${D}" fill-opacity="0.7"/>`);
    const cx = w - 100, cy = h / 2;
    s.push(`<circle cx="${cx}" cy="${cy}" r="56" fill="${T}" fill-opacity="0.25"/><path d="M${cx} ${cy} L${cx} ${cy - 56} A56 56 0 0 1 ${cx + 53.3} ${cy + 17.3} Z" fill="${T}"/><path d="M${cx} ${cy} L${cx + 53.3} ${cy + 17.3} A56 56 0 0 1 ${cx - 20} ${cy + 52.3} Z" fill="${O}"/>`);
  } else if (kind === "access") {
    s.push(`<circle cx="${w / 2}" cy="${h / 2}" r="60" fill="${P}"/><circle cx="${w / 2}" cy="${h / 2 - 30}" r="9" fill="${D}"/><path d="M${w / 2 - 30} ${h / 2 - 12} H${w / 2 + 30} M${w / 2} ${h / 2 - 12} V${h / 2 + 14} M${w / 2} ${h / 2 + 14} L${w / 2 - 16} ${h / 2 + 42} M${w / 2} ${h / 2 + 14} L${w / 2 + 16} ${h / 2 + 42}" stroke="${D}" stroke-width="6" stroke-linecap="round" fill="none"/>`);
    [D, T, S, O].forEach((c, i) => s.push(`<rect x="36" y="${30 + i * 30}" width="46" height="22" rx="5" fill="${c}"/><rect x="${w - 82}" y="${30 + i * 30}" width="46" height="22" rx="5" fill="${c}" fill-opacity="${1 - i * 0.2}"/>`));
  } else if (kind === "people") {
    [T, O, D, C, S].forEach((c, i) => { const x = 60 + i * 66; s.push(`<circle cx="${x}" cy="${h / 2 - 18}" r="18" fill="${c}"/><path d="M${x - 28} ${h - 28} v-18 a28 28 0 0 1 56 0 v18 z" fill="${c}" fill-opacity="0.85"/>`); });
    s.push(`<path d="M40 40 H${w - 40}" stroke="${D}" stroke-width="2" stroke-dasharray="3 8" stroke-linecap="round"/>`);
  } else if (kind === "video") {
    s.push(`<rect x="60" y="30" width="${w - 120}" height="${h - 60}" rx="12" fill="${D}"/>`);
    for (let i = 0; i < 8; i++) s.push(`<rect x="${72 + i * 33}" y="38" width="18" height="10" rx="2" fill="${P}" fill-opacity="0.35"/><rect x="${72 + i * 33}" y="${h - 48}" width="18" height="10" rx="2" fill="${P}" fill-opacity="0.35"/>`);
    s.push(`<circle cx="${w / 2}" cy="${h / 2}" r="30" fill="${O}"/><path d="M${w / 2 - 8} ${h / 2 - 13} L${w / 2 + 14} ${h / 2} L${w / 2 - 8} ${h / 2 + 13} Z" fill="${P}"/>`);
  } else if (kind === "train") {
    s.push(`<rect x="60" y="26" width="200" height="${h - 70}" rx="10" fill="${P}" stroke="${D}" stroke-width="3"/><path d="M160 ${h - 44} V${h - 20} M120 ${h - 20} H200" stroke="${D}" stroke-width="4" stroke-linecap="round"/><rect x="84" y="50" width="100" height="10" rx="5" fill="${T}"/><rect x="84" y="72" width="150" height="8" rx="4" fill="${S}"/><rect x="84" y="90" width="120" height="8" rx="4" fill="${S}"/>`);
    [T, C, D].forEach((c, i) => s.push(`<circle cx="${292 + (i % 2) * 34}" cy="${56 + i * 38}" r="15" fill="${c}"/>`));
  } else {
    s.push(`<rect x="44" y="30" width="${w - 88}" height="${h - 60}" rx="12" fill="${P}"/><rect x="64" y="50" width="120" height="${h - 100}" rx="8" fill="${T}" fill-opacity="0.2"/><circle cx="124" cy="${h / 2}" r="26" fill="${T}"/><rect x="204" y="54" width="120" height="12" rx="6" fill="${D}"/><rect x="204" y="78" width="96" height="8" rx="4" fill="${S}"/><rect x="204" y="96" width="110" height="8" rx="4" fill="${S}"/><rect x="204" y="${h - 66}" width="70" height="22" rx="11" fill="${O}"/>`);
  }
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid ${fit}" aria-hidden="true" focusable="false"><rect width="${w}" height="${h}" fill="${COVER_BG[kind] || COVER_BG.design}"/>${s.join("")}</svg>`;
}

export const exampleBadge = (label = "Example") => `<span class="example-badge">${label}</span>`;
// Who a sample card shows (Organisation, Talent). Mint, so ochre keeps meaning "illustrative example".
export const roleTag = (label) => `<span class="role-tag">${label}</span>`;
export const handedPill = () => `<span class="pill">${icon("check", 14, "currentColor", 2.6)}Handed over</span>`;
export const exampleNotice = (text = "Design preview. People, organisations and contributions shown here are illustrative, not real records.") =>
  `<div class="notice" role="note">${exampleBadge()}<span>${text}</span></div>`;
export const tags = (arr = []) => (arr.length ? `<div class="tags">${arr.map((t) => `<span class="tag">${e(t)}</span>`).join("")}</div>` : "");
export const pill = (text, tone = "") => `<span class="pill ${tone}">${e(text)}</span>`;
// Students who come through a partner university (16 Nov 2026): a trust tag on cards and profiles.
export const partnerBadge = (p) => p?.partner_student ? `<span class="pill partner-pill">${icon("shield", 14)}<span>Partner university student</span></span>` : "";
// Waiting list badge for students who can't start yet (16 Nov 2026).
export const waitingBadge = (p) => { const w = waitingState(p); return !w ? "" : `<span class="pill clay wait-pill">${icon("clock", 14)}${w === "list" ? "<span>On the waiting list</span>" : `<span>Starts</span> <span data-no-i18n>${date(w)}</span>`}</span>`; };
export const eyebrow = (text) => `<span class="eyebrow">${text}</span>`;
export const empty = (title, text, action = "") => `<div class="empty"><p class="empty-title">${title}</p><p class="muted">${text}</p>${action}</div>`;
export const btn = (label, href, cls = "") => `<a class="btn ${cls}" href="${href}">${label}</a>`;
export const actionBtn = (label, action, id = "", cls = "") => `<button type="button" class="btn ${cls}" data-action="${action}" data-id="${e(id)}">${label}</button>`;
export const back = (label, href) => `<a class="back" href="${href}">${icon("back", 18)}${label}</a>`;

export const STATUS = {
  pending: ["Under review", "ochre"], accepted: ["Accepted", ""], declined: ["Not selected", "grey"], withdrawn: ["Withdrawn", "grey"],
  awaiting_signatures: ["Awaiting signatures", "ochre"], active: ["In progress", ""], completed: ["Completed", ""], ended: ["Ended", "grey"],
  approved: ["Approved", ""], changes_requested: ["Changes requested", "clay"], rejected: ["Not approved", "grey"], draft: ["Draft", "grey"],
  open: ["Open", ""], closed: ["Closed", "grey"], suspended: ["Suspended", "grey"],
};
export const status = (s) => { const [t, tone] = STATUS[s] || [s, "grey"]; return pill(t, tone); };

export function field(name, label, { value = "", type = "text", required = false, hint = "", attrs = "", full = false } = {}) {
  const id = `f-${name}`;
  // The label names the control; the hint describes it (so screen readers don't read the hint as part of the name).
  const aria = `aria-labelledby="${id}-l"${hint ? ` aria-describedby="${id}-h"` : ""}`;
  const control = type === "textarea"
    ? `<textarea id="${id}" name="${name}" ${aria} ${required ? "required" : ""} ${attrs}>${e(value)}</textarea>`
    : type === "password"
      ? `<span class="pw-wrap"><input id="${id}" name="${name}" type="password" value="${e(value)}" ${aria} ${required ? "required" : ""} ${attrs}><button type="button" class="pw-toggle" data-action="pw-toggle" aria-controls="${id}" aria-pressed="false" aria-label="Show password" title="Show password">${icon("eye", 18)}</button></span>`
      : `<input id="${id}" name="${name}" type="${type}" value="${e(value)}" ${aria} ${required ? "required" : ""} ${attrs}>`;
  return `<label class="field ${full ? "full" : ""}" for="${id}"><span id="${id}-l">${label}${required ? ' <span class="req" aria-hidden="true">*</span>' : ""}</span>${control}${hint ? `<span class="hint" id="${id}-h">${hint}</span>` : ""}</label>`;
}
// Language picker: a dropdown of common working languages with search, plus "add another" for local and sign languages.
// It writes a comma-separated list into a hidden input, so forms read it exactly like the old text field.
export const LANGUAGES = ["English", "Spanish", "French", "Portuguese", "Arabic", "Swahili", "Hindi", "Bengali", "Urdu", "Indonesian", "Malay", "Tagalog / Filipino", "Vietnamese", "Thai", "Burmese", "Khmer", "Nepali", "Chinese (Mandarin)", "Chinese (Cantonese)", "Japanese", "Korean", "Russian", "Ukrainian", "Turkish", "Persian (Farsi / Dari)", "Pashto", "Kurdish", "Amharic", "Tigrinya", "Somali", "Oromo", "Hausa", "Yoruba", "Igbo", "Zulu", "Xhosa", "Afrikaans", "Shona", "Kinyarwanda", "Luganda", "Lingala", "Wolof", "Fula", "Twi / Akan", "Krio", "Malagasy", "German", "Italian", "Dutch", "Polish", "Romanian", "Greek", "Hebrew", "Swedish", "Danish", "Norwegian", "Finnish", "Czech", "Hungarian", "Serbian / Croatian / Bosnian", "Albanian", "Armenian", "Georgian", "Quechua", "Guarani", "Aymara", "Haitian Creole", "Tetum", "Tok Pisin", "Samoan", "Tongan", "Fijian", "Māori", "International Sign", "American Sign Language", "British Sign Language", "French Sign Language", "Ghanaian Sign Language", "Kenyan Sign Language", "Indonesian Sign Language", "Spanish Sign Language"];
export { SKILL_GROUPS };

// A dropdown of checkboxes with search. It writes a comma-separated list into a hidden input,
// so forms read it exactly like the old text field. `other` lets people add their own entry.
const pickerChip = (l) => `<span class="lp-chip"><span>${e(l)}</span><button type="button" class="lp-remove" data-value="${e(l)}" aria-label="Remove ${e(l)}">${icon("x", 14, "currentColor", 2.2)}</button></span>`;
const pickerChips = (on, placeholder) => on.length ? on.map(pickerChip).join("") : `<span class="lp-empty">${e(placeholder)}</span>`;
export function optionPicker(name, label, groups, selected = [], { required = true, hint = "", other = "", placeholder = "Choose", search = "Search" } = {}) {
  const known = new Set(groups.flatMap(([, opts]) => opts.map((o) => o.toLowerCase())));
  const extra = selected.filter((s) => !known.has(s.toLowerCase()));
  const all = extra.length ? [["Your additions", extra], ...groups] : groups;
  const isOn = (l) => selected.some((s) => s.toLowerCase() === l.toLowerCase());
  return `<div class="field full lang-picker" data-lang-picker data-placeholder="${e(placeholder)}">
    <span id="lp-${name}-label">${label}${required ? ' <span class="req" aria-hidden="true">*</span>' : ""}</span>
    <input type="hidden" name="${name}" value="${e(selected.join(", "))}">
    <div class="lp-chips" aria-live="polite">${pickerChips(selected, placeholder)}</div>
    <details class="lp">
      <summary aria-labelledby="lp-${name}-label"><span class="lp-sum">${icon("plus", 18)}<span>${e(placeholder)}</span></span><span class="lp-count" data-count="${selected.length}">${selected.length} selected</span></summary>
      <div class="lp-panel">
        <input type="search" class="lp-search" placeholder="${e(search)}" aria-label="${e(search)}" autocomplete="off">
        <div class="lp-list" role="group" aria-labelledby="lp-${name}-label">${all.map(([g, opts]) => `<div class="lp-group">${g ? `<span class="lp-glabel">${e(g)}</span>` : ""}<div class="lp-opts">${opts.map((l) => `<label class="lp-item"><input type="checkbox" value="${e(l)}" ${isOn(l) ? "checked" : ""}><span class="lp-pill">${icon("check", 14, "currentColor", 2.4)}${e(l)}</span></label>`).join("")}</div></div>`).join("")}<p class="lp-none" hidden>No matches. Try another word.</p></div>
        ${other ? `<div class="lp-other"><input type="text" class="lp-add-input" placeholder="${e(other)}" maxlength="60" aria-label="${e(other)}"><button type="button" class="btn secondary sm lp-add">Add</button></div>` : ""}
        <div class="lp-foot"><span class="lp-count" data-count="${selected.length}">${selected.length} selected</span><button type="button" class="btn sm lp-done">Done</button></div>
      </div>
    </details>
    ${hint ? `<span class="hint">${hint}</span>` : ""}
  </div>`;
}
// opts.options limits the list (needs only offer the languages approved professionals work in).
export const languagePicker = (name, label, selected = [], opts = {}) => optionPicker(name, label, [["", opts.options || LANGUAGES]], selected, { placeholder: "Choose languages", search: "Search languages", other: opts.options ? "" : "Another language, e.g. a local or sign language", ...opts });
export const skillPicker = (name, label, selected = [], opts = {}) => optionPicker(name, label, SKILL_GROUPS, selected, { placeholder: "Choose skills", search: "Search skills", ...opts });
export function bindLanguagePickers(root = document) {
  const sync = (box) => {
    const on = [...box.querySelectorAll(".lp-list input:checked")].map((i) => i.value);
    box.querySelector('input[type="hidden"]').value = on.join(", ");
    box.querySelector(".lp-chips").innerHTML = pickerChips(on, box.dataset.placeholder || "Choose");
    box.querySelectorAll(".lp-count").forEach((c) => { c.dataset.count = on.length; c.textContent = `${on.length} selected`; });
  };
  root.addEventListener("change", (ev) => { const box = ev.target.closest("[data-lang-picker]"); if (box && ev.target.matches(".lp-list input")) sync(box); });
  root.addEventListener("input", (ev) => {
    if (!ev.target.matches(".lp-search")) return;
    const q = ev.target.value.trim().toLowerCase();
    const box = ev.target.closest("[data-lang-picker]");
    box.querySelectorAll(".lp-group").forEach((g) => {
      const gl = (g.querySelector(".lp-glabel")?.textContent || "").toLowerCase();
      g.querySelectorAll(".lp-item").forEach((it) => { it.hidden = !!q && !gl.includes(q) && !it.textContent.toLowerCase().includes(q); });
      g.hidden = ![...g.querySelectorAll(".lp-item")].some((it) => !it.hidden);
    });
    box.querySelector(".lp-none").hidden = [...box.querySelectorAll(".lp-group")].some((g) => !g.hidden);
  });
  const add = (box) => {
    const inp = box.querySelector(".lp-add-input"), v = inp.value.trim().replace(/,/g, " ");
    if (!v) return;
    const found = [...box.querySelectorAll(".lp-list input")].find((i) => i.value.toLowerCase() === v.toLowerCase());
    if (found) found.checked = true;
    else box.querySelector(".lp-opts").insertAdjacentHTML("afterbegin", `<label class="lp-item"><input type="checkbox" value="${e(v)}" checked><span class="lp-pill">${icon("check", 14, "currentColor", 2.4)}${e(v)}</span></label>`);
    inp.value = ""; sync(box);
  };
  root.addEventListener("click", (ev) => {
    const box = ev.target.closest("[data-lang-picker]");
    if (!box) return;
    if (ev.target.closest(".lp-add")) return add(box);
    const rm = ev.target.closest(".lp-remove");
    if (rm) {
      ev.preventDefault();
      const input = [...box.querySelectorAll(".lp-list input")].find((i) => i.value === rm.dataset.value);
      if (input) input.checked = false;
      sync(box);
      (box.querySelector(".lp-remove") || box.querySelector(".lp summary"))?.focus();
      return;
    }
    if (ev.target.closest(".lp-done")) { const d = box.querySelector(".lp"); d.open = false; d.querySelector("summary").focus(); }
  });
  root.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { const d = ev.target.closest?.(".lp[open]"); if (d) { d.open = false; d.querySelector("summary").focus(); } } });
  root.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.matches(".lp-add-input")) { ev.preventDefault(); add(ev.target.closest("[data-lang-picker]")); } });
}

// Countries (UN members and observers, plus a few widely used territories), for profiles and entries.
export const COUNTRIES = ["Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Antigua and Barbuda", "Argentina", "Armenia", "Australia", "Austria", "Azerbaijan", "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize", "Benin", "Bhutan", "Bolivia", "Bosnia and Herzegovina", "Botswana", "Brazil", "Brunei", "Bulgaria", "Burkina Faso", "Burundi", "Cabo Verde", "Cambodia", "Cameroon", "Canada", "Central African Republic", "Chad", "Chile", "China", "Colombia", "Comoros", "Congo", "Costa Rica", "Côte d’Ivoire", "Croatia", "Cuba", "Cyprus", "Czechia", "Democratic Republic of the Congo", "Denmark", "Djibouti", "Dominica", "Dominican Republic", "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini", "Ethiopia", "Fiji", "Finland", "France", "Gabon", "Gambia", "Georgia", "Germany", "Ghana", "Greece", "Grenada", "Guatemala", "Guinea", "Guinea-Bissau", "Guyana", "Haiti", "Honduras", "Hong Kong", "Hungary", "Iceland", "India", "Indonesia", "Iran", "Iraq", "Ireland", "Israel", "Italy", "Jamaica", "Japan", "Jordan", "Kazakhstan", "Kenya", "Kiribati", "Kosovo", "Kuwait", "Kyrgyzstan", "Laos", "Latvia", "Lebanon", "Lesotho", "Liberia", "Libya", "Liechtenstein", "Lithuania", "Luxembourg", "Madagascar", "Malawi", "Malaysia", "Maldives", "Mali", "Malta", "Marshall Islands", "Mauritania", "Mauritius", "Mexico", "Micronesia", "Moldova", "Monaco", "Mongolia", "Montenegro", "Morocco", "Mozambique", "Myanmar", "Namibia", "Nauru", "Nepal", "Netherlands", "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Korea", "North Macedonia", "Norway", "Oman", "Pakistan", "Palau", "Palestine", "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines", "Poland", "Portugal", "Puerto Rico", "Qatar", "Romania", "Russia", "Rwanda", "Saint Kitts and Nevis", "Saint Lucia", "Saint Vincent and the Grenadines", "Samoa", "San Marino", "São Tomé and Príncipe", "Saudi Arabia", "Senegal", "Serbia", "Seychelles", "Sierra Leone", "Singapore", "Slovakia", "Slovenia", "Solomon Islands", "Somalia", "South Africa", "South Korea", "South Sudan", "Spain", "Sri Lanka", "Sudan", "Suriname", "Sweden", "Switzerland", "Syria", "Taiwan", "Tajikistan", "Tanzania", "Thailand", "Timor-Leste", "Togo", "Tonga", "Trinidad and Tobago", "Tunisia", "Türkiye", "Turkmenistan", "Tuvalu", "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States", "Uruguay", "Uzbekistan", "Vanuatu", "Vatican City", "Venezuela", "Vietnam", "Yemen", "Zambia", "Zimbabwe"];
const countryOptions = (value, empty = "Choose a country", remote = true) => {
  const list = value && !COUNTRIES.includes(value) ? [value, ...COUNTRIES] : COUNTRIES;
  return `<option value="">${empty}</option>${remote ? `<option value="Remote / several countries" ${value === "Remote / several countries" ? "selected" : ""}>Remote / several countries</option>` : ""}${list.map((c) => `<option ${c === value ? "selected" : ""}>${e(c)}</option>`).join("")}`;
};
export const countrySelect = (name, label, value = "", { required = false, full = false, remote = true, hint = "" } = {}) =>
  `<label class="field ${full ? "full" : ""}" for="f-${name}"><span>${label}${required ? ' <span class="req" aria-hidden="true">*</span>' : ""}</span><select id="f-${name}" name="${name}" ${required ? "required" : ""} autocomplete="country-name">${countryOptions(value, "Choose a country", remote)}</select>${hint ? `<span class="hint">${hint}</span>` : ""}</label>`;

// Experience and education entries, laid out like LinkedIn. Everything with a fixed set of answers is a dropdown.
// Experience: { title, organisation, employment_type, start, end, country, work_mode, description, skills[] }
// Education:  { organisation (school), title (degree), field, start, end, country, description }
// Dates are "YYYY-MM" (or "YYYY" when no month is given); end is "present" while ongoing.
const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: THIS_YEAR + 6 - 1959 }, (_, i) => String(THIS_YEAR + 5 - i));
const MONTHS = { map: (f) => Array.from({ length: 12 }, (_, i) => f(monthName(i), i)) };
const monthName = (i) => { const n = new Date(2000, i, 15).toLocaleDateString(locale(), { month: "short" }).replace(/\.$/, ""); return n.charAt(0).toUpperCase() + n.slice(1); };
export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Self-employed", "Freelance", "Contract", "Internship", "Apprenticeship", "Volunteer", "Seasonal"];
export const WORK_MODES = ["On-site", "Hybrid", "Remote"];
export const DEGREES = ["Doctorate (PhD)", "Master", "MBA", "Postgraduate diploma", "Specialisation", "Bachelor", "Diploma", "Certificate", "Associate degree", "Professional qualification", "Short course", "Secondary school"];
export const FIELDS = ["Accounting", "Agriculture", "Anthropology", "Architecture", "Business administration", "Communications", "Computer science", "Criminology and forensic science", "Data science", "Design", "Development studies", "Economics", "Education", "Engineering", "Environmental science", "Finance", "Gender studies", "Geography", "Health sciences", "History", "Human resources", "Human rights", "International relations", "Journalism", "Languages and linguistics", "Law", "Marketing", "Mathematics and statistics", "Media and film", "Medicine", "Nursing", "Peace and conflict studies", "Philosophy", "Political science", "Psychology", "Public health", "Public policy", "Regional studies (e.g. African, Latin American)", "Social work", "Sociology", "Other"];
export const TIMEZONES = Array.from({ length: 27 }, (_, i) => i - 12).map((h) => `UTC${h === 0 ? "" : h > 0 ? "+" + h : "−" + -h}`).concat(["UTC+5:30", "UTC+5:45", "UTC+9:30", "UTC+3:30", "UTC+4:30", "UTC+6:30"]).sort((a, b) => tzNum(a) - tzNum(b));
function tzNum(t) { const m = t.replace("−", "-").match(/UTC([+-]\d+)?(?::(\d+))?/); const h = Number(m?.[1] || 0); return h + Math.sign(h || 1) * (Number(m?.[2] || 0) / 60); }

const opt = (v, cur, label = v) => `<option value="${e(v)}" ${String(v) === String(cur ?? "") ? "selected" : ""}>${e(label)}</option>`;
const withCurrent = (list, cur) => (cur && !list.some((x) => String(Array.isArray(x) ? x[0] : x) === String(cur)) ? [cur, ...list] : list);
// A plain dropdown for profile and need forms.
export function dropdown(name, label, list, value = "", { required = false, full = false, empty = "Choose", hint = "" } = {}) {
  return `<label class="field ${full ? "full" : ""}" for="f-${name}"><span>${label}${required ? ' <span class="req" aria-hidden="true">*</span>' : ""}</span><select id="f-${name}" name="${name}" ${required ? "required" : ""}><option value="">${empty}</option>${withCurrent(list, value).map((x) => (Array.isArray(x) ? opt(x[0], value, x[1]) : opt(x, value))).join("")}</select>${hint ? `<span class="hint">${hint}</span>` : ""}</label>`;
}
const sel = (cls, label, list, cur, empty, req = false) => `<label class="field"><span>${label}${req ? ' <span class="req" aria-hidden="true">*</span>' : ""}</span><select class="${cls}"><option value="">${empty}</option>${withCurrent(list, cur).map((x) => (Array.isArray(x) ? opt(x[0], cur, x[1]) : opt(x, cur))).join("")}</select></label>`;
const split = (d) => { const [y, m] = String(d || "").split("-"); return { y: y || "", m: m || "" }; };
function dateSel(cls, label, value, presentLabel) {
  const present = value === "present", { y, m } = present ? { y: "", m: "" } : split(value);
  return `<div class="entry-date"><span class="date-label">${label} <span class="req" aria-hidden="true">*</span></span><div class="date-pair">
    <select class="${cls}-m" aria-label="${label}: month"><option value="">Month</option>${MONTHS.map((n, i) => opt(String(i + 1).padStart(2, "0"), m, n)).join("")}</select>
    <select class="${cls}-y" aria-label="${label}: year"><option value="">Year</option>${presentLabel ? opt("present", present ? "present" : "", presentLabel) : ""}${YEARS.map((x) => opt(x, y)).join("")}</select>
  </div></div>`;
}
let entrySeq = 0;
export function entryRow(kind, it = {}) {
  const tools = `<div class="entry-tools"><button type="button" class="link-btn" data-entry-move="up">Move up</button><button type="button" class="link-btn" data-entry-move="down">Move down</button><button type="button" class="link-btn entry-remove" data-entry-remove>Remove</button></div>`;
  const yearOnly = (cls, label, value, present) => sel(`${cls}-y`, label, [...(present ? [["present", present]] : []), ...YEARS], value === "present" ? "present" : split(value).y, "Year", true);
  if (kind === "education") return `<fieldset class="entry" data-entry="education"><legend class="visually-hidden">Qualification</legend>
    <div class="entry-grid">
      ${sel("en-title", "Qualification", DEGREES, it.title, "Choose a qualification", true)}
      ${sel("en-field", "Field of study", FIELDS, it.field, "Choose a field", true)}
      <label class="field"><span>University or institution <span class="req" aria-hidden="true">*</span></span><input class="en-org" value="${e(it.organisation || "")}" maxlength="140" placeholder="e.g. University of Copenhagen"></label>
      <div class="field entry-logo"><span>Logo (optional)</span><div class="row" style="--gap:10px;flex-wrap:nowrap"><span class="logo-preview">${orgTile(it.organisation, it.logo)}</span><label class="btn secondary sm logo-pick">${icon("plus", 16)}<span>${it.logo ? "Change logo" : "Add logo"}</span><input type="file" accept="image/png,image/jpeg,image/webp" class="visually-hidden logo-file"></label><button type="button" class="link-btn logo-remove" ${it.logo ? "" : "hidden"}>Remove</button></div><input type="hidden" class="en-logo" value="${e(it.logo || "")}"><span class="small logo-status" role="status"></span></div>
      ${sel("en-country", "Country", ["Online", ...COUNTRIES], it.country, "Choose a country", true)}
      ${yearOnly("en-start", "From", it.start)}
      ${yearOnly("en-end", "To", it.end, "Studying now")}
      <details class="entry-opt full" ${it.description ? "open" : ""}><summary>Add details (optional)</summary><textarea class="en-desc" maxlength="2000" rows="3" placeholder="Focus, thesis or honours.">${e(it.description || "")}</textarea></details>
    </div>${tools}</fieldset>`;
  return `<fieldset class="entry" data-entry="experience"><legend class="visually-hidden">Role</legend>
    <div class="entry-grid">
      <label class="field"><span>Role <span class="req" aria-hidden="true">*</span></span><input class="en-title" value="${e(it.title || "")}" maxlength="140" placeholder="e.g. Compliance & Awards Officer"></label>
      <label class="field"><span>Organisation <span class="req" aria-hidden="true">*</span></span><input class="en-org" value="${e(it.organisation || "")}" maxlength="140" placeholder="e.g. Save the Children Denmark"></label>
      ${sel("en-country", "Country", ["Remote / several countries", ...COUNTRIES], it.country, "Choose a country", true)}
      <div class="field entry-logo"><span>Logo (optional)</span><div class="row" style="--gap:10px;flex-wrap:nowrap"><span class="logo-preview">${orgTile(it.organisation, it.logo)}</span><label class="btn secondary sm logo-pick">${icon("plus", 16)}<span>${it.logo ? "Change logo" : "Add logo"}</span><input type="file" accept="image/png,image/jpeg,image/webp" class="visually-hidden logo-file"></label><button type="button" class="link-btn logo-remove" ${it.logo ? "" : "hidden"}>Remove</button></div><input type="hidden" class="en-logo" value="${e(it.logo || "")}"><span class="small logo-status" role="status"></span></div>

      ${dateSel("en-start", "From", it.start)}
      ${dateSel("en-end", "To", it.end, "Present")}
      <details class="entry-opt full" ${it.description ? "open" : ""}><summary>Add details (optional)</summary><textarea class="en-desc" maxlength="2000" rows="3" placeholder="What you did and achieved.">${e(it.description || "")}</textarea></details>
    </div>${tools}</fieldset>`;
}
const LABELS = {
  experience: { none: "No roles added yet.", add: "Add a role" },
  education: { none: "No qualifications added yet.", add: "Add a qualification" },
};
export function entryEditor(kind, label, items = [], hint = "") {
  const k = LABELS[kind];
  return `<div class="field full entry-editor" data-entry-editor="${kind}"><span class="visually-hidden">${label}</span>${hint ? `<span class="hint">${hint}</span>` : ""}
    <div class="entry-list">${items.map((it) => entryRow(kind, it)).join("")}</div>
    <p class="muted small entry-none" ${items.length ? "hidden" : ""}>${k.none}</p>
    <div><button type="button" class="btn secondary sm" data-entry-add="${kind}">${icon("plus", 16)}${k.add}</button></div>
  </div>`;
}
const dkey = (d) => (d === "present" ? 999999 : (() => { const { y, m } = split(d); return y ? Number(y) * 100 + Number(m || 0) : 0; })());
// Newest first, like LinkedIn: ongoing, then by end date, then by start date.
export const sortEntries = (list) => [...list].sort((a, b) => (dkey(b.end) || dkey(b.start)) - (dkey(a.end) || dkey(a.start)) || dkey(b.start) - dkey(a.start));
export function readEntries(form, kind) {
  const out = [];
  for (const row of form.querySelectorAll(`[data-entry="${kind}"]`)) {
    const v = (c) => row.querySelector(c)?.value.trim() || "";
    const date = (c) => { const y = v(`${c}-y`), m = v(`${c}-m`); return y === "present" ? "present" : y ? (m ? `${y}-${m}` : y) : ""; };
    const it = kind === "experience"
      ? { title: v(".en-title"), organisation: v(".en-org"), country: v(".en-country"), start: date(".en-start"), end: date(".en-end"), description: v(".en-desc"), logo: v(".en-logo") }
      : { title: v(".en-title"), field: v(".en-field"), organisation: v(".en-org"), country: v(".en-country"), start: date(".en-start"), end: date(".en-end"), description: v(".en-desc"), logo: v(".en-logo") };
    if (!it.title && !it.organisation && !it.country && !it.start) continue;
    const name = kind === "experience" ? `the role “${it.title || "untitled"}”` : `the qualification at “${it.organisation || "your university"}”`;
    const missing = kind === "experience"
      ? [!it.title && "role", !it.organisation && "organisation", !it.country && "country", !it.start && "start year", !it.end && "end year or Present"]
      : [!it.title && "qualification", !it.field && "field of study", !it.organisation && "university", !it.country && "country", !it.start && "start year", !it.end && "end year or Studying now"];
    const gaps = missing.filter(Boolean);
    const fail = (msg, sel) => { const err = Error(msg); err.field = (sel && row.querySelector(sel)) || row.querySelector("input, select, textarea") || row; throw err; };
    if (gaps.length) fail(`Complete ${name}: add the ${gaps.join(", ")}.`, !it.title ? ".en-title" : !it.organisation ? ".en-org" : !it.country ? ".en-country" : !it.start ? ".en-start-y" : ".en-end-y");
    if (it.end !== "present" && dkey(it.end) < dkey(it.start)) fail(`Check the dates for ${name}: it ends before it starts.`, ".en-end-y");
    out.push(it);
  }
  return out;
}
export let entryLogoUpload = null; // set by the account page: (file) => Promise<url>
export const setEntryLogoUpload = (fn) => { entryLogoUpload = fn; };
export function bindEntryEditors(root = document) {
  root.addEventListener("change", async (ev) => {
    if (!ev.target.matches(".logo-file")) return;
    const box = ev.target.closest(".entry-logo"), file = ev.target.files?.[0], status = box.querySelector(".logo-status");
    ev.target.value = "";
    if (!file || !entryLogoUpload) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { status.textContent = "Use a PNG, JPG or WebP image."; return; }
    status.textContent = "Uploading…";
    try { const url = await entryLogoUpload(file); setLogo(box, url); status.textContent = "Logo ready. Save your profile to keep it."; }
    catch (err) { status.textContent = err.message || "The logo could not be uploaded."; }
  });
  root.addEventListener("click", (ev) => { const rm = ev.target.closest(".logo-remove"); if (rm) { const box = rm.closest(".entry-logo"); setLogo(box, ""); box.querySelector(".logo-status").textContent = "Logo removed. Save your profile to confirm."; } });
  root.addEventListener("click", (ev) => {
    const add = ev.target.closest("[data-entry-add]");
    if (add) {
      const ed = add.closest("[data-entry-editor]");
      ed.querySelector(".entry-list").insertAdjacentHTML("afterbegin", entryRow(add.dataset.entryAdd));
      ed.querySelector(".entry-none").hidden = true;
      ed.querySelector(".entry-list .entry:first-child input").focus();
      return;
    }
    const mv = ev.target.closest("[data-entry-move]");
    if (mv) {
      const row = mv.closest(".entry"), up = mv.dataset.entryMove === "up";
      const sib = up ? row.previousElementSibling : row.nextElementSibling;
      if (sib) { up ? sib.before(row) : sib.after(row); mv.focus(); }
      return;
    }
    const rm = ev.target.closest("[data-entry-remove]");
    if (rm) {
      const ed = rm.closest("[data-entry-editor]");
      rm.closest(".entry").remove();
      ed.querySelector(".entry-none").hidden = !!ed.querySelector(".entry");
      ed.querySelector("[data-entry-add]").focus();
    }
  });
  // Choosing "Present" clears the month next to it.
  root.addEventListener("change", (ev) => { if (ev.target.matches(".en-end-y") && ev.target.value === "present") { const m = ev.target.parentElement.querySelector(".en-end-m"); if (m) m.value = ""; } });
}
function setLogo(box, url) {
  box.querySelector(".en-logo").value = url;
  box.querySelector(".logo-preview").innerHTML = orgTile(box.closest(".entry").querySelector(".en-org").value, url);
  box.querySelector(".logo-remove").hidden = !url;
  box.querySelector(".logo-pick span").textContent = url ? "Change logo" : "Add logo";
}
// "Apr 2026", "2019", or "Present"
const fmt = (d, present) => { if (d === "present") return t(present).toLowerCase(); const { y, m } = split(d); return y ? (m ? `${monthName(Number(m) - 1)} ${y}` : y) : ""; };
// LinkedIn-style duration, counting both the first and the last month: Apr–Oct is 7 mos.
const monthIndex = (d, now = new Date()) => {
  const v = d === "present" ? { y: String(now.getFullYear()), m: String(now.getMonth() + 1) } : split(d);
  return v.y && v.m ? Number(v.y) * 12 + Number(v.m) : null;
};
const monthsLabel = (n) => {
  if (!(n >= 1)) return "";
  const y = Math.floor(n / 12), m = n % 12;
  return [y ? t(`${y} year${y > 1 ? "s" : ""}`) : "", m ? t(`${m} month${m > 1 ? "s" : ""}`) : ""].filter(Boolean).join(" ");
};
export function duration(start, end, now = new Date()) {
  const s = monthIndex(start, now), e2 = monthIndex(end, now);
  return s && e2 ? monthsLabel(e2 - s + 1) : "";
}
// Total time across several roles at one organisation: the months actually covered, so gaps between roles are left out and overlaps count once.
export function totalDuration(roles, now = new Date()) {
  const spans = roles.map((r) => [monthIndex(r.start, now), monthIndex(r.end || "present", now)]).filter(([a, b]) => a && b && b >= a).sort((x, y) => x[0] - y[0]);
  let total = 0, cur = null;
  for (const [a, b] of spans) {
    if (cur && a <= cur[1] + 1) cur[1] = Math.max(cur[1], b);
    else { if (cur) total += cur[1] - cur[0] + 1; cur = [a, b]; }
  }
  if (cur) total += cur[1] - cur[0] + 1;
  return monthsLabel(total);
}
export const entryDates = (it, kind = "experience") => {
  const present = kind === "education" ? "Present" : "Present";
  const a = fmt(it.start, present), b = fmt(it.end, present);
  const range = a && b ? (a === b ? a : `${a} – ${b}`) : a || b;
  const d = kind === "experience" ? duration(it.start, it.end) : "";
  return [range, d].filter(Boolean).join(" · ");
};
// The organisation's logo when one was added, otherwise its initials.
const logoSrc = (u) => (/^data:image\/(png|jpeg|webp);/.test(u || "") ? u : safeURL(u));
const orgTile = (name, logo) => logo && logoSrc(logo)
  ? `<span class="xp-logo has-img" aria-hidden="true"><img src="${e(logoSrc(logo))}" alt="" loading="lazy" decoding="async"></span>`
  : `<span class="xp-logo" aria-hidden="true">${e(orgInitials(name || "?"))}</span>`;
// A logo added to one role is used for every role and qualification at the same organisation.
const logoMap = (items) => { const m = new Map(); items.forEach((x) => { const k = (x.organisation || "").trim().toLowerCase(); if (k && x.logo && !m.has(k)) m.set(k, x.logo); }); return m; };
function orgInitials(name) { return String(name).replace(/\(.*?\)/g, "").split(/\s+/).filter((w) => /^[A-Za-zÀ-ÿ]/.test(w) && !/^(of|the|and|de|la|for)$/i.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join(""); }
const moreUnused = (text) => !text ? "" : text.length <= 160 ? `<p class="xp-desc">${e(text)}</p>` : `<details class="xp-more"><summary><span class="xp-desc">${e(text.slice(0, 140).replace(/\s+\S*$/, ""))}…</span> <span class="xp-more-btn">more</span></summary><p class="xp-desc">${e(text)}</p></details>`;
// Public view, LinkedIn order: title, organisation · type, dates · duration, place · location type, description, skills.
// Public view, CV style: role in bold, then organisation · country, then years.
function roleLines(it, kind, inGroup) {
  const title = kind === "education" ? (it.field && it.field !== "Other" ? tf("{degree} in {field}", { degree: t(it.title), field: t(it.field) }) : t(it.title)) || it.organisation : it.title || it.organisation;
  const place = inGroup ? "" : [title === it.organisation ? "" : it.organisation, t(it.country)].filter(Boolean).join(" · ");
  return [`<strong class="xp-title">${e(title)}</strong>`, place ? `<span>${e(place)}</span>` : "", entryDates(it, kind) ? `<span class="xp-muted">${e(entryDates(it, kind))}</span>` : ""];
}
const roleExtra = (it) => (it.description || (it.skills || []).length) ? `<details class="xp-more"><summary>${t("Show details")}</summary>${it.description ? `<p class="xp-desc">${e(it.description)}</p>` : ""}${(it.skills || []).length ? `<span class="xp-skills">${icon("check", 15)}${e(it.skills.join(", "))}</span>` : ""}</details>` : "";
export function entryList(items, kind = "experience") {
  const logos = logoMap(items), lg = (it) => logos.get((it.organisation || "").trim().toLowerCase()) || "";
  // All roles at the same organisation sit together, at the place of the most recent one.
  const groups = [], byOrg = new Map();
  for (const it of items) {
    const key = kind === "experience" && it.organisation ? it.organisation.trim().toLowerCase() : null;
    if (key && byOrg.has(key)) byOrg.get(key).push(it);
    else { const g = [it]; groups.push(g); if (key) byOrg.set(key, g); }
  }
  return `<ul class="xp-li" data-no-i18n>${groups.map((g) => {
    if (g.length === 1) return `<li>${orgTile(g[0].organisation, lg(g[0]))}<div class="xp-body">${roleLines(g[0], kind, false).join("")}${roleExtra(g[0])}</div></li>`;
    const starts = g.map((x) => x.start).filter(Boolean).sort(), ends = g.map((x) => x.end).filter(Boolean);
    const end = ends.includes("present") ? "present" : ends.sort().pop();
    const total = totalDuration(g);
    const types = [...new Set(g.map((x) => x.employment_type).filter(Boolean))], modes = [...new Set(g.map((x) => x.work_mode).filter(Boolean))], countries = [...new Set(g.map((x) => x.country).filter(Boolean))];
    const gCountry = countries.length === 1 && g.every((x) => x.country === countries[0]) ? t(countries[0]) : "";
    const range = [fmt(starts[0], "Present"), fmt(end, "Present")].filter(Boolean).join(" – ");
    return `<li>${orgTile(g[0].organisation, lg(g[0]))}<div class="xp-body"><strong class="xp-title">${e([g[0].organisation, gCountry].filter(Boolean).join(" · "))}</strong>${range ? `<span class="xp-muted">${e([range, total].filter(Boolean).join(" · "))}</span>` : ""}
      <ul class="xp-roles">${g.map((it) => `<li><strong class="xp-title">${e(it.title)}</strong>${!gCountry && it.country ? `<span>${e(t(it.country))}</span>` : ""}${entryDates(it, kind) ? `<span class="xp-muted">${e(entryDates(it, kind))}</span>` : ""}${roleExtra(it)}</li>`).join("")}</ul></div></li>`;
  }).join("")}</ul>`;
}

export function select(name, label, options, value = "", { full = false, required = false } = {}) {
  const id = `f-${name}`;
  return `<label class="field ${full ? "full" : ""}" for="${id}"><span>${label}${required ? ' <span class="req" aria-hidden="true">*</span>' : ""}</span><select id="${id}" name="${name}" ${required ? "required" : ""}>${options
    .map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${e(v)}" ${String(v) === String(value) ? "selected" : ""}>${e(t)}</option>`; })
    .join("")}</select></label>`;
}
export const check = (name, label, checked = false, required = false) =>
  `<label class="check"><input type="checkbox" name="${name}" ${checked ? "checked" : ""} ${required ? "required" : ""}><span>${label}</span></label>`;
export const formEnd = (label, extra = "") => `<p class="form-error" role="alert"></p><div class="row">${`<button class="btn" type="submit">${label}</button>`}${extra}</div>`;

// Who handed it over → the handover → who keeps it.
// The organisation, Handova in between, and the professional with their name (14 Dec 2026: the organisation comes first,
// and the same strip shows who is working on a need that is underway). `label` is the word under the Handova mark.
export function handoverStrip(n, size = 56, label = "handed over") {
  const who = n.contributor || {};
  const photo = who.photo && safeURL(who.photo);
  const person = photo ? `<img class="hs-face" src="${e(photo)}" alt="" width="${size}" height="${size}" loading="lazy" referrerpolicy="no-referrer">` : avatar(who.name || "Professional", size);
  const org = n.organisation || {};
  const logoUrl = n.logo || org.logo_url || org.logo;
  const logo = `<span class="hs-org" style="width:${size}px;height:${size}px">${avatar(org.name || "Organisation", size)}${logoUrl && safeURL(logoUrl) ? `<img src="${e(safeURL(logoUrl))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}</span>`;
  return `<div class="h-strip" role="img" aria-label="${e(org.name || "The organisation")} · ${e(label)} · ${e(who.name || "a professional")}">
    <span class="hs-end">${logo}<span class="hs-cap" data-no-i18n>${e(org.name || "")}</span></span>
    <i class="hs-line"></i><span class="hs-mark">${mark(30)}<span class="hs-cap">${label}</span></span><i class="hs-line"></i>
    <span class="hs-end">${person}<span class="hs-cap" data-no-i18n>${e(who.name || "")}</span></span>
  </div>`;
}

// Real needs show the organisation's own logo (or its initials) instead of an illustration.
export function orgCover(org = {}, { banner = false } = {}) {
  const logo = org.logo || org.logo_url;
  const mark = logo ? `<span class="org-cover-tile"><img src="${e(logo)}" alt="" loading="lazy"></span>` : `<span class="org-cover-initials">${avatar(org.name || "Organisation", banner ? 120 : 96)}</span>`;
  return `<div class="org-cover${banner ? " banner" : ""}" aria-hidden="true">${mark}</div>`;
}
// What a published need's pill says (27 Oct 2026): every state, never who applied or who was chosen.
export const NEED_STATE = { open: ["Open · no applications yet", ""], applications: ["Open · professionals applied", ""], open_more: ["Open · more places left", ""], deadline_passed: ["Applications closed", "grey"], chosen: ["Professional chosen", "ochre"], in_progress: ["In progress", "ochre"], handed_over: ["Handed over", ""], closed: ["Closed", "grey"], rejected: ["Rejected", "grey"] };
export function needCard(n) {
  const org = n.organisation || {};
  const kind = coverKind(n.skills, n.title);
  const place = [org.city || n.location, org.country || n.country].filter(Boolean).join(", ");
  return `<a class="card flush card-link need-card${n.handed ? " handed" : ""}" href="${n.handed ? `#organisations/${e(n.org_id)}` : `#need/${e(n.id)}`}">
  ${n.handed ? handoverStrip(n) : n.person ? handoverStrip({ organisation: org, contributor: n.person }, 56, n.progress === "handed_over" ? "handed over" : "working on it") : n.example && !(org.logo || org.logo_url) ? cover(kind) : orgCover(org)}
  <div class="card-body">
    <div class="row between">${n.handed ? `<span class="small muted">Handed over by ${e(n.contributor.name.split(" ")[0])}</span>` : n.example ? exampleBadge() : `<span class="small muted">Posted ${date(n.published_at || n.created_at, { day: "numeric", month: "short" })}</span>`}${n.handed ? "" : pill(...(NEED_STATE[n.progress] || (n.status === "open" ? NEED_STATE.open : ["Closed", "grey"])))}</div>
    <span class="small muted">${e(org.name || "Organisation")}${place ? " · " + e(place) : ""}</span>
    <h3 class="card-title" title="${e(n.title)}">${e(n.title)}</h3>
    <p class="muted need-card-out">${e(String(n.output || "").split(/\n+/).map((s) => s.trim()).filter(Boolean).join(" · "))}</p>
    <div class="meta need-card-foot"><span>${icon("clock", 17)}${plural(n.hours, "hour")}${n.handed ? " delivered" : ""}</span><span>${icon("globe", 17)}Remote</span><span>${icon("language", 17)}${e((n.languages || []).map(t).join(" · "))}</span></div>
    ${tags((n.skills || []).slice(0, 3))}
  </div></a>`;
}

export function talentCard(p) {
  return `<a class="card card-link" href="#profile/${e(p.slug || p.user_id)}">
  <div class="stack" style="--gap:14px">
    <div class="row between">${avatarFor(p, 64)}${p.founder ? pill("Founder") : p.example ? exampleBadge() : p.inactive_since ? pill("Inactive", "grey") : ""}</div>
    <div><h3 class="card-title">${e(p.name)}</h3><p class="muted">${e(p.headline || "Professional")}</p>${p.id_status === "approved" ? `<span class="id-badge">${icon("check", 14, "currentColor", 2.6)}ID verified</span>` : ""}</div>
    <div class="meta" style="flex-direction:column;gap:6px">
      <span>${icon("map", 17)}${e([...new Set([p.location, p.country].filter(Boolean))].join(", ") || "Location not given")}</span>
      <span>${icon("language", 17)}${e((p.languages || []).map(t).join(" · ") || "Languages not given")}</span>
      <span>${icon("clock", 17)}${p.hours_available ? `${p.hours_available} hours a month available` : p.founder ? "Availability on request" : "Not available right now"}</span>
      ${experienceLabel(p.experience_level) ? `<span>${icon("chart", 17)}${experienceLabel(p.experience_level)}</span>` : ""}
      ${partnerBadge(p)}${waitingBadge(p)}
      ${p.study_label ? `<span data-no-i18n>${icon("doc", 17)}${e(p.study_label)}</span>` : ""}
    </div>
    ${tags((p.skills || []).slice(0, 4))}
    <span class="row between small" style="padding-top:14px;border-top:1px solid var(--line)"><span>${p.founder && p.contributions ? `${icon("clock", 17)} ${plural(p.contributions, "contribution")} · awaiting review` : p.example && p.contributions ? `${icon("shield", 17)} ${plural(p.contributions || 0, "reviewed contribution")}` : [p.country, /^UTC/.test(p.location || "") ? p.location : ""].filter(Boolean).map(e).join(" · ") || "Remote"}</span><span style="color:var(--teal);font-weight:700;display:inline-flex;gap:6px;align-items:center">View impact CV ${icon("arrow", 16)}</span></span>
  </div></a>`;
}

// Compact contribution: a small card that opens to show the need, the output, what was delivered and the endorsement.
export function contributionCard(c, { example = false, owner = false, cvUrl = "" } = {}) {
  // The owner can add a reviewed contribution to LinkedIn (Licences & certifications), linking back to their impact CV.
  const d = c.completed ? new Date(c.completed) : null;
  // The name says who it was for and where (18 Dec 2026), e.g. "Handova contribution: Risk Assessment Tool for
  // Yayasan Alam Sehat Lestari (ASRI), Indonesia"; LinkedIn takes the whole name, so the need title is only shortened past 250 characters.
  // organizationId links the entry to the Ethical Bridge LinkedIn page, so its logo shows (18 Dec 2026).
  const linkedin = owner && cvUrl && c.live && !c.pending && d && !isNaN(d) ? "https://www.linkedin.com/profile/add?" + new URLSearchParams({ startTask: "CERTIFICATION_NAME", name: linkedinName(c), organizationId: "113243980", issueYear: String(d.getFullYear()), issueMonth: String(d.getMonth() + 1), certUrl: cvUrl }) : "";
  const when = c.period || (c.completed ? date(c.completed, { month: "short", year: "numeric" }) : "");
  const hasHours = c.hours !== undefined && c.hours !== null;
  const url = safeURL(c.org_url);
  const logo = c.org_logo && safeURL(c.org_logo)
    ? `<span class="c-logo">${avatar(c.organisation || "Organisation", 48)}<img src="${e(safeURL(c.org_logo))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>`
    : `<span class="c-logo">${avatar(c.organisation || "Organisation", 48)}</span>`;
  const org = `${c.org_page ? `<a href="${e(c.org_page)}">${e(c.organisation)}</a>` : e(c.organisation)}${c.organisation_country ? `<span class="muted"> · ${e(t(c.organisation_country))}</span>` : ""}`;
  return `<details class="contrib${owner && c.public === false ? " is-hidden" : ""}">
  <summary>
    ${logo}
    <span class="c-main">
      <span class="c-title">${e(c.need_title)}</span>
      <span class="c-org">${org}</span>
      <span class="c-pills">${c.pending ? pill("Awaiting the organisation’s review", "ochre") : c.closed_by_handova ? pill("Closed by Handova", "grey") : pill("Reviewed")}${c.still_in_use ? pill("Still in use after 6 months") : ""}${owner ? pill(c.public === false ? "Hidden from your CV" : "On your CV", c.public === false ? "grey" : "") : ""}${when ? `<span class="small muted">${e(when)}</span>` : ""}</span>
    </span>
    ${hasHours ? `<span class="c-hours"><strong>${Number(c.hours || 0)}</strong><span>${c.pending ? (Number(c.hours) === 1 ? "hour logged" : "hours logged") : Number(c.hours) === 1 ? "hour approved" : "hours approved"}</span></span>` : ""}
    ${owner ? `<button type="button" class="c-hide" data-action="cv-hide" data-id="${e(c.id)}" data-live="${c.live ? 1 : ""}" data-hide="${c.public === false ? "" : 1}" title="${c.public === false ? "Add back to my CV" : "Remove from my CV"}">${icon(c.public === false ? "plus" : "eye", 16)}<span>${c.public === false ? "Add back" : "Remove"}</span></button>` : ""}
    <span class="c-toggle" aria-hidden="true"></span>
  </summary>
  <div class="c-body">
    <div class="stack" style="--gap:14px"><div><span class="label-cap">Expected output</span><p style="white-space:pre-line">${e(c.output)}</p></div><div><span class="label-cap">The need</span><p style="white-space:pre-line">${e(c.need)}</p></div></div>
    ${c.deliverables ? `<div><span class="label-cap">Handed over</span><ul class="bullets">${String(c.deliverables).split(/\n+/).map((d) => d.trim()).filter(Boolean).map((d) => `<li>${e(d)}</li>`).join("")}</ul></div>` : ""}
    ${c.endorsement ? `<blockquote class="endorse"><p data-no-i18n>“${e(c.endorsement)}”</p><span class="small muted">— ${e([c.endorser_name, c.endorsed_by_role || "the organisation"].filter(Boolean).join(", "))}, ${e(c.organisation)}${c.endorsement_language && c.endorsement_language !== "English" ? ` · <span>${e(tf("Written in {lang}", { lang: t(c.endorsement_language) }))}</span>` : ""}${example ? " · Example" : ""}</span></blockquote>` : c.pending ? `<p class="small c-note">${icon("clock", 16)}<span>${e(c.organisation)} will review this work and add its endorsement here.</span></p>` : ""}
    ${(c.skills || []).length ? `<div><span class="label-cap">${c.skills_confirmed ? `Skills confirmed by ${e(c.organisation)}` : c.example || example ? "Skills" : "Skills the need asked for"}</span>${tags(c.skills)}</div>` : ""}
    ${c.signed || c.completed ? `<p class="small muted c-verify">${[c.signed ? `Agreement signed ${date(c.signed)}` : "", hasHours ? `${Number(c.hours || 0)} hours approved by ${e(c.organisation)}` : "", c.completed ? `Completed ${date(c.completed)}` : "", c.closed_by_handova ? "Closed by Handova after the organisation stopped responding" : "", c.still_in_use && c.followup_checked ? `Still in use when checked in ${date(c.followup_checked, { month: "short", year: "numeric" })}` : ""].filter(Boolean).map((x) => `<span>${x}</span>`).join(" · ")}</p>` : ""}
    <div class="row between">${c.need_link ? `<a class="small c-link" href="${e(c.need_link)}">See the need on ${e(c.organisation)}’s page ${icon("arrow", 15)}</a>` : ""}${url ? `<a class="small c-link" href="${e(url)}" target="_blank" rel="noopener noreferrer">About ${e(c.organisation)} on Ethical Bridge ${icon("arrow", 15)}<span class="visually-hidden">(opens in a new tab)</span></a>` : ""}${linkedin ? `<a class="small c-link no-print" href="${e(linkedin)}" target="_blank" rel="noopener noreferrer">${icon("linkedin", 15)}Add to LinkedIn <span class="visually-hidden">(opens in a new tab)</span></a>` : ""}</div>
  </div>
</details>`;
}

export function header(active) {
  const links = [["How it works", "#how"], ["Needs", "#needs"], ["Talent", "#talent"], ["FAQ & safety", "#about/faq"], ["Contact", "#contact"]];
  // About opens a short menu of separate pages.
  const aboutPages = [["Our mission", "#about/mission", "What Handova is and why it exists"], ["Ethical Bridge", "#about/ethical-bridge", "How the two fit together"], ["Our founder", "#about/founder", "Who is behind Handova"], ["Our policies", "#policies", "Safeguarding, conduct, data and more"]];
  const here = typeof location === "undefined" ? "" : location.hash.split("?")[0];
  const aboutMenu = `<details class="nav-drop"><summary${active === "#about" ? ' class="current"' : ""}>About${icon("chevron", 16, "currentColor", 2.2)}</summary><div class="menu">${aboutPages.map(([l, h, d]) => `<a href="${h}" ${here === h || (h === "#about/mission" && here === "#about") ? 'aria-current="page"' : ""}><strong>${l}</strong><span>${d}</span></a>`).join("")}</div></details>`;
  const nav = aboutMenu + links.map(([l, h]) => `<a href="${h}" ${active === h ? 'aria-current="page"' : ""}>${l}</a>`).join("");
  let right;
  if (state.user) {
    const name = state.profile?.name || state.memberships[0]?.full_name || state.user.email;
    const ws = state.memberships.length ? `<a href="#org">${icon("grid", 18)}Organisation workspace</a>` : "";
    const pw = state.profile ? `<a href="#workspace">${icon("user", 18)}My workspace</a>` : "";
    const home = state.memberships.length ? "#org" : state.profile ? "#workspace" : state.isAdmin ? "#admin" : "#onboarding";
    right = `<a class="btn secondary sm ws-btn" href="${home}" title="My workspace" ${active === home ? 'aria-current="page"' : ""}>${icon("grid", 16)}<span>My workspace</span></a>${langMenu()}<a class="icon-btn" href="#notifications" aria-label="Notifications${state.unread ? `, ${state.unread} unread` : ""}">${icon("bell", 20)}${state.unread ? `<span class="count">${state.unread > 9 ? "9+" : state.unread}</span>` : ""}</a>
      <details class="account-menu"><summary>${avatarFor({ name, photo_url: state.profile?.photo_url || "" }, 36)}<span class="hide-sm">${e(String(name).split(" ")[0])}</span></summary><div class="menu">${ws}${pw}${!ws && !pw ? `<a href="#onboarding">${icon("user", 18)}Finish setting up</a>` : ""}${state.isAdmin ? `<a href="#admin">${icon("shield", 18)}Admin</a>` : ""}<a href="#account">${icon("settings", 18)}Account and privacy</a><button type="button" data-action="signout">${icon("logout", 18)}Sign out</button></div></details>`;
  } else {
    // On For universities, the main button takes staff to the interest form, not the sign-up (conversion review, 16 Nov 2026).
    right = `${langMenu()}<a class="btn secondary sm hide-sm" href="#signin">Sign in</a>${here === "#universities" ? `<button class="btn sm" type="button" data-action="scroll-to" data-id="uni-contact">Register interest</button>` : `<a class="btn sm" href="#join">Join free</a>`}`;
  }
  scheduleHeaderFit();
  return `<div class="wrap"><a class="brand" href="#home" aria-label="Handova home">${mark(34)}<span>Handova</span></a><nav class="main-nav" id="main-nav" aria-label="Main">${nav}${state.user ? `<a class="nav-signin" href="${state.memberships.length ? "#org" : state.profile ? "#workspace" : state.isAdmin ? "#admin" : "#onboarding"}">My workspace</a>` : '<a class="nav-signin" href="#signin">Sign in</a>'}</nav><div class="header-actions">${right}<button type="button" class="icon-btn menu-toggle" aria-controls="main-nav" aria-expanded="false" aria-label="Open menu" data-action="menu"><span class="mt-open">${icon("menu", 22)}</span><span class="mt-close">${icon("x", 22)}</span></button></div></div>`;
}

// The header has to fit in four languages, signed in or out. Above 960px (below it, the ☰ menu always shows),
// we measure instead of guessing breakpoints: first the full bar, then with tighter spacing, then without the
// "My workspace" text, then the ☰ menu (with, then without, that text). The first one that fits wins.
const FIT_STATES = [[], ["hdr-snug"], ["hdr-snug", "hdr-tight"], ["hdr-compact"], ["hdr-compact", "hdr-tight"]];
export function fitHeader() {
  const h = typeof document !== "undefined" && document.getElementById("site-header");
  const wrap = h && h.querySelector(".wrap");
  if (!wrap) return;
  for (const s of FIT_STATES) {
    h.classList.remove("hdr-snug", "hdr-tight", "hdr-compact");
    if (s.length) h.classList.add(...s);
    if (window.innerWidth <= 960 || wrap.scrollWidth <= wrap.clientWidth + 1) break;
  }
  // Closing the ☰ menu when the full bar comes back keeps the button and the menu in step.
  if (!h.classList.contains("hdr-compact") && window.innerWidth > 960) {
    const nav = document.getElementById("main-nav"), b = h.querySelector(".menu-toggle");
    if (nav?.classList.contains("open")) { nav.classList.remove("open"); b?.setAttribute("aria-expanded", "false"); b?.setAttribute("aria-label", "Open menu"); }
  }
}
let fitQueued = false, fitBound = false;
function scheduleHeaderFit() {
  if (typeof window === "undefined" || typeof requestAnimationFrame === "undefined") return;
  // After the header is in the page and translated (translation runs on the next microtask).
  if (!fitQueued) { fitQueued = true; requestAnimationFrame(() => { fitQueued = false; fitHeader(); }); }
  if (fitBound) return;
  fitBound = true;
  let raf = 0;
  window.addEventListener("resize", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fitHeader); });
  document.fonts?.ready?.then(fitHeader).catch(() => {});
}

// The ☰ menu: opening it moves focus to its first item, and the icon shows × while it is open.
export function toggleMenu(btn) {
  const nav = document.getElementById("main-nav");
  if (!nav) return;
  const open = nav.classList.toggle("open");
  btn?.setAttribute("aria-expanded", String(open));
  btn?.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  if (open) nav.querySelector("summary, a")?.focus();
}

// In-page links (section lists, jump links): scroll to the section and move keyboard focus to its heading,
// so the next Tab continues from there.
export function jumpTo(id) {
  const target = typeof id === "string" ? document.getElementById(id) : id;
  if (!target) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  const heading = /^H[1-6]$/.test(target.tagName) ? target : target.querySelector("h1, h2, h3") || target;
  if (!heading.hasAttribute("tabindex") && !heading.matches("a[href], button, input, select, textarea, summary")) heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
}

export function footer(cfg) {
  const social = [["LinkedIn", "https://www.linkedin.com/company/ethicalbridge/"], ["Instagram", "https://instagram.com/ethical.bridge"], ["Facebook", "https://www.facebook.com/profile.php?id=61588796042823"], ["YouTube", "https://www.youtube.com/@EthicalBridge"], ["TikTok", "https://www.tiktok.com/@ethical.bridge"]];
  // One slim bar: brand and tagline, the Ethical Bridge link, and the same links as the main menu.
  return `<div class="wrap"><div class="ft-row">
    <a class="ft-brand" href="#home" aria-label="Handova home"><span class="ft-top">${mark(30, true)}<span class="ft-name">Handova</span></span><span class="ft-tag">Skills handed over. <b>Capability that stays.</b></span></a>
    <a class="ft-eb" href="https://ethicalbridge.org/" target="_blank" rel="noopener"><span>An initiative of</span><img src="assets/ethical-bridge-logo-light.webp" width="190" height="52" alt="Ethical Bridge" loading="lazy" decoding="async"><span class="visually-hidden">(opens in a new tab)</span></a>
    <nav class="ft-nav" aria-label="Footer"><a href="#about/mission">About</a><a href="#how">How it works</a><a href="#needs">Needs</a><a href="#talent">Talent</a><a href="#about/faq">FAQ &amp; safety</a><a href="/students/">For students &amp; career changers</a><a href="#universities">For universities</a><a href="#contact">Contact</a><a class="ft-join" href="#join">Join free</a></nav>
  </div><div class="ft-bottom"><span>© ${new Date().getFullYear()} Handova · <a href="mailto:${e(cfg.contactEmail)}">${e(cfg.contactEmail)}</a></span>
    <span class="ft-legal"><a href="#report">Report a concern</a><a href="#policies">Policies</a><a href="#privacy">Privacy</a><a href="#terms">Terms</a><a href="#cookies">Cookies</a><button class="footer-action" type="button" data-action="cookie-settings">Cookie settings</button></span>
    <span class="ft-social">${social.map(([n, h]) => `<a href="${h}" rel="noopener" target="_blank" aria-label="Ethical Bridge on ${n} (opens in a new tab)">${icon(n.toLowerCase(), 17)}</a>`).join("")}</span>
  </div></div>`;
}

export const safeLink = (url, label) => (safeURL(url) ? `<a href="${e(safeURL(url))}" target="_blank" rel="noopener noreferrer">${e(label)} <span class="visually-hidden">(opens in a new tab)</span></a>` : "");

function linkedinName(c) {
  const org = (c.organisation || "").trim(), country = (c.organisation_country || "").trim();
  const head = "Handova contribution: ", tail = `${org ? ` for ${org}` : ""}${country ? `, ${country}` : ""}`;
  const title = (c.need_title || "").trim(), room = Math.max(40, 250 - head.length - tail.length);
  return head + (title.length > room ? title.slice(0, room - 1).trimEnd() + "…" : title) + tail;
}
