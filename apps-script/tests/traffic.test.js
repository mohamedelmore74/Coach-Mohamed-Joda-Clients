/**
 * Tests for the coach page's traffic totals: every visit counts, our own test
 * visits included, and nothing is counted twice.
 * Run: node apps-script/tests/traffic.test.js
 */
const path = require("path");
const core = require(path.join(__dirname, "..", "admin-core.gs"));
const { acTraffic } = core;

const TODAY = "2026-12-23";
const WEEK = "2026-12-17";

let pass = 0, fail = 0;
function check(name, ok, extra) {
  if (ok) { pass++; console.log("  ok   " + name); }
  else { fail++; console.log("  FAIL " + name + (extra ? "  -> " + extra : "")); }
}

function eq(name, actual, expected) {
  check(name, actual === expected, "got " + JSON.stringify(actual) + ", want " + JSON.stringify(expected));
}

console.log("a visitor is counted");
const real = acTraffic([
  [TODAY, "index", "view", "", 3, 0],
  [TODAY, "index", "submit", "", 1, 0],
  [TODAY, "index", "step", "2", 2, 0]
], TODAY, WEEK);
eq("today views", real.today.views, 3);
eq("today submits", real.today.submits, 1);
eq("week views", real.week.views, 3);
eq("step 2 counted", real.steps["2"], 2);

console.log("our own visits count too, like every other visit");
const mixed = acTraffic([
  [TODAY, "index", "view", "", 3, 0],
  [TODAY, "index", "view", "", 40, 1],
  [TODAY, "index", "submit", "", 1, 0],
  [TODAY, "index", "submit", "", 7, 1],
  [TODAY, "index", "step", "2", 2, 0],
  [TODAY, "index", "step", "2", 30, 1]
], TODAY, WEEK);
eq("today views add both rows", mixed.today.views, 43);
eq("today submits add both rows", mixed.today.submits, 8);
eq("step count adds both rows", mixed.steps["2"], 32);
eq("nothing is reported apart any more", Object.prototype.hasOwnProperty.call(mixed, "internal"), false);

console.log("the window is today and the last seven days");
const windowed = acTraffic([
  ["2026-12-23", "index", "view", "", 5, 0],
  ["2026-12-20", "index", "view", "", 2, 0],
  ["2026-12-17", "index", "view", "", 1, 0],
  ["2026-12-16", "index", "view", "", 9, 0],
  ["2026-12-20", "index", "view", "", 4, 1]
], TODAY, WEEK);
eq("today is today only", windowed.today.views, 5);
eq("week is the last seven days", windowed.week.views, 12);
eq("a day before the window is left out", windowed.week.views < 21, true);
eq("lastDay tracks the newest row", windowed.lastDay, "2026-12-23");

console.log("rows written before the mark column existed still count");
const legacy = acTraffic([
  [TODAY, "index", "view", "", 6],
  [TODAY, "index", "view", "", 4, ""]
], TODAY, WEEK);
eq("legacy rows count", legacy.today.views, 10);

console.log("a day with nothing in it");
const empty = acTraffic([], TODAY, WEEK);
eq("no views", empty.today.views, 0);
eq("no steps", Object.keys(empty.steps).length, 0);
eq("no last day", empty.lastDay, "");

console.log("");
console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
