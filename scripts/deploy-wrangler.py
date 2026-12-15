#!/usr/bin/env python3
"""Run wrangler pages deploy for disposable-email-checker using the
custom.cloudflare connector's surrogate credential (swapped for the real
token on egress). The surrogate value is never printed.

Usage: deploy-wrangler.py <branch>   (run from the repo root; dist/ +
functions/ + wrangler.toml are picked up from there)
"""
import os
import subprocess
import sys
import urllib.request

sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request

ACCOUNT_ID = "cb724477e6943c782c1f69610c60b155"
PROJECT = "disposable-email-checker"


def surrogate_token():
    request = urllib.request.Request("https://api.cloudflare.com/client/v4/")
    add_surrogate_to_request(request, "custom.cloudflare", allowed_hosts=["api.cloudflare.com"])
    auth = request.get_header("Authorization")
    if not auth or not auth.startswith("Bearer "):
        raise RuntimeError("no surrogate Authorization header was produced")
    return auth[len("Bearer "):]


def main():
    branch = sys.argv[1] if len(sys.argv) > 1 else "main"
    env = dict(os.environ)
    env["CLOUDFLARE_API_TOKEN"] = surrogate_token()
    env["CLOUDFLARE_ACCOUNT_ID"] = ACCOUNT_ID
    env["WRANGLER_SEND_METRICS"] = "false"
    cmd = [
        "npx", "-y", "wrangler@4", "pages", "deploy", "dist",
        "--project-name", PROJECT, "--branch", branch, "--commit-dirty=true",
    ]
    print("running:", " ".join(cmd))
    result = subprocess.run(cmd, env=env)
    return result.returncode


if __name__ == "__main__":
    sys.exit(main())
