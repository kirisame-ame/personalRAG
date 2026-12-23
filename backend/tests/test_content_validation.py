import unittest

from fastapi import HTTPException

from api.content import _validate_text


class ValidateTextTests(unittest.TestCase):
    def test_strips_and_accepts_http_urls(self):
        url, title, description = _validate_text(
            "  https://example.com/post  ", " Title ", " A description "
        )
        self.assertEqual(url, "https://example.com/post")
        self.assertEqual(title, "Title")
        self.assertEqual(description, "A description")

    def test_rejects_non_http_url(self):
        with self.assertRaises(HTTPException) as raised:
            _validate_text("javascript:alert(1)", "Title", "Description")
        self.assertEqual(raised.exception.status_code, 422)

    def test_rejects_empty_title(self):
        with self.assertRaises(HTTPException):
            _validate_text("https://example.com", "   ", "Description")

    def test_rejects_long_description(self):
        with self.assertRaises(HTTPException):
            _validate_text("https://example.com", "Title", "word " * 201)


if __name__ == "__main__":
    unittest.main()
