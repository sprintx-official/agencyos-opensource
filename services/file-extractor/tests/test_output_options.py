import unittest

from app.output_options import should_write_rich_artifacts


class OutputOptionsTest(unittest.TestCase):
    def test_markdown_only_disables_rich_artifacts(self):
        self.assertFalse(should_write_rich_artifacts({"outputMode": "markdown-only"}))

    def test_default_keeps_rich_artifacts(self):
        self.assertTrue(should_write_rich_artifacts({}))


if __name__ == "__main__":
    unittest.main()
