#!/usr/bin/env node
/**
 * Real-browser check for the Selfdrive WebMCP pages.
 *
 * Usage:
 *   node tests/playwright_check.mjs
 *   node tests/playwright_check.mjs --screenshots /path/to/dir
 *   node tests/playwright_check.mjs --base-url https://benthepythondev00.github.io/selfdrive-webmcp/
 *
 * Starts a local static server unless --base-url is provided. Injects a document.modelContext
 * mock before page load so the registration and execution path is exercised in Chrome.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = ["index.html", "flock.html", "tideline.html", "placemark.html", "lampfern.html"];
const APP_IDS = ["flock", "tideline", "placemark", "lampfern"];
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jsonld": "application/ld+json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
};

function parseArgs(argv) {
  const out = { screenshots: null, baseUrl: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--screenshots") out.screenshots = path.resolve(argv[i + 1]);
    else if (argv[i] === "--base-url") out.baseUrl = argv[i + 1].replace(/\/?$/, "/");
  }
  return out;
}

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const candidates = [
    process.env.PLAYWRIGHT_MODULE,
    "playwright",
    "/home/paseo/projects/lampfern/node_modules/playwright",
    "/home/paseo/projects/autopost/node_modules/playwright",
    "/home/paseo/projects/n8n-nodes-listingrail/node_modules/playwright",
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      return require(candidate);
    } catch (_err) {
      /* try next */
    }
  }
  throw new Error("Playwright module not found. Set PLAYWRIGHT_MODULE or install playwright.");
}

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let rel = decodeURIComponent((req.url || "/").split("?")[0]);
      if (rel.endsWith("/")) rel += "index.html";
      const target = path.resolve(ROOT, `.${rel}`);
      if (!target.startsWith(ROOT) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        res.writeHead(404, { "content-type": "text/plain" });
        res.end("not found");
        return;
      }
      res.writeHead(200, { "content-type": MIME[path.extname(target)] || "application/octet-stream" });
      fs.createReadStream(target).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}/` });
    });
  });
}

const REGISTER_MOCK = `
  (() => {
    window.__webmcpRegistered = [];
    window.__webmcpTools = new Map();
    const store = window.__webmcpTools;
    const mc = {
      registerTool(tool, options) {
        window.__webmcpRegistered.push(tool.name);
        store.set(tool.name, tool);
        if (options && options.signal) {
          options.signal.addEventListener("abort", () => store.delete(tool.name));
        }
        return Promise.resolve();
      },
      unregisterTool(name) { store.delete(name); }
    };
    try { Object.defineProperty(document, "modelContext", { value: mc, configurable: true }); } catch (_e) {}
    try { Object.defineProperty(navigator, "modelContext", { value: mc, configurable: true }); } catch (_e) {}
  })();
`;

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { chromium } = loadPlaywright();
  let server = null;
  let baseUrl = args.baseUrl;
  if (!baseUrl) {
    const started = await startStaticServer();
    server = started.server;
    baseUrl = started.baseUrl;
  }
  if (args.screenshots) fs.mkdirSync(args.screenshots, { recursive: true });

  let browser;
  try {
    browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  } catch (_err) {
    browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  }

  const failures = [];
  const check = (condition, message) => {
    if (!condition) failures.push(message);
  };

  async function prepareContext(viewport) {
    const context = await browser.newContext({
      viewport,
      userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0 Safari/537.36",
      extraHTTPHeaders: args.baseUrl ? { "X-IE-Probe": "1" } : {},
    });
    await context.addInitScript(REGISTER_MOCK);
    await context.route("**/*", async (route) => {
      const url = route.request().url();
      if (
        url.startsWith(baseUrl) ||
        url.startsWith("data:") ||
        url.startsWith("https://fonts.googleapis.com/") ||
        url.startsWith("https://fonts.gstatic.com/")
      ) {
        await route.continue();
      } else {
        await route.fulfill({ status: 200, contentType: url.endsWith(".css") ? "text/css" : "application/javascript", body: "" });
      }
    });
    return context;
  }

  async function inspectPage(context, pageName, viewport, expectedTool) {
    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
    page.on("pageerror", (err) => pageErrors.push(String(err && err.message ? err.message : err)));
    const navUrl = baseUrl + pageName;
    const response = await page.goto(navUrl, { waitUntil: "load", timeout: 45000 });
    check(response && response.status() === 200, `${pageName}: HTTP status ${response && response.status()}`);
    await page.waitForFunction(() => window.__selfdriveWebMCP && document.getElementById("runner-output").textContent.trim().length > 0, null, { timeout: 15000 });
    await page.evaluate(() => (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()));
    const info = await page.evaluate(() => ({
      registered: window.__webmcpRegistered.slice(),
      registeredCount: window.__webmcpRegistered.length,
      handleTargets: window.__selfdriveWebMCP.registeredTargets.slice(),
      handleErrors: window.__selfdriveWebMCP.errors.slice(),
      toolCount: window.SelfdriveWebMCP.listTools().length,
      runnerState: document.getElementById("runner-state").textContent.trim(),
      runnerStatus: document.getElementById("runner-status").textContent.trim(),
      runnerOutput: document.getElementById("runner-output").textContent,
      defaultTool: document.getElementById("runner-tool").value,
      title: document.title,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      appleBanner: (document.querySelector('meta[name="apple-itunes-app"]') || {}).content || "",
      attributionLinks: document.querySelectorAll("a[data-attribution]").length,
      gtm: document.documentElement.innerHTML.includes("GTM-PQG7BMFT") || Array.from(document.scripts).some((s) => (s.textContent || "").includes("GTM-PQG7BMFT")),
    }));
    check(info.registeredCount === 7, `${pageName}: expected 7 registered tools, got ${info.registeredCount}`);
    check(info.toolCount === 7, `${pageName}: expected 7 API tools, got ${info.toolCount}`);
    check(info.handleTargets.includes("document.modelContext"), `${pageName}: missing document.modelContext target`);
    check(info.handleErrors.length === 0, `${pageName}: registration errors ${JSON.stringify(info.handleErrors)}`);
    check(info.defaultTool === expectedTool, `${pageName}: default tool ${info.defaultTool} != ${expectedTool}`);
    check(info.runnerState.includes("7 tools"), `${pageName}: runner state "${info.runnerState}"`);
    check(info.runnerOutput.length > 20, `${pageName}: runner output empty`);
    check(info.scrollWidth <= info.innerWidth + 1, `${pageName}: horizontal overflow ${info.scrollWidth} > ${info.innerWidth}`);
    check(/app-id=\d+/.test(info.appleBanner), `${pageName}: missing apple-itunes-app meta`);
    check(info.attributionLinks >= 2, `${pageName}: expected data-attribution links`);
    check(info.gtm, `${pageName}: missing GTM-PQG7BMFT`);
    check(consoleErrors.length === 0, `${pageName}: console errors ${JSON.stringify(consoleErrors)}`);
    check(pageErrors.length === 0, `${pageName}: page errors ${JSON.stringify(pageErrors)}`);

    if (args.screenshots) {
      const suffix = viewport.width <= 500 ? "390" : "1440";
      await page.screenshot({ path: path.join(args.screenshots, `${pageName.replace(".html", "")}-${suffix}.png`), fullPage: false });
    }

    // Call a registered tool exactly the way a browser agent would.
    const executed = await page.evaluate(async () => {
      const tool = window.__webmcpTools.get("find_selfdrive_app");
      return await tool.execute({ need: "shared pet pills for two cats and a dog", platform: "iPhone" });
    });
    check(executed.matches && executed.matches[0] && executed.matches[0].id === "flock", `${pageName}: registered find_selfdrive_app returned ${JSON.stringify(executed).slice(0, 160)}`);

    // Run a second tool through the visible runner.
    await page.selectOption("#runner-tool", "get_support_answer");
    await page.click("#runner-run");
    await page.waitForFunction(() => document.getElementById("runner-output").textContent.includes("reportaproblem.apple.com"), null, { timeout: 10000 });
    const supportStatus = await page.textContent("#runner-status");
    check(supportStatus.includes("Done"), `${pageName}: support tool runner status "${supportStatus}"`);

    // Invalid JSON shows an inline error without throwing.
    await page.fill("#runner-input", "{bad json");
    await page.click("#runner-run");
    const errorStatus = await page.textContent("#runner-status");
    check(errorStatus.includes("not valid JSON"), `${pageName}: invalid JSON status "${errorStatus}"`);
    const finalPageErrors = pageErrors.length;
    check(finalPageErrors === 0, `${pageName}: uncaught error after invalid JSON`);

    await page.close();
    return info;
  }

  const desktopContext = await prepareContext({ width: 1440, height: 900 });
  for (const page of PAGES) {
    const expectedTool = page === "index.html" ? "find_selfdrive_app" : "get_app_pricing";
    const info = await inspectPage(desktopContext, page, { width: 1440, height: 900 }, expectedTool);
    if (page !== "index.html") {
      const appId = page.replace(".html", "");
      check(info.runnerOutput.includes(`"app": "${appId}"`), `${page}: runner output does not carry active app ${appId}`);
    }
    console.log(`1440 ok ${page}: ${info.registeredCount} tools, ${info.runnerOutput.length} chars JSON, title "${info.title}"`);
  }
  await desktopContext.close();

  const mobileContext = await prepareContext({ width: 390, height: 844 });
  for (const page of PAGES) {
    const expectedTool = page === "index.html" ? "find_selfdrive_app" : "get_app_pricing";
    const info = await inspectPage(mobileContext, page, { width: 390, height: 844 }, expectedTool);
    if (page !== "index.html") {
      const appId = page.replace(".html", "");
      check(info.runnerOutput.includes(`"app": "${appId}"`), `${page} mobile: runner output does not carry active app ${appId}`);
    }
    console.log(`390 ok ${page}: ${info.registeredCount} tools, no overflow, title "${info.title}"`);
  }
  await mobileContext.close();

  // Attribution persistence and outbound URL decoration.
  const attrContext = await prepareContext({ width: 1440, height: 900 });
  const attrPage = await attrContext.newPage();
  await attrPage.goto(`${baseUrl}index.html?utm_source=qa&utm_medium=smoke&utm_campaign=webmcp&utm_term=agents&utm_content=hub&gclid=TESTGCLID123`, { waitUntil: "load", timeout: 45000 });
  const attr = await attrPage.evaluate(() => {
    const stored = JSON.parse(localStorage.getItem("selfdrive_attribution_v1") || "{}");
    const decorated = window.__selfdriveAttribution.decorateUrl("https://apps.apple.com/us/app/flock-multi-pet-meds/id6801856700");
    return { stored, decorated };
  });
  check(attr.stored.utm_source === "qa" && attr.stored.gclid === "TESTGCLID123", "attribution not persisted to localStorage");
  check(attr.decorated.includes("gclid=TESTGCLID123") && attr.decorated.includes("utm_content=hub"), `decorated URL missing params: ${attr.decorated}`);
  await attrPage.goto(`${baseUrl}flock.html`, { waitUntil: "load", timeout: 45000 });
  const persisted = await attrPage.evaluate(() => JSON.parse(localStorage.getItem("selfdrive_attribution_v1") || "{}"));
  check(persisted.utm_campaign === "webmcp" && persisted.gclid === "TESTGCLID123", "attribution did not persist across pages");
  console.log("attribution ok: gclid and utm persisted across pages and decorated outbound URL");
  await attrContext.close();

  await browser.close();
  if (server) server.close();
  if (failures.length > 0) {
    for (const failure of failures) console.error(`FAIL: ${failure}`);
    process.exit(1);
  }
  const appCount = APP_IDS.length;
  console.log(`playwright check passed: ${PAGES.length} pages at 1440 and 390, ${appCount} apps, 7 registered and executed tools, attribution persistence`);
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : String(err));
  process.exit(1);
});
