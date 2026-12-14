// A calendar subscription for one person's Handova calls (14 Dec 2026).
// GET ?t=<token> returns text/calendar that Google Calendar, Outlook and Apple Calendar can subscribe to. The token is
// the private link each person gets on their Calendar page (user_settings.calendar_token); resetting it there stops
// old subscriptions. Unknown tokens get 404. Public (no sign-in), so it uses the service role only to read the token's
// owner and their calls through public.calendar_feed(), which never returns the note people wrote.
// Each entry uses the same UID and SEQUENCE as the calendar file in the confirmation email, so nothing is duplicated.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = Deno.env.get("SITE_URL") ?? "https://handova.org/";
const text = (body: string, status: number) => new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const icsTime = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// Lines longer than 75 characters continue on the next line after a space (RFC 5545).
const fold = (line: string) => (line.length <= 74 ? line : line.match(/.{1,74}/g)!.join("\r\n "));
const STATUS: Record<string, string> = { proposed: "TENTATIVE", confirmed: "CONFIRMED", held: "CONFIRMED" };

type Call = { ics_uid: string; sequence: number; starts_at: string; duration_min: number; status: string; link: string; conversation_id: string; need_title: string; other_name: string };

Deno.serve(async (req) => {
  if (req.method !== "GET" && req.method !== "HEAD") return text("Use GET", 405);
  const token = new URL(req.url).searchParams.get("t") ?? "";
  if (!/^[0-9a-f]{64}$/.test(token)) return text("Not found", 404);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.rpc("calendar_feed", { p_token: token });
  if (error) return text("Try again later", 503);
  if (!data) return text("Not found", 404);
  const now = icsTime(new Date());
  const events = ((data.calls ?? []) as Call[]).map((c) => {
    const start = new Date(c.starts_at), end = new Date(start.getTime() + c.duration_min * 60000);
    const messages = new URL(`#conversation/${c.conversation_id}`, SITE).toString();
    const status = STATUS[c.status] ?? "CANCELLED";
    return [
      "BEGIN:VEVENT", `UID:${c.ics_uid}@handova.org`, `SEQUENCE:${c.sequence}`, `DTSTAMP:${now}`,
      `DTSTART:${icsTime(start)}`, `DTEND:${icsTime(end)}`,
      `SUMMARY:${icsText(`Handova call: ${c.other_name} (${c.need_title})`)}`,
      `DESCRIPTION:${icsText(`${c.link ? `Join: ${c.link}\n` : ""}Messages: ${messages}`)}`,
      ...(c.link ? [`LOCATION:${icsText(c.link)}`] : []),
      `URL:${c.link || messages}`,
      `STATUS:${status}`, ...(status === "TENTATIVE" ? ["TRANSP:TRANSPARENT"] : []),
      "END:VEVENT",
    ];
  }).flat();
  const body = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Handova//Calls//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Handova calls", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
    ...events, "END:VCALENDAR",
  ].map(fold).join("\r\n") + "\r\n";
  return new Response(req.method === "HEAD" ? null : body, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="handova-calls.ics"',
      "Cache-Control": "private, max-age=300",
      "X-Robots-Tag": "noindex",
    },
  });
});
