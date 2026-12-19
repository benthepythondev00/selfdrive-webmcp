/*
 * Selfdrive WebMCP client-side agent tools.
 * W3C WebMCP Draft compatible runtime with zero dependencies.
 *
 * Exposes seven read-only JSON-Schema tools over the verified Selfdrive app
 * catalog. Supports:
 *   - window.toolManager.registerTool (W3C WebMCP Draft, December 2026)
 *   - document.modelContext.registerTool / navigator.modelContext.registerTool (2026-11 draft)
 *   - navigator.modelContext.provideContext (older implementation fallback)
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(root);
  } else {
    root.SelfdriveWebMCP = factory(root);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var VERSION = "1.0.0";
  var SPEC = "W3C WebML CG WebMCP Draft (December 2026; ModelContext.registerTool and toolManager.registerTool)";
  var TOOLS = [{"name":"find_selfdrive_app","title":"Find the right Selfdrive iPhone app","description":"Recommend the best Selfdrive iPhone app for a plain-language need, using the verified four-app catalog. Returns ranked matches with App Store URL, website, free tier, paid plans, and why each app matched. Read-only and client-side. Does not calculate medication doses, diagnose conditions, or give medical advice.","category":"recommendation","authRequired":false,"costUsd":0,"annotations":{"readOnlyHint":true,"untrustedContentHint":false,"consequentialHint":false,"debugging":false},"inputSchema":{"type":"object","properties":{"need":{"type":"string","minLength":2,"maxLength":300,"description":"Plain-language description of what the person wants to do, for example 'track pills for two dogs and a cat with my partner'."},"platform":{"type":"string","enum":["iPhone","Android"],"description":"Optional device platform. All four Selfdrive apps are iPhone-only (iOS 16.4 or later); Android requests receive an explicit platform note."},"limit":{"type":"integer","minimum":1,"maximum":4,"description":"Maximum number of ranked matches to return (default 2)."}},"required":["need"],"additionalProperties":false},"outputSchema":{"type":"object","additionalProperties":true}},{"name":"get_app_pricing","title":"Get Selfdrive app pricing","description":"Return US App Store pricing for one Selfdrive app or all four: free-tier limits, plan names and USD prices, billing interval, trial days, consumables, source URL, and the verified snapshot date. Read-only and client-side.","category":"pricing","authRequired":false,"costUsd":0,"annotations":{"readOnlyHint":true,"untrustedContentHint":false,"consequentialHint":false,"debugging":false},"inputSchema":{"type":"object","properties":{"app":{"type":"string","enum":["flock","tideline","placemark","lampfern"],"description":"Optional app id. Omit to return pricing for all four apps."},"include_consumables":{"type":"boolean","description":"When true, include optional consumable in-app purchases (currently Lampfern ember packs). Default false."}},"additionalProperties":false},"outputSchema":{"type":"object","additionalProperties":true}},{"name":"compare_selfdrive_apps","title":"Compare Selfdrive apps","description":"Compare two to four Selfdrive iPhone apps on pricing, privacy architecture, account requirement, offline behavior, safety boundary, support contacts, and official guides. Read-only and client-side.","category":"comparison","authRequired":false,"costUsd":0,"annotations":{"readOnlyHint":true,"untrustedContentHint":false,"consequentialHint":false,"debugging":false},"inputSchema":{"type":"object","properties":{"apps":{"type":"array","items":{"type":"string","enum":["flock","tideline","placemark","lampfern"]},"minItems":2,"maxItems":4,"uniqueItems":true,"description":"Two to four distinct app ids to compare."},"fields":{"type":"array","items":{"type":"string","enum":["pricing","privacy","offline","safety","support","guides","all"]},"minItems":1,"maxItems":7,"uniqueItems":true,"description":"Optional comparison fields. Defaults to pricing, privacy, offline, and safety."}},"required":["apps"],"additionalProperties":false},"outputSchema":{"type":"object","additionalProperties":true}},{"name":"get_privacy_and_offline_facts","title":"Get Selfdrive privacy and offline facts","description":"Return verified account requirement, privacy architecture, offline behavior, and safety boundary for one Selfdrive app or all four. Read-only and client-side.","category":"privacy","authRequired":false,"costUsd":0,"annotations":{"readOnlyHint":true,"untrustedContentHint":false,"consequentialHint":false,"debugging":false},"inputSchema":{"type":"object","properties":{"app":{"type":"string","enum":["flock","tideline","placemark","lampfern"],"description":"Optional app id. Omit to return facts for all four apps."}},"additionalProperties":false},"outputSchema":{"type":"object","additionalProperties":true}},{"name":"get_support_answer","title":"Answer Selfdrive support questions","description":"Answer common support and billing questions for the Selfdrive apps from the verified FAQ: refunds, cancellation, trials, support email, and reply expectations. Returns matching FAQ entries plus support links. Read-only and client-side.","category":"support","authRequired":false,"costUsd":0,"annotations":{"readOnlyHint":true,"untrustedContentHint":false,"consequentialHint":false,"debugging":false},"inputSchema":{"type":"object","properties":{"app":{"type":"string","enum":["flock","tideline","placemark","lampfern"],"description":"Optional app id to focus the support contacts."},"question":{"type":"string","minLength":2,"maxLength":300,"description":"Optional support question, for example 'how do I cancel or get a refund'."}},"additionalProperties":false},"outputSchema":{"type":"object","additionalProperties":true}},{"name":"list_selfdrive_apps","title":"List all Selfdrive iPhone apps","description":"List the four live Selfdrive iPhone apps with App Store IDs, App Store URLs, official websites, category, version, minimum iOS version, free download status, and snapshot date. Optional category keyword filter. Read-only and client-side.","category":"catalog","authRequired":false,"costUsd":0,"annotations":{"readOnlyHint":true,"untrustedContentHint":false,"consequentialHint":false,"debugging":false},"inputSchema":{"type":"object","properties":{"category":{"type":"string","minLength":2,"maxLength":60,"description":"Optional category keyword such as 'Health', 'Lifestyle', 'Games', or 'Utilities'."}},"additionalProperties":false},"outputSchema":{"type":"object","additionalProperties":true}},{"name":"get_page_context","title":"Get current Selfdrive page context","description":"Return the current Selfdrive page URL, title, active app (if the page is about one app), snapshot date, and the WebMCP tools registered on this page. Read-only and client-side.","category":"context","authRequired":false,"costUsd":0,"annotations":{"readOnlyHint":true,"untrustedContentHint":false,"consequentialHint":false,"debugging":false},"inputSchema":{"type":"object","properties":{},"additionalProperties":false},"outputSchema":{"type":"object","additionalProperties":true}}];
  var CATALOG = {"schema_version":2,"snapshot_date":"2026-12-16","source":{"business":"selfdrive","operator":"Ben Jonas Goedeke","checked_on":"2026-12-16","method":"US iTunes Lookup API for the four App Store IDs; each app official website, site-level llms.txt where present, privacy, terms, and support pages; and HTTP checks of every linked URL.","note":"In-app purchase prices are not exposed by the Apple lookup API. Prices come from each app official live website, llms.txt, or terms page checked on 2026-12-16. The live App Store purchase sheet and local prices remain the source of truth."},"portfolio":{"name":"Selfdrive iOS Apps","business":"selfdrive","operator":"Ben Jonas Goedeke","description":"Independent iPhone app portfolio with four live US App Store apps: Flock, Tideline, Placemark, and Lampfern.","platform":"iPhone (iOS 16.4 or later)","live_apps_count":4,"documentation_repo":"https://github.com/benthepythondev00/selfdrive-webmcp","agent_index":"https://benthepythondev00.github.io/selfdrive-webmcp/llms.txt","full_reference":"https://benthepythondev00.github.io/selfdrive-webmcp/index.md","catalog_url":"https://benthepythondev00.github.io/selfdrive-webmcp/catalog.json","snapshot_date":"2026-12-16","webmcp_manifest":"https://benthepythondev00.github.io/selfdrive-webmcp/schemas/webmcp.json","site_url":"https://benthepythondev00.github.io/selfdrive-webmcp/","webmcp_runtime":"https://benthepythondev00.github.io/selfdrive-webmcp/webmcp.js"},"links":{"repo":"https://github.com/benthepythondev00/selfdrive-webmcp","site":"https://benthepythondev00.github.io/selfdrive-webmcp/","site_base":"https://benthepythondev00.github.io/selfdrive-webmcp","manifest":"https://benthepythondev00.github.io/selfdrive-webmcp/schemas/webmcp.json","runtime":"https://benthepythondev00.github.io/selfdrive-webmcp/webmcp.js","llms_txt":"https://benthepythondev00.github.io/selfdrive-webmcp/llms.txt","markdown_twin":"https://benthepythondev00.github.io/selfdrive-webmcp/index.md","catalog":"https://benthepythondev00.github.io/selfdrive-webmcp/catalog.json","schema_jsonld":"https://benthepythondev00.github.io/selfdrive-webmcp/schema.jsonld","readme":"https://raw.githubusercontent.com/benthepythondev00/selfdrive-webmcp/main/README.md","apps":{"flock":{"app_store":"https://apps.apple.com/us/app/flock-multi-pet-meds/id6801856700","website":"https://www.flockpetcare.com/","site_llms_txt":"https://www.flockpetcare.com/llms.txt","page":"https://benthepythondev00.github.io/selfdrive-webmcp/flock.html"},"tideline":{"app_store":"https://apps.apple.com/us/app/tideline-period-pmdd-tracker/id6814561188","website":"https://gettideline.app/","site_llms_txt":"https://gettideline.app/llms.txt","page":"https://benthepythondev00.github.io/selfdrive-webmcp/tideline.html"},"placemark":{"app_store":"https://apps.apple.com/us/app/placemark-knit-row-counter/id6822694871","website":"https://placemark.selfdrive.45-81-7-108.nip.io/","site_llms_txt":"https://placemark.selfdrive.45-81-7-108.nip.io/llms.txt","page":"https://benthepythondev00.github.io/selfdrive-webmcp/placemark.html"},"lampfern":{"app_store":"https://apps.apple.com/us/app/lampfern-idle-rpg-adventure/id6823574016","website":"https://lampfern.netlify.app/","site_llms_txt":null,"page":"https://benthepythondev00.github.io/selfdrive-webmcp/lampfern.html"}},"privacy":{"flock":"https://flock-care-legal.netlify.app/privacy.html","tideline":"https://gettideline.app/privacy.html","placemark":"https://benthepythondev00.github.io/placemark-legal/privacy/","lampfern":"https://lampfern.netlify.app/privacy"},"terms":{"flock":"https://flock-care-legal.netlify.app/terms.html","tideline":"https://gettideline.app/terms.html","placemark":"https://benthepythondev00.github.io/placemark-legal/terms/","lampfern":"https://lampfern.netlify.app/terms"},"support":{"flock":"https://flock-care-legal.netlify.app/support.html","tideline":"https://gettideline.app/support.html","placemark":"https://benthepythondev00.github.io/placemark-legal/support/","lampfern":"https://lampfern.netlify.app/support"}},"apps":[{"id":"flock","name":"Flock: Multi Pet Meds","twin":"flock.md","app_store_id":"6801856700","app_store_url":"https://apps.apple.com/us/app/flock-multi-pet-meds/id6801856700","website_url":"https://www.flockpetcare.com/","site_llms_txt":"https://www.flockpetcare.com/llms.txt","bundle_id":"app.flock.care","seller":"Ben Jonas Goedeke","platform":"iPhone","minimum_os":"16.4","category":["Lifestyle","Health & Fitness"],"age_rating":"4+","first_released":"2026-09-14","version":"1.0.8","version_release_date":"2026-11-06","us_ratings":{"average":0,"count":0},"short_description":"Shared pet medication and care log for multi-pet households on iPhone, with one Today screen for due doses, Given attribution, care due dates, local reminders, and opt-in household sharing.","pricing":{"currency":"USD","us_app_store_download_usd":0.0,"free_tier":"Unlimited pets on one iPhone, every medication schedule, care due dates (vaccines, flea, tick, heartworm), local reminders, Home and Lock Screen widgets, zero ads.","billing":"Apple In-App Purchase","plans":[{"id":"household_monthly","name":"Flock Household Monthly","price_usd":4.99,"interval":"month","trial_days":0,"summary":"One plan covers every pet, live sharing for up to 5 iPhone caregivers via private invite code, and Vet Summary PDF export."},{"id":"household_yearly","name":"Flock Household Yearly","price_usd":49.99,"interval":"year","trial_days":7,"summary":"7-day introductory trial for eligible new subscribers; one plan covers every pet, sharing for up to 5 iPhone caregivers, and Vet Summary PDF export."},{"id":"household_lifetime","name":"Flock Household Lifetime","price_usd":79.99,"interval":"one-time","trial_days":0,"summary":"One-time Lifetime purchase with no renewal; one plan covers every pet, sharing for up to 5 iPhone caregivers, and Vet Summary PDF export."}],"consumables":[],"source_url":"https://www.flockpetcare.com/llms.txt","source_checked":"2026-12-16"},"privacy_url":"https://flock-care-legal.netlify.app/privacy.html","terms_url":"https://flock-care-legal.netlify.app/terms.html","support_url":"https://flock-care-legal.netlify.app/support.html","support_page_secondary":"https://www.flockpetcare.com/support","support_emails":["benthepythondev0@gmail.com"],"privacy_architecture":"Pet care data is kept on device and stored in the cloud only if opt-in partner sharing is enabled. Optional avatar photos stay on device and are not uploaded to partner share. Household details and activity alerts use the cloud, Expo push, and APNs only with partner share on and notifications allowed. Purchases use Apple and RevenueCat; diagnostics and feedback use Sentry in its EU data region; coarse setup and paywall step counts go to RevenueCat unless the App Store country is in the EEA, UK, or Switzerland.","offline_summary":"Pet care data and local reminders and widgets live on the iPhone. Household sharing syncs through the cloud when partner share is enabled.","safety_boundary":"Personal medication log and reminder app only. Does not calculate doses, diagnose conditions, or replace a licensed veterinarian. Not a veterinary diagnostic service.","guides_page":"https://www.flockpetcare.com/ai-landing/","tagline":"Shared pet medication and care log for multi-pet households.","account_requirement":"No account for single-phone use. Sharing a household with a partner or sitter is opt-in through a private invite code, and household data goes to the cloud only when partner sharing is enabled.","android_available":false,"field_color":"#E2E8DA","field_ink":"#223D31","support_response":"Email support at benthepythondev0@gmail.com or use the support page; the FAQ does not list a reply-time promise.","match_keywords":["pet","pets","dog","dogs","cat","cats","puppy","kitten","medication","medications","med","meds","pill","pills","dose","doses","dosage","medicine","prescription","vet","veterinarian","flea","tick","heartworm","vaccine","vaccines","vaccination","deworm","reminder","reminders","household","partner","sitter","caregiver","caregivers","multi pet","multiple pets","pet care","shared care","care log","pet medication","pet meds","medication tracker","pill tracker","dog medication","cat medication"],"icon":"assets/icons/flock.png","icon_alt":"Flock: Multi Pet Meds app icon on the App Store","page_url":"https://benthepythondev00.github.io/selfdrive-webmcp/flock.html"},{"id":"tideline","name":"Tideline Period & PMDD Tracker","twin":"tideline.md","app_store_id":"6814561188","app_store_url":"https://apps.apple.com/us/app/tideline-period-pmdd-tracker/id6814561188","website_url":"https://gettideline.app/","site_llms_txt":"https://gettideline.app/llms.txt","bundle_id":"com.benthepythondev.tideline","seller":"Ben Jonas Goedeke","platform":"iPhone","minimum_os":"16.4","category":["Health & Fitness","Lifestyle"],"age_rating":"17+","first_released":"2026-09-29","version":"1.0.19","version_release_date":"2026-11-11","us_ratings":{"average":0,"count":0},"short_description":"Private iPhone period, PMS, and PMDD symptom tracker: one sentence a day, entries on device with no account, and a two-cycle doctor-ready PDF after two cycles.","pricing":{"currency":"USD","us_app_store_download_usd":0.0,"free_tier":"Free download; export of the recorded data and deletion are always free. A new install opens with Tideline Plus after setup with 7 days free; existing free users keep tracking, predictions, and the daily sentence free.","billing":"Apple In-App Purchase","plans":[{"id":"plus_yearly","name":"Tideline Plus Yearly","price_usd":29.99,"interval":"year","trial_days":7,"summary":"7-day free trial; adds insights and the doctor's two-cycle report."},{"id":"plus_monthly","name":"Tideline Plus Monthly","price_usd":5.99,"interval":"month","trial_days":0,"summary":"Adds insights and the doctor's two-cycle report."}],"consumables":[],"source_url":"https://gettideline.app/llms.txt","source_checked":"2026-12-16"},"privacy_url":"https://gettideline.app/privacy.html","terms_url":"https://gettideline.app/terms.html","support_url":"https://gettideline.app/support.html","support_page_secondary":"https://gettideline.app/support.html","support_emails":["ben@gettideline.app","benthepythondev0@gmail.com"],"privacy_architecture":"Entries stay in the app storage on the iPhone. No account, no server for logged data, no ads, no tracking. On-device iOS speech recognition runs only after tapping the microphone button. Apple and RevenueCat handle subscriptions; coarse setup or paywall progress notes go to RevenueCat unless the App Store country is in the EEA, UK, or Switzerland. The App Store privacy label lists zero Data Used to Track You.","offline_summary":"Logged entries are local to the iPhone and move through the user's own iPhone backup or an exported file. On-device speech recognition handles spoken sentences.","safety_boundary":"Prospective daily symptom record based on the two-cycle luteal (Days -7 to -1) versus follicular (Days 4 to 10) comparison structure (DRSP / C-PASS). Does not diagnose, treat, or prevent any condition.","guides_page":"https://gettideline.app/ai-landing/","tagline":"Private period, PMS, and PMDD symptom record with a two-cycle doctor-ready PDF.","account_requirement":"No sign-up and no account. Logged entries stay in app storage on the iPhone.","android_available":false,"field_color":"#F5DDD9","field_ink":"#5A2530","support_response":"A person usually replies within two working days.","match_keywords":["period","periods","cycle","cycles","menstrual","menstruation","pms","pmdd","symptom","symptoms","tracker","tracking","luteal","follicular","doctor","clinician","clinic","cramps","mood","bleeding","spotting","privacy","private","no account","period tracker","symptom tracker","pmdd tracker","doctor report","two cycle","womens health","reproductive health"],"icon":"assets/icons/tideline.png","icon_alt":"Tideline Period & PMDD Tracker app icon on the App Store","page_url":"https://benthepythondev00.github.io/selfdrive-webmcp/tideline.html"},{"id":"placemark","name":"Placemark: Knit Row Counter","twin":"placemark.md","app_store_id":"6822694871","app_store_url":"https://apps.apple.com/us/app/placemark-knit-row-counter/id6822694871","website_url":"https://placemark.selfdrive.45-81-7-108.nip.io/","site_llms_txt":"https://placemark.selfdrive.45-81-7-108.nip.io/llms.txt","bundle_id":"com.benthepythondev.placemark","seller":"Ben Jonas Goedeke","platform":"iPhone","minimum_os":"16.4","category":["Lifestyle","Utilities"],"age_rating":"4+","first_released":"2026-12-07","version":"1.0.0","version_release_date":"2026-12-07","us_ratings":{"average":0,"count":0},"short_description":"Knitting and crochet row counter for iPhone built for the PDF patterns you already own, with fit-to-words PDF view, a movable row ruler, and up to 6 repeat counters offline.","pricing":{"currency":"USD","us_app_store_download_usd":0.0,"free_tier":"Interactive sample pattern walkthrough, local storage with no account, and backup export and restore from Files. Counting rows and importing your own patterns require Pro.","billing":"Apple In-App Purchase","plans":[{"id":"pro_lifetime","name":"Placemark Pro Lifetime","price_usd":19.99,"interval":"one-time","trial_days":0,"summary":"One-time purchase with no renewal; unlocks PDF and book-photo import, fit-to-words zoom, the row ruler, and up to 6 repeat counters."},{"id":"pro_yearly","name":"Placemark Pro Yearly","price_usd":39.99,"interval":"year","trial_days":7,"summary":"7-day free trial with an optional reminder two days before renewal if notifications are enabled; unlocks full Pro features."},{"id":"pro_weekly","name":"Placemark Pro Weekly","price_usd":3.99,"interval":"week","trial_days":0,"summary":"Billed week to week through Apple ID; unlocks full Pro features."}],"consumables":[],"source_url":"https://placemark.selfdrive.45-81-7-108.nip.io/llms.txt","source_checked":"2026-12-16"},"privacy_url":"https://benthepythondev00.github.io/placemark-legal/privacy/","terms_url":"https://benthepythondev00.github.io/placemark-legal/terms/","support_url":"https://benthepythondev00.github.io/placemark-legal/support/","support_page_secondary":"https://benthepythondev00.github.io/placemark-legal/support/","support_emails":["benthepythondev0@gmail.com"],"privacy_architecture":"Imported PDFs are copied into Placemark's folder on the iPhone and never uploaded. Projects, rows, counters, ruler positions, settings, and onboarding answers stay on device. Daily backups are written to On My iPhone, Placemark in Files on days the user knits, and Export all lets the user choose where a copy goes. No account system and no server holds user data. Apple and RevenueCat handle subscriptions; RevenueCat gets an anonymous app ID, purchase and renewal records, device type, app version, and App Store country, never patterns, projects, or name.","offline_summary":"PDF viewing, counting, and repeat counters work offline. Daily backup files are saved to the Files app and the last 7 are kept; Restore on a new phone reads a backup file with the PDFs included.","safety_boundary":"Pattern and row-counting tool with local backups. No account system or server holding user data. Not medical or legal advice.","guides_page":"https://placemark.selfdrive.45-81-7-108.nip.io/","tagline":"Knitting and crochet row counter for the PDF patterns you already own.","account_requirement":"No account system and no server holding user data. Imported PDFs, projects, rows, counters, and settings stay on the iPhone.","android_available":false,"field_color":"#F1DEE4","field_ink":"#5C2432","support_response":"A person usually replies within two working days.","match_keywords":["knit","knitting","knitter","crochet","row","rows","counter","pattern","patterns","pdf","yarn","stitch","stitches","repeat","needle","needles","craft","project","projects","gauge","cast on","row counter","knit row counter","knitting counter","crochet counter","pdf pattern","pdf patterns","stitch counter","repeat counter","craft project"],"icon":"assets/icons/placemark.png","icon_alt":"Placemark: Knit Row Counter app icon on the App Store","page_url":"https://benthepythondev00.github.io/selfdrive-webmcp/placemark.html"},{"id":"lampfern","name":"Lampfern: Idle RPG Adventure","twin":"lampfern.md","app_store_id":"6823574016","app_store_url":"https://apps.apple.com/us/app/lampfern-idle-rpg-adventure/id6823574016","website_url":"https://lampfern.netlify.app/","site_llms_txt":"","bundle_id":"com.benthepythondev.lampfern","seller":"Ben Jonas Goedeke","platform":"iPhone","minimum_os":"16.4","category":["Games","Simulation","Roleplaying","Entertainment"],"age_rating":"4+","first_released":"2026-11-01","version":"1.0.3","version_release_date":"2026-11-29","us_ratings":{"average":0,"count":0},"short_description":"Cozy offline idle RPG on a floating camp island with six linked skills, a 27-item collection log, and a camp that works for up to 12 hours while the app is closed (24 with Lantern Pass).","pricing":{"currency":"USD","us_app_store_download_usd":0.0,"free_tier":"Free to play with no ads, no energy, and no pay-to-win. Every skill, place, and item can be earned by playing. Optional ember packs buy camp looks only.","billing":"Apple In-App Purchase","plans":[{"id":"lantern_pass_monthly","name":"Lantern Pass Monthly","price_usd":4.99,"interval":"month","trial_days":0,"summary":"Adds a 24-hour offline camp, a second queue, and the Star lantern camp look."},{"id":"lantern_pass_yearly","name":"Lantern Pass Yearly","price_usd":29.99,"interval":"year","trial_days":7,"summary":"7-day free trial; adds a 24-hour offline camp, a second queue, and the Star lantern camp look."}],"consumables":[{"id":"embers_150","name":"150 embers","price_usd":0.99,"amount":150},{"id":"embers_500","name":"500 embers","price_usd":2.99,"amount":500},{"id":"embers_900","name":"900 embers","price_usd":4.99,"amount":900}],"source_url":"https://lampfern.netlify.app/terms","source_checked":"2026-12-16"},"privacy_url":"https://lampfern.netlify.app/privacy","terms_url":"https://lampfern.netlify.app/terms","support_url":"https://lampfern.netlify.app/support","support_page_secondary":"https://lampfern.netlify.app/support","support_emails":["benthepythondev0@gmail.com"],"privacy_architecture":"No personal data collected. No account, no ads, no tracking, no analytics SDK. The camp is saved on the device only, and backup codes are created on the device. Three short anonymous first-run notes are added to the anonymous purchase record unless the App Store account is in the EEA, UK, or Switzerland. Lantern Pass is sold through Apple and RevenueCat receives an anonymous app user ID and purchase history from Apple. Bought embers and owned looks persist in iCloud under the user Apple account.","offline_summary":"The camp progresses offline for up to 12 hours while the app is closed, or 24 hours with Lantern Pass, with no internet needed. Nothing runs in the background.","safety_boundary":"No ads, no energy, no pay-to-win. Ember packs buy camp looks only and never change skills, speed, or drops; no look costs more than 150 embers and every look can be earned from daily camp tasks. Rare finds drop only from play and cannot be bought.","guides_page":"https://lampfern.netlify.app/","tagline":"Cozy offline idle RPG on a floating camp island with no ads.","account_requirement":"No account and no personal data collected. The camp saves on device; bought embers and owned looks persist in iCloud under the Apple account.","android_available":false,"field_color":"#D7EDF6","field_ink":"#1F4659","support_response":"A person usually replies within a day.","match_keywords":["game","games","rpg","idle","incremental","cozy","offline","camp","island","fishing","fish","forage","foraging","skill","skills","relax","relaxing","adventure","play","casual","no ads","idle rpg","idle game","cozy game","collection","collect","cook","cooking","lantern"],"icon":"assets/icons/lampfern.png","icon_alt":"Lampfern: Idle RPG Adventure app icon on the App Store","page_url":"https://benthepythondev00.github.io/selfdrive-webmcp/lampfern.html"}],"guides":{"flock":[{"title":"Multi-Pet Medication and Shared Care Guides for iPhone (hub)","url":"https://www.flockpetcare.com/ai-landing/","summary":"Plain comparisons, US App Store pricing, and live interactive tools for multi-pet households tracking daily medications and preventives on iPhone."},{"title":"Shared Pet Medication Tracker for Two or More Caregivers","url":"https://www.flockpetcare.com/ai-landing/shared-pet-medication-tracker/","summary":"See who gave the pet its medicine and at what exact minute, with a live multi-caregiver Today dose log and shared iPhone options."},{"title":"Multi-Pet Medication Schedule Tracker for iPhone (2, 3, or 4+ Pets)","url":"https://www.flockpetcare.com/ai-landing/multi-pet-schedule-tracker/","summary":"Track daily pills, twice-a-day chronic meds, and monthly flea or heartworm dates for multiple dogs and cats in one calm Today list."},{"title":"Pet Sitter Medication Handoff and Live Dose Confirmation","url":"https://www.flockpetcare.com/ai-landing/pet-sitter-medication-handoff/","summary":"Build a printable pet sitter medication handover brief and see how Flock lets sitters confirm each dose on iPhone with one private invite code."},{"title":"DogCat vs Flock (2026)","url":"https://www.flockpetcare.com/compare/dogcat-vs-flock/","summary":"Compares verified US App Store pricing, ads, Android support, calendar complexity, and shared multi-pet dose attribution."},{"title":"11pets vs Flock (2026)","url":"https://www.flockpetcare.com/compare/11pets-vs-flock/","summary":"Compares 1-pet paywall versus free single-iPhone multi-pet tracking, platform support, medical records, and daily dose speed."},{"title":"PokiPaw vs Flock (2026)","url":"https://www.flockpetcare.com/compare/pokipaw-vs-flock/","summary":"Compares verified US pricing ($24.99/yr plus family seat add-ons versus flat Household plans), Android support, and daily medication clarity."},{"title":"Apple Reminders and Fridge Charts vs Flock","url":"https://www.flockpetcare.com/compare/apple-reminders-and-fridge-charts-vs-flock/","summary":"Discusses when to use a paper fridge chart, Apple Reminders, or a dedicated iPhone medication log, with honest tradeoffs and a household fit check."},{"title":"Free Pet Medication Apps vs Paid Household Plans","url":"https://www.flockpetcare.com/blog/pet-medication-app-free-vs-household-plan","summary":"What free iPhone pet medication apps cover, where sharing moves behind a paywall, and when a paid household plan is worth it."},{"title":"Flea, Heartworm and Vaccine Due Dates for Several Pets","url":"https://www.flockpetcare.com/blog/flea-heartworm-vaccine-dates-multiple-pets","summary":"How to track flea, tick, heartworm, and vaccine dates for several pets with a calendar method, three iPhone apps compared, and tips for sharing the job."},{"title":"Logging a Chronic-Care Pet's Daily Meds for Vet Visits","url":"https://www.flockpetcare.com/blog/chronic-pet-medication-log-for-vet-visits","summary":"How to keep a daily medication log for a senior or chronic-care pet so you can say exactly when the last dose was."},{"title":"How to Track Medications for Three or More Pets With Different Schedules","url":"https://www.flockpetcare.com/blog/track-meds-for-three-or-more-pets","summary":"A practical setup for tracking meds across three or more pets with one list per pet, one reminder per dose, and one shared log of who gave what."},{"title":"Pet Medication Apps Compared for Multi-Pet Households (iPhone)","url":"https://www.flockpetcare.com/blog/pet-medication-apps-compared-multi-pet-household","summary":"A comparison of iPhone pet medication apps for homes with several pets and more than one caregiver."},{"title":"Handing Pet Meds to a Sitter and Confirming Each Dose Was Given","url":"https://www.flockpetcare.com/blog/pet-sitter-medication-handover","summary":"How to hand a sitter a pet medication routine in writing with a copyable checklist and see each dose get logged while away."},{"title":"Fridge Chart or Shared App for Pet Meds?","url":"https://www.flockpetcare.com/blog/fridge-chart-vs-shared-app-pet-meds","summary":"A fridge chart is enough when one person gives every dose; a shared app wins when two or more people share the job."},{"title":"Shared Pet Medication Logs When Two People Share Care","url":"https://www.flockpetcare.com/blog/prevent-double-dosing-pet-two-caregivers","summary":"Explains why one shared log showing who gave each dose and when is the clearest way for two caregivers to stay sure."},{"title":"Who Gave the Dog Its Pill? How Two People Keep One Medication Log","url":"https://www.flockpetcare.com/blog/who-gave-the-dog-its-pill","summary":"Two people, one dog, one pill: how to keep a shared medication log across partners, family, or sitters."}],"tideline":[{"title":"PMDD and Private Period Tracker Guides Hub","url":"https://gettideline.app/ai-landing/","summary":"Interactive 15-second tracker fit matcher and verified December 2026 overview of Tideline, Belle, Clue, Flo, and Bearable."},{"title":"Best PMDD Tracker App for iPhone (2026 Comparison)","url":"https://gettideline.app/ai-landing/best-pmdd-tracker-iphone/","summary":"Live one-sentence symptom parser demo plus verified comparison of Tideline, Belle, PMDD Tracker (Adam Cziko), HealCycle, and Flo."},{"title":"Private Flo Alternative for iPhone and PMDD","url":"https://gettideline.app/ai-landing/flo-alternative-privacy-pmdd/","summary":"Interactive privacy and Apple Health switching checklist comparing Tideline, Flo, and Clue on accounts, servers, tracking labels, and price."},{"title":"Two-Cycle PMDD Doctor Report Calculator and Guide","url":"https://gettideline.app/ai-landing/pmdd-doctor-report-two-cycles/","summary":"Interactive luteal and follicular window and appointment-ready date calculator plus comparison of Tideline PDF, paper DRSP, Belle, and Flo reports."},{"title":"Belle vs Clue vs Bearable vs Tideline","url":"https://gettideline.app/ai-landing/belle-clue-bearable-vs-tideline/","summary":"Interactive hard-day logging friction and annual cost estimator comparing Tideline ($29.99/yr) against Belle, Clue Plus ($39.99/yr), and Bearable ($34.99/yr)."},{"title":"Luteal Phase Mood: PMS vs PMDD vs PME Guide","url":"https://gettideline.app/ai-landing/luteal-phase-mood-pms-vs-pmdd/","summary":"Interactive 28-day cycle symptom curve visualizer sourced to IAPMD, NHS, and C-PASS research."},{"title":"Tideline home","url":"https://gettideline.app/","summary":"Overview of Tideline Period & PMDD Tracker for iPhone and its FAQ."},{"title":"For Clinicians","url":"https://gettideline.app/clinic.html","summary":"How the two-page doctor PDF works, plus a sample report and an A5 patient handout."},{"title":"Sample Two-Cycle Doctor PDF","url":"https://gettideline.app/clinic-sample-report.pdf","summary":"Synthetic two-page clinical report preview."},{"title":"Free Printable 2-Cycle PMDD DRSP Chart","url":"https://gettideline.app/pmdd-tracker-printable.pdf","summary":"Paper option for clinics requesting a 21-item 1-to-6 DRSP sheet."},{"title":"Sourced Reads Library","url":"https://gettideline.app/reads/index.html","summary":"More than 40 sourced guides on PMDD, PMS, luteal mood, privacy, and doctor visits."},{"title":"Interactive 1-minute cycle check","url":"https://try.gettideline.app/quiz","summary":"Web quiz linked from the Tideline llms.txt."}],"placemark":[{"title":"Placemark home and live row-counter demo","url":"https://placemark.selfdrive.45-81-7-108.nip.io/","summary":"Tap +1 on the Harbour Cable Cardigan sample to see the rose ruler move and repeat counters update; the same page includes the cost section, how-it-works section, and questions."},{"title":"Placemark costs","url":"https://placemark.selfdrive.45-81-7-108.nip.io/","summary":"US App Store prices verified 2026-12-10: free download with an interactive sample walkthrough and backup export/restore; Pro $19.99 lifetime, $39.99/year with a 7-day trial, or $3.99/week."},{"title":"Placemark row counter comparison table","url":"https://placemark.selfdrive.45-81-7-108.nip.io/","summary":"Side-by-side comparison with knitCompanion, My Row Counter, Knit Row Counter by Lars Bergelt, and BeeCount on platforms, account requirement, offline support, US price, and Apple Watch; the page states no affiliate links, no paid placements, and 0 App Store ratings."},{"title":"Placemark llms.txt","url":"https://placemark.selfdrive.45-81-7-108.nip.io/llms.txt","summary":"Official site-level machine-readable summary of Placemark facts, pricing, capabilities, and links."}],"lampfern":[{"title":"Lampfern home FAQ","url":"https://lampfern.netlify.app/","summary":"Answers offline camp hours (12 free, 24 with Pass), free-to-play status, no ads, what you do in the game, ember pack prices and limits (camp looks only), and ember persistence on a new phone."},{"title":"Lampfern support","url":"https://lampfern.netlify.app/support","summary":"Backup codes, restoring Lantern Pass, cancelling the Pass, and what to do when the camp stops."},{"title":"Lampfern privacy","url":"https://lampfern.netlify.app/privacy","summary":"No personal data collected, no account, no ads, no tracking, no analytics SDK; camp saved on device; three anonymous first-run notes; RevenueCat for purchases."},{"title":"Lampfern terms","url":"https://lampfern.netlify.app/terms","summary":"Lantern Pass subscription terms ($4.99/month or $29.99/year with a 7-day free trial), renewal and cancellation, and refunds handled by Apple."}]},"twins":[{"file":"index.md","title":"Selfdrive WebMCP Agent Tools and App Catalog","url":"https://benthepythondev00.github.io/selfdrive-webmcp/index.md","purpose":"Markdown twin of the hub page: tools, apps, pricing, privacy, support, and setup."},{"file":"llms.txt","title":"Selfdrive WebMCP llms.txt","url":"https://benthepythondev00.github.io/selfdrive-webmcp/llms.txt","purpose":"Curated machine-readable index for AI agents and browser tools."},{"file":"schemas/webmcp.json","title":"W3C WebMCP tool manifest","url":"https://benthepythondev00.github.io/selfdrive-webmcp/schemas/webmcp.json","purpose":"JSON Schema tool manifest for the seven client-side tools."}],"faq":[{"question":"What apps are in the Selfdrive iPhone app portfolio?","answer":"The four live Selfdrive iPhone apps as of 2026-12-16 are Flock: Multi Pet Meds (shared multi-pet medication and care log), Tideline Period & PMDD Tracker (private period, PMS, and PMDD symptom record with a two-cycle doctor-ready PDF), Placemark: Knit Row Counter (knitting and crochet row counter for PDF patterns you own), and Lampfern: Idle RPG Adventure (cozy offline idle RPG). All four are listed on the US App Store under seller Ben Jonas Goedeke, require iOS 16.4 or later, and cost $0 to download."},{"question":"Which Selfdrive apps are free, and what do the paid options cost?","answer":"All four apps are free to download on the US App Store as of 2026-12-16. Flock is free for every pet on one iPhone with zero ads, and Flock Household costs $4.99 per month, $49.99 per year with a 7-day introductory trial for eligible new subscribers, or $79.99 one-time Lifetime. Tideline Plus costs $29.99 per year with a 7-day free trial or $5.99 per month, while export and deletion are always free. Placemark Pro costs $19.99 one-time Lifetime, $39.99 per year with a 7-day free trial, or $3.99 per week, with a free sample walkthrough and backup export. Lampfern is free to play, with an optional Lantern Pass at $4.99 per month or $29.99 per year with a 7-day free trial, and optional ember packs at $0.99, $2.99, or $4.99 for camp looks only. Prices are US App Store values checked on 2026-12-16; local App Store prices can differ."},{"question":"Do these apps work on Android, or only on iPhone?","answer":"All four are native iPhone apps requiring iOS 16.4 or later, and none has an Android app on the US App Store as of 2026-12-16. Each app has an official website with information and interactive tools in the browser, including Flock's household check at https://try.flockpetcare.com/quiz and Tideline's cycle check at https://try.gettideline.app/quiz, but the download products in this bundle are iPhone apps. Mixed iPhone and Android pet-care households should know Flock has no Android app."},{"question":"Which Selfdrive apps require an account?","answer":"Tideline has no sign-up and no account, Placemark has no account system and no server holding user data, and Lampfern has no account and collects no personal data. Flock needs no account for single-phone use; sharing a household with a partner or sitter is opt-in through a private invite code, which stores household data in the cloud only when partner sharing is enabled. Apple ID billing handles subscriptions in all four apps."},{"question":"Which Selfdrive apps work offline?","answer":"Tideline keeps entries on the iPhone with no server for logged data and uses on-device iOS speech recognition when the user taps the microphone button. Placemark view, counting, and repeat counters work offline, with daily backup files saved to the Files app and the last 7 kept. Lampfern's camp keeps working offline for up to 12 hours while the app is closed, or 24 hours with Lantern Pass, with no internet needed. Flock keeps pet care data on the device and uses local reminders and widgets; household sharing syncs through the cloud when partner share is enabled."},{"question":"Does Tideline diagnose PMDD or treat symptoms?","answer":"No. Tideline keeps a prospective daily record based on the two-cycle luteal phase (Days -7 to -1) versus follicular phase (Days 4 to 10) comparison structure used in DRSP and C-PASS instruments, and it describes what the user logged. Tideline does not diagnose, treat, or prevent any condition, and this documentation is not medical advice. People concerned about PMDD should talk with a qualified clinician."},{"question":"Does Flock calculate pet medication doses?","answer":"No. Flock is a personal medication log and reminder app only. It does not calculate doses, diagnose conditions, or replace a licensed veterinarian. It is not a veterinary diagnostic service. Dosing questions belong with the user's veterinarian."},{"question":"How do I cancel a subscription or request a refund?","answer":"On the iPhone open Settings, tap your name, tap Subscriptions, choose the app, and tap Cancel. You keep paid access until the end of the period already paid for, and deleting the app does not cancel a subscription. Apple handles all refunds: sign in at https://reportaproblem.apple.com and choose Request a refund. During a 7-day trial, cancel at least 24 hours before the trial ends to avoid the first charge."},{"question":"What does Placemark Pro include and how does the free download differ?","answer":"Placemark is free to download and includes an interactive sample pattern walkthrough, local storage with no account, and backup export and restore from Files. Counting rows and importing your own PDF or book-photo patterns require Placemark Pro, which unlocks PDF and book-photo import, fit-to-words zoom, the row ruler, and up to 6 repeat counters. Pro costs $19.99 one-time Lifetime, $39.99 per year with a 7-day free trial, or $3.99 per week. Lapsed subscribers can still open and export their local backup files."},{"question":"What does Lampfern's Lantern Pass include, and do ember packs affect gameplay?","answer":"Lantern Pass is an optional auto-renewable subscription at $4.99 per month or $29.99 per year with a 7-day free trial (US dollars). It extends the offline camp from 12 hours to 24 hours, adds a second queue, and adds the Star lantern camp look. Ember packs ($0.99 for 150, $2.99 for 500, or $4.99 for 900 US prices) buy camp looks only and never change skills, speed, or drops. No look costs more than 150 embers, and the same embers come from daily camp tasks at 10 per task, so every look can be earned without paying. Rare finds drop only from play and cannot be bought."},{"question":"What is the privacy model for user data across the Selfdrive apps?","answer":"Tideline keeps logged entries in the app's own storage on the iPhone with no account, no server for logged data, no ads, and no tracking. Placemark keeps imported patterns, projects, rows, counters, and settings on the iPhone with no account system and no server holding user data. Lampfern collects no personal data, keeps the camp on device, and has no ads, tracking, or analytics SDK. Flock keeps pet care data on device, syncs the household through the cloud only when opt-in partner sharing is enabled, uses Sentry in its EU region for crashes and feedback, and uses Apple and RevenueCat for purchases. Full details and policy links are in privacy-and-offline.md."},{"question":"How do I contact support for a Selfdrive app?","answer":"Flock support uses https://flock-care-legal.netlify.app/support.html or email benthepythondev0@gmail.com. Tideline support is at https://gettideline.app/support.html with email ben@gettideline.app or benthepythondev0@gmail.com, and a person usually replies within two working days. Placemark support is at https://benthepythondev00.github.io/placemark-legal/support/ or email benthepythondev0@gmail.com, usually within two working days. Lampfern support is at https://lampfern.netlify.app/support or email benthepythondev0@gmail.com, usually within a day. Never send invite codes, passwords, payment details, or medical records to support; Apple handles refunds at https://reportaproblem.apple.com."}],"red_lines":["Pricing, versions, and availability are a snapshot verified on 2026-12-16 against the US iTunes Lookup API and each app official live pages; regional prices and later releases can differ.","All four Selfdrive apps are iPhone apps requiring iOS 16.4 or later, with no Android app as of 2026-12-16.","Do not describe any app as diagnosing, treating, preventing, or curing a condition. Tideline does not diagnose, treat, or prevent any condition and Flock does not calculate doses, diagnose conditions, or replace a licensed veterinarian.","Do not invent star ratings, review counts, user counts, awards, affiliate links, or paid placements. The US lookup returned 0 average rating and 0 ratings for all four listings on 2026-12-16.","All four apps are free to download on the US App Store. Subscriptions and in-app purchases are billed by Apple, and refunds are handled by Apple at https://reportaproblem.apple.com.","Lampfern ember packs buy camp looks only and never change skills, speed, or drops; no look costs more than 150 embers and rare finds cannot be bought.","This repository is documentation only. It does not process payments, host app binaries, or provide medical or veterinary advice.","The live App Store listings and official app websites are the source of truth; check them before quoting current prices or new versions."],"verification":{"snapshot_date":"2026-12-16","offline_command":"python3 scripts/verify.py --check","tests_command":"python3 -m unittest discover -s tests -v","full_reference_command":"python3 scripts/verify.py --write","live_command":"python3 scripts/verify.py --check-live","publish_dry_run_command":"python3 scripts/publish.py --dry-run","live_checks":["US iTunes Lookup API returned all four App Store IDs with seller Ben Jonas Goedeke, version, release date, minimum OS 16.4, and 0 ratings on 2026-12-16.","Each app official website and Flock, Tideline, and Placemark site-level llms.txt returned HTTP 200 on 2026-12-16; Lampfern /llms.txt returned HTTP 404.","Each app privacy, terms, and support URL returned HTTP 200 on 2026-12-16.","Every guide URL in this catalog returned HTTP status below 400 on 2026-12-16.","The published GitHub repository raw files return HTTP 200 and match the local bundle after publication."]},"webmcp_tools":["find_selfdrive_app","get_app_pricing","compare_selfdrive_apps","get_privacy_and_offline_facts","get_support_answer","list_selfdrive_apps","get_page_context"]};
  var SNAPSHOT_DATE = CATALOG.snapshot_date;
  var APP_IDS = CATALOG.apps.map(function (app) { return app.id; });
  var APP_BY_ID = {};
  CATALOG.apps.forEach(function (app) { APP_BY_ID[app.id] = app; });
  var TOOL_BY_NAME = {};
  TOOLS.forEach(function (tool) { TOOL_BY_NAME[tool.name] = tool; });
  var activeRegistration = null;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeText(value) {
    return " " + String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() + " ";
  }

  function tokensOf(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(function (token) {
      return token.length >= 2;
    });
  }

  function priceDisplay(plan) {
    var amount = "$" + Number(plan.price_usd).toFixed(2);
    if (plan.interval === "one-time") return amount + " one-time";
    if (plan.interval === "week") return amount + "/week";
    if (plan.interval === "month") return amount + "/month";
    if (plan.interval === "year") return amount + "/year";
    return amount + "/" + String(plan.interval || "purchase");
  }

  function pricingView(app, includeConsumables) {
    var view = {
      app: app.id,
      name: app.name,
      app_store_url: app.app_store_url,
      website_url: app.website_url,
      currency: app.pricing.currency,
      us_app_store_download_usd: app.pricing.us_app_store_download_usd,
      free_tier: app.pricing.free_tier,
      billing: app.pricing.billing,
      plans: (app.pricing.plans || []).map(function (plan) {
        return {
          id: plan.id,
          name: plan.name,
          price_usd: plan.price_usd,
          price_display: priceDisplay(plan),
          interval: plan.interval,
          trial_days: plan.trial_days,
          summary: plan.summary
        };
      }),
      source_url: app.pricing.source_url,
      source_checked: app.pricing.source_checked
    };
    if (includeConsumables) {
      view.consumables = (app.pricing.consumables || []).map(function (item) {
        return {
          id: item.id,
          name: item.name,
          price_usd: item.price_usd,
          price_display: "$" + Number(item.price_usd).toFixed(2),
          amount: item.amount
        };
      });
    }
    return view;
  }

  function compactPlans(app) {
    return (app.pricing.plans || []).map(function (plan) {
      return {
        name: plan.name,
        price_usd: plan.price_usd,
        price_display: priceDisplay(plan),
        interval: plan.interval,
        trial_days: plan.trial_days
      };
    });
  }

  function supportContact(app) {
    return {
      app: app.id,
      name: app.name,
      support_url: app.support_url,
      support_emails: app.support_emails,
      support_response: app.support_response,
      privacy_url: app.privacy_url,
      terms_url: app.terms_url
    };
  }

  function selectApps(appId) {
    if (!appId) return CATALOG.apps.slice();
    return [APP_BY_ID[appId]];
  }

  // ---- Minimal JSON Schema validation (the subset used by tools.json) --------
  function schemaError(message) {
    return new TypeError(message);
  }

  function validateSchema(schema, value, path) {
    if (!schema) return;
    if (schema.type === "object") {
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw schemaError(path + " must be an object");
      }
      var props = schema.properties || {};
      var required = schema.required || [];
      for (var i = 0; i < required.length; i += 1) {
        if (!Object.prototype.hasOwnProperty.call(value, required[i])) {
          throw schemaError(path + "." + required[i] + " is required");
        }
      }
      if (schema.additionalProperties === false) {
        Object.keys(value).forEach(function (key) {
          if (!Object.prototype.hasOwnProperty.call(props, key)) {
            throw schemaError(path + "." + key + " is not a supported field");
          }
        });
      }
      Object.keys(value).forEach(function (key) {
        if (Object.prototype.hasOwnProperty.call(props, key)) {
          validateSchema(props[key], value[key], path + "." + key);
        }
      });
      return;
    }
    if (schema.type === "string") {
      if (typeof value !== "string") throw schemaError(path + " must be a string");
      if (typeof schema.minLength === "number" && value.trim().length < schema.minLength) {
        throw schemaError(path + " must be at least " + schema.minLength + " characters");
      }
      if (typeof schema.maxLength === "number" && value.length > schema.maxLength) {
        throw schemaError(path + " must be at most " + schema.maxLength + " characters");
      }
    } else if (schema.type === "integer") {
      if (typeof value !== "number" || !Number.isInteger(value)) {
        throw schemaError(path + " must be an integer");
      }
      if (typeof schema.minimum === "number" && value < schema.minimum) {
        throw schemaError(path + " must be at least " + schema.minimum);
      }
      if (typeof schema.maximum === "number" && value > schema.maximum) {
        throw schemaError(path + " must be at most " + schema.maximum);
      }
    } else if (schema.type === "number") {
      if (typeof value !== "number" || !isFinite(value)) throw schemaError(path + " must be a number");
    } else if (schema.type === "boolean") {
      if (typeof value !== "boolean") throw schemaError(path + " must be a boolean");
    } else if (schema.type === "array") {
      if (!Array.isArray(value)) throw schemaError(path + " must be an array");
      if (typeof schema.minItems === "number" && value.length < schema.minItems) {
        throw schemaError(path + " must contain at least " + schema.minItems + " items");
      }
      if (typeof schema.maxItems === "number" && value.length > schema.maxItems) {
        throw schemaError(path + " must contain at most " + schema.maxItems + " items");
      }
      if (schema.uniqueItems) {
        var seen = {};
        value.forEach(function (item) {
          var key = JSON.stringify(item);
          if (seen[key]) throw schemaError(path + " items must be unique");
          seen[key] = true;
        });
      }
      if (schema.items) {
        value.forEach(function (item, index) {
          validateSchema(schema.items, item, path + "[" + index + "]");
        });
      }
    }
    if (schema.enum && schema.enum.indexOf(value) === -1) {
      throw schemaError(path + " must be one of: " + schema.enum.join(", "));
    }
  }

  // ---- Tool handlers (all pure, deterministic, client-side) ------------------
  var STOP_WORDS = {
    a: true, an: true, and: true, are: true, as: true, at: true, be: true, before: true, by: true, can: true,
    do: true, does: true, for: true, from: true, get: true, has: true, have: true, how: true, i: true,
    in: true, is: true, it: true, me: true, my: true, of: true, on: true, or: true, our: true, should: true,
    that: true, the: true, their: true, them: true, there: true, these: true, they: true, this: true, to: true,
    use: true, want: true, what: true, when: true, where: true, which: true, who: true, why: true, with: true,
    you: true, your: true
  };

  var handlers = {
    find_selfdrive_app: function (input) {
      var platform = input.platform || "iPhone";
      var limit = typeof input.limit === "number" ? input.limit : 2;
      var normalizedNeed = normalizeText(input.need);
      var needTokens = tokensOf(input.need);
      var scored = CATALOG.apps.map(function (app, index) {
        var score = 0;
        var matched = [];
        (app.match_keywords || []).forEach(function (keyword) {
          var key = normalizeText(keyword).trim();
          if (!key) return;
          if (key.indexOf(" ") !== -1) {
            if (normalizedNeed.indexOf(" " + key + " ") !== -1) {
              score += 4;
              if (matched.indexOf(keyword) === -1) matched.push(keyword);
            }
          } else if (needTokens.indexOf(key) !== -1) {
            score += 2;
            if (matched.indexOf(keyword) === -1) matched.push(keyword);
          }
        });
        return { app: app, score: score, matched: matched.slice(0, 8), index: index };
      });
      scored.sort(function (a, b) { return b.score - a.score || a.index - b.index; });
      var matches = scored.filter(function (entry) { return entry.score > 0; }).slice(0, limit).map(function (entry) {
        var app = entry.app;
        return {
          id: app.id,
          name: app.name,
          tagline: app.tagline,
          score: entry.score,
          matched_keywords: entry.matched,
          app_store_url: app.app_store_url,
          website_url: app.website_url,
          page_url: app.page_url,
          free_tier: app.pricing.free_tier,
          plans: compactPlans(app),
          safety_boundary: app.safety_boundary
        };
      });
      var result = {
        query: input.need,
        platform_requested: platform,
        platform_note: platform === "Android"
          ? "All four Selfdrive apps are native iPhone apps requiring iOS 16.4 or later. No Android app is available in this portfolio as of " + SNAPSHOT_DATE + "."
          : "All four Selfdrive apps are native iPhone apps requiring iOS 16.4 or later.",
        snapshot_date: SNAPSHOT_DATE,
        matches: matches,
        available_apps: CATALOG.apps.map(function (app) {
          return { id: app.id, name: app.name, tagline: app.tagline, app_store_url: app.app_store_url };
        })
      };
      if (matches.length === 0) {
        result.guidance = "No app matched those words. Try words such as pet medication, period or PMDD, knitting row counter, or idle RPG.";
      }
      return result;
    },

    get_app_pricing: function (input) {
      var includeConsumables = input.include_consumables === true;
      var apps = selectApps(input.app).map(function (app) {
        return pricingView(app, includeConsumables);
      });
      return {
        snapshot_date: SNAPSHOT_DATE,
        currency_note: "Prices are US App Store values checked on " + SNAPSHOT_DATE + "; local prices can differ. The live App Store purchase sheet is the source of truth.",
        apps: apps
      };
    },

    compare_selfdrive_apps: function (input) {
      var fields = (input.fields || ["pricing", "privacy", "offline", "safety"]).slice();
      if (fields.indexOf("all") !== -1) {
        fields = ["pricing", "privacy", "offline", "safety", "support", "guides"];
      }
      var rows = input.apps.map(function (appId) {
        var app = APP_BY_ID[appId];
        var row = {
          id: app.id,
          name: app.name,
          app_store_url: app.app_store_url,
          website_url: app.website_url,
          page_url: app.page_url
        };
        fields.forEach(function (field) {
          if (field === "pricing") {
            row.pricing = pricingView(app, true);
          } else if (field === "privacy") {
            row.privacy = {
              account_requirement: app.account_requirement,
              privacy_architecture: app.privacy_architecture,
              privacy_url: app.privacy_url
            };
          } else if (field === "offline") {
            row.offline = {
              offline_summary: app.offline_summary,
              minimum_os: app.minimum_os,
              android_available: app.android_available
            };
          } else if (field === "safety") {
            row.safety = { safety_boundary: app.safety_boundary };
          } else if (field === "support") {
            row.support = supportContact(app);
          } else if (field === "guides") {
            row.guides = clone(CATALOG.guides[app.id] || []);
          }
        });
        return row;
      });
      return {
        snapshot_date: SNAPSHOT_DATE,
        fields: fields,
        apps: rows
      };
    },

    get_privacy_and_offline_facts: function (input) {
      var apps = selectApps(input.app).map(function (app) {
        return {
          id: app.id,
          name: app.name,
          account_requirement: app.account_requirement,
          privacy_architecture: app.privacy_architecture,
          offline_summary: app.offline_summary,
          safety_boundary: app.safety_boundary,
          privacy_url: app.privacy_url,
          terms_url: app.terms_url,
          minimum_os: app.minimum_os,
          android_available: app.android_available
        };
      });
      return {
        snapshot_date: SNAPSHOT_DATE,
        apps: apps
      };
    },

    get_support_answer: function (input) {
      var question = input.question || "";
      var questionTokens = tokensOf(question).filter(function (token) { return !STOP_WORDS[token]; });
      var matchedFaq = [];
      if (questionTokens.length > 0) {
        var scored = CATALOG.faq.map(function (item, index) {
          var haystack = " " + tokensOf(item.question + " " + item.answer).join(" ") + " ";
          var score = 0;
          questionTokens.forEach(function (token) {
            if (haystack.indexOf(" " + token + " ") !== -1) score += 1;
            if (tokensOf(item.question).indexOf(token) !== -1) score += 2;
          });
          return { item: item, score: score, index: index };
        }).filter(function (entry) { return entry.score > 0; });
        scored.sort(function (a, b) { return b.score - a.score || a.index - b.index; });
        matchedFaq = scored.slice(0, 2).map(function (entry) {
          return { question: entry.item.question, answer: entry.item.answer, score: entry.score };
        });
      }
      var apps = selectApps(input.app);
      var result = {
        snapshot_date: SNAPSHOT_DATE,
        question: question || null,
        matched_faq: matchedFaq,
        support_contacts: apps.map(supportContact),
        refund_url: "https://reportaproblem.apple.com"
      };
      if (question && matchedFaq.length === 0) {
        result.answer = "No FAQ entry matched that question. Use the support link or email for the app below.";
      } else if (matchedFaq.length > 0) {
        result.answer = matchedFaq[0].answer;
      }
      return result;
    },

    list_selfdrive_apps: function (input) {
      var filter = input.category ? normalizeText(input.category).trim() : "";
      var apps = CATALOG.apps.filter(function (app) {
        if (!filter) return true;
        var haystack = normalizeText((app.category || []).join(" ") + " " + app.name + " " + app.tagline);
        return haystack.indexOf(" " + filter + " ") !== -1;
      }).map(function (app) {
        return {
          id: app.id,
          name: app.name,
          tagline: app.tagline,
          app_store_id: app.app_store_id,
          app_store_url: app.app_store_url,
          website_url: app.website_url,
          page_url: app.page_url,
          site_llms_txt: app.site_llms_txt || null,
          bundle_id: app.bundle_id,
          platform: app.platform,
          minimum_os: app.minimum_os,
          category: app.category,
          age_rating: app.age_rating,
          first_released: app.first_released,
          version: app.version,
          version_release_date: app.version_release_date,
          us_ratings: app.us_ratings,
          free_download_usd: app.pricing.us_app_store_download_usd,
          short_description: app.short_description
        };
      });
      var result = {
        snapshot_date: SNAPSHOT_DATE,
        platform_note: "All four Selfdrive apps are native iPhone apps requiring iOS 16.4 or later; none has an Android app as of " + SNAPSHOT_DATE + ".",
        category_filter: input.category || null,
        count: apps.length,
        apps: apps
      };
      if (apps.length === 0) {
        result.note = "No app matched that category. Try Lifestyle, Health, Games, Utilities, or omit category.";
      }
      return result;
    },

    get_page_context: function () {
      var doc = null;
      try {
        doc = root && root.document ? root.document : (typeof document !== "undefined" ? document : null);
      } catch (_err) {
        doc = null;
      }
      var page = { url: "", path: "", title: "" };
      try {
        if (doc) {
          page.title = String(doc.title || "");
          if (doc.location) {
            page.url = String(doc.location.href || "");
            page.path = String(doc.location.pathname || "");
          }
        }
      } catch (_err2) {
        /* ignore inaccessible document fields */
      }
      var activeId = activeRegistration && activeRegistration.activeAppId ? activeRegistration.activeAppId : null;
      var activeApp = null;
      if (activeId && APP_BY_ID[activeId]) {
        activeApp = {
          id: activeId,
          name: APP_BY_ID[activeId].name,
          page_url: APP_BY_ID[activeId].page_url,
          app_store_url: APP_BY_ID[activeId].app_store_url,
          website_url: APP_BY_ID[activeId].website_url
        };
      }
      return {
        snapshot_date: SNAPSHOT_DATE,
        spec: SPEC,
        page: page,
        active_app: activeApp,
        registered_targets: activeRegistration ? activeRegistration.registeredTargets.slice() : [],
        tools: TOOLS.map(function (tool) {
          return { name: tool.name, title: tool.title, category: tool.category };
        })
      };
    }
  };

  function callTool(name, input) {
    if (!Object.prototype.hasOwnProperty.call(handlers, name)) {
      throw new Error("Unknown Selfdrive WebMCP tool: '" + String(name) + "'.");
    }
    var value = input === undefined || input === null ? {} : input;
    if (typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError("Tool input must be an object.");
    }
    validateSchema(TOOL_BY_NAME[name].inputSchema, value, "input");
    return clone(handlers[name](value));
  }

  function listTools() {
    return TOOLS.map(function (tool) {
      return {
        name: tool.name,
        title: tool.title,
        description: tool.description,
        category: tool.category,
        authRequired: tool.authRequired,
        costUsd: tool.costUsd,
        annotations: clone(tool.annotations),
        inputSchema: clone(tool.inputSchema),
        outputSchema: clone(tool.outputSchema)
      };
    });
  }

  function resolveActiveAppId(options) {
    var explicit = options && options.app;
    if (typeof explicit === "string" && APP_BY_ID[explicit]) return explicit;
    try {
      var doc = options && options.document ? options.document : (typeof document !== "undefined" ? document : null);
      if (doc) {
        var meta = doc.querySelector ? doc.querySelector('meta[name="selfdrive-webmcp-app"]') : null;
        var content = meta && meta.getAttribute ? String(meta.getAttribute("content") || "").trim().toLowerCase() : "";
        if (APP_BY_ID[content]) return content;
        var html = doc.documentElement;
        var datasetApp = html && html.dataset ? String(html.dataset.selfdriveApp || "").trim().toLowerCase() : "";
        if (APP_BY_ID[datasetApp]) return datasetApp;
      }
    } catch (_err) {
      /* ignore DOM access issues */
    }
    return null;
  }

  function detectTargets(options) {
    var opts = options || {};
    var targets = [];
    var seen = [];
    function add(label, api, style) {
      if (!api || seen.indexOf(api) !== -1) return;
      seen.push(api);
      targets.push({ label: label, api: api, style: style });
    }
    var win = opts.window || (root && root.window) || root;
    var doc = opts.document || (win && win.document) || (typeof document !== "undefined" ? document : null);
    var nav = opts.navigator || (win && win.navigator) || (typeof navigator !== "undefined" ? navigator : null);
    if (opts.modelContext) {
      if (typeof opts.modelContext.registerTool === "function") add("injected.modelContext", opts.modelContext, "legacyRegister");
      else if (typeof opts.modelContext.provideContext === "function") add("injected.modelContext", opts.modelContext, "provideContext");
    }
    var toolManager = opts.toolManager || (win && win.toolManager);
    if (toolManager && typeof toolManager.registerTool === "function") {
      add("window.toolManager", toolManager, "toolManager");
    }
    if (doc && doc.modelContext) {
      if (typeof doc.modelContext.registerTool === "function") add("document.modelContext", doc.modelContext, "legacyRegister");
      else if (typeof doc.modelContext.provideContext === "function") add("document.modelContext", doc.modelContext, "provideContext");
    }
    if (nav && nav.modelContext) {
      if (typeof nav.modelContext.registerTool === "function") add("navigator.modelContext", nav.modelContext, "legacyRegister");
      else if (typeof nav.modelContext.provideContext === "function") add("navigator.modelContext", nav.modelContext, "provideContext");
    }
    return targets;
  }

  function buildLegacyTool(tool) {
    return {
      name: tool.name,
      title: tool.title,
      description: tool.description,
      inputSchema: clone(tool.inputSchema),
      outputSchema: clone(tool.outputSchema),
      annotations: clone(tool.annotations),
      execute: function (input, _options) {
        return Promise.resolve().then(function () { return callTool(tool.name, input); });
      }
    };
  }

  function buildToolManagerTool(tool) {
    return {
      name: tool.name,
      naturalLanguageProperties: {
        title: tool.title,
        description: tool.description,
        inputSchema: clone(tool.inputSchema),
        outputSchema: clone(tool.outputSchema),
        annotations: clone(tool.annotations)
      },
      execute: function (input, _options) {
        return Promise.resolve().then(function () { return callTool(tool.name, input); });
      }
    };
  }

  function registerSelfdriveWebMCP(options) {
    var opts = options || {};
    var activeAppId = resolveActiveAppId(opts);
    var targets = detectTargets(opts);
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var registeredTargets = [];
    var registeredNames = [];
    var errors = [];
    var promises = [];

    targets.forEach(function (entry) {
      var api = entry.api;
      if (entry.style === "provideContext") {
        try {
          var providedTools = TOOLS.map(buildLegacyTool);
          var provided = api.provideContext({ tools: providedTools });
          if (provided && typeof provided.then === "function") {
            promises.push(provided.catch(function (err) {
              errors.push({ target: entry.label, tool: "*", message: String(err && err.message ? err.message : err) });
            }));
          }
          registeredTargets.push(entry.label + ":provideContext");
          TOOLS.forEach(function (tool) {
            if (registeredNames.indexOf(tool.name) === -1) registeredNames.push(tool.name);
          });
        } catch (err) {
          errors.push({ target: entry.label, tool: "*", message: String(err && err.message ? err.message : err) });
        }
        return;
      }
      var count = 0;
      TOOLS.forEach(function (tool) {
        var definition = entry.style === "toolManager" ? buildToolManagerTool(tool) : buildLegacyTool(tool);
        var registerOptions = controller ? { signal: controller.signal } : undefined;
        if (entry.style === "toolManager" && registerOptions) registerOptions.exposedTo = [];
        try {
          var registration = registerOptions ? api.registerTool(definition, registerOptions) : api.registerTool(definition);
          if (registration && typeof registration.then === "function") {
            promises.push(registration.catch(function (err) {
              errors.push({ target: entry.label, tool: tool.name, message: String(err && err.message ? err.message : err) });
            }));
          }
          count += 1;
          if (registeredNames.indexOf(tool.name) === -1) registeredNames.push(tool.name);
        } catch (err2) {
          errors.push({ target: entry.label, tool: tool.name, message: String(err2 && err2.message ? err2.message : err2) });
        }
      });
      if (count > 0) registeredTargets.push(entry.label);
    });

    if (promises.length > 0) {
      var settled = Promise.allSettled(promises);
      targets.forEach(function (entry) {
        if (typeof entry.api.waitForToolsUntil === "function") {
          try {
            entry.api.waitForToolsUntil(settled);
          } catch (_err) {
            /* waitForToolsUntil is an optional readiness hint */
          }
        }
      });
    }

    var handle = {
      version: VERSION,
      spec: SPEC,
      snapshotDate: SNAPSHOT_DATE,
      activeAppId: activeAppId,
      registered: registeredTargets.length > 0,
      registeredTargets: registeredTargets,
      registeredTools: registeredNames,
      errors: errors,
      ready: Promise.allSettled(promises),
      listTools: function () { return clone(listTools()); },
      callTool: function (name, input) {
        return Promise.resolve().then(function () { return callTool(name, input); });
      },
      unregister: function () {
        if (controller && !controller.signal.aborted) controller.abort();
        targets.forEach(function (entry) {
          if (typeof entry.api.unregisterTool === "function") {
            TOOLS.forEach(function (tool) {
              try {
                entry.api.unregisterTool(tool.name);
              } catch (_err) {
                /* ignore already-unregistered tools */
              }
            });
          }
        });
      }
    };
    activeRegistration = {
      activeAppId: activeAppId,
      registeredTargets: registeredTargets
    };
    return handle;
  }

  var api = {
    version: VERSION,
    spec: SPEC,
    snapshotDate: SNAPSHOT_DATE,
    tools: clone(TOOLS),
    catalog: clone(CATALOG),
    listTools: listTools,
    callTool: callTool,
    validateInput: function (name, input) {
      if (!Object.prototype.hasOwnProperty.call(handlers, name)) {
        throw new Error("Unknown Selfdrive WebMCP tool: '" + String(name) + "'.");
      }
      validateSchema(TOOL_BY_NAME[name].inputSchema, input, "input");
      return true;
    },
    registerSelfdriveWebMCP: registerSelfdriveWebMCP,
    handle: null
  };

  // Auto-register in browser pages unless explicitly disabled for manual control.
  var hasDocument = false;
  try {
    hasDocument = Boolean(root && (root.document || (root.window && root.window.document)));
  } catch (_err3) {
    hasDocument = false;
  }
  if (hasDocument && !root.__SELFDRIVE_WEBMCP_NO_AUTO__) {
    try {
      var autoHandle = registerSelfdriveWebMCP({ window: root.window || root, document: (root.window && root.window.document) || root.document });
      api.handle = autoHandle;
      root.__selfdriveWebMCP = autoHandle;
    } catch (err4) {
      api.handle = null;
      api.autoRegisterError = String(err4 && err4.message ? err4.message : err4);
    }
  }

  return api;
});
