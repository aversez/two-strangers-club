#!/usr/bin/env python3
"""Configure the club's hosted Auth mail transport. Preview by default, --apply to save."""
import argparse
import json
import os
import sys
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

AUTH_CONFIG = "https://api.supabase.com/v1/projects/tgbpfdyrqfqzusstbfiz/config/auth"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    settings = {
        "smtp_admin_email": "andrei.druga@aversez.de",
        "smtp_sender_name": "Two Strangers Club",
        "smtp_host": "smtp.resend.com",
        "smtp_port": "465",
        "smtp_user": "resend",
    }
    if not args.apply:
        print(json.dumps(settings, indent=2))
        return 0
    token = os.environ.get("SUPABASE_ACCESS_TOKEN")
    key = os.environ.get("RESEND_API_KEY")
    if not token or not key:
        sys.exit("Set SUPABASE_ACCESS_TOKEN and RESEND_API_KEY in the deployment environment.")
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    request = Request(AUTH_CONFIG, headers=headers, method="PATCH",
                      data=json.dumps({**settings, "smtp_pass": key}).encode())
    try:
        with urlopen(request, timeout=30):
            pass
        with urlopen(Request(AUTH_CONFIG, headers=headers), timeout=30) as response:
            saved = json.load(response)
    except HTTPError as error:
        sys.exit(f"Auth configuration request failed (HTTP {error.code}).")
    except URLError:
        sys.exit("Could not verify the Auth configuration. Check connectivity and retry.")
    if any(str(saved.get(k)) != v for k, v in settings.items()):
        sys.exit("The saved configuration differs from the requested mail transport.")
    print("Resend SMTP settings verified for Two Strangers Club.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
