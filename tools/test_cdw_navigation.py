"""Published reading sequences expose only their published successor."""
import unittest

from build_site import Document
from learn_v2 import render_next


class CdwNavigationTests(unittest.TestCase):
    def registry(self, next_published=True):
        pages = [
            {'slug': slug, 'published': published, 'title_en': slug, 'title_ja': slug}
            for slug, published in [('earlier', True), ('charge-density-waves', True),
                                    ('cdw-wavevector', next_published), ('later', False)]
        ]
        return {
            'pages': pages,
            'learning_order': [p['slug'] for p in pages],
            'learning_relations': {
                'charge-density-waves': {'next': {'page': 'cdw-wavevector'}},
                'cdw-wavevector': {'next': {'page': 'later'}},
            },
        }

    def test_first_page_links_only_to_published_second_page(self):
        registry = self.registry()
        for lang, prefix in [('en', ''), ('ja', '/ja')]:
            with self.subTest(lang=lang):
                output = render_next(registry['pages'][1], registry, lang)
                links = [n.attrs['href'] for n in Document(output).root.walk() if n.tag == 'a']
                self.assertEqual(links, [prefix + '/learn/cdw-wavevector/'])
                self.assertNotIn('learning-exit-previous', output)

    def test_draft_successor_does_not_create_a_footer(self):
        registry = self.registry(next_published=False)
        self.assertEqual(render_next(registry['pages'][1], registry, 'en'), '')

    def test_second_page_has_no_previous_or_unpublished_next(self):
        registry = self.registry()
        self.assertEqual(render_next(registry['pages'][2], registry, 'ja'), '')

    def test_other_published_articles_have_no_previous_only_footer(self):
        registry = self.registry()
        registry['pages'].append({'slug': 'another', 'published': True})
        registry['learning_order'].insert(1, 'another')
        output = render_next(registry['pages'][-1], registry, 'en')
        self.assertEqual(output, '')

    def test_other_published_articles_link_to_one_published_successor(self):
        registry = self.registry()
        registry['learning_relations']['earlier'] = {'next': {'page': 'charge-density-waves'}}
        output = render_next(registry['pages'][0], registry, 'en')
        links = [n.attrs['href'] for n in Document(output).root.walk() if n.tag == 'a']
        self.assertEqual(links, ['/learn/charge-density-waves/'])
        self.assertIn('learning-exit--next-only', output)
        self.assertNotIn('learning-exit-previous', output)


if __name__ == '__main__':
    unittest.main()
