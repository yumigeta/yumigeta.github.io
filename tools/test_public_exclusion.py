"""Public exclusion must remove artifacts while retaining authored drafts."""
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest.mock import patch
import build_site


class PublicExclusionTests(unittest.TestCase):
    def test_retired_sources_are_not_copied_but_remain_recoverable(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            for slug in ('retired', 'current', 'draft'):
                page = root / 'learn' / slug / 'index.html'
                page.parent.mkdir(parents=True)
                page.write_text(slug, encoding='utf-8')
            registry = {'pages': [
                {'slug': 'retired', 'published': False, 'public_excluded': True},
                {'slug': 'current', 'published': True},
                {'slug': 'draft', 'published': False}]}
            with patch.object(build_site, 'ROOT', root):
                shutil.copytree(root / 'learn', root / 'output',
                                ignore=build_site.public_source_ignore(registry))
            self.assertFalse((root / 'output/retired').exists())
            self.assertTrue((root / 'learn/retired/index.html').is_file())
            self.assertTrue((root / 'output/current/index.html').is_file())
            self.assertTrue((root / 'output/draft/index.html').is_file())

    def test_an_excluded_page_cannot_be_republished_by_one_flag(self):
        with self.assertRaisesRegex(ValueError, 'excluded page marked published'):
            build_site.public_source_ignore({'pages': [
                {'slug': 'retired', 'published': True, 'public_excluded': True}]})

    def test_existing_ignore_rules_still_apply(self):
        ignore = build_site.public_source_ignore({'pages': []})
        self.assertEqual(ignore(build_site.ROOT / 'assets', ['.hidden', '_private', 'a.md', 'a.js']),
                         {'.hidden', '_private', 'a.md'})


if __name__ == '__main__':
    unittest.main()
