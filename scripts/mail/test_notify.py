import os
import unittest
from unittest.mock import patch

from notify import message


class MatchAlertTests(unittest.TestCase):
    @patch.dict(os.environ, {"MERRY_MAILBOX_ORIGIN": "https://example.invalid"})
    def test_single_match_alert_points_to_inbox_without_ids(self):
        for lang, phrase in (("ko", "비슷한 기억"), ("en", "similar memory"), ("ja", "似た思い出")):
            with self.subTest(language=lang):
                mail = message("from@example.invalid", "to@example.invalid", lang)
                text = mail.get_content()
                self.assertIn(phrase, text)
                self.assertEqual([line for line in text.splitlines() if line.startswith("https:")],
                                 [f"https://example.invalid/?mailbox=inbox&lang={lang}"])
                self.assertNotIn("to@example.invalid", text)


if __name__ == "__main__":
    unittest.main()
