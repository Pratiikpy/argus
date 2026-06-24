// Argus judge-grade QA harness — runs against the LIVE Vercel deployment.
// ACT -> OBSERVE -> AUDIT: navigate every route (desktop + mobile), capture
// fullPage screenshots + console errors, then exercise every /v1 API route
// (happy + negative). Evidence -> apps/web/public/proof, results -> qa-results.json.
import { chromium, devices } from "playwright";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.QA_BASE ?? "https://web-pratiikpys-projects.vercel.app";
const JUP = "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4";
const DEMO = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";
const IX = "ix_bb64facc";
const OUT = path.resolve("../apps/web/public/proof");
fs.mkdirSync(OUT, { recursive: true });

const routes = [
  { slug: "landing", url: "/", waitText: "Know what your program" },
  { slug: "pricing", url: "/pricing" },
  { slug: "docs", url: "/docs" },
  { slug: "brand-kit", url: "/brand-kit" },
  { slug: "manifesto", url: "/manifesto" },
  { slug: "changelog", url: "/changelog" },
  { slug: "dashboard-demo", url: `/p/${DEMO}` },
  { slug: "dashboard-live", url: `/p/${JUP}?net=mainnet` },
  { slug: "instruction-live", url: `/p/${JUP}/ix/${IX}?net=mainnet` },
];

const results = { base: BASE, startedAt: new Date().toISOString(), pages: [], api: [] };

// --- base58 for a guaranteed-nonexistent address (clean not-a-program negative) ---
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function base58(buf) {
  let x = BigInt("0x" + buf.toString("hex"));
  let out = "";
  const base = 58n;
  while (x > 0n) { out = B58[Number(x % base)] + out; x /= base; }
  for (const b of buf) { if (b === 0) out = "1" + out; else break; }
  return out;
}
const GHOST = base58(crypto.randomBytes(32));

async function sweep(viewportName, contextOpts) {
  const ctx = await browser.newContext(contextOpts);
  for (const r of routes) {
    const page = await ctx.newPage();
    const consoleErrors = [];
    const reqFailed = [];
    page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 200)); });
    page.on("pageerror", (e) => consoleErrors.push("[pageerror] " + String(e).slice(0, 200)));
    page.on("requestfailed", (req) => {
      const u = req.url();
      if (u.includes("favicon") || u.startsWith("data:")) return;
      reqFailed.push((req.failure()?.errorText ?? "") + " " + u.slice(0, 120));
    });
    let status = 0;
    try {
      const resp = await page.goto(BASE + r.url, { waitUntil: "domcontentloaded", timeout: 60000 });
      status = resp?.status() ?? 0;
      await page.waitForTimeout(4500); // hydration + client-side /v1 fetch
      if (r.waitText) await page.getByText(r.waitText, { exact: false }).first().waitFor({ timeout: 8000 }).catch(() => {});
    } catch (e) {
      consoleErrors.push("[nav] " + String(e).slice(0, 160));
    }
    const file = path.join(OUT, `${viewportName}-${r.slug}.png`);
    await page.screenshot({ path: file, fullPage: true }).catch(() => {});
    const rec = { viewport: viewportName, route: r.url, status, consoleErrors, reqFailed, shot: `proof/${viewportName}-${r.slug}.png` };
    results.pages.push(rec);
    console.log(`${viewportName} ${r.url} -> ${status} ${consoleErrors.length ? "ERR:" + consoleErrors.length : "clean"}${reqFailed.length ? " reqfail:" + reqFailed.length : ""}`);
    await page.close();
  }
  await ctx.close();
}

async function api(method, p, body) {
  const res = await fetch(BASE + p, body ? { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : { method });
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json };
}

function check(name, cond, detail) {
  results.api.push({ name, pass: !!cond, detail });
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`);
}

const browser = await chromium.launch();
try {
  // L0/judgment: screenshot sweep, desktop + mobile
  await sweep("desktop", { viewport: { width: 1440, height: 900 } });
  await sweep("mobile", { ...devices["iPhone 13"] });

  // L1 API: happy paths
  const health = await api("GET", "/v1/health");
  check("GET /v1/health 200 ok", health.status === 200 && health.json?.ok === true, JSON.stringify(health.json));
  const meta = await api("GET", `/v1/programs/${JUP}`);
  check("GET program meta 200", meta.status === 200 && meta.json?.network === "mainnet", `network=${meta.json?.network}`);
  const ov = await api("GET", `/v1/programs/${JUP}/overview`);
  check("GET overview has data", ov.status === 200 && ov.json?.calls30d > 0, `calls30d=${ov.json?.calls30d} err%=${ov.json?.errorRate7d?.toFixed?.(1)}`);
  const ix = await api("GET", `/v1/programs/${JUP}/instructions`);
  check("GET instructions non-empty", ix.status === 200 && Array.isArray(ix.json) && ix.json.length > 0, `count=${ix.json?.length}`);
  const recent = await api("GET", `/v1/programs/${JUP}/recent?limit=10`);
  check("GET recent array", recent.status === 200 && Array.isArray(recent.json), `count=${recent.json?.length}`);
  const cph = await api("GET", `/v1/programs/${JUP}/calls-per-hour?days=7`);
  check("GET calls-per-hour array", cph.status === 200 && Array.isArray(cph.json), `points=${cph.json?.length}`);
  const cpd = await api("GET", `/v1/programs/${JUP}/callers-per-day?days=7`);
  check("GET callers-per-day array", cpd.status === 200 && Array.isArray(cpd.json), `points=${cpd.json?.length}`);
  const ixStat = await api("GET", `/v1/programs/${JUP}/ix/${IX}`);
  check("GET ix stat 200", ixStat.status === 200 && ixStat.json?.calls > 0, `calls=${ixStat.json?.calls}`);
  const ixErr = await api("GET", `/v1/programs/${JUP}/ix/${IX}/errors`);
  check("GET ix errors array", ixErr.status === 200 && Array.isArray(ixErr.json), `codes=${ixErr.json?.length}`);
  const ixFail = await api("GET", `/v1/programs/${JUP}/ix/${IX}/failures?limit=10`);
  check("GET ix failures array", ixFail.status === 200 && Array.isArray(ixFail.json), `count=${ixFail.json?.length}`);

  // L1 API: negative / adversarial
  const notReg = await api("GET", `/v1/programs/${GHOST}`);
  check("unregistered program -> 404", notReg.status === 404, `status=${notReg.status} ghost=${GHOST.slice(0, 8)}…`);
  const notProg = await api("POST", `/v1/programs`, { address: GHOST, network: "mainnet" });
  check("not-a-program register -> 422", notProg.status === 422, `status=${notProg.status} ${notProg.json?.error ?? ""}`.slice(0, 120));
  const badIdl = await api("POST", `/v1/programs/${JUP}/idl`, { instructions: "not-an-array" });
  check("malformed IDL -> 422", badIdl.status === 422, `status=${badIdl.status}`);
  const noOwnerAlert = await api("POST", `/v1/programs/${JUP}/alerts`, { wallet: GHOST, type: "error_rate", threshold: 10, discordWebhookUrl: "https://discord.com/api/webhooks/x/y" });
  check("alert without ownership -> 403", noOwnerAlert.status === 403, `status=${noOwnerAlert.status}`);

  results.finishedAt = new Date().toISOString();
  results.summary = {
    pages: results.pages.length,
    pagesClean: results.pages.filter((p) => p.status === 200 && p.consoleErrors.length === 0).length,
    apiPass: results.api.filter((a) => a.pass).length,
    apiTotal: results.api.length,
  };
  fs.writeFileSync("qa-results.json", JSON.stringify(results, null, 2));
  console.log("\nSUMMARY", JSON.stringify(results.summary));
} finally {
  await browser.close();
}
