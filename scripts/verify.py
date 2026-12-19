#!/usr/bin/env python3
"""Offline validator and optional live checker for the Selfdrive WebMCP package.

Usage:
    python3 scripts/verify.py --check        offline validation (default)
    python3 scripts/verify.py --check-live   offline validation plus live HTTP checks
"""
from __future__ import annotations

import argparse
import json
import pathlib
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parents[1]
REPO_ROOT = ROOT.parent
BASE_URL = "https://benthepythondev00.github.io/selfdrive-webmcp"
RAW_BASE = "https://raw.githubusercontent.com/benthepythondev00/selfdrive-webmcp/main"
REPO_URL = "https://github.com/benthepythondev00/selfdrive-webmcp"
PAGES = ["index.html", "flock.html", "tideline.html", "placemark.html", "lampfern.html"]
APP_IDS = ["flock", "tideline", "placemark", "lampfern"]
REQUIRED = [
    "README.md",
    "LICENSE",
    "package.json",
    "webmcp.js",
    "webmcp.template.js",
    "tools.json",
    "catalog.json",
    "styles.css",
    "app.js",
    "attribution.js",
    "index.html",
    "index.md",
    "llms.txt",
    "schema.jsonld",
    "privacy-and-offline.md",
    "robots.txt",
    "sitemap.xml",
    "favicon.ico",
    "assets/favicon-64.png",
    "assets/apple-touch-icon.png",
    "assets/icons/flock.png",
    "assets/icons/tideline.png",
    "assets/icons/placemark.png",
    "assets/icons/lampfern.png",
    "schemas/webmcp.json",
    "scripts/build.py",
    "scripts/publish.py",
    "scripts/verify.py",
    "tests/test_webmcp.mjs",
    "tests/test_site.py",
    "tests/playwright_check.mjs",
    "flock.html",
    "tideline.html",
    "placemark.html",
    "lampfern.html",
    "flock.md",
    "tideline.md",
    "placemark.md",
    "lampfern.md",
]
BANNED_PHRASES = [
    "delve", "tapestry", "seamless", "elevate", "unleash", "game-changer", "next-gen",
    "revolutionize", "supercharge", "streamline", "cutting-edge", "effortless",
    "it's worth noting", "moreover", "furthermore", "in today's world", "look no further",
    "lorem ipsum", "placeholder text", "todo:", "fixme",
]
# "robust", "leverage", "comprehensive", and "transform" are checked separately to avoid
# tripping on legitimate technical uses such as the "transform" CSS property in styles.css.
BANNED_PROSE_WORDS = ["robust", "leverage", "comprehensive"]
TEXT_FILES = [
    "README.md", "index.md", "llms.txt", "index.html", "flock.html", "tideline.html",
    "placemark.html", "lampfern.html", "flock.md", "tideline.md", "placemark.md",
    "lampfern.md", "privacy-and-offline.md", "catalog.json", "schemas/webmcp.json",
]
EXPECTED_EXTERNAL = {
    "flock": ("https://apps.apple.com/us/app/flock-multi-pet-meds/id6801856700", "https://www.flockpetcare.com/"),
    "tideline": ("https://apps.apple.com/us/app/tideline-period-pmdd-tracker/id6814561188", "https://gettideline.app/"),
    "placemark": ("https://apps.apple.com/us/app/placemark-knit-row-counter/id6822694871", "https://placemark.selfdrive.45-81-7-108.nip.io/"),
    "lampfern": ("https://apps.apple.com/us/app/lampfern-idle-rpg-adventure/id6823574016", "https://lampfern.netlify.app/"),
}


class NodeParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.tags: list[tuple[str, dict[str, str]]] = []
        self.ids: set[str] = set()
        self.metas: list[dict[str, str]] = []
        self.links: list[dict[str, str]] = []
        self.scripts: list[dict[str, str]] = []
        self.text_parts: list[str] = []
        self.jsonld_blocks: list[str] = []
        self._in_jsonld = False
        self._in_script = False
        self._script_attrs: dict[str, str] = {}
        self._script_text: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        data = {key: (value or "") for key, value in attrs}
        self.tags.append((tag, data))
        if data.get("id"):
            self.ids.add(data["id"])
        if tag == "meta":
            self.metas.append(data)
        if tag == "link":
            self.links.append(data)
        if tag == "script":
            self._in_script = True
            self._script_attrs = data
            self._script_text = []
            if data.get("type") == "application/ld+json":
                self._in_jsonld = True

    def handle_endtag(self, tag: str) -> None:
        if tag == "script" and self._in_script:
            text = "".join(self._script_text)
            self.scripts.append({**self._script_attrs, "text": text})
            if self._in_jsonld:
                self.jsonld_blocks.append(text)
                self._in_jsonld = False
            self._in_script = False
            self._script_attrs = {}
            self._script_text = []

    def handle_data(self, data: str) -> None:
        if self._in_script:
            self._script_text.append(data)
        else:
            self.text_parts.append(data)

    @property
    def text(self) -> str:
        return re.sub(r"\s+", " ", " ".join(self.text_parts)).strip()

    def has_meta(self, name: str, content: str | None = None) -> bool:
        for meta in self.metas:
            if meta.get("name", "").lower() == name.lower():
                if content is None or meta.get("content") == content:
                    return True
        return False

    def meta_content(self, name: str) -> str:
        for meta in self.metas:
            if meta.get("name", "").lower() == name.lower():
                return meta.get("content", "")
        return ""

    def has_link_rel(self, rel: str) -> bool:
        return any(rel in link.get("rel", "").split() for link in self.links)

    def has_script(self, src: str) -> bool:
        return any(script.get("src") == src for script in self.scripts)


def load_json(rel: str):
    return json.loads((ROOT / rel).read_text(encoding="utf-8"))


def parse_html(path: pathlib.Path) -> NodeParser:
    parser = NodeParser()
    parser.feed(path.read_text(encoding="utf-8"))
    return parser


def extract_runtime_data() -> tuple[list, dict]:
    source = (ROOT / "webmcp.js").read_text(encoding="utf-8")
    tools_match = re.search(r"var TOOLS = (\[.*?\]);\n  var CATALOG = (.*?);\n  var SNAPSHOT_DATE", source, re.S)
    if not tools_match:
        raise ValueError("webmcp.js embedded TOOLS or CATALOG not found")
    tools = json.loads(tools_match.group(1))
    catalog = json.loads(tools_match.group(2))
    return tools, catalog


def check_runtime(errors: list[str]) -> None:
    source = (ROOT / "webmcp.js").read_text(encoding="utf-8")
    for marker in (
        "window.toolManager", "document.modelContext", "navigator.modelContext",
        "provideContext", "registerTool", "execute", "readOnlyHint",
    ):
        if marker not in source:
            errors.append(f"webmcp.js missing runtime marker: {marker}")
    try:
        embedded_tools, embedded_catalog = extract_runtime_data()
    except Exception as exc:  # noqa: BLE001
        errors.append(f"webmcp.js embedded data error: {exc}")
        return
    tools = load_json("tools.json")
    catalog = load_json("catalog.json")
    if embedded_tools != tools:
        errors.append("webmcp.js embedded tools differ from tools.json")
    if embedded_catalog != catalog:
        errors.append("webmcp.js embedded catalog differs from catalog.json")


def check_data(errors: list[str]) -> None:
    tools = load_json("tools.json")
    catalog = load_json("catalog.json")
    manifest = load_json("schemas/webmcp.json")
    if len(tools) != 7:
        errors.append(f"expected 7 tools, found {len(tools)}")
    names = [tool["name"] for tool in tools]
    if len(set(names)) != len(names):
        errors.append("duplicate tool names")
    for tool in tools:
        if tool["inputSchema"].get("type") != "object":
            errors.append(f"{tool['name']} inputSchema must be an object schema")
        annotations = tool.get("annotations", {})
        if annotations.get("readOnlyHint") is not True:
            errors.append(f"{tool['name']} must declare readOnlyHint true")
        if annotations.get("consequentialHint") is not False:
            errors.append(f"{tool['name']} must declare consequentialHint false")
        if annotations.get("untrustedContentHint") is not False:
            errors.append(f"{tool['name']} must declare untrustedContentHint false")
        if tool.get("authRequired") is not False or tool.get("costUsd") != 0:
            errors.append(f"{tool['name']} must be free and keyless")
    if manifest.get("tools") != tools:
        errors.append("schemas/webmcp.json tools differ from tools.json")
    if manifest.get("schemaVersion") != "1.0":
        errors.append("manifest schemaVersion must be 1.0")
    runtime = manifest.get("runtime", {})
    if runtime.get("networkRequired") is not False:
        errors.append("manifest must declare networkRequired false")
    for target in ("window.toolManager.registerTool", "document.modelContext.registerTool", "navigator.modelContext.registerTool"):
        if target not in runtime.get("targets", []):
            errors.append(f"manifest runtime targets missing {target}")
    if catalog.get("snapshot_date") != "2026-12-16":
        errors.append("catalog snapshot_date is not 2026-12-16")
    apps = catalog.get("apps", [])
    if [app.get("id") for app in apps] != APP_IDS:
        errors.append("catalog app ids are not the expected four apps")
    if len(catalog.get("faq", [])) != 12:
        errors.append("catalog must contain 12 FAQ entries")
    if catalog.get("webmcp_tools") != names:
        errors.append("catalog webmcp_tools does not match tools.json")
    for app in apps:
        app_id = app["id"]
        store, site = EXPECTED_EXTERNAL[app_id]
        if app["app_store_url"] != store:
            errors.append(f"{app_id} app_store_url changed")
        if app["website_url"] != site:
            errors.append(f"{app_id} website_url changed")
        if app["pricing"]["us_app_store_download_usd"] != 0.0:
            errors.append(f"{app_id} download price must be 0")
        if app.get("android_available") is not False:
            errors.append(f"{app_id} android_available must be false")
        if not app.get("match_keywords"):
            errors.append(f"{app_id} missing match_keywords")
        if not (ROOT / app["icon"]).is_file():
            errors.append(f"{app_id} icon missing: {app['icon']}")
        if app["pricing"]["source_checked"] != "2026-12-16":
            errors.append(f"{app_id} pricing source_checked mismatch")
    if not (REPO_ROOT / "selfdrive-llms" / "catalog.json").is_file():
        pass  # standalone published repo has no sibling selfdrive-llms checkout
    else:
        source = json.loads((REPO_ROOT / "selfdrive-llms" / "catalog.json").read_text(encoding="utf-8"))
        if source.get("snapshot_date") != catalog.get("snapshot_date"):
            errors.append("snapshot_date drift from selfdrive-llms/catalog.json")
        ref_apps = {app["id"]: app for app in source["apps"]}
        for app in apps:
            ref = ref_apps.get(app["id"], {})
            for key in ("name", "app_store_id", "app_store_url", "website_url", "version", "pricing", "privacy_architecture", "offline_summary", "safety_boundary", "support_url", "privacy_url", "terms_url"):
                if app.get(key) != ref.get(key):
                    errors.append(f"{app['id']} {key} drift from selfdrive-llms/catalog.json")


def check_html(errors: list[str]) -> None:
    catalog = load_json("catalog.json")
    apps = {app["id"]: app for app in catalog["apps"]}
    for page in PAGES:
        path = ROOT / page
        if not path.is_file():
            errors.append(f"missing page: {page}")
            continue
        html_text = path.read_text(encoding="utf-8")
        try:
            parser = parse_html(path)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"{page} parse error: {exc}")
            continue
        if 'lang="en"' not in html_text:
            errors.append(f"{page} missing lang=en")
        if not parser.metas or not any(meta.get("charset") for meta in parser.metas):
            errors.append(f"{page} missing charset")
        if not parser.has_meta("viewport"):
            errors.append(f"{page} missing viewport")
        if not parser.meta_content("description") or len(parser.meta_content("description")) < 50:
            errors.append(f"{page} meta description missing or too short")
        if not parser.has_meta("robots", "index,follow"):
            errors.append(f"{page} must be index,follow")
        if not parser.has_link_rel("canonical"):
            errors.append(f"{page} missing canonical link")
        if not parser.has_link_rel("webmcp"):
            errors.append(f"{page} missing rel=webmcp manifest link")
        if not parser.has_script("attribution.js") or not parser.has_script("webmcp.js") or not parser.has_script("app.js"):
            errors.append(f"{page} missing required scripts")
        for script in parser.scripts:
            if script.get("src") in ("attribution.js", "webmcp.js", "app.js") and "defer" not in script:
                errors.append(f"{page} script {script.get('src')} should be deferred")
        if "GTM-PQG7BMFT" not in html_text:
            errors.append(f"{page} missing GTM-PQG7BMFT")
        if "googletagmanager.com/ns.html?id=GTM-PQG7BMFT" not in html_text:
            errors.append(f"{page} missing GTM noscript")
        if "application/ld+json" not in html_text:
            errors.append(f"{page} missing JSON-LD")
        for block in parser.jsonld_blocks:
            try:
                json.loads(block)
            except Exception as exc:  # noqa: BLE001
                errors.append(f"{page} invalid JSON-LD: {exc}")
        has_skip = any(
            "skip-link" in attrs.get("class", "").split() or attrs.get("href") == "#main"
            for _tag, attrs in parser.tags
        )
        if not has_skip:
            errors.append(f"{page} missing skip link")
        for node in ("main", "runner", "runner-tool", "runner-input", "runner-run", "runner-output", "runner-status"):
            if node not in parser.ids:
                errors.append(f"{page} missing id={node}")
        if not any(tag == "h1" for tag, _ in parser.tags):
            errors.append(f"{page} missing h1")
        if "{{" in html_text or "}}" in html_text:
            errors.append(f"{page} contains template placeholders")
        apple_meta = parser.meta_content("apple-itunes-app")
        if page == "index.html":
            if apple_meta != f"app-id={apps['flock']['app_store_id']}":
                errors.append(f"{page} apple-itunes-app meta wrong: {apple_meta}")
            for app_id in APP_IDS:
                if f'href="{app_id}.html"' not in html_text:
                    errors.append(f"{page} missing link to {app_id}.html")
                if EXPECTED_EXTERNAL[app_id][0] not in html_text:
                    errors.append(f"{page} missing App Store link for {app_id}")
                if EXPECTED_EXTERNAL[app_id][1] not in html_text:
                    errors.append(f"{page} missing website link for {app_id}")
            for tool in load_json("tools.json"):
                if tool["name"] not in html_text:
                    errors.append(f"{page} missing tool name {tool['name']}")
            for item in catalog["faq"]:
                if item["question"] not in html_text:
                    errors.append(f"{page} missing FAQ question: {item['question'][:40]}")
        else:
            app_id = page.replace(".html", "")
            app = apps[app_id]
            if parser.meta_content("apple-itunes-app") != f"app-id={app['app_store_id']}":
                errors.append(f"{page} apple-itunes-app must carry its own app id")
            if f"https://benthepythondev00.github.io/selfdrive-webmcp/{page}" not in html_text:
                errors.append(f"{page} canonical url missing")
            if app["app_store_url"] not in html_text:
                errors.append(f"{page} missing app store url")
            if app["website_url"] not in html_text:
                errors.append(f"{page} missing website url")
            if app["privacy_url"] not in html_text or app["terms_url"] not in html_text or app["support_url"] not in html_text:
                errors.append(f"{page} missing policy or support links")
            if app["icon"] not in html_text:
                errors.append(f"{page} missing app icon")
            for plan in app["pricing"]["plans"]:
                if plan["name"] not in html_text:
                    errors.append(f"{page} missing plan {plan['name']}")
            if app["tagline"] not in html_text:
                errors.append(f"{page} missing tagline")
        # relative links, fragments and files
        for tag, attrs in parser.tags:
            for attr in ("href", "src"):
                value = attrs.get(attr, "")
                if not value or value.startswith(("https://", "mailto:", "data:")):
                    continue
                if value.startswith("http://"):
                    errors.append(f"{page} insecure link: {value}")
                    continue
                if value.startswith("#"):
                    if value[1:] and value[1:] not in parser.ids:
                        errors.append(f"{page} fragment #{value[1:]} not found")
                    continue
                target, _, fragment = value.partition("#")
                target = target.split("?", 1)[0]
                if target.endswith("/"):
                    target = target + "index.html"
                target_path = (ROOT / target).resolve()
                if not target_path.is_file():
                    errors.append(f"{page} links to missing file: {value}")
                elif fragment and target.endswith(".html"):
                    other = parse_html(target_path)
                    if fragment not in other.ids:
                        errors.append(f"{page} fragment #{fragment} missing in {target}")
        if "selfdrive-llms" in html_text:
            errors.append(f"{page} links to unpublished selfdrive-llms repository")
        if "http://" in html_text.replace("http://www.w3.org/", ""):
            errors.append(f"{page} contains insecure http link")


def check_text_files(errors: list[str]) -> None:
    for rel in TEXT_FILES:
        path = ROOT / rel
        if not path.is_file():
            errors.append(f"missing text file: {rel}")
            continue
        text = path.read_text(encoding="utf-8")
        for dash in ("\u2014", "\u2013"):
            if dash in text:
                errors.append(f"{rel} contains dash U+{ord(dash):04X}")
        lowered = text.lower()
        for phrase in BANNED_PHRASES:
            if phrase in lowered:
                errors.append(f"{rel} contains banned phrase: {phrase}")
        if rel.endswith(".md") or rel == "README.md":
            words = re.findall(r"[a-z][a-z'-]+", lowered)
            for word in BANNED_PROSE_WORDS:
                if word in words:
                    errors.append(f"{rel} contains banned prose word: {word}")
        if "selfdrive-llms" in text and rel not in ("scripts/build.py", "scripts/verify.py"):
            errors.append(f"{rel} references unpublished selfdrive-llms repository")
    if "selfdrive-llms" in (ROOT / "index.md").read_text(encoding="utf-8"):
        errors.append("index.md references selfdrive-llms")


def check_markdown_and_discovery(errors: list[str]) -> None:
    catalog = load_json("catalog.json")
    markdown_files = ["index.md", "privacy-and-offline.md", "flock.md", "tideline.md", "placemark.md", "lampfern.md", "README.md"]
    link_re = re.compile(r"\]\(([^)\s]+)\)")
    for rel in markdown_files:
        path = ROOT / rel
        if not path.is_file():
            errors.append(f"missing markdown: {rel}")
            continue
        text = path.read_text(encoding="utf-8")
        if len(text.strip()) < 500:
            errors.append(f"{rel} looks too thin ({len(text.strip())} chars)")
        for target in link_re.findall(text):
            if target.startswith(("https://", "mailto:")):
                continue
            if target.startswith("http://"):
                errors.append(f"{rel} insecure markdown link: {target}")
                continue
            file_part = target.split("#", 1)[0]
            if file_part and not (ROOT / file_part).is_file():
                errors.append(f"{rel} links to missing file: {target}")
    index_md = (ROOT / "index.md").read_text(encoding="utf-8")
    for app in catalog["apps"]:
        if app["name"] not in index_md:
            errors.append(f"index.md missing app {app['id']}")
        if app["app_store_url"] not in index_md:
            errors.append(f"index.md missing App Store URL for {app['id']}")
    for item in catalog["faq"]:
        if item["question"] not in index_md:
            errors.append(f"index.md missing FAQ: {item['question'][:40]}")
    llms = (ROOT / "llms.txt").read_text(encoding="utf-8")
    for tool in load_json("tools.json"):
        if tool["name"] not in llms:
            errors.append(f"llms.txt missing tool {tool['name']}")
    for app in catalog["apps"]:
        if app["name"] not in llms:
            errors.append(f"llms.txt missing app {app['name']}")
    for needle in ("schemas/webmcp.json", "webmcp.js", "index.md", "selfdrive-webmcp/"):
        if needle not in llms:
            errors.append(f"llms.txt missing discovery reference: {needle}")
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    for needle in (
        "webmcp.js", "schemas/webmcp.json", "node tests/test_webmcp.mjs",
        "python3 scripts/build.py --check", "window.toolManager.registerTool",
        "document.modelContext.registerTool", REPO_URL,
    ):
        if needle not in readme:
            errors.append(f"README.md missing required detail: {needle}")
    for app in catalog["apps"]:
        if app["app_store_url"] not in readme or app["website_url"] not in readme:
            errors.append(f"README.md missing attribution links for {app['id']}")
    robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
    for agent in ("Googlebot", "OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "Applebot"):
        if f"User-agent: {agent}" not in robots:
            errors.append(f"robots.txt missing explicit user-agent: {agent}")
    if f"Sitemap: {BASE_URL}/sitemap.xml" not in robots:
        errors.append("robots.txt missing sitemap URL")
    try:
        tree = ET.parse(ROOT / "sitemap.xml")
        ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        locs = [node.text for node in tree.getroot().findall("s:url/s:loc", ns)]
        expected = [BASE_URL + "/"] + [f"{BASE_URL}/{page}" for page in PAGES[1:]]
        if sorted(locs) != sorted(expected):
            errors.append("sitemap.xml URLs do not match the published pages")
    except Exception as exc:  # noqa: BLE001
        errors.append(f"sitemap.xml parse error: {exc}")
    schema = load_json("schema.jsonld")
    graph = schema.get("@graph", [])
    types = [node.get("@type") for node in graph]
    if "WebSite" not in types or "ItemList" not in types or "SoftwareApplication" not in types:
        errors.append("schema.jsonld missing WebSite, ItemList, or SoftwareApplication")
    item_list = next((node for node in graph if node.get("@type") == "ItemList"), {})
    if item_list.get("numberOfItems") != 4 or len(item_list.get("itemListElement", [])) != 4:
        errors.append("schema.jsonld ItemList must contain 4 apps")


def check_assets(errors: list[str]) -> None:
    for rel in ("favicon.ico", "assets/favicon-64.png", "assets/apple-touch-icon.png", "assets/icons/flock.png", "assets/icons/tideline.png", "assets/icons/placemark.png", "assets/icons/lampfern.png"):
        path = ROOT / rel
        if not path.is_file():
            errors.append(f"missing asset: {rel}")
            continue
        data = path.read_bytes()
        if rel.endswith(".png") and not data.startswith(b"\x89PNG\r\n\x1a\n"):
            errors.append(f"{rel} is not a real PNG")
        if rel.endswith(".ico") and not data.startswith(b"\x00\x00\x01\x00"):
            errors.append(f"{rel} is not a real ICO")
        if len(data) < 500:
            errors.append(f"{rel} looks too small")


def collect_errors() -> list[str]:
    errors: list[str] = []
    for rel in REQUIRED:
        if not (ROOT / rel).is_file():
            errors.append(f"missing required file: {rel}")
    if errors:
        return errors
    for rel in ("catalog.json", "tools.json", "schemas/webmcp.json", "schema.jsonld", "package.json"):
        try:
            load_json(rel)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"invalid JSON {rel}: {exc}")
    if errors:
        return errors
    check_data(errors)
    check_runtime(errors)
    check_html(errors)
    check_text_files(errors)
    check_markdown_and_discovery(errors)
    check_assets(errors)
    return errors


def live_urls() -> list[str]:
    urls = [BASE_URL + "/"]
    urls.extend(f"{BASE_URL}/{page}" for page in PAGES[1:])
    for rel in (
        "webmcp.js", "catalog.json", "tools.json", "schemas/webmcp.json", "llms.txt",
        "index.md", "schema.jsonld", "privacy-and-offline.md", "robots.txt", "sitemap.xml",
        "favicon.ico", "assets/favicon-64.png", "assets/apple-touch-icon.png",
        "assets/icons/flock.png", "assets/icons/tideline.png", "assets/icons/placemark.png",
        "assets/icons/lampfern.png", "styles.css", "app.js", "attribution.js", "package.json",
    ):
        urls.append(f"{BASE_URL}/{rel}")
    for page in PAGES[1:]:
        urls.append(f"{BASE_URL}/{page.replace('.html', '.md')}")
    urls.append(f"{RAW_BASE}/README.md")
    urls.append(REPO_URL)
    catalog = load_json("catalog.json")
    for app in catalog["apps"]:
        for key in ("app_store_url", "website_url", "privacy_url", "terms_url", "support_url"):
            urls.append(app[key])
    urls.append("https://reportaproblem.apple.com/")
    seen: list[str] = []
    for url in urls:
        if url not in seen:
            seen.append(url)
    return seen


def http_get(url: str, *, probe: bool = True, timeout: int = 25) -> tuple[int, str, bytes]:
    headers = {"User-Agent": "SelfdriveWebMCPVerifier/1.0 (+https://benthepythondev00.github.io/selfdrive-webmcp/)"}
    if probe:
        headers["X-IE-Probe"] = "1"
    request = urllib.request.Request(url, headers=headers, method="GET")
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return response.getcode(), response.headers.get("Content-Type", ""), response.read(2_000_000)
    except urllib.error.HTTPError as exc:
        return exc.code, exc.headers.get("Content-Type", "") if exc.headers else "", b""
    except Exception as exc:  # noqa: BLE001
        return 0, str(exc), b""


def check_live(verbose: bool = True) -> list[str]:
    errors: list[str] = []
    urls = live_urls()
    results: dict[str, tuple[int, str, bytes]] = {}
    for url in urls:
        status, content_type, body = http_get(url)
        results[url] = (status, content_type, body)
        if status != 200:
            errors.append(f"HTTP {status} for {url}")
        elif verbose:
            print(f"200 {url} ({len(body)} bytes)")
    if errors:
        return errors

    def body_of(url: str) -> str:
        return results[url][2].decode("utf-8", "replace")

    catalog = load_json("catalog.json")
    home = body_of(BASE_URL + "/")
    for needle in ("Selfdrive agent tools", "GTM-PQG7BMFT", "webmcp.js", 'rel="webmcp"', "apple-itunes-app"):
        if needle not in home:
            errors.append(f"live hub missing marker: {needle}")
    for app in catalog["apps"]:
        page = body_of(f"{BASE_URL}/{app['id']}.html")
        for needle in (app["name"], f"app-id={app['app_store_id']}", "View on the App Store", app["app_store_url"], app["website_url"]):
            if needle not in page:
                errors.append(f"live {app['id']}.html missing: {needle}")
        md = body_of(f"{BASE_URL}/{app['id']}.md")
        if f"# {app['name']}" not in md:
            errors.append(f"live {app['id']}.md missing heading")
    manifest = json.loads(body_of(BASE_URL + "/schemas/webmcp.json"))
    if len(manifest.get("tools", [])) != 7:
        errors.append("live webmcp.json does not contain 7 tools")
    runtime = body_of(BASE_URL + "/webmcp.js")
    for needle in ("window.toolManager", "document.modelContext", "registerTool", "find_selfdrive_app", "get_page_context"):
        if needle not in runtime:
            errors.append(f"live webmcp.js missing: {needle}")
    live_catalog = json.loads(body_of(BASE_URL + "/catalog.json"))
    if live_catalog != catalog:
        errors.append("live catalog.json differs from local catalog.json")
    if len(json.loads(body_of(BASE_URL + "/tools.json"))) != 7:
        errors.append("live tools.json does not contain 7 tools")
    for url in (BASE_URL + "/llms.txt", BASE_URL + "/index.md", BASE_URL + "/schema.jsonld", BASE_URL + "/privacy-and-offline.md"):
        text = body_of(url)
        if len(text) < 500:
            errors.append(f"live file too short: {url}")
    raw_readme = body_of(f"{RAW_BASE}/README.md")
    if "Selfdrive WebMCP Client-Side Agent Tools" not in raw_readme:
        errors.append("live raw README.md missing title")
    repo_html = results[REPO_URL][2].decode("utf-8", "replace")
    if "selfdrive-webmcp" not in repo_html:
        errors.append("live GitHub repo page missing repo name")
    for rel in ("assets/icons/flock.png", "assets/icons/tideline.png", "assets/icons/placemark.png", "assets/icons/lampfern.png"):
        if not results[f"{BASE_URL}/{rel}"][2].startswith(b"\x89PNG\r\n\x1a\n"):
            errors.append(f"live {rel} is not a PNG")
    for app in catalog["apps"]:
        for key in ("app_store_url", "website_url", "privacy_url", "terms_url", "support_url"):
            if results[app[key]][0] != 200:
                errors.append(f"live external link HTTP {results[app[key]][0]}: {app[key]}")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify the Selfdrive WebMCP package.")
    parser.add_argument("--check", action="store_true", help="run offline validation (default)")
    parser.add_argument("--check-live", action="store_true", help="run offline and live HTTP validation")
    args = parser.parse_args()
    errors = collect_errors()
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        print(f"offline validation failed: {len(errors)} error(s)", file=sys.stderr)
        return 1
    print("offline validation passed")
    if args.check_live:
        live_errors = check_live(verbose=True)
        if live_errors:
            for err in live_errors:
                print(f"ERROR: {err}", file=sys.stderr)
            print(f"live validation failed: {len(live_errors)} error(s)", file=sys.stderr)
            return 1
        print("live validation passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
