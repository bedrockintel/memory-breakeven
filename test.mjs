#!/usr/bin/env node
/**
 * Extracts MemoryBreakeven from index.html and checks the documented
 * examples, input parsing, result notes, and stress cases. Run: node test.mjs
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, "index.html"), "utf8");
const match = html.match(/<script id="breakeven-math">([\s\S]*?)<\/script>/);
if (!match) {
  console.error("FAIL: could not find <script id=\"breakeven-math\"> in index.html");
  process.exit(1);
}

const MemoryBreakeven = new Function(`${match[1]}; return MemoryBreakeven;`)();
const {
  firstStrictlyCheaperUse,
  rediscoverCost,
  rememberCost,
  savings,
  EXAMPLES,
  MAX_COST,
  parseCost,
  graphHorizon,
  formatNumber,
  ordinal,
  resultHeadline,
  resultNoteText,
} = MemoryBreakeven;

let failed = 0;
let passed = 0;

function assert(name, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`  ok  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail ? " — " + detail : ""}`);
  }
}

function nOf(K, D, U) {
  return firstStrictlyCheaperUse(K, D, U);
}

function expectedFromDefinition(K, D, U) {
  const S = D - U;
  if (!(S > 0)) return null;
  const ratio = K / S;
  if (!Number.isFinite(ratio)) return Infinity;
  // Smallest positive integer n with n*S > K, searched only in a safe band.
  let n = Math.floor(ratio) + 1;
  if (!Number.isFinite(n) || n > Number.MAX_SAFE_INTEGER) {
    return Number.isFinite(n) ? n : Infinity;
  }
  if (n < 1) n = 1;
  if (n > 1 && (n - 1) * S > K) n -= 1;
  if (n * S <= K) n += 1;
  return n;
}

console.log("Documented examples");
for (const ex of EXAMPLES) {
  const r = nOf(ex.K, ex.D, ex.U);
  assert(
    `K=${ex.K}, D=${ex.D}, U=${ex.U} → ${ex.expected == null ? "never" : ex.expected}`,
    r.ok && r.n === ex.expected,
    `got ok=${r.ok} n=${r.n} S=${r.S}`
  );
  if (r.ok && r.n != null) {
    const cheaper = rememberCost(ex.K, ex.U, r.n) < rediscoverCost(ex.D, r.n);
    const previous = r.n === 1
      ? true
      : rememberCost(ex.K, ex.U, r.n - 1) >= rediscoverCost(ex.D, r.n - 1);
    assert(
      `  strict inequality holds at n=${r.n}`,
      cheaper,
      `remember ${rememberCost(ex.K, ex.U, r.n)} vs rediscover ${rediscoverCost(ex.D, r.n)}`
    );
    assert(
      `  not yet strictly cheaper at n=${r.n - 1}`,
      previous,
      `remember ${rememberCost(ex.K, ex.U, r.n - 1)} vs rediscover ${rediscoverCost(ex.D, r.n - 1)}`
    );
    const formula = Math.floor(ex.K / savings(ex.D, ex.U)) + 1;
    assert(`  matches floor(K/S)+1 = ${formula}`, r.n === formula);
    const note = resultNoteText(ex.K, ex.D, ex.U, r.n);
    const rd = rediscoverCost(ex.D, r.n);
    const rm = rememberCost(ex.K, ex.U, r.n);
    assert(
      `  result note has costs at n`,
      note.includes(`rediscover ${formatNumber(rd)}`) && note.includes(`remember ${formatNumber(rm)}`)
    );
    const prevRd = rediscoverCost(ex.D, r.n - 1);
    const prevRm = rememberCost(ex.K, ex.U, r.n - 1);
    assert(
      `  result note has costs at n-1`,
      note.includes(`At ${formatNumber(r.n - 1)}`) &&
        note.includes(`${formatNumber(prevRd)} vs ${formatNumber(prevRm)}`)
    );
    assert("  result note does not say On use", !note.includes("On use"));
  }
}

console.log("Edge cases");
{
  const r = nOf(0, 25, 6);
  assert("K=0, S>0 → 1", r.ok && r.n === 1);
  assert("K=0 use 1 is strictly cheaper", rememberCost(0, 6, 1) < rediscoverCost(25, 1));
  const note = resultNoteText(0, 25, 6, 1);
  assert("n=1 note uses singular 'use'", note.startsWith("At 1 use:"));
  assert("n=1 note has no previous-use sentence", !note.includes("At 0") && (note.match(/At /g) || []).length === 1);
  assert("n=1 costs", note.includes("rediscover 25") && note.includes("remember 6"));
}
{
  const r = nOf(19, 25, 6);
  assert("K=19, S=19 → 2 (equality at n=1)", r.ok && r.n === 2);
  assert("equality is not a win", rememberCost(19, 6, 1) === rediscoverCost(25, 1));
  const note = resultNoteText(19, 25, 6, 2);
  assert("n=2 note mentions 1 use", note.includes("At 1 use they were 25 vs 25"));
}
{
  const r = nOf(50, 25, 0);
  assert("K=50, S=25 → 3 (equality at n=2 is not a win)", r.ok && r.n === 3);
  assert("n=2 is equality", rememberCost(50, 0, 2) === rediscoverCost(25, 2));
  assert("n=3 is strictly cheaper", rememberCost(50, 0, 3) < rediscoverCost(25, 3));
}
{
  const r = nOf(50, 10, 10);
  assert("S=0 → never", r.ok && r.n === null && r.S === 0);
}
{
  const r = nOf(50, 25, 38);
  assert("S<0 → never", r.ok && r.n === null && r.S < 0);
}
{
  const r = nOf(-1, 25, 6);
  assert("negative K is invalid", r.ok === false);
}
{
  const r = nOf(50, NaN, 6);
  assert("non-finite D is invalid", r.ok === false);
}
{
  const r = nOf(50, 25, Infinity);
  assert("Infinity U is invalid in the math function", r.ok === false);
}
{
  const r = nOf(50 / 3, 10, 5);
  assert("non-integer K still uses floor(K/S)+1", r.ok && r.n === 4);
  assert("n=4 is strictly cheaper", rememberCost(50 / 3, 5, 4) < rediscoverCost(10, 4));
  assert("n=3 is not", rememberCost(50 / 3, 5, 3) >= rediscoverCost(10, 3));
}
{
  const r = nOf(0.3, 0.2, 0.1);
  // In exact arithmetic K/S=3, so the first strict win is 4. In IEEE, 0.3/0.1 is
  // just below 3 and 3*D equals K+3U, so n=3 would be equality — not a win.
  assert("0.3/0.2/0.1 → 4 (equality at n=3 is not a win)", r.ok && r.n === 4);
  assert("decimal: n=3 costs are not a strict win", !(rememberCost(0.3, 0.1, 3) < rediscoverCost(0.2, 3)));
  assert("decimal: n=4 is strictly cheaper", rememberCost(0.3, 0.1, 4) < rediscoverCost(0.2, 4));
  for (const [K, D, U, want] of [[0.3, 0.1, 0, 4], [0.6, 0.3, 0.1, 4], [0.7, 0.2, 0.1, 8], [1, 0.1, 0, 11], [0.9, 0.4, 0.1, 4], [0.0003, 0.0001, 0, 4], [1e9, 1e9, 999999999, 1000000001]]) {
    assert(`decimal/precision: ${K}/${D}/${U} -> ${want}`, nOf(K, D, U).n === want, `got ${nOf(K, D, U).n}`);
  }
  {
    let bad = 0;
    for (let i = 0; i < 20000; i++) {
      const k = Math.floor(Math.random() * 5001), d = Math.floor(Math.random() * 3001), u = Math.floor(Math.random() * 3001);
      const want = d - u > 0 ? Math.floor(k / (d - u)) + 1 : null;
      if (nOf(k / 100, d / 100, u / 100).n !== want) bad++;
    }
    assert("20,000 random 2-decimal cases match exact integer math", bad === 0, `${bad} mismatches`);
  }
  {
    let bad = 0;
    for (let i = 0; i < 20000; i++) {
      const k = Math.floor(Math.random() * 1e9), d = Math.floor(Math.random() * 1e7), u = Math.floor(Math.random() * 1e7);
      const want = d - u > 0 ? Number(BigInt(k) / BigInt(d - u)) + 1 : null;
      if (nOf(k / 1e6, d / 1e6, u / 1e6).n !== want) bad++;
    }
    assert("20,000 random 6-decimal cases match exact integer math", bad === 0, `${bad} mismatches`);
  }
  assert("near-equal but unequal: 0.3/0.100001/0 -> 3", nOf(0.3, 0.100001, 0).n === 3, `got ${nOf(0.3, 0.100001, 0).n}`);
  assert("near-equal but unequal: 0.300001/0.1/0 -> 4", nOf(0.300001, 0.1, 0).n === 4);
  assert("near-equal but unequal: 0.299999/0.1/0 -> 3", nOf(0.299999, 0.1, 0).n === 3);
  assert("1e9/0.000001/0 -> 1e15+1 exactly", nOf(1e9, 0.000001, 0).n === 1e15 + 1, `got ${nOf(1e9, 0.000001, 0).n}`);
}

console.log("Input parsing and clamps");
assert("MAX_COST is 1e9", MAX_COST === 1e9);
{
  const p = parseCost("");
  assert("empty → empty", p.status === "empty" && p.value == null && p.clamped === false);
}
{
  const p = parseCost("   ");
  assert("whitespace → empty", p.status === "empty");
}
{
  const p = parseCost("1e");
  assert("incomplete exponent → incomplete", p.status === "incomplete" && p.clamped === false);
}
{
  const p = parseCost("-");
  assert("lone minus → incomplete", p.status === "incomplete");
}
{
  const p = parseCost("foo");
  assert("NaN text → invalid", p.status === "invalid" && p.value == null);
}
{
  const p = parseCost("-12");
  assert("negative → clamp to 0", p.status === "ok" && p.value === 0 && p.clamped === true);
}
{
  const p = parseCost("1e308");
  assert("1e308 → clamp to MAX_COST", p.status === "ok" && p.value === MAX_COST && p.clamped === true);
}
{
  const p = parseCost("Infinity");
  assert("Infinity → clamp to MAX_COST", p.status === "ok" && p.value === MAX_COST && p.clamped === true);
}
{
  const p = parseCost("-Infinity");
  assert("-Infinity → clamp to 0", p.status === "ok" && p.value === 0 && p.clamped === true);
}
{
  const p = parseCost("12.5");
  assert("decimals pass through", p.status === "ok" && p.value === 12.5 && p.clamped === false);
}
{
  const p = parseCost("50");
  assert("ordinary integer unchanged", p.status === "ok" && p.value === 50 && p.clamped === false);
}
{
  const p = parseCost("1000000000");
  assert("exactly MAX_COST is not clamped-from-above", p.status === "ok" && p.value === MAX_COST && p.clamped === false);
}
{
  const p = parseCost("1000000000.1");
  assert("just above MAX_COST is clamped", p.status === "ok" && p.value === MAX_COST && p.clamped === true);
}

console.log("Graph horizon is bounded");
assert("null n → 20", graphHorizon(null) === 20);
assert("n=3 → at least 8", graphHorizon(3) === 8 || graphHorizon(3) >= 8);
assert("n=3 horizon is 8", graphHorizon(3) === 8);
assert("n=26 horizon is ceil(26*1.45)", graphHorizon(26) === Math.max(8, Math.ceil(26 * 1.45)));
assert("Infinity n is capped", Number.isFinite(graphHorizon(Infinity)) && graphHorizon(Infinity) <= 1e9);
assert("huge n is capped at 1e9", graphHorizon(1e16) === 1e9);
assert("1e20 horizon capped", graphHorizon(1e20) === 1e9);

console.log("Closed-form math has no unbounded n-loops");
{
  const mathSrc = match[1];
  const fn = mathSrc.slice(mathSrc.indexOf("function firstStrictlyCheaperUse"), mathSrc.indexOf("function resultNoteText"));
  assert("firstStrictlyCheaperUse has no while loop", !/\bwhile\s*\(/.test(fn));
  assert("firstStrictlyCheaperUse has no for loop", !/\bfor\s*\(/.test(fn));
}

console.log("Stress: large values finish in <50ms and do not hang");
const stressCases = [
  ["K=1e308, D=25, U=6", 1e308, 25, 6],
  ["K=1e308, D=1e-308, U=0", 1e308, 1e-308, 0],
  ["K=MAX_VALUE, D=MIN_VALUE, U=0", Number.MAX_VALUE, Number.MIN_VALUE, 0],
  ["K=1e20, D=1e-20, U=0", 1e20, 1e-20, 0],
  ["K=1e16, D=1e-8, U=0", 1e16, 1e-8, 0],
  ["K=1e308, D=2, U=1", 1e308, 2, 1],
  ["K=MAX_COST, D=25, U=6", MAX_COST, 25, 6],
  ["K=MAX_COST, D=MAX_COST, U=0", MAX_COST, MAX_COST, 0],
  ["K=Infinity, D=25, U=6 (invalid)", Infinity, 25, 6],
  ["K=NaN, D=25, U=6", NaN, 25, 6],
];

for (const [name, K, D, U] of stressCases) {
  const t0 = performance.now();
  const r = nOf(K, D, U);
  const ms = performance.now() - t0;
  assert(`${name} in ${ms.toFixed(3)}ms`, ms < 50, `took ${ms}ms`);
  assert(`${name} returns an object`, r && typeof r.ok === "boolean");
  if (r.ok && r.n != null && Number.isFinite(r.n) && r.n <= Number.MAX_SAFE_INTEGER) {
    assert(`${name} n matches definition`, r.n === expectedFromDefinition(K, D, U), `got ${r.n}`);
  }
}

{
  const t0 = performance.now();
  let worst = 0;
  for (let i = 0; i < 1000; i++) {
    const K = Math.round(Math.random() * 1e6);
    const D = Math.round(Math.random() * 1e5) / 10;
    const U = Math.round(Math.random() * 1e5) / 10;
    const s = performance.now();
    const r = nOf(K, D, U);
    const dt = performance.now() - s;
    if (dt > worst) worst = dt;
    if (r.ok && r.n != null && Number.isFinite(r.n) && r.n <= Number.MAX_SAFE_INTEGER) {
      const S = D - U;
      if (S > 0) {
        const win = rememberCost(K, U, r.n) < rediscoverCost(D, r.n);
        const prevOk = r.n === 1 || !(rememberCost(K, U, r.n - 1) < rediscoverCost(D, r.n - 1));
        if (!(win && prevOk)) {
          assert(`random ${i} first-n invariant`, false, `K=${K} D=${D} U=${U} n=${r.n}`);
        }
      }
    }
  }
  const total = performance.now() - t0;
  assert(`1000 random cases total ${total.toFixed(1)}ms, worst ${worst.toFixed(3)}ms`, total < 1000 && worst < 50);
}

console.log("Headlines and ordinals");
{
  const cases = [
    [1, "1st"], [2, "2nd"], [3, "3rd"], [4, "4th"],
    [11, "11th"], [12, "12th"], [13, "13th"],
    [21, "21st"], [22, "22nd"], [23, "23rd"], [24, "24th"],
    [101, "101st"], [111, "111th"], [112, "112th"], [113, "113th"],
    [52631579, "52,631,579th"],
  ];
  for (const [n, expected] of cases) {
    assert(`ordinal(${n}) = ${expected}`, ordinal(n) === expected, `got ${ordinal(n)}`);
  }
  assert(
    "default headline",
    resultHeadline(3) === "Remembering becomes cheaper by the 3rd use"
  );
  assert(
    "headline 1st",
    resultHeadline(1) === "Remembering becomes cheaper by the 1st use"
  );
  assert(
    "headline 12th",
    resultHeadline(12) === "Remembering becomes cheaper by the 12th use"
  );
  assert(
    "headline 21st",
    resultHeadline(21) === "Remembering becomes cheaper by the 21st use"
  );
  assert(
    "headline 52,631,579th",
    resultHeadline(52631579) === "Remembering becomes cheaper by the 52,631,579th use"
  );
  assert(
    "never headline",
    resultHeadline(null) === "Remembering never becomes cheaper"
  );
  assert(
    "non-finite headline is not the old strict phrasing",
    resultHeadline(Infinity).startsWith("Remembering becomes cheaper") &&
      !/strictly cheaper/i.test(resultHeadline(Infinity))
  );
}

console.log("Page copy and structure");
assert("page title present", html.includes("<title>When is remembering cheaper?</title>"));
assert("default headline in markup", html.includes("Remembering becomes cheaper by the 3rd use"));
assert("never headline helper used", html.includes("M.resultHeadline"));
assert("no tracking scripts", !/googletagmanager|google-analytics|gtag\(|plausible|analytics\.js|cloudflareinsights|hotjar/i.test(html));
assert("no external src", !/<script[^>]+src=["']https?:/i.test(html) && !/<link[^>]+href=["']https?:/i.test(html));
assert("no web fonts", !/fonts\.googleapis|fonts\.gstatic|typekit|use\.typekit/i.test(html));
assert("footer handle", html.includes("by @within_flux"));
assert("assumptions mention fixed costs", /fixed/i.test(html));
assert("assumptions mention equal outcomes", /equal outcomes/i.test(html));
assert("assumptions mention reuse applies", /always be applied|reliable reuse/i.test(html));
assert("assumptions mention recognition and upkeep", /Recognising|upkeep|keeping it/i.test(html));
assert("assumptions mention illustrative units", /illustrative/i.test(html) && /not measured computation/i.test(html));
assert("closing illustration line", html.includes("An illustration of break-even mathematics applied to memory."));
assert("no defensive novelty disclaimer", !/not a new result/i.test(html) && !/ordinary break-even/i.test(html));
assert("prefers-reduced-motion", html.includes("prefers-reduced-motion"));
assert("equation states nS > K", /nS<\/var>\s*&gt;\s*<var>K/.test(html) || /nS.*&gt;.*K/.test(html));
assert("equation states floor(K/S)+1", html.includes("floor(") && html.includes(") + 1"));
{
  const graphAt = html.search(/class="graph-wrap"/);
  const eqAt = html.search(/class="equation"/);
  const examplesAt = html.search(/class="examples"/);
  const resultAt = html.search(/id="result-card"/);
  const slidersAt = html.search(/id="k-input"/);
  assert("order: sliders before result", slidersAt > 0 && slidersAt < resultAt);
  assert("order: result before graph", resultAt < graphAt);
  assert("order: graph before explanation", graphAt < eqAt);
  assert("order: explanation before examples", eqAt < examplesAt);
}
assert("clamp note present", html.includes("Costs are limited to 0 through 1,000,000,000."));

console.log("");
if (failed) {
  console.log(`${failed} failed, ${passed} passed`);
  process.exit(1);
}
console.log(`All ${passed} checks passed`);
