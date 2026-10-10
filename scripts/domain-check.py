#!/usr/bin/env python3
"""Check whether domain names are registered, using the registries' RDAP services (read-only lookups).

Usage: python3 scripts/domain-check.py orbitstories storykeep --tlds com,app

"not registered" means the registry had no record at the moment of the lookup. Anyone can register the
name a minute later, and a registry may still reserve a name or price it as premium. Trademark clearance
is a separate question for the legal contacts.
"""
import argparse, time, urllib.error, urllib.request


def rdap_url(domain):
    tld = domain.rsplit(".", 1)[-1]
    if tld in ("com", "net"):
        return f"https://rdap.verisign.com/{tld}/v1/domain/{domain}"
    return f"https://rdap.org/domain/{domain}"      # bootstrap service; redirects to the registry


def status(domain):
    req = urllib.request.Request(rdap_url(domain), headers={"Accept": "application/rdap+json"})
    try:
        with urllib.request.urlopen(req, timeout=12) as r:
            return "registered" if r.status == 200 else f"unknown (HTTP {r.status})"
    except urllib.error.HTTPError as e:
        return "not registered" if e.code == 404 else f"unknown (HTTP {e.code})"
    except Exception as e:
        return f"unknown ({type(e).__name__})"


def main():
    ap = argparse.ArgumentParser(description="Check domain registration through RDAP.")
    ap.add_argument("names", nargs="+", help="names without a TLD, for example orbitstories")
    ap.add_argument("--tlds", default="com,app", help="comma-separated TLDs (default: com,app)")
    args = ap.parse_args()
    for name in args.names:
        for tld in args.tlds.split(","):
            domain = f"{name.lower()}.{tld.strip()}"
            print(f"{domain:32} {status(domain)}")
            time.sleep(0.25)                         # be gentle with the registries


if __name__ == "__main__":
    main()
