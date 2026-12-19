#!/usr/bin/env python3
"""Publish the Selfdrive WebMCP bundle to GitHub Pages.

Usage:
    python3 scripts/publish.py --dry-run   validate locally and print the plan (default)
    python3 scripts/publish.py --publish   create or update benthepythondev00/selfdrive-webmcp, enable Pages, verify live
"""
from __future__ import annotations

import argparse
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import verify  # noqa: E402

REPO = "benthepythondev00/selfdrive-webmcp"
REPO_URL = f"https://github.com/{REPO}"
REPO_DESCRIPTION = "Zero-dependency W3C WebMCP client-side agent tools and verified catalog for the four Selfdrive iPhone apps"
TOPICS = ("webmcp", "ai-agents", "browser-agents", "ios-apps", "selfdrive", "json-schema")
IGNORE = shutil.ignore_patterns(".git", "__pycache__", "*.pyc", ".DS_Store", ".scratch")


def _run(cmd: list[str], cwd: pathlib.Path | None = None, timeout: int = 180, check: bool = True) -> subprocess.CompletedProcess:
    env = dict(os.environ)
    env.setdefault("GIT_TERMINAL_PROMPT", "0")
    proc = subprocess.run(cmd, cwd=str(cwd) if cwd else None, text=True, capture_output=True, timeout=timeout, env=env)
    if check and proc.returncode != 0:
        detail = (proc.stderr or proc.stdout or "").strip()[-1200:]
        raise RuntimeError(f"command failed ({proc.returncode}): {' '.join(cmd)}\n{detail}")
    return proc


def _gh_json(args: list[str], input_obj: dict | None = None, check: bool = True) -> subprocess.CompletedProcess:
    cmd = ["gh", "api", *args]
    if input_obj is not None:
        cmd.extend(["--input", "-"])
    env = dict(os.environ)
    env.setdefault("GIT_TERMINAL_PROMPT", "0")
    proc = subprocess.run(
        cmd,
        input=json.dumps(input_obj) if input_obj is not None else None,
        text=True,
        capture_output=True,
        timeout=120,
        env=env,
    )
    if check and proc.returncode != 0:
        raise RuntimeError(f"gh api failed ({proc.returncode}): {' '.join(args)}\n{(proc.stderr or proc.stdout).strip()[-1000:]}")
    return proc


def _git_identity(repo_dir: pathlib.Path) -> list[str]:
    args: list[str] = []
    for key, default in (("user.name", "benthepythondev00"), ("user.email", "benthepythondev0@gmail.com")):
        proc = subprocess.run(["git", "config", key], cwd=str(repo_dir), text=True, capture_output=True)
        if proc.returncode != 0 or not proc.stdout.strip():
            args.extend(["-c", f"{key}={default}"])
    return args


def _copy_bundle(dest: pathlib.Path) -> None:
    if dest.exists():
        for child in dest.iterdir():
            if child.name == ".git":
                continue
            if child.is_dir():
                shutil.rmtree(child)
            else:
                child.unlink()
    dest.mkdir(parents=True, exist_ok=True)
    for child in ROOT.iterdir():
        if child.name in (".git", "__pycache__", ".scratch") or child.suffix == ".pyc":
            continue
        if child.is_dir():
            shutil.copytree(child, dest / child.name, ignore=IGNORE)
        elif child.name != ".DS_Store":
            shutil.copy2(child, dest / child.name)


def _commit_all(repo_dir: pathlib.Path, message: str) -> bool:
    _run(["git", "add", "-A"], cwd=repo_dir)
    diff = subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=str(repo_dir))
    if diff.returncode == 0:
        return False
    identity = _git_identity(repo_dir)
    _run(["git", *identity, "commit", "-m", message], cwd=repo_dir)
    return True


def _tmp_root() -> pathlib.Path:
    base = pathlib.Path(os.environ.get("TMPDIR") or tempfile.gettempdir())
    base.mkdir(parents=True, exist_ok=True)
    return base


def _repo_exists() -> bool:
    proc = subprocess.run(["gh", "repo", "view", REPO, "--json", "name"], text=True, capture_output=True)
    return proc.returncode == 0


def _enable_pages() -> str:
    body = {"source": {"branch": "main", "path": "/"}}
    created = _gh_json([f"repos/{REPO}/pages"], input_obj=body, check=False)
    if created.returncode == 0:
        return "created"
    if "already exists" in (created.stderr + created.stdout).lower() or "409" in (created.stderr + created.stdout):
        updated = _gh_json(["-X", "PUT", f"repos/{REPO}/pages"], input_obj=body, check=False)
        if updated.returncode == 0:
            return "updated"
        raise RuntimeError(f"could not update GitHub Pages: {(updated.stderr or updated.stdout).strip()[-800:]}")
    raise RuntimeError(f"could not enable GitHub Pages: {(created.stderr or created.stdout).strip()[-800:]}")


def _wait_for_live(base_url: str, attempts: int = 45, delay: float = 4.0) -> tuple[bool, int]:
    url = base_url + "/"
    last_status = 0
    for _ in range(attempts):
        status, _ctype, body = verify.http_get(url, probe=True, timeout=20)
        last_status = status
        if status == 200 and b"Selfdrive agent tools" in body:
            return True, status
        time.sleep(delay)
    return False, last_status


def publish() -> int:
    errors = verify.collect_errors()
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        print(f"refusing to publish: {len(errors)} offline validation error(s)", file=sys.stderr)
        return 1
    for tool in ("gh", "git"):
        if not shutil.which(tool):
            print(f"ERROR: {tool} CLI is required to publish", file=sys.stderr)
            return 1
    auth = subprocess.run(["gh", "api", "user", "--jq", ".login"], text=True, capture_output=True)
    if auth.returncode != 0 or auth.stdout.strip() != "benthepythondev00":
        print(f"ERROR: gh is not authenticated as benthepythondev00: {(auth.stderr or auth.stdout).strip()[-300:]}", file=sys.stderr)
        return 1
    work = pathlib.Path(tempfile.mkdtemp(prefix="selfdrive-webmcp-", dir=str(_tmp_root())))
    try:
        repo_dir = work / "repo"
        exists = _repo_exists()
        if exists:
            _run(["git", "clone", REPO_URL + ".git", str(repo_dir)], cwd=work)
        else:
            repo_dir.mkdir(parents=True)
            _run(["git", "init", "-b", "main"], cwd=repo_dir)
        _copy_bundle(repo_dir)
        if not exists:
            _commit_all(repo_dir, "feat: publish Selfdrive WebMCP client-side agent tools")
            _run(
                [
                    "gh", "repo", "create", REPO, "--public",
                    "--description", REPO_DESCRIPTION,
                    "--source", str(repo_dir), "--remote", "origin", "--push",
                ],
                cwd=repo_dir,
            )
            print(f"created {REPO_URL}")
        else:
            changed = _commit_all(repo_dir, "docs: update Selfdrive WebMCP client-side agent tools")
            if changed:
                _run(["git", "push", "origin", "main"], cwd=repo_dir)
                print("updated and pushed main")
            else:
                print("repository already up to date; no commit pushed")
        page_result = _enable_pages()
        print(f"github pages: {page_result}")
        topic_cmd = ["gh", "repo", "edit", REPO, "--description", REPO_DESCRIPTION]
        for topic in TOPICS:
            topic_cmd.extend(["--add-topic", topic])
        topic_proc = subprocess.run(topic_cmd, text=True, capture_output=True)
        if topic_proc.returncode != 0:
            print(f"warning: could not update repo topics: {(topic_proc.stderr or topic_proc.stdout).strip()[:300]}")
        print("waiting for GitHub Pages to serve the hub...")
        live, status = _wait_for_live(verify.BASE_URL)
        if not live:
            print(f"ERROR: GitHub Pages did not answer HTTP 200 with the hub after waiting (last status {status})", file=sys.stderr)
            return 1
        live_errors = verify.check_live(verbose=True)
        if live_errors:
            for err in live_errors:
                print(f"ERROR: {err}", file=sys.stderr)
            print(f"published but live verification failed: {len(live_errors)} error(s)", file=sys.stderr)
            return 1
        print(f"PUBLISHED {verify.BASE_URL}/")
        print(f"REPO {REPO_URL}")
        return 0
    finally:
        shutil.rmtree(work, ignore_errors=True)


def dry_run() -> int:
    errors = verify.collect_errors()
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        print(f"FAILED: {len(errors)} error(s)", file=sys.stderr)
        return 1
    catalog = verify.load_json("catalog.json")
    tools = verify.load_json("tools.json")
    print("Selfdrive WebMCP publish plan (dry run)")
    print(f"  repository target: {REPO_URL} (public)")
    print(f"  pages: {len(verify.PAGES)} HTML pages ({', '.join(verify.PAGES)})")
    print(f"  apps: {', '.join(app['id'] for app in catalog['apps'])}")
    print(f"  tools: {len(tools)} read-only client-side tools ({', '.join(t['name'] for t in tools)})")
    print(f"  files: {sum(1 for p in ROOT.rglob('*') if p.is_file())} files copied from {ROOT.name}/")
    print(f"  live URL after Pages build: {verify.BASE_URL}/")
    print(f"  live checks: {len(verify.live_urls())} URLs including pages, assets, manifest, App Store and official sites")
    print("  verify locally: node tests/test_webmcp.mjs && python3 -m unittest discover -s tests -v && python3 scripts/build.py --check")
    print("  publish command: python3 scripts/publish.py --publish")
    print("dry run: nothing created, pushed, or changed")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Publish the Selfdrive WebMCP bundle to GitHub Pages.")
    parser.add_argument("--dry-run", action="store_true", help="validate and print the publish plan without changes (default)")
    parser.add_argument("--publish", action="store_true", help="create or update the public repository, enable Pages, and verify live")
    args = parser.parse_args()
    if args.publish:
        return publish()
    return dry_run()


if __name__ == "__main__":
    raise SystemExit(main())
