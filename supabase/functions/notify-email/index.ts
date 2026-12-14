// Sends one email per in-app notification: the title, a one-line summary and a link, never what people write in Messages.
// Notifications that carry a reason someone wrote (ending a contribution, a correction request, a removal) are sent
// without that text: the email asks people to open Handova to read it.
// Called by the notifications_email database trigger with {"id": "<notification id>"}.
// Sends through the same mailbox as the sign-up emails (hello@handova.org on Hostinger, port 465).
// Inactive until the SMTP_PASS secret is set (Supabase → Edge Functions → Secrets). Optional secrets:
// SMTP_HOST, SMTP_PORT, SMTP_USER, NOTIFY_FROM.
// Calls planned on Handova (14 Dec 2026): alerts about a call add its day and time in the person's own time zone,
// the other side's time and the video link (never the note). Confirmed, changed and cancelled calls carry a
// calendar file (handova-call.ics) that Gmail, Outlook and Apple Calendar add or update.
import { createClient } from "jsr:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const SITE = Deno.env.get("SITE_URL") ?? "https://handova.org/";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
// Alerts Handova admins receive by email even when they turned emails off (re-audit A19; milestones added 12 Nov 2026).
const ADMIN_ALWAYS = new Set(["report", "id_check", "admin_application", "admin_chosen", "admin_signed", "admin_completed"]);
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// ---------- calls ----------
const okZone = (tz?: string | null) => { try { if (!tz) return false; new Intl.DateTimeFormat("en-GB", { timeZone: tz }); return true; } catch { return false; } };
const city = (tz: string) => tz.split("/").pop()!.replace(/_/g, " ");
const day = (d: Date, tz: string) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "long", day: "numeric", month: "long" }).format(d);
const hm = (d: Date, tz: string) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const icsTime = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// Lines longer than 75 characters continue on the next line after a space (RFC 5545).
const fold = (line: string) => line.length <= 74 ? line : line.match(/.{1,74}/g)!.join("\r\n ");
const ICS_KINDS = new Set(["meeting_confirmed", "meeting_updated", "meeting_cancelled"]);
type Call = { lines: string[]; ics?: { method: string; content: string } };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function callDetails(db: any, n: any, to: string, organiser: string, myTz: string | null): Promise<Call | null> {
  const { data: m } = await db.from("meetings").select("id,conversation_id,starts_at,duration_min,link,status,sequence,ics_uid,responded_at").eq("id", n.ref).maybeSingle();
  if (!m) return null;
  const { data: c } = await db.from("conversations").select("user_id, need:needs(title, organisation:organisations(name,time_zone))").eq("id", m.conversation_id).maybeSingle();
  if (!c) return null;
  const isPro = c.user_id === n.user_id;
  const org = c.need?.organisation || {};
  let otherName = org.name || "the organisation", otherTz: string | null = org.time_zone || null;
  if (!isPro) {
    const [{ data: p }, { data: s }] = await Promise.all([
      db.from("profiles").select("name").eq("user_id", c.user_id).maybeSingle(),
      db.from("user_settings").select("time_zone").eq("user_id", c.user_id).maybeSingle(),
    ]);
    otherName = p?.name || "the professional"; otherTz = s?.time_zone || null;
  }
  const mine = okZone(myTz) ? myTz! : !isPro && okZone(org.time_zone) ? org.time_zone : null;
  const start = new Date(m.starts_at), end = new Date(start.getTime() + m.duration_min * 60000);
  const lines = [mine
    ? `${day(start, mine)}, ${hm(start, mine)}–${hm(end, mine)} (${city(mine)} time)`
    : `${day(start, "UTC")}, ${hm(start, "UTC")}–${hm(end, "UTC")} UTC`];
  if (okZone(otherTz) && otherTz !== mine) lines.push(`${hm(start, otherTz!)}–${hm(end, otherTz!)}${day(start, otherTz!) !== day(start, mine || "UTC") ? ` on ${day(start, otherTz!)}` : ""} for ${otherName} (${city(otherTz!)} time)`);
  if (m.link && !["cancelled", "replaced", "declined", "expired"].includes(m.status)) lines.push(`Join: ${m.link}`);
  // Withdrawn proposals were never in a calendar, so only calls that were confirmed get a cancellation.
  if (!ICS_KINDS.has(n.kind) || (n.kind === "meeting_cancelled" && !m.responded_at)) return { lines };
  const cancel = n.kind === "meeting_cancelled";
  const messages = new URL(`#conversation/${m.conversation_id}`, SITE).toString();
  const content = [
    "BEGIN:VCALENDAR", "PRODID:-//Handova//Calls//EN", "VERSION:2.0", "CALSCALE:GREGORIAN", `METHOD:${cancel ? "CANCEL" : "REQUEST"}`,
    "BEGIN:VEVENT", `UID:${m.ics_uid}@handova.org`, `SEQUENCE:${m.sequence}`, `DTSTAMP:${icsTime(new Date())}`,
    `DTSTART:${icsTime(start)}`, `DTEND:${icsTime(end)}`,
    `SUMMARY:${icsText(`Handova call: ${otherName}`)}`,
    `DESCRIPTION:${icsText(`Planned on Handova.${m.link ? ` Join: ${m.link}` : ""} Messages: ${messages}`)}`,
    ...(m.link ? [`LOCATION:${icsText(m.link)}`, `URL:${m.link}`] : []),
    `ORGANIZER;CN=Handova:mailto:${organiser}`, `ATTENDEE;RSVP=FALSE;PARTSTAT=ACCEPTED:mailto:${to}`,
    `STATUS:${cancel ? "CANCELLED" : "CONFIRMED"}`, "END:VEVENT", "END:VCALENDAR",
  ].map(fold).join("\r\n") + "\r\n";
  return { lines, ics: { method: cancel ? "CANCEL" : "REQUEST", content } };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  let id: unknown;
  try { ({ id } = await req.json()); } catch { return json({ error: "Invalid body" }, 400); }
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Invalid id" }, 400);

  const smtpPass = Deno.env.get("SMTP_PASS");
  const smtpUser = Deno.env.get("SMTP_USER") ?? "hello@handova.org";
  const from = Deno.env.get("NOTIFY_FROM") ?? `Handova <${smtpUser}>`;
  if (!smtpPass) return json({ skipped: "Email sending is not configured yet" });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: n } = await db.from("notifications")
    .select("id,user_id,kind,title,body,link,ref,created_at,emailed_at,email_skipped").eq("id", id).maybeSingle();
  // Only recent, unsent notifications: a caller cannot choose the recipient or the text, or resend old ones.
  // Failed sends are retried by the retry_unsent_emails job for up to 24 hours.
  if (!n || n.emailed_at || n.email_skipped) return json({ skipped: "Not found, already sent or not to be sent" });
  // An email that will never be sent is marked, so the retry job leaves it alone.
  const skip = async (reason: string) => {
    await db.from("notifications").update({ email_skipped: reason }).eq("id", id).is("emailed_at", null);
    return json({ skipped: reason });
  };
  if (Date.now() - Date.parse(n.created_at) > 24 * 3600 * 1000) return skip("too_old");

  const { data: pref } = await db.from("user_settings").select("email_notifications,time_zone").eq("user_id", n.user_id).maybeSingle();
  if (pref && pref.email_notifications === false) {
    // Handova admins always get report and identity-check alerts by email, even with emails turned off.
    const { data: adm } = ADMIN_ALWAYS.has(n.kind)
      ? await db.from("admins").select("user_id").eq("user_id", n.user_id).maybeSingle()
      : { data: null };
    if (!adm) return skip("opted_out");
  }

  if (n.kind === "message") { // at most one message email per person every 30 minutes
    const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { count } = await db.from("notifications").select("id", { count: "exact", head: true })
      .eq("user_id", n.user_id).eq("kind", "message").gte("emailed_at", since);
    if (count) return skip("throttled");
  }

  const { data: u } = await db.auth.admin.getUserById(n.user_id);
  const to = u?.user?.email;
  if (!to || !u.user.email_confirmed_at) return skip("no_confirmed_email");

  const { data: claimed } = await db.from("notifications").update({ emailed_at: new Date().toISOString() })
    .eq("id", id).is("emailed_at", null).select("id");
  if (!claimed?.length) return json({ skipped: "Already claimed" });

  const link = new URL(n.link || "#notifications", SITE).toString();
  const settings = new URL("#account", SITE).toString();
  const cta = n.link === "#org/need" ? "Post your first need" : "Open Handova";
  const subject = `${n.title} · Handova`;
  // Free text written by people (reasons, notes) stays inside Handova.
  const PRIVATE_BODY = new Set(["ended", "contribution_removed", "correction_requested", "conflict_declared", "report_outcome"]);
  if (PRIVATE_BODY.has(n.kind)) n.body = "Open Handova to read the details.";
  // A call: its time for this person and the other side, the link, and for confirmed, changed or cancelled calls a calendar file.
  let call: Call | null = null;
  if (String(n.kind).startsWith("meeting_") && n.ref) {
    try { call = await callDetails(db, n, to, smtpUser, pref?.time_zone ?? null); } catch { call = null; }
    if (call) n.body = [n.body, ...call.lines].filter(Boolean).join("\n");
  }
  const text = `${n.title}${n.body ? `\n${n.body}` : ""}\n\n${cta}: ${link}\n\nYou receive this because you have a Handova account. Turn emails off in Account and privacy: ${settings}`;
  const html = `<!doctype html><html><body style="margin:0;background:#f6f3ec;font-family:Arial,Helvetica,sans-serif;color:#10302c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffdf8;border:1px solid #e3ded2;border-radius:16px">
<tr><td style="padding:28px 32px 8px;font:600 18px Georgia,serif;color:#123e3a">Handova <span style="font:400 13px Arial,Helvetica,sans-serif;color:#0f6f63">· Skills handed over. Capability that stays.</span></td></tr>
<tr><td style="padding:8px 32px 0;font:400 24px/1.3 Georgia,serif">${esc(n.title)}</td></tr>
${n.body ? `<tr><td style="padding:10px 32px 0;font-size:16px;line-height:1.5;color:#4b605c">${esc(n.body).replace(/\n/g, "<br>")}</td></tr>` : ""}
<tr><td style="padding:24px 32px 28px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#0f6f63" style="background:#0f6f63;border-radius:999px;mso-padding-alt:12px 24px"><a href="${esc(link)}" style="display:inline-block;padding:12px 24px;color:#ffffff;text-decoration:none;font-weight:bold;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:20px;border-radius:999px">${cta}</a></td></tr></table></td></tr>
<tr><td style="padding:16px 32px 24px;border-top:1px solid #e3ded2;font-size:12px;line-height:1.5;color:#6b7d79">For your privacy, this email never includes what people write in Messages. You receive it because you have a Handova account. <a href="${esc(settings)}" style="color:#0f6f63">Turn emails off</a>. Handova is run by Ethical Bridge LLC.</td></tr>
</table></td></tr></table></body></html>`;

  let ok = false, detail = "";
  const port = Number(Deno.env.get("SMTP_PORT") ?? 465);
  const mail = nodemailer.createTransport({
    host: Deno.env.get("SMTP_HOST") ?? "smtp.hostinger.com", port, secure: port === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });
  // A short retry covers a busy mailbox or a dropped connection.
  for (let attempt = 0; attempt < 3 && !ok; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 2000 * attempt));
    try { await mail.sendMail({ from, to, subject, html, text, ...(call?.ics ? { icalEvent: { filename: "handova-call.ics", method: call.ics.method, content: call.ics.content } } : {}) }); ok = true; }
    catch (err) { detail = String((err as Error)?.message || err).slice(0, 200); }
  }
  if (!ok) {
    await db.from("notifications").update({ emailed_at: null }).eq("id", id);
    return json({ error: "Send failed", detail }, 502);
  }
  return json({ sent: true });
});
