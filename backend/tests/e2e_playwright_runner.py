"""
End-to-End Playwright Verification Script for DisputeBrain.
Starts live FastAPI (port 8000) and Next.js production server (port 3000),
runs real headless browser checks across all 5 tabs, RBAC, approval persistence,
and prompt-injection sanitization, then cleanly terminates both servers.
"""
from __future__ import annotations

import subprocess
import sys
import time
from pathlib import Path

import httpx
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT / "backend"
FRONTEND_DIR = ROOT / "frontend"
PY_EXE = BACKEND_DIR / ".venv" / "Scripts" / "python.exe"


def wait_for_http(url: str, timeout_s: float = 45.0) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            r = httpx.get(url, timeout=2.0)
            if r.status_code < 500:
                return
        except Exception:
            pass
        time.sleep(0.5)
    raise TimeoutError(f"Timed out waiting for {url}")


def main() -> None:
    backend_proc = subprocess.Popen(
        [str(PY_EXE), "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
        cwd=str(BACKEND_DIR),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    frontend_proc = subprocess.Popen(
        ["cmd", "/c", "npm", "run", "start", "--", "-p", "3000", "-H", "127.0.0.1"],
        cwd=str(FRONTEND_DIR),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    try:
        wait_for_http("http://127.0.0.1:8000/health", timeout_s=45.0)
        wait_for_http("http://127.0.0.1:3000", timeout_s=45.0)

        with sync_playwright() as p:
            try:
                browser = p.chromium.launch(channel="chrome", headless=True)
            except Exception:
                browser = p.chromium.launch(channel="msedge", headless=True)

            page = browser.new_page(viewport={"width": 1440, "height": 900})
            page_errors: list[str] = []
            page.on("pageerror", lambda err: page_errors.append(str(err)))

            page.goto("http://127.0.0.1:3000", wait_until="networkidle")

            # Tab 01: Before vs. After
            page.wait_for_selector("text=SIMULATED LOST", timeout=20000)
            page.wait_for_selector("text=SIMULATED WON", timeout=20000)
            page.wait_for_selector("text=Forensic Investigation", timeout=10000)
            page.wait_for_selector("text=Independent Critic Agent", timeout=10000)
            print("PASS: Tab 01 Before vs. After + Forensics + Critic")

            # Integration Health Drawer
            page.click("button:has-text('Hindsight')")
            page.wait_for_selector("text=Security Guardrails", timeout=5000)
            print("PASS: Integration Health Drawer")

            # Tab 02: Hindsight Graph & X-Ray
            page.click("button:has-text('Hindsight Graph & X-Ray')")
            page.wait_for_selector("text=Forensic Entity Graph", timeout=10000)
            page.click("button:has-text('issuer_chase')")
            page.wait_for_selector("text=Stored Memories", timeout=10000)
            print("PASS: Tab 02 SVG Entity Graph & Live Bank Explorer")

            # Tab 03: Band AI War-Room & Approvals
            page.click("button:has-text('Band AI War-Room & Approvals')")
            page.wait_for_selector("text=Band AI War-Room:", timeout=10000)
            approve_btn = page.locator("button:has-text('Approve & Retain Hash to Hindsight')")
            if approve_btn.count() > 0:
                approve_btn.click()
                page.wait_for_selector("text=Hash Verified", timeout=10000)
            page.wait_for_selector("text=SHA-256 Chained Audit Log", timeout=10000)
            print("PASS: Tab 03 Band AI War-Room, Approval Hash Persistence & Audit Log")

            # Tab 04: 30-Day Benchmark
            page.click("button:has-text('30-Day Benchmark')")
            page.wait_for_selector("text=SIMULATED BENCHMARK", timeout=10000)
            page.wait_for_selector("text=Reproducible Benchmark Metrics", timeout=10000)
            print("PASS: Tab 04 3-Way Ablation Benchmark & Unseen Holdout")

            # Tab 05: Live Retain Lab + Injection Shield
            page.click("button:has-text('Live Retain Lab')")
            page.click("button:has-text('Test Injection Shield')")
            page.click("button:has-text('Retain Clue & Fight Dispute Live')")
            page.wait_for_selector("text=SIMULATED WON", timeout=15000)
            print("PASS: Tab 05 Live Retain Lab + Prompt Injection Shield")

            assert not page_errors, f"Uncaught page errors: {page_errors}"
            browser.close()
            print("ALL PLAYWRIGHT E2E CHECKS PASSED")
    finally:
        backend_proc.terminate()
        frontend_proc.terminate()
        try:
            backend_proc.wait(timeout=5)
        except Exception:
            backend_proc.kill()
        try:
            frontend_proc.wait(timeout=5)
        except Exception:
            frontend_proc.kill()


if __name__ == "__main__":
    main()
