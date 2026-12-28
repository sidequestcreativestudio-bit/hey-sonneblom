"""Read-only anonymous store catalogue health check. No credentials in logs."""
import http.client
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlencode

STORE_HOST = "ggirkzulerniqvsrtvxe.supabase.co"
CONFIG = Path(__file__).resolve().parents[1] / "supabase-config.js"
MAX_RESPONSE = 65536


class HealthError(Exception):
    """Safe diagnostic message: never contains data or key values."""


def read_config(path=CONFIG):
    try:
        source = path.read_text(encoding="utf-8")
    except OSError:
        raise HealthError("Cannot read the website's public configuration.") from None
    def value(name):
        found = re.findall(
            r'^\s*window\.' + re.escape(name) + r'\s*=\s*["\']([^"\']+)["\']\s*;',
            source, flags=re.MULTILINE,
        )
        if len(found) != 1:
            raise HealthError("Expected exactly one main-store configuration value.")
        return found[0]
    url = value("HEY_SONNEBLOM_SUPABASE_URL")
    key = value("HEY_SONNEBLOM_SUPABASE_KEY")
    if url != f"https://{STORE_HOST}":
        raise HealthError("Main-store project URL does not match the expected project.")
    if not re.fullmatch(r"sb_publishable_[A-Za-z0-9_-]+", key):
        raise HealthError("Expected a browser publishable key, not a secret or service-role key.")
    return key


def check_catalogue(key, connection_factory=http.client.HTTPSConnection):
    query = urlencode({
        "select": "id,product_images(image_url,display_order)",
        "status": "eq.available",
        "limit": "1",
    })
    # HTTPSConnection does not follow redirects; a key never leaves the expected host.
    connection = connection_factory(STORE_HOST, timeout=25)
    try:
        connection.request("GET", "/rest/v1/products?" + query, headers={
            "apikey": key,
            "Accept": "application/json",
            "Cache-Control": "no-cache",
            "User-Agent": "HeySonneblom-Catalogue-Health/1.0",
        })
        response = connection.getresponse()
        if response.status != 200:
            raise HealthError(f"Catalogue request returned HTTP {response.status}.")
        raw = response.read(MAX_RESPONSE + 1)
        if len(raw) > MAX_RESPONSE:
            raise HealthError("Catalogue response exceeded expected size.")
        try:
            rows = json.loads(raw)
        except (ValueError, UnicodeError):
            raise HealthError("Catalogue response was not valid JSON.") from None
        if not isinstance(rows, list) or len(rows) > 1:
            raise HealthError("Unexpected catalogue response shape.")
        for row in rows:
            if not isinstance(row, dict) or not isinstance(row.get("id"), str) or not isinstance(row.get("product_images"), list):
                raise HealthError("Catalogue response did not include expected product/image fields.")
        return bool(rows)
    except (OSError, http.client.HTTPException):
        raise HealthError("Could not connect to the main-store catalogue (network/TLS/timeout).") from None
    finally:
        connection.close()


def main():
    try:
        has_product = check_catalogue(read_config())
    except HealthError as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        return 1
    if has_product:
        print("PASS: Main-store catalogue is reachable; an available product and image relation were returned.")
    else:
        print("PASS: Main-store catalogue is reachable.")
        print("WARNING: No available products returned. Check stock and public catalogue permissions if unexpected.")
    # No row contents, URLs, or keys printed. Successful query does not verify storage files.
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
