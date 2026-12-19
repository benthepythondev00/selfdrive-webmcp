#!/usr/bin/env python3
"""Offline site and package tests for the Selfdrive WebMCP hub."""
from __future__ import annotations

import json
import pathlib
import re
import subprocess
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import verify  # noqa: E402


class WebmcpSiteTests(unittest.TestCase):
    def test_offline_validation_is_clean(self):
        errors = verify.collect_errors()
        self.assertEqual(errors, [], "\n".join(errors))

    def test_build_is_deterministic(self):
        proc = subprocess.run(
            [sys.executable, str(ROOT / "scripts" / "build.py"), "--check"],
            cwd=str(ROOT),
            text=True,
            capture_output=True,
            timeout=60,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr + proc.stdout)
        self.assertIn("build check passed", proc.stdout)

    def test_manifest_and_tools(self):
        tools = json.loads((ROOT / "tools.json").read_text(encoding="utf-8"))
        manifest = json.loads((ROOT / "schemas" / "webmcp.json").read_text(encoding="utf-8"))
        self.assertEqual(len(tools), 7)
        self.assertEqual(manifest["tools"], tools)
        self.assertEqual(manifest["runtime"]["globalHandle"], "window.__selfdriveWebMCP")
        self.assertIn("window.toolManager.registerTool", manifest["runtime"]["targets"])
        self.assertIn("document.modelContext.registerTool", manifest["runtime"]["targets"])
        self.assertTrue(all(tool["annotations"]["readOnlyHint"] for tool in tools))
        self.assertTrue(all("execute" not in tool for tool in manifest["tools"]))

    def test_site_pages_have_og_schema_gtm_and_smart_banner(self):
        catalog = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
        pages = verify.PAGES
        for page in pages:
            text = (ROOT / page).read_text(encoding="utf-8")
            self.assertIn("GTM-PQG7BMFT", text, page)
            self.assertIn("gclid", (ROOT / "attribution.js").read_text(encoding="utf-8"))
            self.assertIn("utm_source", (ROOT / "attribution.js").read_text(encoding="utf-8"))
            self.assertIn('property="og:title"', text, page)
            self.assertIn('property="og:description"', text, page)
            self.assertIn('rel="canonical"', text, page)
            self.assertIn('type="application/ld+json"', text, page)
            self.assertRegex(text, r'<meta name="apple-itunes-app" content="app-id=\d+"', page)
        apps = {app["id"]: app for app in catalog["apps"]}
        for app_id, app in apps.items():
            text = (ROOT / f"{app_id}.html").read_text(encoding="utf-8")
            self.assertIn(f'app-id={app["app_store_id"]}', text)
            self.assertIn(app["app_store_url"], text)
            self.assertIn(app["website_url"], text)
            self.assertIn("schemas/webmcp.json", text)
            self.assertIn("window.toolManager", (ROOT / "index.html").read_text(encoding="utf-8"))

    def test_smart_banner_absent_from_paid_checkout_paths(self):
        # The package has no paid web checkout, quiz or Web2App page; guard against adding one later.
        for page in verify.PAGES:
            self.assertNotIn("/w2a/", (ROOT / page).read_text(encoding="utf-8"))
            self.assertNotIn("pay.rev.cat", (ROOT / page).read_text(encoding="utf-8"))

    def test_catalog_facts_match_selfdrive_source(self):
        source_path = ROOT.parent / "selfdrive-llms" / "catalog.json"
        if not source_path.is_file():
            self.skipTest("standalone published repo has no sibling selfdrive-llms checkout")
        source = json.loads(source_path.read_text(encoding="utf-8"))
        catalog = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
        self.assertEqual(catalog["snapshot_date"], source["snapshot_date"])
        self.assertEqual(catalog["faq"], source["faq"])
        self.assertEqual(catalog["guides"], source["guides"])
        ref = {app["id"]: app for app in source["apps"]}
        for app in catalog["apps"]:
            for key in ("name", "app_store_id", "app_store_url", "website_url", "version", "version_release_date", "pricing", "privacy_url", "terms_url", "support_url", "support_emails", "privacy_architecture", "offline_summary", "safety_boundary"):
                self.assertEqual(app[key], ref[app["id"]][key], f"{app['id']}.{key}")

    def test_no_slop_phrases_or_dashes(self):
        for rel in verify.TEXT_FILES:
            text = (ROOT / rel).read_text(encoding="utf-8")
            self.assertNotIn("\u2014", text, rel)
            self.assertNotIn("\u2013", text, rel)
            lowered = text.lower()
            for phrase in ("delve", "tapestry", "seamless", "unleash", "game-changer", "lorem ipsum", "it's worth noting", "moreover", "furthermore"):
                self.assertNotIn(phrase, lowered, f"{rel}: {phrase}")

    def test_pages_are_not_thin(self):
        for rel in ("index.html", "flock.html", "tideline.html", "placemark.html", "lampfern.html", "index.md", "privacy-and-offline.md", "README.md"):
            text = (ROOT / rel).read_text(encoding="utf-8")
            words = re.findall(r"[A-Za-z0-9][A-Za-z0-9'-]+", text)
            minimum = 300 if rel.endswith(".html") else 300
            self.assertGreaterEqual(len(words), minimum, f"{rel} has only {len(words)} words")

    def test_live_urls_are_unique_https(self):
        urls = verify.live_urls()
        self.assertEqual(len(urls), len(set(urls)))
        self.assertTrue(all(url.startswith("https://") for url in urls))
        self.assertIn("https://benthepythondev00.github.io/selfdrive-webmcp/", urls)
        self.assertIn("https://benthepythondev00.github.io/selfdrive-webmcp/schemas/webmcp.json", urls)

    def test_no_dead_selfdrive_llms_links_in_package(self):
        for path in ROOT.rglob("*"):
            if path.is_file() and path.suffix in (".html", ".md", ".txt", ".json"):
                if "scripts" in path.parts or "tests" in path.parts:
                    continue
                self.assertNotIn("github.com/benthepythondev00/selfdrive-llms", path.read_text(encoding="utf-8"), str(path))

    def test_icons_are_current_app_store_artwork(self):
        for app_id in verify.APP_IDS:
            path = ROOT / "assets" / "icons" / f"{app_id}.png"
            data = path.read_bytes()
            self.assertTrue(data.startswith(b"\x89PNG\r\n\x1a\n"))
            self.assertGreater(len(data), 10000)
            self.assertIn(app_id, (ROOT / "index.html").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
