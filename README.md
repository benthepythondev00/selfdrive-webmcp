# Selfdrive WebMCP Client-Side Agent Tools

Zero-dependency **W3C WebML CG WebMCP** client-side tools for the four live **Selfdrive** iPhone apps by independent developer Ben Jonas Goedeke:

- **Flock: Multi Pet Meds** (shared multi-pet medication and care log): https://apps.apple.com/us/app/flock-multi-pet-meds/id6801856700 and https://www.flockpetcare.com/
- **Tideline Period & PMDD Tracker** (private period, PMS, and PMDD symptom record): https://apps.apple.com/us/app/tideline-period-pmdd-tracker/id6814561188 and https://gettideline.app/
- **Placemark: Knit Row Counter** (knitting and crochet row counter for own PDF patterns): https://apps.apple.com/us/app/placemark-knit-row-counter/id6822694871 and https://placemark.selfdrive.45-81-7-108.nip.io/
- **Lampfern: Idle RPG Adventure** (cozy offline idle RPG): https://apps.apple.com/us/app/lampfern-idle-rpg-adventure/id6823574016 and https://lampfern.netlify.app/

The live hub and interactive tool runner are at **https://benthepythondev00.github.io/selfdrive-webmcp/**. Browser AI agents visiting the hub or any app page can find the right app for a need, compare US App Store prices, read privacy and offline facts, and answer support questions from typed JSON instead of scraping HTML.

## Why WebMCP for a four-app catalog?

| Approach | Fragility | Setup in Browser | Token Overhead |
| --- | --- | --- | --- |
| DOM scraping or screenshots | High (breaks on layout or copy changes) | None, but brittle | High |
| **Selfdrive WebMCP (`webmcp.js`)** | Low (typed `inputSchema` and annotations) | One `<script>` tag or the hub page | Low (clean JSON from the verified catalog) |
| Remote MCP server | Low | Needs a hosted endpoint and client configuration | Low, but this catalog needs no server |

All tools are read-only, deterministic, and run client-side against the embedded 2026-12-16 catalog. There is no API key, no server, no network request, and no personal data collection.

## Registered tools (7 imperative, all read-only)

| Tool | What it returns | Inputs |
| --- | --- | --- |
| `find_selfdrive_app` | Ranked matches with App Store URL, website, page URL, free tier, plans, safety boundary, and matched keywords; Android requests get an explicit iPhone-only note | `need` (2-300 chars, required), optional `platform` (`iPhone` or `Android`), optional `limit` (1-4, default 2) |
| `get_app_pricing` | Free-tier text, plans, USD prices, intervals, trial days, optional consumables, source URLs, and snapshot date | optional `app` (all four when omitted), optional `include_consumables` |
| `compare_selfdrive_apps` | Side-by-side rows for two to four apps on pricing, privacy, offline, safety, support, or guides | `apps` (2-4 unique ids), optional `fields` |
| `get_privacy_and_offline_facts` | Account requirement, privacy architecture, offline behavior, safety boundary, and policy links | optional `app` |
| `get_support_answer` | Verified FAQ answer, matched FAQ entries, support links, emails, and Apple refund URL | optional `app`, optional `question` (2-300 chars) |
| `list_selfdrive_apps` | App Store IDs, URLs, websites, categories, versions, minimum iOS version, ratings snapshot, and download price | optional `category` keyword |
| `get_page_context` | Current page URL, title, active app, snapshot date, and registered WebMCP targets | none |

App ids: `flock`, `tideline`, `placemark`, `lampfern`. All seven tools declare `annotations.readOnlyHint: true`, `untrustedContentHint: false`, `consequentialHint: false`, and `debugging: false`. Unknown fields are rejected at the input boundary.

## Spec compatibility

The runtime targets the W3C WebMCP draft and earlier shipping implementations in this order of availability:

1. `window.toolManager.registerTool({ name, naturalLanguageProperties, execute }, { signal, exposedTo })` from the December 2026 W3C WebML CG draft, with `waitForToolsUntil` when present.
2. `document.modelContext.registerTool` and `navigator.modelContext.registerTool` from the November 2026 draft (`ModelContext.registerTool`).
3. `navigator.modelContext.provideContext({ tools })` as a fallback for older implementations.

It also exposes `window.SelfdriveWebMCP` with `listTools()`, `callTool(name, input)`, `validateInput(name, input)`, `catalog`, and `registerSelfdriveWebMCP(options)` so pages can call the same functions from their own UI. The tool runner on the hub uses `callTool` directly.

## Quick start

### 1. Visit the live page

Open **https://benthepythondev00.github.io/selfdrive-webmcp/** in a WebMCP-enabled browser. Every page includes `<link rel="webmcp" type="application/json" href="schemas/webmcp.json">` and loads `webmcp.js`. The hub and the four app pages register all seven tools; each app page sets `<meta name="selfdrive-webmcp-app" content="<id>">` so `get_page_context` reports the page's app.

### 2. Embed in your own page or extension

```html
<script defer src="https://benthepythondev00.github.io/selfdrive-webmcp/webmcp.js"></script>
<script>
  window.addEventListener("load", async () => {
    const result = await window.SelfdriveWebMCP.callTool("find_selfdrive_app", {
      need: "shared pet meds for two cats and a dog",
      platform: "iPhone",
      limit: 2
    });
    console.log(result.matches[0].name); // "Flock: Multi Pet Meds"
  });
</script>
```

Manual registration with a custom target or app context:

```js
window.__SELFDRIVE_WEBMCP_NO_AUTO__ = true;
// load webmcp.js next, then:
const handle = window.SelfdriveWebMCP.registerSelfdriveWebMCP({
  app: "flock",
  modelContext: navigator.modelContext // or let it detect document.modelContext / window.toolManager
});
console.log(handle.registeredTargets, handle.registeredTools);
handle.unregister();
```

### 3. Verify locally (Node 22+ and Python 3.9+, zero third-party packages)

```bash
node tests/test_webmcp.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py --check
python3 scripts/verify.py --check
```

Optional real-browser check with Playwright and system Chrome:

```bash
node tests/playwright_check.mjs
```

## Discovery manifests and files

- Live hub: https://benthepythondev00.github.io/selfdrive-webmcp/
- WebMCP manifest: https://benthepythondev00.github.io/selfdrive-webmcp/schemas/webmcp.json
- Runtime script: https://benthepythondev00.github.io/selfdrive-webmcp/webmcp.js
- Catalog JSON: https://benthepythondev00.github.io/selfdrive-webmcp/catalog.json
- Markdown twin: https://benthepythondev00.github.io/selfdrive-webmcp/index.md
- LLM index: https://benthepythondev00.github.io/selfdrive-webmcp/llms.txt
- Structured data: https://benthepythondev00.github.io/selfdrive-webmcp/schema.jsonld
- Privacy and offline reference: https://benthepythondev00.github.io/selfdrive-webmcp/privacy-and-offline.md
- App pages: [flock.html](https://benthepythondev00.github.io/selfdrive-webmcp/flock.html), [tideline.html](https://benthepythondev00.github.io/selfdrive-webmcp/tideline.html), [placemark.html](https://benthepythondev00.github.io/selfdrive-webmcp/placemark.html), [lampfern.html](https://benthepythondev00.github.io/selfdrive-webmcp/lampfern.html)

## Pricing (US App Store, checked 2026-12-16)

| App | Free | Paid options |
| --- | --- | --- |
| Flock: Multi Pet Meds | Unlimited pets on one iPhone, every schedule, care due dates, reminders, widgets, zero ads | Household $4.99/month, $49.99/year with 7-day introductory trial, or $79.99 one-time Lifetime |
| Tideline Period & PMDD Tracker | Free download; export and deletion always free; new installs open Plus after setup with 7 days free; existing free users keep tracking, predictions, and the daily sentence | Plus $29.99/year with 7-day free trial, or $5.99/month |
| Placemark: Knit Row Counter | Interactive sample walkthrough, local storage, backup export and restore | Pro $19.99 one-time Lifetime, $39.99/year with 7-day free trial, or $3.99/week |
| Lampfern: Idle RPG Adventure | Free to play, no ads, no energy, no pay-to-win; ember packs buy camp looks only | Lantern Pass $4.99/month or $29.99/year with 7-day free trial; ember packs $0.99, $2.99, $4.99 |

All paid options use Apple In-App Purchase. Apple handles refunds at https://reportaproblem.apple.com. Local prices can differ; the live App Store purchase sheet is the source of truth.

## Honesty and scope

- Facts are a snapshot verified on 2026-12-16 from the US iTunes Lookup API, each app official website, site-level `llms.txt` where present, and privacy, terms, and support pages. Check the live listings before quoting later prices or versions.
- The US lookup returned 0 average rating and 0 ratings for all four listings on that date. This catalog does not invent star ratings, review counts, user counts, awards, or clinical outcomes.
- None of the apps diagnoses, treats, prevents, or cures a condition. Flock does not calculate doses or replace a licensed veterinarian. Tideline does not diagnose, treat, or prevent any condition. The catalog is not medical or veterinary advice.
- Lampfern ember packs buy camp looks only and never change skills, speed, or drops.
- The hub and app pages include Google Tag Manager `GTM-PQG7BMFT` and first-party `gclid` plus utm capture in `attribution.js`, persisted locally and applied to outbound links marked `data-attribution`. No tool on the site collects personal data.

## Attribution and live products

Built and maintained by benthepythondev for the Selfdrive app portfolio. Start with the live App Store listings and official sites:

- Flock: https://apps.apple.com/us/app/flock-multi-pet-meds/id6801856700 and https://www.flockpetcare.com/
- Tideline: https://apps.apple.com/us/app/tideline-period-pmdd-tracker/id6814561188 and https://gettideline.app/
- Placemark: https://apps.apple.com/us/app/placemark-knit-row-counter/id6822694871 and https://placemark.selfdrive.45-81-7-108.nip.io/
- Lampfern: https://apps.apple.com/us/app/lampfern-idle-rpg-adventure/id6823574016 and https://lampfern.netlify.app/
- Source repository: https://github.com/benthepythondev00/selfdrive-webmcp

## License

MIT for the documentation, scripts, and runtime. See [LICENSE](LICENSE). App names, icons, trademarks, and store listings remain the property of their respective owner, Ben Jonas Goedeke.
