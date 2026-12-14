// Time zones as cities (14 Dec 2026): offsets follow summer time, and labels match the "UTC+2" style already used.
import { test } from "node:test";
import assert from "node:assert/strict";
import { offsetMinutes, utcLabel, labelMinutes, cityName, labelFor } from "../src/tzmath.js";

test("offsets follow summer time", () => {
  assert.equal(offsetMinutes("Europe/Madrid", new Date("2027-01-15T12:00:00Z")), 60);
  assert.equal(offsetMinutes("Europe/Madrid", new Date("2027-07-15T12:00:00Z")), 120);
  // The change in late March 2027 (Sunday 28 March, 01:00 UTC).
  assert.equal(offsetMinutes("Europe/Madrid", new Date("2027-03-28T00:59:00Z")), 60);
  assert.equal(offsetMinutes("Europe/Madrid", new Date("2027-03-28T01:00:00Z")), 120);
  assert.equal(offsetMinutes("Africa/Blantyre", new Date("2027-07-15T12:00:00Z")), 120);
  assert.equal(offsetMinutes("America/Guatemala"), -360);
  assert.equal(offsetMinutes("Asia/Kathmandu"), 345);
  assert.equal(offsetMinutes("Not/AZone"), null);
});

test("labels are written like the existing ones and read back", () => {
  assert.equal(utcLabel(480), "UTC+8");
  assert.equal(utcLabel(-360), "UTC−6");
  assert.equal(utcLabel(330), "UTC+5:30");
  assert.equal(utcLabel(0), "UTC");
  assert.equal(labelMinutes("UTC+3"), 180);
  assert.equal(labelMinutes("Nairobi · UTC+3"), 180);
  assert.equal(labelMinutes("UTC−5"), -300);
  assert.equal(labelMinutes("UTC+5:45"), 345);
  assert.equal(labelMinutes("UTC"), 0);
  assert.equal(labelMinutes("East Africa"), null);
  assert.equal(labelFor("Asia/Singapore"), "UTC+8");
  assert.equal(cityName("America/Argentina/Buenos_Aires"), "Buenos Aires");
});

import { zonedToUtc, wallClock } from "../src/tzmath.js";
test("a time typed in one city is the same moment everywhere", () => {
  assert.equal(zonedToUtc("2026-12-17", "10:00", "Africa/Blantyre").toISOString(), "2026-12-17T08:00:00.000Z");
  assert.equal(zonedToUtc("2026-12-17", "16:00", "Asia/Singapore").toISOString(), "2026-12-17T08:00:00.000Z");
  assert.equal(zonedToUtc("2027-01-03", "19:00", "America/Guatemala").toISOString(), "2027-01-04T01:00:00.000Z");
  // Madrid in winter and in summer.
  assert.equal(zonedToUtc("2027-03-27", "10:00", "Europe/Madrid").toISOString(), "2027-03-27T09:00:00.000Z");
  assert.equal(zonedToUtc("2027-03-29", "10:00", "Europe/Madrid").toISOString(), "2027-03-29T08:00:00.000Z");
  assert.deepEqual(wallClock("2026-12-17T08:00:00.000Z", "Asia/Singapore"), { day: "2026-12-17", time: "16:00" });
  assert.deepEqual(wallClock("2027-01-04T01:00:00.000Z", "America/Guatemala"), { day: "2027-01-03", time: "19:00" });
  assert.equal(zonedToUtc("", "10:00", "Europe/Madrid"), null);
});
