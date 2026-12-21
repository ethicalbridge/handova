// Recording toolkit for the Handova walkthrough videos: drives the mock site with Playwright, draws a cursor, a
// highlight ring and chapter cards in the page, saves JPEG stills with durations, and writes captions as WebVTT.
// To record again: MOCK=1 OUT=<dir> node scripts/build.mjs, copy i18n/ and assets/ into <dir>, serve it on port 4190
// (BASE= to change), then node org.cjs and node pro.cjs (OUTDIR= for the files). tr.py holds the es/pt/fr captions,
// in the same order as the English cues. Check a contact sheet of the stills before publishing.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const BASE = process.env.BASE || "http://127.0.0.1:4190/";
const LOGO = fs.readFileSync(path.join(__dirname, "../../favicon.svg"), "utf8");

const OVERLAY = `
(() => {
  if (window.__rec) return;
  const css = document.createElement("style");
  css.textContent = \`
    #rec-ring { position: fixed; z-index: 2147483000; pointer-events: none; border: 3px solid #E07A3F; border-radius: 12px; box-shadow: 0 0 0 6px rgba(224,122,63,.22); transition: none; display: none; }
    #rec-cursor { position: fixed; z-index: 2147483001; pointer-events: none; width: 28px; height: 28px; left: -40px; top: -40px; }
    #rec-cursor.click::after { content: ""; position: absolute; left: -14px; top: -14px; width: 28px; height: 28px; border-radius: 50%; background: rgba(224,122,63,.45); }
    #rec-card { position: fixed; inset: 0; z-index: 2147483002; background: #123E3A; color: #fff; display: none; flex-direction: column; justify-content: center; padding: 0 9%; font-family: Georgia, serif; }
    #rec-card .k { font: 700 15px/1 Arial, sans-serif; letter-spacing: .18em; text-transform: uppercase; color: #E8A27C; margin-bottom: 18px; }
    #rec-card .t { font-size: 54px; line-height: 1.1; max-width: 16ch; }
    #rec-card .s { font: 400 21px/1.45 Arial, sans-serif; color: #C9DDD6; margin-top: 20px; max-width: 46ch; }
    #rec-card .logo { position: absolute; left: 9%; top: 8%; display: flex; align-items: center; gap: 12px; font: 700 26px/1 Georgia, serif; }
    #rec-card .logo svg { width: 34px; height: 34px; }
    #rec-card .rule { position: absolute; left: 9%; bottom: 9%; font: 400 15px/1 Arial, sans-serif; color: #C9DDD6; }
    #rec-note { position: fixed; z-index: 2147483000; right: 22px; top: 86px; width: 360px; background: #FFFDF8; border: 1px solid #E4DED0; border-left: 6px solid #E07A3F; border-radius: 14px; box-shadow: 0 18px 50px rgba(16,48,44,.22); padding: 16px 18px; font: 400 15px/1.45 Arial, sans-serif; color: #10302C; display: none; }
    #rec-note h4 { margin: 0 0 8px; font: 700 13px/1.2 Arial, sans-serif; letter-spacing: .12em; text-transform: uppercase; color: #B85C38; }
    #rec-note ul { margin: 0; padding-left: 18px; } #rec-note li { margin: 4px 0; }
    #rec-note.good { border-left-color: #0F6F63; } #rec-note.good h4 { color: #0F6F63; }
    #toast { top: 84px !important; bottom: auto !important; }
    .cookie-banner, #cookie-banner, [data-consent-banner] { display: none !important; }
  \`;
  document.head.appendChild(css);
  const add = (id, html = "") => { const d = document.createElement("div"); d.id = id; d.innerHTML = html; document.body.appendChild(d); return d; };
  add("rec-ring"); add("rec-note"); add("rec-card");
  add("rec-cursor", '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M4 2l15 9-7 1.6L8.6 20z" fill="#10302C" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>');
  window.__rec = {
    ring(r) { const el = document.getElementById("rec-ring"); if (!r) { el.style.display = "none"; return; } Object.assign(el.style, { display: "block", left: r.x - 6 + "px", top: r.y - 6 + "px", width: r.w + 12 + "px", height: r.h + 12 + "px" }); },
    cursor(x, y, click) { const el = document.getElementById("rec-cursor"); el.style.left = x + "px"; el.style.top = y + "px"; el.classList.toggle("click", !!click); },
    card(on, k, t, s) { const el = document.getElementById("rec-card"); el.style.display = on ? "flex" : "none"; if (on) el.innerHTML = '<div class="logo">' + ${JSON.stringify(LOGO)} + '<span>Handova</span></div><div class="k">' + k + '</div><div class="t">' + t + '</div>' + (s ? '<div class="s">' + s + '</div>' : "") + '<div class="rule">handova.org · Skills handed over. Capability that stays.</div>'; },
    note(on, title, items, good) { const el = document.getElementById("rec-note"); el.style.display = on ? "block" : "none"; el.classList.toggle("good", !!good); if (on) el.innerHTML = "<h4>" + title + "</h4><ul>" + items.map((i) => "<li>" + i + "</li>").join("") + "</ul>"; },
  };
})();`;

class Rec {
  constructor(name) {
    this.name = name; this.dir = path.join(process.env.FRAMES || "/tmp/guide-frames", name); fs.mkdirSync(this.dir, { recursive: true });
    for (const f of fs.readdirSync(this.dir)) fs.unlinkSync(path.join(this.dir, f));
    this.frames = []; this.t = 0; this.n = 0; this.cues = []; this.cap = null; this.chapters = []; this.cx = 640; this.cy = 400;
  }
  async init() {
    this.browser = await chromium.launch();
    this.ctx = await this.browser.newContext({ viewport: { width: 1024, height: 576 }, deviceScaleFactor: 1.25, timezoneId: process.env.TZID || "Africa/Nairobi", locale: "en-GB" });
    await this.ctx.addInitScript(() => { try { localStorage.setItem("ia-consent-v1", "declined"); } catch {} });
    this.page = await this.ctx.newPage();
    this.page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
    await this.page.goto(BASE + "#home");
    await this.page.waitForTimeout(600);
  }
  async ov() { await this.page.evaluate(OVERLAY); await this.page.evaluate(() => document.querySelectorAll(".cookie-banner, [class*=consent], #consent-banner").forEach((x) => x.remove())); }
  async go(hash, wait = 1200) { await this.page.goto(BASE + hash); await this.page.waitForTimeout(wait); await this.ov(); await this.page.evaluate(() => window.scrollTo(0, 0)); }
  async snap(sec) {
    await this.ov();
    const p = path.join(this.dir, String(this.n++).padStart(5, "0") + ".jpg");
    await this.page.screenshot({ path: p, type: "jpeg", quality: 90 });
    this.frames.push({ p, d: sec }); this.t += sec;
  }
  // Caption cue: from now until the next caption() or uncap().
  caption(text) { this.uncap(); this.cap = { start: this.t, text }; }
  uncap() { if (this.cap) { const need = this.cap.text.split(/\s+/).length / 3 + 0.6, have = this.t - this.cap.start; if (have < need && this.frames.length) { this.frames[this.frames.length - 1].d += need - have; this.t += need - have; } if (this.t > this.cap.start) this.cues.push({ ...this.cap, end: this.t }); this.cap = null; } }
  async chapter(k, title, sub, sec = 3.2) {
    this.uncap(); this.chapters.push({ start: this.t, title });
    await this.ov(); await this.page.evaluate(([k, t, s]) => window.__rec.card(true, k, t, s), [k, title, sub || ""]);
    await this.snap(sec);
    await this.page.evaluate(() => window.__rec.card(false));
  }
  async box(sel) { const l = this.page.locator(sel).first(); if (!(await l.count()) || !(await l.isVisible())) { console.log("MISSING", sel); return null; } await l.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {}); return l.boundingBox(); }
  async ring(sel) { await this.ov(); const b = sel ? await this.box(sel) : null; await this.page.evaluate((r) => window.__rec.ring(r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null), b); return b; }
  async note(title, items, good) { await this.ov(); await this.page.evaluate(([t, i, g]) => window.__rec.note(true, t, i, g), [title, items, !!good]); }
  async unnote() { await this.page.evaluate(() => window.__rec.note(false)); }
  // Move the cursor to an element over a few frames.
  async move(sel, steps = 6, stepSec = 0.06) {
    await this.ov(); const b = await this.box(sel); if (!b) return null;
    const tx = b.x + Math.min(b.width / 2, 60), ty = b.y + b.height / 2;
    for (let i = 1; i <= steps; i++) { const k = i / steps, e = 1 - Math.pow(1 - k, 3); await this.page.evaluate(([x, y]) => window.__rec.cursor(x, y, false), [this.cx + (tx - this.cx) * e, this.cy + (ty - this.cy) * e]); await this.snap(stepSec); }
    this.cx = tx; this.cy = ty; return b;
  }
  async click(sel, holdSec = 0.5, { real = true } = {}) {
    await this.move(sel);
    await this.page.evaluate(([x, y]) => window.__rec.cursor(x, y, true), [this.cx, this.cy]); await this.snap(0.25);
    await this.page.evaluate(([x, y]) => window.__rec.cursor(x, y, false), [this.cx, this.cy]);
    if (real) await this.page.locator(sel).first().click({ timeout: 5000 }).catch((e) => console.log("CLICKFAIL", sel, e.message.split("\n")[0]));
    await this.page.waitForTimeout(500); await this.snap(holdSec);
  }
  // Type into a field, a few characters per frame.
  async type(sel, text, { cps = 28, every = 3 } = {}) {
    const l = this.page.locator(sel).first(); if (!(await l.count()) || !(await l.isVisible())) { console.log("MISSING", sel); return; } await l.scrollIntoViewIfNeeded(); await this.move(sel, 4);
    await l.click(); await l.fill("");
    for (let i = every; i < text.length + every; i += every) { await l.fill(text.slice(0, i)); await this.snap(every / cps); }
    await l.dispatchEvent("input");
  }
  async fill(sel, text) { const l = this.page.locator(sel).first(); await l.fill(text); }
  async scroll(y, steps = 10, stepSec = 0.05) {
    const from = await this.page.evaluate(() => window.scrollY);
    for (let i = 1; i <= steps; i++) { const k = i / steps, e = 0.5 - Math.cos(Math.PI * k) / 2; await this.page.evaluate((v) => window.scrollTo(0, v), from + (y - from) * e); await this.snap(stepSec); }
  }
  async scrollToEl(sel, offset = 90, steps = 10) { const y = await this.page.evaluate(([s, o]) => { const el = document.querySelector(s); return el ? el.getBoundingClientRect().top + window.scrollY - o : window.scrollY; }, [sel, offset]); await this.scroll(Math.max(0, y), steps); }
  async db(fn, arg) { return this.page.evaluate(fn, arg); }
  async signIn(email) { await this.page.evaluate(() => { localStorage.removeItem("ia-mock-session-v1"); }); await this.page.goto(BASE + "#signin"); await this.page.reload(); await this.page.waitForTimeout(800);
    await this.page.evaluate(() => localStorage.setItem("hv-id-nudge-00000000-0000-4000-8000-00000000000c", String(Date.now())));
    const f = this.page.locator("form[data-form=signin]"); await f.locator("input[type=email]").fill(email); await f.locator("input[type=password]").fill("a-long-test-password"); await f.locator("[type=submit]").click(); await this.page.waitForTimeout(1500); }
  async close() { this.uncap(); await this.browser.close(); }
  render(out) {
    this.uncap();
    const list = path.join(this.dir, "list.txt");
    fs.writeFileSync(list, this.frames.map((f) => `file '${f.p}'\nduration ${f.d.toFixed(3)}`).join("\n") + `\nfile '${this.frames[this.frames.length - 1].p}'\n`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const tmp = out.replace(/\.mp4$/, ".tmp.mp4");
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-vf", "scale=1280:720:flags=lanczos,fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-tune", "stillimage", "-movflags", "+faststart", tmp]);
    fs.renameSync(tmp, out);
    const ts = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = (s % 60).toFixed(3).padStart(6, "0"); return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${x}`; };
    fs.writeFileSync(out.replace(/\.mp4$/, ".en.vtt"), "WEBVTT\n\n" + this.cues.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join("\n"));
    fs.writeFileSync(out.replace(/\.mp4$/, ".chapters.json"), JSON.stringify({ duration: this.t, chapters: this.chapters.map((c) => ({ start: Math.round(c.start * 10) / 10, title: c.title })), cues: this.cues }, null, 1));
    return { duration: this.t, frames: this.frames.length };
  }
}
module.exports = { Rec, BASE };
