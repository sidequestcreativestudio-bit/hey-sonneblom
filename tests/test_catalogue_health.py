"""Offline tests for the health check, using no real Supabase calls."""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from check_catalogue_health import HealthError, STORE_HOST, check_catalogue, read_config


class Response:
    def __init__(self, status, body):
        self.status = status
        self.body = body
    def read(self, size):
        return self.body[:size]


class Connection:
    def __init__(self, response, fail=False):
        self.response = response
        self.fail = fail
        self.closed = False
        self.sent = None
    def request(self, method, path, headers):
        self.sent = method, path, headers
        if self.fail:
            raise TimeoutError()
    def getresponse(self):
        return self.response
    def close(self):
        self.closed = True


class HealthTests(unittest.TestCase):
    def probe(self, status=200, body=b"[]", fail=False):
        connection = Connection(Response(status, body), fail)
        def connect(host, timeout):
            self.assertEqual(host, STORE_HOST)
            self.assertEqual(timeout, 25)
            return connection
        return connection, connect

    def test_available_product(self):
        body = json.dumps([{"id": "fixture", "product_images": []}]).encode()
        connection, connect = self.probe(body=body)
        self.assertTrue(check_catalogue("sb_publishable_test", connect))
        method, path, headers = connection.sent
        self.assertEqual(method, "GET")
        self.assertEqual(urlsplit(path).path, "/rest/v1/products")
        self.assertEqual(parse_qs(urlsplit(path).query)["status"], ["eq.available"])
        self.assertEqual(parse_qs(urlsplit(path).query)["limit"], ["1"])
        self.assertEqual(headers["apikey"], "sb_publishable_test")
        self.assertNotIn("Authorization", headers)
        self.assertTrue(connection.closed)

    def test_empty_catalogue_is_reachable(self):
        _, connect = self.probe()
        self.assertFalse(check_catalogue("sb_publishable_test", connect))

    def test_http_failure_and_redirect(self):
        for status in [302, 401, 403, 503]:
            with self.subTest(status=status):
                connection, connect = self.probe(status=status, body=b"private response")
                with self.assertRaisesRegex(HealthError, f"HTTP {status}"):
                    check_catalogue("sb_publishable_test", connect)
                self.assertTrue(connection.closed)

    def test_invalid_payload(self):
        for body in [b"<html>", b"{}", b"[{}]", b"x"*65537]:
            with self.subTest(body=body[:30]):
                _, connect = self.probe(body=body)
                with self.assertRaises(HealthError):
                    check_catalogue("sb_publishable_test", connect)

    def test_connection_error(self):
        connection, connect = self.probe(fail=True)
        with self.assertRaisesRegex(HealthError, "Could not connect"):
            check_catalogue("sb_publishable_test", connect)
        self.assertTrue(connection.closed)

    def test_config_uses_main_project_and_publishable_key(self):
        with tempfile.TemporaryDirectory() as directory:
            config = Path(directory) / "supabase-config.js"
            def set_config(host, key):
                config.write_text(
                    f'window.HEY_SONNEBLOM_SUPABASE_URL = "https://{host}";\n'
                    f'window.HEY_SONNEBLOM_SUPABASE_KEY = "{key}";\n'
                    'window.HEY_SONNEBLOM_CUSTOMER_SUPABASE_KEY = "sb_publishable_other";\n'
                )
            set_config(STORE_HOST, "sb_publishable_fixture")
            self.assertEqual(read_config(config), "sb_publishable_fixture")
            set_config(STORE_HOST, "sb_secret_fixture")
            with self.assertRaises(HealthError):
                read_config(config)
            set_config("njseqvvpefhhwgjecqed.supabase.co", "sb_publishable_fixture")
            with self.assertRaises(HealthError):
                read_config(config)


if __name__ == "__main__":
    unittest.main()
