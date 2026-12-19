import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const require = createRequire(import.meta.url);
const api = require(path.join(root, "webmcp.js"));
const tools = JSON.parse(fs.readFileSync(path.join(root, "tools.json"), "utf8"));
const catalog = JSON.parse(fs.readFileSync(path.join(root, "catalog.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(root, "schemas/webmcp.json"), "utf8"));
const runtimeSource = fs.readFileSync(path.join(root, "webmcp.js"), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeSandbox(extra = {}) {
  const sandbox = {
    console,
    AbortController,
    Promise,
    setTimeout,
    clearTimeout,
    __SELFDRIVE_WEBMCP_NO_AUTO__: false,
    ...extra,
  };
  sandbox.window = sandbox;
  return sandbox;
}

function runInSandbox(sandbox) {
  vm.createContext(sandbox);
  vm.runInContext(runtimeSource, sandbox, { filename: "webmcp.js" });
  return sandbox.SelfdriveWebMCP;
}

test("package exposes 7 tools matching the manifest and embedded catalog", () => {
  assert.equal(api.listTools().length, 7);
  assert.deepEqual(api.listTools().map((tool) => tool.name), tools.map((tool) => tool.name));
  assert.deepEqual(manifest.tools, tools);
  assert.equal(manifest.tools.length, 7);
  assert.equal(manifest.schemaVersion, "1.0");
  assert.match(manifest.spec, /WebMCP/);
  assert.equal(manifest.runtime.networkRequired, false);
  assert.equal(manifest.apps.length, 4);
  assert.deepEqual(JSON.parse(JSON.stringify(api.catalog)), catalog);
  assert.equal(catalog.webmcp_tools.length, 7);
  for (const tool of api.listTools()) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.consequentialHint, false);
    assert.equal(tool.annotations.untrustedContentHint, false);
    assert.equal(tool.annotations.debugging, false);
    assert.equal(tool.authRequired, false);
    assert.equal(tool.costUsd, 0);
    assert.equal(tool.inputSchema.type, "object");
  }
});

test("find_selfdrive_app ranks the expected app for each need", async () => {
  const cases = [
    ["I need to track pills for two dogs and a cat with my partner", "flock"],
    ["private period and PMDD symptom tracker without an account", "tideline"],
    ["knitting row counter for PDF patterns", "placemark"],
    ["cozy offline idle RPG for iPhone with no ads", "lampfern"],
  ];
  for (const [need, expected] of cases) {
    const result = await api.callTool("find_selfdrive_app", { need });
    assert.equal(result.matches[0].id, expected, need);
    assert.ok(result.matches[0].app_store_url.startsWith("https://apps.apple.com/us/app/"));
    assert.ok(result.matches[0].score > 0);
    assert.ok(Array.isArray(result.matches[0].matched_keywords));
    assert.equal(result.snapshot_date, "2026-12-16");
  }
  const android = await api.callTool("find_selfdrive_app", { need: "pet medication tracker", platform: "Android" });
  assert.match(android.platform_note, /iPhone apps/);
  assert.match(android.platform_note, /No Android app/);
  assert.equal(android.matches[0].id, "flock");

  const limited = await api.callTool("find_selfdrive_app", { need: "iPhone app for pet meds, period, knitting and games", limit: 1 });
  assert.equal(limited.matches.length, 1);

  const none = await api.callTool("find_selfdrive_app", { need: "quantum telescope" });
  assert.deepEqual(none.matches, []);
  assert.match(none.guidance, /No app matched/);
  assert.equal(none.available_apps.length, 4);
});

test("get_app_pricing returns verified plans and consumables", async () => {
  const all = await api.callTool("get_app_pricing", {});
  assert.equal(all.apps.length, 4);
  assert.match(all.currency_note, /US App Store/);

  const placemark = await api.callTool("get_app_pricing", { app: "placemark" });
  assert.equal(placemark.apps.length, 1);
  const plans = placemark.apps[0].plans;
  assert.equal(plans.length, 3);
  assert.equal(plans[0].price_display, "$19.99 one-time");
  assert.equal(plans[1].price_usd, 39.99);
  assert.equal(plans[1].trial_days, 7);
  assert.equal(plans[2].interval, "week");
  assert.equal(placemark.apps[0].consumables, undefined);
  assert.ok(placemark.apps[0].source_url.startsWith("https://"));

  const lampfern = await api.callTool("get_app_pricing", { app: "lampfern", include_consumables: true });
  assert.equal(lampfern.apps[0].consumables.length, 3);
  assert.equal(lampfern.apps[0].consumables[0].price_usd, 0.99);
  assert.equal(lampfern.apps[0].consumables[2].amount, 900);

  const flock = await api.callTool("get_app_pricing", { app: "flock" });
  assert.deepEqual(
    flock.apps[0].plans.map((plan) => plan.price_usd),
    [4.99, 49.99, 79.99]
  );
  assert.equal(flock.apps[0].plans[1].trial_days, 7);
});

test("compare_selfdrive_apps respects fields and validation", async () => {
  const compared = await api.callTool("compare_selfdrive_apps", { apps: ["flock", "lampfern"] });
  assert.deepEqual(compared.fields, ["pricing", "privacy", "offline", "safety"]);
  assert.equal(compared.apps.length, 2);
  assert.ok(compared.apps[0].pricing);
  assert.ok(compared.apps[0].privacy);
  assert.ok(compared.apps[0].offline);
  assert.ok(compared.apps[0].safety);
  assert.equal(compared.apps[0].support, undefined);
  assert.equal(compared.apps[0].guides, undefined);

  const full = await api.callTool("compare_selfdrive_apps", {
    apps: ["tideline", "placemark"],
    fields: ["all"],
  });
  assert.deepEqual(full.fields, ["pricing", "privacy", "offline", "safety", "support", "guides"]);
  assert.ok(full.apps[0].guides.length >= 4);
  assert.ok(full.apps[0].support.support_emails.includes("ben@gettideline.app"));

  assert.throws(() => api.callTool("compare_selfdrive_apps", { apps: ["flock"] }), /at least 2 items/);
  assert.throws(() => api.callTool("compare_selfdrive_apps", { apps: ["flock", "flock"] }), /unique/);
  assert.throws(() => api.callTool("compare_selfdrive_apps", { apps: ["flock", "unknown"] }), /must be one of/);
});

test("privacy, support, list and page context tools return verified facts", async () => {
  const privacy = await api.callTool("get_privacy_and_offline_facts", { app: "tideline" });
  assert.equal(privacy.apps.length, 1);
  assert.match(privacy.apps[0].account_requirement, /No sign-up and no account/);
  assert.match(privacy.apps[0].privacy_architecture, /zero Data Used to Track You/);
  assert.equal(privacy.apps[0].android_available, false);
  const allPrivacy = await api.callTool("get_privacy_and_offline_facts", {});
  assert.equal(allPrivacy.apps.length, 4);

  const refund = await api.callTool("get_support_answer", { app: "tideline", question: "how do I cancel or get a refund" });
  assert.match(refund.answer, /Subscriptions/);
  assert.match(refund.answer, /reportaproblem\.apple\.com/);
  assert.ok(refund.matched_faq[0].question.startsWith("How do I cancel"));
  assert.equal(refund.support_contacts[0].app, "tideline");
  assert.equal(refund.refund_url, "https://reportaproblem.apple.com");

  const contacts = await api.callTool("get_support_answer", {});
  assert.equal(contacts.matched_faq.length, 0);
  assert.equal(contacts.support_contacts.length, 4);
  assert.equal(contacts.answer, undefined);

  const unknown = await api.callTool("get_support_answer", { question: "xylophone tuning" });
  assert.deepEqual(unknown.matched_faq, []);
  assert.match(unknown.answer, /No FAQ entry matched/);

  const all = await api.callTool("list_selfdrive_apps", {});
  assert.equal(all.count, 4);
  assert.deepEqual(all.apps.map((app) => app.id), ["flock", "tideline", "placemark", "lampfern"]);
  assert.equal(all.apps[0].app_store_id, "6801856700");
  assert.equal(all.apps[0].free_download_usd, 0);

  const health = await api.callTool("list_selfdrive_apps", { category: "Health" });
  assert.deepEqual(health.apps.map((app) => app.id), ["flock", "tideline"]);
  const games = await api.callTool("list_selfdrive_apps", { category: "Games" });
  assert.deepEqual(games.apps.map((app) => app.id), ["lampfern"]);
  const none = await api.callTool("list_selfdrive_apps", { category: "Astronomy" });
  assert.equal(none.count, 0);
  assert.match(none.note, /No app matched/);

  const context = await api.callTool("get_page_context", {});
  assert.equal(context.snapshot_date, "2026-12-16");
  assert.equal(context.tools.length, 7);
  assert.equal(context.active_app, null);
});

test("input validation rejects bad shapes with clear errors", async () => {
  assert.throws(() => api.callTool("missing_tool", {}), /Unknown Selfdrive WebMCP tool/);
  assert.throws(() => api.callTool("find_selfdrive_app", {}), /input\.need is required/);
  assert.throws(() => api.callTool("find_selfdrive_app", { need: "a" }), /at least 2 characters/);
  assert.throws(() => api.callTool("find_selfdrive_app", { need: "pet meds", limit: 0 }), /at least 1/);
  assert.throws(() => api.callTool("find_selfdrive_app", { need: "pet meds", limit: 5 }), /at most 4/);
  assert.throws(() => api.callTool("find_selfdrive_app", { need: "pet meds", extra: true }), /not a supported field/);
  assert.throws(() => api.callTool("find_selfdrive_app", { need: "pet meds", platform: "Windows" }), /must be one of/);
  assert.throws(() => api.callTool("get_app_pricing", { app: "safari" }), /must be one of/);
  assert.throws(() => api.callTool("get_support_answer", { question: "x".repeat(301) }), /at most 300 characters/);
  assert.throws(() => api.callTool("get_support_answer", { question: 42 }), /must be a string/);
  assert.throws(() => api.callTool("get_page_context", { anything: 1 }), /not a supported field/);
  assert.throws(() => api.callTool("get_app_pricing", "flock"), /must be an object/);
  assert.equal(api.validateInput("get_page_context", {}), true);
});

test("outputs are deterministic and isolated from caller mutation", async () => {
  const first = await api.callTool("list_selfdrive_apps", {});
  const second = await api.callTool("list_selfdrive_apps", {});
  assert.deepEqual(first, second);
  first.apps[0].name = "Mutated";
  const third = await api.callTool("list_selfdrive_apps", {});
  assert.equal(third.apps[0].name, "Flock: Multi Pet Meds");
  assert.ok(Object.isFrozen(api.tools) === false);
  const toolCopy = api.listTools();
  toolCopy[0].inputSchema.properties.need.description = "changed";
  assert.notEqual(api.listTools()[0].inputSchema.properties.need.description, "changed");
});

test("auto-registers through window.toolManager (December 2026 W3C draft)", async () => {
  const registered = new Map();
  let waitPromise = null;
  let abortedSignal = null;
  const toolManager = {
    registerTool(tool, options) {
      assert.ok(tool.naturalLanguageProperties, "toolManager needs naturalLanguageProperties");
      assert.equal(typeof tool.description, "undefined");
      assert.equal(typeof tool.naturalLanguageProperties.inputSchema, "object");
      assert.equal(typeof tool.naturalLanguageProperties.outputSchema, "object");
      assert.equal(typeof tool.execute, "function");
      if (options && options.signal) {
        abortedSignal = options.signal;
        options.signal.addEventListener("abort", () => {
          registered.delete(tool.name);
        });
      }
      registered.set(tool.name, tool);
      return Promise.resolve();
    },
    waitForToolsUntil(promise) {
      waitPromise = promise;
    },
    unregisterTool(name) {
      registered.delete(name);
    },
  };
  const document = {
    title: "Flock page",
    location: { href: "https://benthepythondev00.github.io/selfdrive-webmcp/flock.html", pathname: "/selfdrive-webmcp/flock.html" },
    querySelector(selector) {
      if (selector === 'meta[name="selfdrive-webmcp-app"]') return { getAttribute: () => "flock" };
      return null;
    },
    documentElement: { dataset: {} },
  };
  const sandbox = makeSandbox({ toolManager, document, navigator: {} });
  const exported = runInSandbox(sandbox);
  const handle = sandbox.__selfdriveWebMCP;
  assert.ok(handle, "auto handle exists");
  assert.equal(exported.handle, handle);
  await handle.ready;
  assert.ok(waitPromise, "waitForToolsUntil was called");
  assert.deepEqual(plain(handle.registeredTargets), ["window.toolManager"]);
  assert.equal(handle.registeredTools.length, 7);
  assert.equal(registered.size, 7);
  assert.deepEqual(plain(handle.errors), []);

  const findTool = registered.get("find_selfdrive_app");
  const result = plain(await findTool.execute({ need: "shared pet pills for two cats and a dog" }));
  assert.equal(result.matches[0].id, "flock");

  const pageContext = plain(await registered.get("get_page_context").execute({}));
  assert.equal(pageContext.active_app.id, "flock");
  assert.equal(pageContext.page.title, "Flock page");
  assert.deepEqual(pageContext.registered_targets, ["window.toolManager"]);

  const viaHandle = plain(await handle.callTool("get_app_pricing", { app: "flock" }));
  assert.equal(viaHandle.apps[0].plans[1].price_usd, 49.99);
  await assert.rejects(() => handle.callTool("get_app_pricing", { app: "nope" }), /must be one of/);

  handle.unregister();
  assert.equal(abortedSignal.aborted, true);
  assert.equal(registered.size, 0);
});

test("auto-registers through document.modelContext.registerTool (November 2026 draft)", async () => {
  const registered = [];
  const document = {
    title: "Hub",
    location: { href: "https://benthepythondev00.github.io/selfdrive-webmcp/", pathname: "/selfdrive-webmcp/" },
    modelContext: {
      registerTool(tool, options) {
        assert.ok(options && options.signal, "signal option passed when available");
        registered.push(tool);
        return Promise.resolve();
      },
      unregisterTool() {
        registered.length = 0;
      },
    },
    querySelector: () => null,
    documentElement: { documentElement: undefined, dataset: {} },
  };
  const sandbox = makeSandbox({ document, navigator: {} });
  const exported = runInSandbox(sandbox);
  const handle = sandbox.__selfdriveWebMCP;
  await handle.ready;
  assert.deepEqual(plain(handle.registeredTargets), ["document.modelContext"]);
  assert.equal(registered.length, 7);
  assert.equal(registered[0].name, "find_selfdrive_app");
  assert.equal(registered[0].title, tools[0].title);
  assert.equal(typeof registered[0].description, "string");
  const result = plain(await registered[0].execute({ need: "knitting row counter for PDF patterns" }));
  assert.equal(result.matches[0].id, "placemark");
  assert.equal(exported.listTools().length, 7);
  handle.unregister();
  assert.equal(registered.length, 0);
});

test("auto-registers through navigator.modelContext.registerTool and provideContext fallback", async () => {
  const registered = [];
  const navigatorOne = {
    modelContext: {
      registerTool(tool) {
        registered.push(tool);
        return Promise.resolve();
      },
    },
  };
  const sandboxOne = makeSandbox({
    document: { title: "Legacy", location: { href: "https://example.test/", pathname: "/" }, querySelector: () => null, documentElement: { dataset: {} } },
    navigator: navigatorOne,
  });
  runInSandbox(sandboxOne);
  await sandboxOne.__selfdriveWebMCP.ready;
  assert.deepEqual(plain(sandboxOne.__selfdriveWebMCP.registeredTargets), ["navigator.modelContext"]);
  assert.equal(registered.length, 7);

  let provided = null;
  const navigatorTwo = {
    modelContext: {
      provideContext(context) {
        provided = context;
        return Promise.resolve();
      },
    },
  };
  const sandboxTwo = makeSandbox({
    document: { title: "Old", location: { href: "https://example.test/", pathname: "/" }, querySelector: () => null, documentElement: { dataset: {} } },
    navigator: navigatorTwo,
  });
  runInSandbox(sandboxTwo);
  await sandboxTwo.__selfdriveWebMCP.ready;
  assert.deepEqual(plain(sandboxTwo.__selfdriveWebMCP.registeredTargets), ["navigator.modelContext:provideContext"]);
  assert.equal(provided.tools.length, 7);
  assert.equal(provided.tools[0].name, "find_selfdrive_app");
  const result = plain(await provided.tools[0].execute({ need: "cozy idle RPG" }));
  assert.equal(result.matches[0].id, "lampfern");
});

test("works without a WebMCP API and supports manual registration", async () => {
  const document = {
    title: "No API",
    location: { href: "https://example.test/no-api", pathname: "/no-api" },
    querySelector: () => null,
    documentElement: { dataset: {} },
  };
  const sandbox = makeSandbox({ document, navigator: {} });
  const exported = runInSandbox(sandbox);
  const handle = sandbox.__selfdriveWebMCP;
  assert.equal(handle.registered, false);
  assert.deepEqual(plain(handle.registeredTargets), []);
  assert.equal(exported.listTools().length, 7);
  const result = plain(await handle.callTool("list_selfdrive_apps", {}));
  assert.equal(result.count, 4);

  const manualRegistered = [];
  const documentTwo = {
    title: "Manual",
    location: { href: "https://example.test/manual", pathname: "/manual" },
    querySelector: () => null,
    documentElement: { dataset: { selfdriveApp: "lampfern" } },
  };
  const sandboxTwo = makeSandbox({ document: documentTwo, navigator: {} });
  sandboxTwo.__SELFDRIVE_WEBMCP_NO_AUTO__ = true;
  runInSandbox(sandboxTwo);
  assert.equal(sandboxTwo.__selfdriveWebMCP, undefined, "manual mode does not auto-register");
  const manualHandle = sandboxTwo.SelfdriveWebMCP.registerSelfdriveWebMCP({
    window: sandboxTwo,
    document: documentTwo,
    modelContext: {
      registerTool(tool) {
        manualRegistered.push(tool);
        return Promise.resolve();
      },
    },
  });
  await manualHandle.ready;
  assert.equal(manualRegistered.length, 7);
  assert.equal(manualHandle.activeAppId, "lampfern");
  const context = plain(await manualHandle.callTool("get_page_context", {}));
  assert.equal(context.active_app.id, "lampfern");
});
