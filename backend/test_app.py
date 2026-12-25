import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from backend.app import app


class CameraTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    @patch("backend.app.upstream")
    def test_status(self, upstream):
        upstream.return_value = httpx.Response(200, json={"ready": True})
        self.assertTrue(self.client.get("/api/v1/status").json()["ready"])
        upstream.return_value = httpx.Response(404)
        self.assertFalse(self.client.get("/api/v1/status").json()["ready"])
        upstream.side_effect = httpx.ConnectError("unavailable")
        self.assertEqual(self.client.get("/api/v1/status").status_code, 503)

    @patch("backend.app.upstream")
    def test_only_sdp(self, upstream):
        path = "/api/v1/whep"
        self.assertEqual(self.client.post(path, json={}).status_code, 415)
        headers = {"content-type": "application/sdp"}
        self.assertEqual(self.client.post(path, content=b"x"*65537, headers=headers).status_code, 413)
        upstream.assert_not_called()
        upstream.return_value = httpx.Response(201, content=b"answer",
            headers={"location": "/camera/whep/12345678-1234-1234-1234-123456789abc"})
        for content_type in ("application/sdp", "application/sdp; charset=utf-8"):
            with self.subTest(content_type=content_type):
                response = self.client.post(path, content=b"offer", headers={"content-type": content_type})
                self.assertEqual(response.status_code, 201)
                self.assertEqual(response.content, b"answer")
                self.assertEqual(response.headers["location"], path + "/12345678-1234-1234-1234-123456789abc")

    @patch("backend.app.upstream")
    def test_disconnect_already_closed(self, upstream):
        upstream.return_value = httpx.Response(404)
        response = self.client.delete("/api/v1/whep/12345678-1234-1234-1234-123456789abc")
        self.assertEqual(response.status_code, 204)
