/**
 * Tests for the visit counter: one row per day, page, event, step and audience,
 * a real count in the count column, our own visits on their own row, and the
 * duplicates an older sheet wrote folded back into one row.
 *
 * Run: node apps-script/tests/track.test.js
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const dir = path.join(__dirname, "..");
const sandbox = { console: console };
sandbox.global = sandbox;
vm.createContext(sandbox);

/* ---------- a sheet that behaves like the real one ---------- */
const HEADER = ["day", "page", "event", "step", "count", "internal"];
let rows = [HEADER.slice()];   // row 1 is the header, as in the real sheet

function makeSheet() {
  return {
    getLastRow: () => rows.length,
    getRange: (row, col, numRows, numCols) => ({
      getValues: () => {
        const out = [];
        for (let r = row - 1; r < row - 1 + (numRows || 1); r++) {
          const line = [];
          for (let c = col - 1; c < col - 1 + (numCols || 1); c++) line.push((rows[r] || [])[c]);
          out.push(line);
        }
        return out;
      },
      setValue: (value) => { rows[row - 1][col - 1] = value; },
      setValues: (values) => {
        values.forEach((line, i) => line.forEach((v, j) => { rows[row - 1 + i][col - 1 + j] = v; }));
      }
    }),
    appendRow: (line) => { rows.push(line.slice()); },
    deleteRow: (index) => { rows.splice(index - 1, 1); }
  };
}

sandbox.portalSheet_ = function () {
  return makeSheet();
};
sandbox.Session = { getScriptTimeZone: () => "Africa/Cairo" };
sandbox.Utilities = {
  formatDate: () => "2026-12-24"
};
let locked = false;
sandbox.LockService = {
  getScriptLock: () => ({
    waitLock: () => { locked = true; },
    releaseLock: () => { locked = false; }
  })
};

vm.runInContext(fs.readFileSync(path.join(dir, "Code.gs"), "utf8"), sandbox);

let pass = 0, fail = 0;
function check(name, ok, extra) {
  if (ok) { pass++; console.log("  ok   " + name); }
  else { fail++; console.log("  FAIL " + name + (extra ? "  -> " + extra : "")); }
}
function eq(name, actual, expected) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected),
    "got " + JSON.stringify(actual) + ", want " + JSON.stringify(expected));
}

function reset(seed) {
  rows = [HEADER.slice()].concat(seed || []);
}

/* the data rows, without the header */
function data() {
  return rows.slice(1);
}

function send(payload) {
  return sandbox.trackRequest_(payload);
}

console.log("a first visit opens one row");
reset();
send({ event: "view", page: "index" });
eq("one row", data().length, 1);
eq("the row is day, page, event, step, count, internal", data()[0], ["2026-12-24", "index", "view", "", 1, 0]);

console.log("the next visit counts in the same row");
send({ event: "view", page: "index" });
send({ event: "view", page: "index" });
eq("still one row", data().length, 1);
eq("count is three", data()[0][4], 3);

console.log("a different page, event or step is its own row");
send({ event: "view", page: "client" });
send({ event: "step", page: "index", step: "3" });
send({ event: "submit", page: "index" });
eq("four rows", data().length, 4);
eq("the step keeps its number", data().filter((r) => r[2] === "step")[0], ["2026-12-24", "index", "step", "3", 1, 0]);

console.log("our own visits are their own row and never touch the real count");
send({ event: "view", page: "index", internal: true });
send({ event: "view", page: "index", internal: true });
const real = data().filter((r) => r[1] === "index" && r[2] === "view" && r[5] === 0)[0];
const mine = data().filter((r) => r[1] === "index" && r[2] === "view" && r[5] === 1)[0];
eq("the real row is untouched", real[4], 3);
eq("our row counts on its own", mine[4], 2);
eq("no extra row was opened for it", data().length, 5);

console.log("a sheet that wrote a row per visit is folded into one row");
reset([
  ["2026-12-24", "index", "view", "", 1, 0],
  ["2026-12-24", "index", "view", "", 1, 0],
  ["2026-12-24", "index", "view", "", 1, 0],
  ["2026-12-24", "client", "view", "", 1, 0],
  ["2026-12-23", "index", "view", "", 7, 0]
]);
send({ event: "view", page: "index" });
eq("three duplicates became one row plus the other two", data().length, 3);
eq("the folded row carries the whole count plus this visit", data()[0], ["2026-12-24", "index", "view", "", 4, 0]);
eq("another page is left alone", data()[1], ["2026-12-24", "client", "view", "", 1, 0]);
eq("another day is left alone", data()[2], ["2026-12-23", "index", "view", "", 7, 0]);

console.log("folding duplicates of our own visits too");
reset([
  ["2026-12-24", "index", "view", "", 1, 1],
  ["2026-12-24", "index", "view", "", 1, 1],
  ["2026-12-24", "index", "view", "", 9, 0]
]);
send({ event: "view", page: "index", internal: true });
eq("one row for our visits, one for the real ones", data().length, 2);
eq("our row is folded", data()[0], ["2026-12-24", "index", "view", "", 3, 1]);
eq("the real row is untouched", data()[1], ["2026-12-24", "index", "view", "", 9, 0]);

console.log("nothing is written for an event the counter does not know");
reset();
eq("refused", send({ event: "click", page: "index" }), { ok: false });
eq("no rows", data().length, 0);

console.log("the lock is released");
check("not left locked", locked === false);

console.log("");
console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
