// Handova only: the admin hub (30 Dec 2026). A menu on the left, like the Ethical Bridge staff hub, around every admin
// page. To add a tool: give it a route in src/app.js and one line in TOOLS below.
import { state } from "../core.js";
import { icon } from "../ui.js";

// The "Lists" dropdown: [key, label, address].
const LIST_ITEMS = [
  ["people", "All", "#admin-list/people"],
  ["organisations", "Organisations", "#admin-list/organisations"],
  ["professionals", "Professionals", "#admin-list/professionals"],
  ["students", "Students", "#admin-list/students"],
  ["universities", "Universities", "#admin-list/universities"],
  ["needs", "Needs", "#admin-list/needs"],
  ["contributions", "Contributions", "#admin-list/contributions"],
  ["followups", "Follow-ups", "#admin-list/followups"],
  ["answers", "Questionnaire answers", "#admin-responses"],
  ["activity", "Activity log", "#admin-list/activity"],
];
// [key, label, icon, address or list of items].
const TOOLS = [
  ["overview", "Overview", "grid", "#admin"],
  ["lists", "Lists", "list", LIST_ITEMS],
  ["reports", "Reports", "flag", "#admin-list/reports"],
  ["timeline", "Timeline", "chart", "#admin-progress"],
  ["issues", "Issue tracker", "checklist", "#admin-issues"],
];

// Which menu entry a route belongs to: [tool, list item].
function place(r) {
  if (r.name === "admin-progress") return ["timeline"];
  if (r.name === "admin-issues") return ["issues"];
  if (r.name === "admin-responses") return ["lists", "answers"];
  if (r.name === "admin-org") return ["lists", "organisations"];
  if (r.name === "admin-list") return r.a === "reports" ? ["reports"] : ["lists", r.a];
  return ["overview"];
}

export function shell(r, out) {
  if (!state.isAdmin || !out?.html) return out;
  const [tool, item] = place(r);
  const cur = (on) => (on ? ' aria-current="page"' : "");
  const current = TOOLS.find(([k]) => k === tool)[1];
  const nav = TOOLS.map(([k, label, ic, to]) => Array.isArray(to)
    ? `<details class="hub-drop hub-t-${k}"${tool === k || tool === "overview" ? " open" : ""}><summary class="hub-link${tool === k ? " on" : ""}">${icon(ic, 20)}<span>${label}</span>${icon("chevron", 16)}</summary><div class="hub-sub">${to.map(([ik, il, href]) => `<a href="${href}"${cur(item === ik)}>${il}</a>`).join("")}</div></details>`
    : `<a class="hub-link hub-t-${k}" href="${to}"${cur(tool === k)}>${icon(ic, 20)}<span>${label}</span></a>`).join("");
  return { ...out, html: `<div class="hub"><aside class="hub-side"><button class="hub-toggle" type="button" data-action="hub-menu" aria-expanded="false" aria-controls="hub-nav">${icon("menu", 20)}<span>${current}</span>${icon("chevron", 16)}</button><nav id="hub-nav" class="hub-nav" aria-label="Admin hub"><p class="hub-title">Admin hub</p>${nav}</nav></aside><div class="hub-main">${out.html}</div></div>` };
}
