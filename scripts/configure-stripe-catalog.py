"""Provision the Two Strangers monthly launch catalog in its Stripe sandbox."""
import argparse
import json
import os
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

MONTHLY_CENTS = {
    "plus": 1990, "premium": 4990, "black": 9990,
    "couple_plus": 1592, "couple_premium": 3992, "couple_black": 7992,
}


# Proposed prices for non-redeemable digital gifts, independent of memberships.
# These are sandbox-only and do not represent money transfers to recipients.
GIFT_CENTS = {
    "rose": 99, "spark": 299, "bouquet": 999, "celebration": 2499,
    "signature": 4999, "grand_gesture": 9999,
}


def stripe(key, path, fields=None, *, write=False, idempotency=None, allow_missing=False):
    headers = {"Authorization": f"Bearer {key}"}
    if idempotency:
        headers["Idempotency-Key"] = idempotency
    encoded = urlencode(fields or {})
    url = "https://api.stripe.com/v1/" + path
    if not write and encoded:
        url += "?" + encoded
    request = Request(url, headers=headers, data=encoded.encode() if write else None)
    try:
        with urlopen(request, timeout=30) as response:
            return json.load(response)
    except HTTPError as error:
        if allow_missing and error.code == 404:
            return None
        raise RuntimeError(f"Stripe {path} returned HTTP {error.code}") from None


def provision(key, account):
    if not key.startswith(("sk_test_", "rk_test_")):
        raise ValueError("A Stripe sandbox key is required.")
    if not account.startswith("acct_") or stripe(key, "account")["id"] != account:
        raise ValueError("Stripe account does not match the selected club sandbox.")
    for slug, cents in MONTHLY_CENTS.items():
        product_id = "two_strangers_" + slug
        lookup = product_id + "_monthly_eur"
        metadata = {"metadata[project]": "two_strangers_club", "metadata[plan_slug]": slug}
        product = stripe(key, "products/" + product_id, allow_missing=True)
        if product is None:
            product = stripe(key, "products", {
                **metadata, "id": product_id, "name": "Two Strangers Club · " + slug.replace("_", " ").title(),
            }, write=True, idempotency=product_id)
        if not product["active"] or product["livemode"] or product["metadata"].get("plan_slug") != slug or product["metadata"].get("project") != "two_strangers_club":
            raise ValueError(f"Unexpected Stripe product for {slug}.")
        prices = stripe(key, "prices", {"lookup_keys[]": lookup})["data"]
        price = prices[0] if prices else stripe(key, "prices", {
            **metadata, "product": product_id, "lookup_key": lookup, "currency": "eur",
            "unit_amount": cents, "recurring[interval]": "month",
        }, write=True, idempotency=lookup + "_" + str(cents))
        period = price.get("recurring") or {}
        if (price["livemode"] or not price["active"] or price["product"] != product_id
                or price["unit_amount"] != cents or price["currency"] != "eur"
                or period.get("interval") != "month" or period.get("interval_count") != 1):
            raise ValueError(f"Existing price differs for {slug}. Review before changing it.")
        print(slug, price["id"])


def provision_gifts(key, account):
    if not key.startswith(("sk_test_", "rk_test_")):
        raise ValueError("A Stripe sandbox key is required.")
    if not account.startswith("acct_") or stripe(key, "account")["id"] != account:
        raise ValueError("Stripe account does not match the selected club sandbox.")
    for slug, cents in GIFT_CENTS.items():
        product_id = "two_strangers_gift_" + slug
        lookup = product_id + "_eur"
        metadata = {"metadata[project]": "two_strangers_club", "metadata[gift_slug]": slug}
        product = stripe(key, "products/" + product_id, allow_missing=True)
        if product is None:
            product = stripe(key, "products", {
                **metadata, "id": product_id, "name": "Two Strangers Gift · " + slug.replace("_", " ").title(),
            }, write=True, idempotency=product_id)
        if not product["active"] or product["livemode"] or product["metadata"].get("gift_slug") != slug or product["metadata"].get("project") != "two_strangers_club":
            raise ValueError(f"Unexpected Stripe gift product for {slug}.")
        prices = stripe(key, "prices", {"lookup_keys[]": lookup})["data"]
        price = prices[0] if prices else stripe(key, "prices", {
            **metadata, "product": product_id, "lookup_key": lookup, "currency": "eur",
            "unit_amount": cents,
        }, write=True, idempotency=lookup + "_" + str(cents))
        if (price["livemode"] or not price["active"] or price["product"] != product_id
                or price["unit_amount"] != cents or price["currency"] != "eur" or price.get("recurring")):
            raise ValueError(f"Existing gift price differs for {slug}. Review before changing it.")
        print(slug, price["id"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sandbox-account", help="Apply to this Stripe sandbox account ID")
    parser.add_argument("--gifts", action="store_true", help="Select the proposed one-off digital gift catalog")
    args = parser.parse_args()
    if args.sandbox_account:
        (provision_gifts if args.gifts else provision)(os.environ.get("STRIPE_SECRET_KEY", ""), args.sandbox_account)
    else:
        for name, amount in (GIFT_CENTS if args.gifts else MONTHLY_CENTS).items():
            print(f"{name}: EUR {amount / 100:.2f}" + ("" if args.gifts else " / month"))
