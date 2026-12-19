#!/usr/bin/env python3
"""Generate the Selfdrive WebMCP runtime, manifest, app pages, and sitemap.

Usage:
    python3 scripts/build.py           write generated files
    python3 scripts/build.py --check   verify generated files are up to date
"""
from __future__ import annotations

import argparse
import html
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
REPO_ROOT = ROOT.parent
BASE_URL = "https://benthepythondev00.github.io/selfdrive-webmcp"
PAGES = ["index.html", "flock.html", "tideline.html", "placemark.html", "lampfern.html"]
GTM_ID = "GTM-PQG7BMFT"

APP_INTROS = {
    "flock": (
        "Flock is a shared pet medication and care log for households with more than one pet. "
        "One iPhone keeps every pet, every medication schedule, care due dates, local reminders, and "
        "Home and Lock Screen widgets free, with zero ads. Flock Household adds live sharing for up to "
        "5 iPhone caregivers through a private invite code and a Vet Summary PDF export."
    ),
    "tideline": (
        "Tideline is a private period, PMS, and PMDD symptom tracker for iPhone. Write one sentence a "
        "day and keep entries in app storage with no account and no server for logged data. After two "
        "cycles, Tideline Plus builds a doctor-ready two-cycle PDF around the luteal phase (Days -7 to -1) "
        "and follicular phase (Days 4 to 10) comparison structure used in DRSP and C-PASS instruments."
    ),
    "placemark": (
        "Placemark is a knitting and crochet row counter for the PDF patterns you already own. Import a "
        "pattern, zoom to fit the words, and move the row ruler as you work, with up to 6 repeat counters "
        "offline. Imported PDFs are copied into Placemark's folder on the iPhone and never uploaded. A free "
        "sample walkthrough lets you try the counter before buying Pro."
    ),
    "lampfern": (
        "Lampfern is a cozy idle RPG for iPhone. Six linked skills, a 27-item collection log, and a floating "
        "camp island keep working while the app is closed for up to 12 hours, or 24 hours with Lantern Pass, "
        "with no ads and no energy system. Optional ember packs buy camp looks only and never change skills, "
        "speed, or drops."
    ),
}

APP_SHORT_NAMES = {
    "flock": "Flock",
    "tideline": "Tideline",
    "placemark": "Placemark",
    "lampfern": "Lampfern",
}

APP_FAQS = {
    "flock": [1, 2, 4, 5, 7, 8, 12],
    "tideline": [2, 3, 4, 5, 6, 8, 11, 12],
    "placemark": [2, 4, 5, 8, 9, 11, 12],
    "lampfern": [2, 4, 5, 8, 10, 11, 12],
}


def load_json(path: pathlib.Path):
    return json.loads(path.read_text(encoding="utf-8"))


def json_for_script(value) -> str:
    return json.dumps(value, ensure_ascii=False, indent=2).replace("</", "<\\/")


def compact_json_for_js(value) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def esc(value) -> str:
    return html.escape(str(value), quote=True)


def check_source_catalog(catalog: dict) -> list[str]:
    source_path = REPO_ROOT / "selfdrive-llms" / "catalog.json"
    if not source_path.is_file():
        return []
    source = load_json(source_path)
    errors: list[str] = []
    if source.get("snapshot_date") != catalog.get("snapshot_date"):
        errors.append("snapshot_date differs from selfdrive-llms/catalog.json")
    if source.get("faq") != catalog.get("faq"):
        errors.append("FAQ differs from selfdrive-llms/catalog.json")
    if source.get("guides") != catalog.get("guides"):
        errors.append("guides differ from selfdrive-llms/catalog.json")
    source_apps = {app["id"]: app for app in source.get("apps", [])}
    for app in catalog.get("apps", []):
        ref = source_apps.get(app["id"])
        if not ref:
            errors.append(f"app {app['id']} missing from selfdrive-llms/catalog.json")
            continue
        for key in (
            "name", "app_store_id", "app_store_url", "website_url", "bundle_id", "seller",
            "platform", "minimum_os", "category", "age_rating", "first_released", "version",
            "version_release_date", "us_ratings", "short_description", "pricing",
            "privacy_url", "terms_url", "support_url", "support_emails",
            "privacy_architecture", "offline_summary", "safety_boundary", "guides_page",
        ):
            if app.get(key) != ref.get(key):
                errors.append(f"app {app['id']} field {key} differs from selfdrive-llms/catalog.json")
    return errors


def render_gtm() -> str:
    return (
        "  <!-- Google Tag Manager -->\n"
        "  <script>\n"
        "    (function (w, d, s, l, i) {\n"
        "      w[l] = w[l] || [];\n"
        '      w[l].push({ "gtm.start": new Date().getTime(), event: "gtm.js" });\n'
        "      var f = d.getElementsByTagName(s)[0],\n"
        '        j = d.createElement(s), dl = l !== "dataLayer" ? "&l=" + l : "";\n'
        "      j.async = true;\n"
        '      j.src = "https://www.googletagmanager.com/gtm.js?id=" + i + dl;\n'
        "      f.parentNode.insertBefore(j, f);\n"
        "    })(window, document, \"script\", \"dataLayer\", \"" + GTM_ID + "\");\n"
        "  </script>\n"
        "  <!-- End Google Tag Manager -->\n"
    )


def render_gtm_noscript() -> str:
    return (
        "  <!-- Google Tag Manager (noscript) -->\n"
        "  <noscript>\n"
        f'    <iframe src="https://www.googletagmanager.com/ns.html?id={GTM_ID}" height="0" width="0" '
        'style="display:none;visibility:hidden" title="Google Tag Manager"></iframe>\n'
        "  </noscript>\n"
        "  <!-- End Google Tag Manager (noscript) -->\n"
    )


def render_wordmark() -> str:
    return (
        '<a class="wordmark" href="index.html" aria-label="Selfdrive home">'
        '<svg class="wordmark-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">'
        '<rect width="32" height="32" rx="8" fill="#F4EDE6"/>'
        '<rect x="7" y="7" width="8" height="8" rx="2.4" fill="#2A5A45"/>'
        '<rect x="17" y="7" width="8" height="8" rx="2.4" fill="#C8405D"/>'
        '<rect x="7" y="17" width="8" height="8" rx="2.4" fill="#E9A23B"/>'
        '<rect x="17" y="17" width="8" height="8" rx="2.4" fill="#3E9AC4"/>'
        "</svg>Selfdrive</a>"
    )


def render_header() -> str:
    return (
        '<header class="site-header"><div class="wrap header-inner">'
        + render_wordmark()
        + '<nav class="site-nav" aria-label="Primary">'
        '<a href="index.html#apps">Apps</a>'
        '<a href="index.html#pricing">Pricing</a>'
        '<a href="index.html#tools">Agent tools</a>'
        '<a href="index.html#privacy">Privacy</a>'
        '<a class="button button-small" href="index.html#setup">Get the tools</a>'
        "</nav></div></header>"
    )


def render_footer() -> str:
    return (
        '<footer class="site-footer"><div class="wrap">'
        '<div class="footer-grid">'
        '<div class="footer-brand">'
        + render_wordmark()
        + "<p>Four calm iPhone apps by independent developer Ben Jonas Goedeke, with client-side WebMCP tools that let browser agents read verified facts as JSON.</p>"
        "</div>"
        '<div class="footer-col"><h2>Apps</h2><ul>'
        '<li><a href="flock.html">Flock: Multi Pet Meds</a></li>'
        '<li><a href="tideline.html">Tideline Period &amp; PMDD Tracker</a></li>'
        '<li><a href="placemark.html">Placemark: Knit Row Counter</a></li>'
        '<li><a href="lampfern.html">Lampfern: Idle RPG Adventure</a></li>'
        "</ul></div>"
        '<div class="footer-col"><h2>Agent files</h2><ul>'
        '<li><a href="schemas/webmcp.json">schemas/webmcp.json</a></li>'
        '<li><a href="webmcp.js">webmcp.js</a></li>'
        '<li><a href="llms.txt">llms.txt</a></li>'
        '<li><a href="index.md">index.md</a></li>'
        '<li><a href="catalog.json">catalog.json</a></li>'
        '<li><a href="schema.jsonld">schema.jsonld</a></li>'
        "</ul></div>"
        '<div class="footer-col"><h2>Support</h2><ul>'
        '<li><a href="https://benthepythondev00.github.io/selfdrive-webmcp/" rel="noopener">GitHub repository</a></li>'
        '<li><a href="https://reportaproblem.apple.com/" rel="noopener">Apple refunds</a></li>'
        '<li><a href="flock.html#support">Flock support</a></li>'
        '<li><a href="tideline.html#support">Tideline support</a></li>'
        '<li><a href="placemark.html#support">Placemark support</a></li>'
        '<li><a href="lampfern.html#support">Lampfern support</a></li>'
        "</ul></div>"
        "</div>"
        '<div class="footer-legal">'
        '<span>Facts checked 16 December 2026 from the US App Store and official app pages. The live App Store listings are the source of truth.</span>'
        '<span>Built and maintained by benthepythondev. MIT licensed documentation and scripts.</span>'
        "</div></div></footer>"
    )


def render_head(*, title: str, description: str, canonical: str, markdown_href: str,
                apple_app_id: str, jsonld: dict) -> str:
    return (
        "<!DOCTYPE html>\n"
        '<html lang="en">\n'
        "<head>\n"
        '  <meta charset="utf-8" />\n'
        '  <meta name="viewport" content="width=device-width, initial-scale=1" />\n'
        f"  <title>{esc(title)}</title>\n"
        f'  <meta name="description" content="{esc(description)}" />\n'
        f'  <link rel="canonical" href="{esc(canonical)}" />\n'
        f'  <link rel="alternate" type="text/markdown" href="{esc(markdown_href)}" />\n'
        '  <meta name="robots" content="index,follow" />\n'
        f'  <meta name="apple-itunes-app" content="app-id={esc(apple_app_id)}" />\n'
        '  <meta name="theme-color" content="#F4EDE6" />\n'
        '  <meta property="og:type" content="website" />\n'
        f'  <meta property="og:title" content="{esc(title)}" />\n'
        f'  <meta property="og:description" content="{esc(description)}" />\n'
        f'  <meta property="og:url" content="{esc(canonical)}" />\n'
        '  <meta name="twitter:card" content="summary" />\n'
        '  <link rel="icon" href="favicon.ico" sizes="any" />\n'
        '  <link rel="icon" href="assets/favicon-64.png" type="image/png" />\n'
        '  <link rel="apple-touch-icon" href="assets/apple-touch-icon.png" />\n'
        '  <link rel="webmcp" type="application/json" href="schemas/webmcp.json" />\n'
        '  <link rel="preconnect" href="https://fonts.googleapis.com" />\n'
        '  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />\n'
        '  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800&display=swap" rel="stylesheet" />\n'
        '  <link rel="stylesheet" href="styles.css" />\n'
        + render_gtm()
        + '  <script type="application/ld+json">\n'
        + json_for_script(jsonld)
        + "\n  </script>\n"
        '  <script defer src="attribution.js"></script>\n'
        '  <script defer src="webmcp.js"></script>\n'
        '  <script defer src="app.js"></script>\n'
        "</head>\n"
    )


def render_runner(default_tool: str, app_id: str | None = None) -> str:
    app_attr = f' data-app="{esc(app_id)}"' if app_id else ""
    return (
        '<section class="runner" id="runner" data-ui data-default-tool="' + esc(default_tool) + '"' + app_attr + ' '
        'aria-label="WebMCP tool runner">'
        '<div class="runner-head">'
        '<h2 class="runner-title">Try a tool</h2>'
        '<span class="runner-state"><span class="state-dot" aria-hidden="true"></span><span id="runner-state">Loading tools</span></span>'
        "</div>"
        '<div class="field">'
        '<label for="runner-tool">Tool</label>'
        '<select id="runner-tool" name="runner-tool"></select>'
        "</div>"
        '<details class="runner-schema">'
        "<summary>Input schema</summary>"
        '<pre id="runner-schema"></pre>'
        "</details>"
        '<div class="field">'
        '<label for="runner-input">Input JSON</label>'
        '<textarea id="runner-input" name="runner-input" spellcheck="false" autocomplete="off"></textarea>'
        "</div>"
        '<div class="runner-controls">'
        '<button class="button" id="runner-run" type="button">Run tool</button>'
        '<button class="runner-reset" id="runner-reset" type="button">Reset example</button>'
        "</div>"
        '<p class="runner-status" id="runner-status" role="status" aria-live="polite"></p>'
        '<span class="runner-output-label" id="runner-output-label">Result</span>'
        '<pre class="runner-output" id="runner-output" aria-labelledby="runner-output-label"></pre>'
        "<noscript><p>JavaScript is off. Read the same facts in <a href=\"index.md\">index.md</a> or call the tools from the <a href=\"schemas/webmcp.json\">manifest</a>.</p></noscript>"
        "</section>"
    )


def render_app_jsonld(app: dict) -> dict:
    return {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "MobileApplication",
                "@id": f"{app['page_url']}#app",
                "name": app["name"],
                "url": app["page_url"],
                "sameAs": [app["app_store_url"], app["website_url"]],
                "operatingSystem": f"iOS {app['minimum_os']} or later",
                "applicationCategory": app["category"][0] if app.get("category") else "UtilitiesApplication",
                "applicationSubCategory": ", ".join(app.get("category", [])),
                "softwareVersion": app["version"],
                "datePublished": app["first_released"],
                "dateModified": app["version_release_date"],
                "contentRating": app["age_rating"],
                "author": {"@type": "Person", "name": app["seller"]},
                "offers": {
                    "@type": "Offer",
                    "price": "0",
                    "priceCurrency": "USD",
                    "url": app["app_store_url"],
                    "availability": "https://schema.org/InStock",
                },
                "description": app["short_description"],
                "downloadUrl": app["app_store_url"],
                "installUrl": app["app_store_url"],
            },
            {
                "@type": "WebPage",
                "@id": app["page_url"],
                "url": app["page_url"],
                "name": f"{app['name']} and WebMCP agent tools",
                "inLanguage": "en",
                "isPartOf": {"@id": f"{BASE_URL}/#website"},
                "dateModified": "2026-12-19",
            },
        ],
    }


def render_runner_section(app: dict) -> str:
    short = APP_SHORT_NAMES[app["id"]]
    return (
        '<section class="section section-tint" id="agent-tools">'
        '<div class="wrap">'
        '<div class="section-head">'
        f"<h2>Agent tools for {esc(short)}</h2>"
        "<p class=\"section-lead\">This page loads the same seven client-side WebMCP tools as the Selfdrive hub, with "
        f"{esc(app['name'])} selected by default in the runner. Browser agents can call the tools directly from the "
        "page; people can inspect the returned JSON here.</p>"
        "</div>"
        + render_runner("get_app_pricing", app["id"])
        + "</div></section>"
    )


def render_pricing_rows(app: dict) -> str:
    plans = app["pricing"]["plans"]
    rows = []
    for plan in plans:
        trial = f"{plan['trial_days']}-day free trial" if plan.get("trial_days") else "No trial"
        interval = plan["interval"]
        rows.append(
            "<tr>"
            f'<td data-label="Plan">{esc(plan["name"])}</td>'
            f'<td data-label="US price">${plan["price_usd"]:.2f}</td>'
            f'<td data-label="Interval">{esc(interval)}</td>'
            f'<td data-label="Trial">{esc(trial)}</td>'
            f'<td data-label="What it adds">{esc(plan["summary"])}</td>'
            "</tr>"
        )
    consumables = app["pricing"].get("consumables") or []
    consumable_note = ""
    if consumables:
        items = ", ".join(f"{c['name']} (${c['price_usd']:.2f})" for c in consumables)
        consumable_note = f"<p class=\"note\">Optional consumables: {esc(items)}. {esc(app['safety_boundary'])}</p>"
    return (
        '<div class="table-scroll"><table class="plans-table">'
        "<thead><tr><th>Plan</th><th>US price</th><th>Interval</th><th>Trial</th><th>What it adds</th></tr></thead>"
        "<tbody>" + "".join(rows) + "</tbody></table></div>"
        f'<p class="note">US App Store prices checked {esc(app["pricing"]["source_checked"])} from '
        f'<a href="{esc(app["pricing"]["source_url"])}" rel="noopener">{esc(app["pricing"]["source_url"])}</a>. '
        "Local App Store prices can differ. Billing is handled by Apple In-App Purchase; refunds are handled by Apple at "
        '<a href="https://reportaproblem.apple.com/" rel="noopener">reportaproblem.apple.com</a>.</p>'
        + consumable_note
    )


def render_app_page(app: dict, catalog: dict) -> str:
    faq = catalog["faq"]
    guides = catalog["guides"].get(app["id"], [])
    faq_items = "".join(
        f'<article class="faq-item"><h3>{esc(faq[i - 1]["question"])}</h3><p>{esc(faq[i - 1]["answer"])}</p></article>'
        for i in APP_FAQS[app["id"]]
    )
    guide_items = "".join(
        f'<li><a href="{esc(g["url"])}" rel="noopener">{esc(g["title"])}</a><span>{esc(g["summary"])}</span></li>'
        for g in guides
    )
    title = f"{app['name']} - WebMCP agent tools and pricing | Selfdrive"
    description = (
        f"{app['short_description']} US App Store prices checked {app['pricing']['source_checked']}, privacy and "
        f"offline facts, support links, and {len(catalog.get('webmcp_tools', [])) or 7} client-side WebMCP tools."
    )
    if len(description) > 300:
        description = description[:297].rstrip() + "..."
    canonical = app["page_url"]
    jsonld = render_app_jsonld(app)
    body = [
        render_head(
            title=title,
            description=description,
            canonical=canonical,
            markdown_href=f"{app['id']}.md",
            apple_app_id=app["app_store_id"],
            jsonld=jsonld,
        ),
        "<body>\n",
        render_gtm_noscript(),
        '  <a class="skip-link" href="#main">Skip to content</a>\n',
        render_header(),
        "\n  <main id=\"main\">\n",
        '    <section class="app-hero"><div class="wrap app-hero-grid">'
        '<div>'
        '<a class="back-link" href="index.html#apps">All Selfdrive apps</a>'
        f"<h1>{esc(app['name'])}</h1>"
        f'<p class="app-hero-lead">{esc(APP_INTROS[app["id"]])}</p>'
        '<div class="hero-actions">'
        f'<a class="button" href="{esc(app["app_store_url"])}" data-attribution rel="noopener">View on the App Store</a>'
        f'<a class="text-link" href="{esc(app["website_url"])}" data-attribution rel="noopener">Official site</a>'
        "</div>"
        '<p class="hero-meta"><span>Free download</span><span>iPhone · iOS 16.4 or later</span>'
        f'<span>Version {esc(app["version"])} · {esc(app["version_release_date"])}</span></p>'
        "</div>"
        f'<aside class="fact-panel" style="--field: {esc(app["field_color"])}; --field-ink: {esc(app["field_ink"])};">'
        '<div class="fact-panel-top">'
        f'<img class="app-icon" src="{esc(app["icon"])}" alt="{esc(app["icon_alt"])}" width="84" height="84" />'
        f'<div><h2>{esc(app["tagline"])}</h2></div>'
        "</div>"
        '<dl class="fact-dl">'
        f'<div><dt>Price</dt><dd>Free download; Apple In-App Purchase for paid plans</dd></div>'
        f'<div><dt>Free tier</dt><dd>{esc(app["pricing"]["free_tier"])}</dd></div>'
        f'<div><dt>Seller</dt><dd>{esc(app["seller"])}</dd></div>'
        f'<div><dt>Age rating</dt><dd>{esc(app["age_rating"])}</dd></div>'
        f'<div><dt>App Store ID</dt><dd>{esc(app["app_store_id"])}</dd></div>'
        "</dl></aside>"
        "</div></section>\n",
        '    <section class="section" id="pricing"><div class="wrap">'
        '<div class="section-head"><h2>Pricing for ' + esc(APP_SHORT_NAMES[app["id"]]) + "</h2>"
        f'<p class="section-lead">{esc(app["pricing"]["free_tier"])}</p></div>'
        + render_pricing_rows(app)
        + "</div></section>\n",
        '    <section class="section section-tint" id="privacy"><div class="wrap prose-section">'
        "<div><h2>Privacy, offline, and safety</h2>"
        f'<p class="section-lead">Verified privacy architecture and safety boundaries for {esc(app["name"])}. '
        f'Full policy: <a href="{esc(app["privacy_url"])}" rel="noopener">privacy</a> and '
        f'<a href="{esc(app["terms_url"])}" rel="noopener">terms</a>.</p></div>'
        '<div class="prose-body">'
        f'<div class="privacy-item"><h3>Account requirement</h3><p>{esc(app["account_requirement"])}</p></div>'
        f'<div class="privacy-item"><h3>Where data lives</h3><p>{esc(app["privacy_architecture"])}</p></div>'
        f'<div class="privacy-item"><h3>Offline behavior</h3><p>{esc(app["offline_summary"])}</p></div>'
        f'<div class="privacy-item"><h3>Safety boundary</h3><p>{esc(app["safety_boundary"])}</p></div>'
        "</div></div></section>\n",
        '    <section class="section" id="support"><div class="wrap prose-section">'
        "<div><h2>Support</h2>"
        f'<p class="section-lead">{esc(app["support_response"])}</p></div>'
        '<div class="prose-body">'
        '<div class="privacy-item"><h3>Contact</h3><dl class="fact-dl">'
        f'<div><dt>Support page</dt><dd><a href="{esc(app["support_url"])}" rel="noopener">{esc(app["support_url"])}</a></dd></div>'
        f'<div><dt>Email</dt><dd>{esc(", ".join(app["support_emails"]))}</dd></div>'
        f'<div><dt>Response</dt><dd>{esc(app["support_response"])}</dd></div>'
        f'<div><dt>Refunds</dt><dd>Apple handles refunds at <a href="https://reportaproblem.apple.com/" rel="noopener">reportaproblem.apple.com</a>.</dd></div>'
        "</dl></div>"
        '<div class="privacy-item" id="faq"><h3>Common questions</h3><div class="privacy-list">'
        + "".join(
            f'<article class="faq-item"><h4>{esc(faq[i - 1]["question"])}</h4><p>{esc(faq[i - 1]["answer"])}</p></article>'
            for i in APP_FAQS[app["id"]]
        )
        + "</div></div></div></div></section>\n",
        '    <section class="section section-tint" id="guides"><div class="wrap prose-section">'
        "<div><h2>Guides and comparisons</h2>"
        f'<p class="section-lead">Official {esc(app["name"])} guides, comparisons, and support pages checked on the snapshot date.</p></div>'
        '<div class="prose-body"><ul class="guide-list">'
        + guide_items
        + "</ul></div></div></section>\n",
        render_runner_section(app),
        "  </main>\n",
        render_footer(),
        "\n</body>\n</html>\n",
    ]
    return "".join(body)


def render_app_markdown(app: dict, catalog: dict) -> str:
    lines = [
        f"# {app['name']}",
        "",
        f"{app['tagline']}",
        "",
        APP_INTROS[app["id"]],
        "",
        f"- App Store: {app['app_store_url']}",
        f"- Official site: {app['website_url']}",
        f"- WebMCP page: {app['page_url']}",
        f"- Platform: iPhone, iOS {app['minimum_os']} or later",
        f"- Version: {app['version']} ({app['version_release_date']})",
        f"- Seller: {app['seller']}",
        f"- Price: free download; paid options through Apple In-App Purchase",
        f"- Snapshot: {catalog['snapshot_date']}",
        "",
        "## Free tier",
        "",
        app["pricing"]["free_tier"],
        "",
        "## Paid plans (US App Store)",
        "",
    ]
    for plan in app["pricing"]["plans"]:
        trial = f"; {plan['trial_days']}-day free trial" if plan.get("trial_days") else ""
        lines.append(
            f"- **{plan['name']}**: ${plan['price_usd']:.2f} {plan['interval']}{trial}. {plan['summary']}"
        )
    if app["pricing"].get("consumables"):
        lines.append("")
        lines.append("Optional consumables:")
        for item in app["pricing"]["consumables"]:
            lines.append(f"- **{item['name']}**: ${item['price_usd']:.2f} ({item['amount']} embers)")
    lines += [
        "",
        "## Pricing source",
        "",
        f"{app['pricing']['source_url']} (checked {app['pricing']['source_checked']}; local App Store prices can differ; Apple handles refunds at https://reportaproblem.apple.com).",
        "",
        "## Privacy and offline",
        "",
        f"- **Account requirement:** {app['account_requirement']}",
        f"- **Where data lives:** {app['privacy_architecture']}",
        f"- **Offline behavior:** {app['offline_summary']}",
        f"- **Safety boundary:** {app['safety_boundary']}",
        f"- **Privacy:** {app['privacy_url']}",
        f"- **Terms:** {app['terms_url']}",
        "",
        "## Support",
        "",
        f"- **Support page:** {app['support_url']}",
        f"- **Email:** {', '.join(app['support_emails'])}",
        f"- **Response:** {app['support_response']}",
        "",
        "## Guides and comparisons",
        "",
    ]
    for guide in catalog["guides"].get(app["id"], []):
        lines.append(f"- [{guide['title']}]({guide['url']}): {guide['summary']}")
    lines += [
        "",
        "## WebMCP agent tools",
        "",
        f"This page and the Selfdrive hub load `webmcp.js`, which registers seven read-only client-side tools: {', '.join(t['name'] for t in load_json(ROOT / 'tools.json'))}.",
        "",
        f"- Tool manifest: {BASE_URL}/schemas/webmcp.json",
        f"- Runtime: {BASE_URL}/webmcp.js",
        f"- Hub page: {BASE_URL}/",
        f"- Hub Markdown twin: {BASE_URL}/index.md",
        "",
        "## Common questions",
        "",
    ]
    for i in APP_FAQS[app["id"]]:
        item = catalog["faq"][i - 1]
        lines.append(f"### {item['question']}")
        lines.append("")
        lines.append(item["answer"])
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def render_manifest(tools: list[dict], catalog: dict) -> dict:
    return {
        "schemaVersion": "1.0",
        "spec": "W3C WebML CG WebMCP Draft (December 2026; ModelContext.registerTool and toolManager.registerTool)",
        "snapshotDate": catalog["snapshot_date"],
        "provider": {
            "name": "Selfdrive",
            "operator": "Ben Jonas Goedeke",
            "url": BASE_URL + "/",
            "repo": "https://github.com/benthepythondev00/selfdrive-webmcp",
            "description": "Four live Selfdrive iPhone apps (Flock, Tideline, Placemark, Lampfern) with client-side WebMCP tools for matching a need, reading pricing, comparing privacy and offline facts, and answering support questions.",
            "llmsTxt": BASE_URL + "/llms.txt",
            "markdownTwin": BASE_URL + "/index.md",
        },
        "runtime": {
            "scriptUrl": BASE_URL + "/webmcp.js",
            "manifestUrl": BASE_URL + "/schemas/webmcp.json",
            "autoRegister": True,
            "targets": [
                "window.toolManager.registerTool",
                "document.modelContext.registerTool",
                "navigator.modelContext.registerTool",
                "navigator.modelContext.provideContext",
            ],
            "globalHandle": "window.__selfdriveWebMCP",
            "apiGlobal": "window.SelfdriveWebMCP",
            "networkRequired": False,
            "dataSource": BASE_URL + "/catalog.json",
            "disclosure": "All tools run client-side against the verified 2026-12-16 catalog. No tool writes state, asks for personal data, or makes a network request.",
        },
        "apps": [
            {
                "id": app["id"],
                "name": app["name"],
                "appStoreId": app["app_store_id"],
                "appStoreUrl": app["app_store_url"],
                "websiteUrl": app["website_url"],
                "pageUrl": app["page_url"],
                "minimumOs": app["minimum_os"],
                "version": app["version"],
            }
            for app in catalog["apps"]
        ],
        "tools": tools,
    }


def render_sitemap() -> str:
    rows = []
    for page in PAGES:
        loc = BASE_URL + "/" if page == "index.html" else f"{BASE_URL}/{page}"
        rows.append(f"  <url><loc>{loc}</loc><lastmod>2026-12-19</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>")
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(rows)
        + "\n</urlset>\n"
    )


def render_privacy_markdown(catalog: dict) -> str:
    lines = [
        "# Selfdrive Privacy, Offline and Safety Boundaries",
        "",
        f"Verified on {catalog['snapshot_date']} from each app's official privacy, terms, and support pages. This file is documentation, not legal or medical advice.",
        "",
        "| App | Account requirement | Offline behavior | Privacy policy |",
        "| --- | --- | --- | --- |",
    ]
    for app in catalog["apps"]:
        lines.append(
            f"| {app['name']} | {app['account_requirement']} | {app['offline_summary']} | {app['privacy_url']} |"
        )
    lines.append("")
    for app in catalog["apps"]:
        lines += [
            f"## {app['name']}",
            "",
            f"- **Page:** {app['page_url']}",
            f"- **Account requirement:** {app['account_requirement']}",
            f"- **Where data lives:** {app['privacy_architecture']}",
            f"- **Offline behavior:** {app['offline_summary']}",
            f"- **Safety boundary:** {app['safety_boundary']}",
            f"- **Privacy:** {app['privacy_url']}",
            f"- **Terms:** {app['terms_url']}",
            f"- **Support:** {app['support_url']} ({', '.join(app['support_emails'])})",
            "",
        ]
    return "\n".join(lines).rstrip() + "\n"


def generate() -> dict[str, str]:
    tools = load_json(ROOT / "tools.json")
    catalog = load_json(ROOT / "catalog.json")
    catalog["webmcp_tools"] = [t["name"] for t in tools]
    template = (ROOT / "webmcp.template.js").read_text(encoding="utf-8")
    if "/*__TOOLS_JSON__*/" not in template or "/*__CATALOG_JSON__*/" not in template:
        raise SystemExit("template placeholders missing")
    runtime = template.replace("/*__TOOLS_JSON__*/", compact_json_for_js(tools)).replace(
        "/*__CATALOG_JSON__*/", compact_json_for_js(catalog)
    )
    outputs: dict[str, str] = {
        "webmcp.js": runtime,
        "schemas/webmcp.json": json.dumps(render_manifest(tools, catalog), indent=2, ensure_ascii=False) + "\n",
        "sitemap.xml": render_sitemap(),
        "catalog.json": json.dumps(catalog, indent=2, ensure_ascii=False) + "\n",
        "privacy-and-offline.md": render_privacy_markdown(catalog),
    }
    for app in catalog["apps"]:
        outputs[f"{app['id']}.html"] = render_app_page(app, catalog)
        outputs[f"{app['id']}.md"] = render_app_markdown(app, catalog)
    return outputs


def main() -> int:
    parser = argparse.ArgumentParser(description="Build Selfdrive WebMCP generated files.")
    parser.add_argument("--check", action="store_true", help="fail if generated files differ from disk")
    args = parser.parse_args()
    tools = load_json(ROOT / "tools.json")
    catalog = load_json(ROOT / "catalog.json")
    source_errors = check_source_catalog(catalog)
    if source_errors:
        for err in source_errors:
            print(f"SOURCE MISMATCH: {err}", file=sys.stderr)
        return 1
    outputs = generate()
    if args.check:
        stale = []
        for rel, content in outputs.items():
            path = ROOT / rel
            if not path.is_file() or path.read_text(encoding="utf-8") != content:
                stale.append(rel)
        if stale:
            for rel in stale:
                print(f"STALE: {rel}", file=sys.stderr)
            print(f"{len(stale)} generated file(s) out of date; run python3 scripts/build.py", file=sys.stderr)
            return 1
        print(f"build check passed: {len(outputs)} generated files match tools ({len(tools)}) and apps ({len(catalog['apps'])})")
        return 0
    for rel, content in outputs.items():
        path = ROOT / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        print(f"wrote {rel} ({len(content.encode('utf-8'))} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
