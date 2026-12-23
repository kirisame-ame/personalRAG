import os
import unittest
from unittest import mock

from api import thread_tokens


class ThreadTokenTests(unittest.TestCase):
    def test_token_round_trip(self):
        with mock.patch.dict(os.environ, {"ADMIN_SESSION_SECRET": "test-secret"}):
            token = thread_tokens.issue_thread_token("thread-1")
            self.assertTrue(thread_tokens.verify_thread_token("thread-1", token))
            self.assertFalse(thread_tokens.verify_thread_token("thread-2", token))

    def test_rejects_missing_or_garbage(self):
        with mock.patch.dict(os.environ, {"ADMIN_SESSION_SECRET": "test-secret"}):
            self.assertFalse(thread_tokens.verify_thread_token("thread-1", None))
            self.assertFalse(thread_tokens.verify_thread_token("thread-1", "nope"))
            self.assertFalse(
                thread_tokens.verify_thread_token("thread-1", "9999999999.deadbeef")
            )

    def test_rejects_non_ascii_signature_without_raising(self):
        with mock.patch.dict(os.environ, {"ADMIN_SESSION_SECRET": "test-secret"}):
            future = int(thread_tokens.time.time()) + 60
            self.assertFalse(
                thread_tokens.verify_thread_token(
                    "thread-1", f"{future}.sïgnature"
                )
            )

    def test_missing_secret_never_verifies(self):
        with mock.patch.dict(os.environ, {"ADMIN_SESSION_SECRET": ""}):
            self.assertFalse(thread_tokens.verify_thread_token("thread-1", "1.2"))
            with self.assertRaises(RuntimeError):
                thread_tokens.issue_thread_token("thread-1")

    def test_expired_token(self):
        with mock.patch.dict(os.environ, {"ADMIN_SESSION_SECRET": "test-secret"}):
            with mock.patch.object(thread_tokens.time, "time", return_value=1000):
                token = thread_tokens.issue_thread_token("thread-1")
            expired_at = 1000 + thread_tokens.THREAD_TOKEN_TTL_SECONDS + 1
            with mock.patch.object(thread_tokens.time, "time", return_value=expired_at):
                self.assertFalse(thread_tokens.verify_thread_token("thread-1", token))


if __name__ == "__main__":
    unittest.main()
