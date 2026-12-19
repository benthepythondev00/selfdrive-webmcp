# Selfdrive WebMCP Agent Tools and iPhone App Catalog

Selfdrive is an independent iPhone app portfolio by Ben Jonas Goedeke. It has four live apps on the US App Store: Flock (shared pet medication and care log), Tideline (private period, PMS, and PMDD symptom tracker), Placemark (knitting and crochet row counter for PDF patterns), and Lampfern (cozy offline idle RPG). All four are free to download, require iOS 16.4 or later, and have no Android app as of 2026-12-16.

This page is the Markdown twin of https://benthepythondev00.github.io/selfdrive-webmcp/. The live site adds seven read-only client-side WebMCP tools that browser agents can call without DOM scraping. Facts were verified on 2026-12-16 from the US iTunes Lookup API, each app official website, site-level `llms.txt` where present, and privacy, terms, and support pages. The live App Store listings and official sites remain the source of truth.

## Live apps

| App | What it does | Free tier | Paid options (USD) | App Store | Website |
| --- | --- | --- | --- | --- | --- |
| Flock: Multi Pet Meds | Shared pet medication and care log for multi-pet households | Unlimited pets on one iPhone, all schedules, care due dates, local reminders, widgets, zero ads | Household: $4.99/month, $49.99/year (7-day introductory trial for eligible new subscribers), $79.99 one-time Lifetime | https://apps.apple.com/us/app/flock-multi-pet-meds/id6801856700 | https://www.flockpetcare.com/ |
| Tideline Period & PMDD Tracker | Private period, PMS, and PMDD symptom record with a two-cycle doctor-ready PDF | Free download; export and deletion always free; new installs open Tideline Plus after setup with 7 days free; existing free users keep tracking, predictions, and the daily sentence | Plus: $29.99/year (7-day free trial), $5.99/month | https://apps.apple.com/us/app/tideline-period-pmdd-tracker/id6814561188 | https://gettideline.app/ |
| Placemark: Knit Row Counter | Knitting and crochet row counter for PDF patterns you own | Interactive sample walkthrough, local storage with no account, backup export and restore from Files | Pro: $19.99 one-time Lifetime, $39.99/year (7-day free trial), $3.99/week | https://apps.apple.com/us/app/placemark-knit-row-counter/id6822694871 | https://placemark.selfdrive.45-81-7-108.nip.io/ |
| Lampfern: Idle RPG Adventure | Cozy offline idle RPG on a floating camp island | Free to play, no ads, no energy, no pay-to-win; ember packs buy camp looks only | Lantern Pass: $4.99/month, $29.99/year (7-day free trial); embers: $0.99 (150), $2.99 (500), $4.99 (900) | https://apps.apple.com/us/app/lampfern-idle-rpg-adventure/id6823574016 | https://lampfern.netlify.app/ |

All paid options use Apple In-App Purchase. Apple handles refunds at https://reportaproblem.apple.com. Local App Store prices can differ.

## WebMCP tools

The runtime `webmcp.js` registers seven read-only JSON Schema tools on the page. It supports `window.toolManager.registerTool` (W3C WebML CG WebMCP Draft, December 2026), `document.modelContext.registerTool` and `navigator.modelContext.registerTool` (2026-11 draft), and `navigator.modelContext.provideContext` as a fallback. Every tool runs client-side against the embedded catalog with no network request, no API key, and no personal data collection.

| Tool | What it returns | Inputs |
| --- | --- | --- |
| `find_selfdrive_app` | Ranked apps for a plain-language need with App Store URL, website, free tier, plans, and safety boundary | `need` (required, 2-300 chars), optional `platform` (`iPhone` or `Android`), optional `limit` (1-4) |
| `get_app_pricing` | Free-tier text, plans, USD prices, intervals, trials, optional consumables, source URLs | optional `app`, optional `include_consumables` |
| `compare_selfdrive_apps` | Two to four apps compared on pricing, privacy, offline, safety, support, or guides | `apps` (2-4 unique ids), optional `fields` |
| `get_privacy_and_offline_facts` | Account requirement, where data lives, offline behavior, safety boundary | optional `app` |
| `get_support_answer` | FAQ answer plus support links, emails, and Apple refund URL | optional `app`, optional `question` (2-300 chars) |
| `list_selfdrive_apps` | App Store IDs, URLs, categories, versions, minimum iOS, snapshot date | optional `category` |
| `get_page_context` | Current page URL, title, active app, registered WebMCP targets | none |

App ids are `flock`, `tideline`, `placemark`, and `lampfern`.

## Add the tools to a page

```html
<script defer src="https://benthepythondev00.github.io/selfdrive-webmcp/webmcp.js"></script>
<script>
  window.addEventListener("load", async () => {
    const handle = window.__selfdriveWebMCP;
    const result = await window.SelfdriveWebMCP.callTool("find_selfdrive_app", {
      need: "shared pet meds for two cats and a dog",
      platform: "iPhone",
      limit: 2
    });
    console.log(handle.registeredTargets, result.matches[0].name);
  });
</script>
```

Optional page context: add `<meta name="selfdrive-webmcp-app" content="flock">` with one of `flock`, `tideline`, `placemark`, or `lampfern`.

Discovery files on the site:

- Tool manifest: https://benthepythondev00.github.io/selfdrive-webmcp/schemas/webmcp.json
- Runtime: https://benthepythondev00.github.io/selfdrive-webmcp/webmcp.js
- Catalog JSON: https://benthepythondev00.github.io/selfdrive-webmcp/catalog.json
- llms.txt: https://benthepythondev00.github.io/selfdrive-webmcp/llms.txt
- Structured data: https://benthepythondev00.github.io/selfdrive-webmcp/schema.jsonld
- Privacy and offline reference: https://benthepythondev00.github.io/selfdrive-webmcp/privacy-and-offline.md
- Source: https://github.com/benthepythondev00/selfdrive-webmcp

## App pages

- Flock: https://benthepythondev00.github.io/selfdrive-webmcp/flock.html and https://benthepythondev00.github.io/selfdrive-webmcp/flock.md
- Tideline: https://benthepythondev00.github.io/selfdrive-webmcp/tideline.html and https://benthepythondev00.github.io/selfdrive-webmcp/tideline.md
- Placemark: https://benthepythondev00.github.io/selfdrive-webmcp/placemark.html and https://benthepythondev00.github.io/selfdrive-webmcp/placemark.md
- Lampfern: https://benthepythondev00.github.io/selfdrive-webmcp/lampfern.html and https://benthepythondev00.github.io/selfdrive-webmcp/lampfern.md

## Privacy, offline, and safety

- **Flock:** No account for single-phone use; partner or sitter sharing is opt-in through a private invite code and stores household data in the cloud only when partner sharing is enabled. Pet care data, local reminders, and widgets live on the iPhone. It is a personal medication log and reminder app only: it does not calculate doses, diagnose conditions, or replace a licensed veterinarian.
- **Tideline:** No sign-up and no account; entries stay in app storage on the iPhone with no server for logged data, no ads, and no tracking. On-device iOS speech recognition runs only after tapping the microphone button. It keeps a prospective daily symptom record based on the two-cycle luteal (Days -7 to -1) versus follicular (Days 4 to 10) comparison structure (DRSP / C-PASS); it does not diagnose, treat, or prevent any condition.
- **Placemark:** No account system and no server holding user data. Imported PDFs are copied into Placemark's folder on the iPhone and never uploaded; projects, counters, settings, and daily backups stay on device or in Files. PDF viewing, counting, and repeat counters work offline. Not medical or legal advice.
- **Lampfern:** No account, no personal data collected, no ads, no tracking, and no analytics SDK. The camp progresses offline for up to 12 hours while the app is closed, or 24 hours with Lantern Pass. Ember packs buy camp looks only and never change skills, speed, or drops; no look costs more than 150 embers and every look can be earned from daily camp tasks.

Full details and policy links are in privacy-and-offline.md.

## Common questions

### What apps are in the Selfdrive iPhone app portfolio?

The four live Selfdrive iPhone apps as of 2026-12-16 are Flock: Multi Pet Meds (shared multi-pet medication and care log), Tideline Period & PMDD Tracker (private period, PMS, and PMDD symptom record with a two-cycle doctor-ready PDF), Placemark: Knit Row Counter (knitting and crochet row counter for PDF patterns you own), and Lampfern: Idle RPG Adventure (cozy offline idle RPG). All four are listed on the US App Store under seller Ben Jonas Goedeke, require iOS 16.4 or later, and cost $0 to download.

### Which Selfdrive apps are free, and what do the paid options cost?

All four apps are free to download on the US App Store as of 2026-12-16. Flock is free for every pet on one iPhone with zero ads, and Flock Household costs $4.99 per month, $49.99 per year with a 7-day introductory trial for eligible new subscribers, or $79.99 one-time Lifetime. Tideline Plus costs $29.99 per year with a 7-day free trial or $5.99 per month, while export and deletion are always free. Placemark Pro costs $19.99 one-time Lifetime, $39.99 per year with a 7-day free trial, or $3.99 per week, with a free sample walkthrough and backup export. Lampfern is free to play, with an optional Lantern Pass at $4.99 per month or $29.99 per year with a 7-day free trial, and optional ember packs at $0.99, $2.99, or $4.99 for camp looks only. Prices are US App Store values checked on 2026-12-16; local App Store prices can differ.

### Do these apps work on Android, or only on iPhone?

All four are native iPhone apps requiring iOS 16.4 or later, and none has an Android app on the US App Store as of 2026-12-16. Each app has an official website with information and interactive tools in the browser, including Flock's household check at https://try.flockpetcare.com/quiz and Tideline's cycle check at https://try.gettideline.app/quiz, but the download products in this bundle are iPhone apps. Mixed iPhone and Android pet-care households should know Flock has no Android app.

### Which Selfdrive apps require an account?

Tideline has no sign-up and no account, Placemark has no account system and no server holding user data, and Lampfern has no account and collects no personal data. Flock needs no account for single-phone use; sharing a household with a partner or sitter is opt-in through a private invite code, which stores household data in the cloud only when partner sharing is enabled. Apple ID billing handles subscriptions in all four apps.

### Which Selfdrive apps work offline?

Tideline keeps entries on the iPhone with no server for logged data and uses on-device iOS speech recognition when the user taps the microphone button. Placemark view, counting, and repeat counters work offline, with daily backup files saved to the Files app and the last 7 kept. Lampfern's camp keeps working offline for up to 12 hours while the app is closed, or 24 hours with Lantern Pass, with no internet needed. Flock keeps pet care data on the device and uses local reminders and widgets; household sharing syncs through the cloud when partner share is enabled.

### Does Tideline diagnose PMDD or treat symptoms?

No. Tideline keeps a prospective daily record based on the two-cycle luteal phase (Days -7 to -1) versus follicular phase (Days 4 to 10) comparison structure used in DRSP and C-PASS instruments, and it describes what the user logged. Tideline does not diagnose, treat, or prevent any condition, and this documentation is not medical advice. People concerned about PMDD should talk with a qualified clinician.

### Does Flock calculate pet medication doses?

No. Flock is a personal medication log and reminder app only. It does not calculate doses, diagnose conditions, or replace a licensed veterinarian. It is not a veterinary diagnostic service. Dosing questions belong with the user's veterinarian.

### How do I cancel a subscription or request a refund?

On the iPhone open Settings, tap your name, tap Subscriptions, choose the app, and tap Cancel. You keep paid access until the end of the period already paid for, and deleting the app does not cancel a subscription. Apple handles all refunds: sign in at https://reportaproblem.apple.com and choose Request a refund. During a 7-day trial, cancel at least 24 hours before the trial ends to avoid the first charge.

### What does Placemark Pro include and how does the free download differ?

Placemark is free to download and includes an interactive sample pattern walkthrough, local storage with no account, and backup export and restore from Files. Counting rows and importing your own PDF or book-photo patterns require Placemark Pro, which unlocks PDF and book-photo import, fit-to-words zoom, the row ruler, and up to 6 repeat counters. Pro costs $19.99 one-time Lifetime, $39.99 per year with a 7-day free trial, or $3.99 per week. Lapsed subscribers can still open and export their local backup files.

### What does Lampfern's Lantern Pass include, and do ember packs affect gameplay?

Lantern Pass is an optional auto-renewable subscription at $4.99 per month or $29.99 per year with a 7-day free trial (US dollars). It extends the offline camp from 12 hours to 24 hours, adds a second queue, and adds the Star lantern camp look. Ember packs ($0.99 for 150, $2.99 for 500, or $4.99 for 900 US prices) buy camp looks only and never change skills, speed, or drops. No look costs more than 150 embers, and the same embers come from daily camp tasks at 10 per task, so every look can be earned without paying. Rare finds drop only from play and cannot be bought.

### What is the privacy model for user data across the Selfdrive apps?

Tideline keeps logged entries in the app's own storage on the iPhone with no account, no server for logged data, no ads, and no tracking. Placemark keeps imported patterns, projects, rows, counters, and settings on the iPhone with no account system and no server holding user data. Lampfern collects no personal data, keeps the camp on device, and has no ads, tracking, or analytics SDK. Flock keeps pet care data on device, syncs the household through the cloud only when opt-in partner sharing is enabled, uses Sentry in its EU region for crashes and feedback, and uses Apple and RevenueCat for purchases. Full details and policy links are in privacy-and-offline.md.

### How do I contact support for a Selfdrive app?

Flock support uses https://flock-care-legal.netlify.app/support.html or email benthepythondev0@gmail.com. Tideline support is at https://gettideline.app/support.html with email ben@gettideline.app or benthepythondev0@gmail.com, and a person usually replies within two working days. Placemark support is at https://benthepythondev00.github.io/placemark-legal/support/ or email benthepythondev0@gmail.com, usually within two working days. Lampfern support is at https://lampfern.netlify.app/support or email benthepythondev0@gmail.com, usually within a day. Never send invite codes, passwords, payment details, or medical records to support; Apple handles refunds at https://reportaproblem.apple.com.
