"""Validate generated site metadata and Learn pages. Run after build_site.py."""
import json
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET
from build_site import TOOL_PATHS, ROOT, OUTPUT, ORIGIN, Document, Element, localized, strip_language

def check(condition, message):
    if not condition:
        raise AssertionError(message)

def content(node):
    return ''.join(content(c) if isinstance(c, Element) else c for c in node.children)

def article_figures(node):
    shell = {'site-nav', 'rail-left', 'rail-right', 'mobile-toc'}
    if shell.intersection((node.attrs.get('class') or '').split()):
        return
    if node.tag in ('canvas', 'svg', 'input', 'select'):
        yield node.tag, {k: '' if v is None else v for k, v in node.attrs.items()}
    for child in node.children:
        if isinstance(child, Element):
            yield from article_figures(child)

def validate():
    for file in OUTPUT.rglob('*.html'):
        head = next((n for n in Document(file.read_text(encoding='utf-8')).root.walk() if n.tag == 'head'), None)
        if head is not None:
            check(not any(n.tag == 'meta' and 'og:site_name' in (n.attrs.get('property'), n.attrs.get('name'))
                          for n in head.walk()), 'Site name in page metadata: ' + file.relative_to(OUTPUT).as_posix())

    site_pages = json.loads((ROOT / 'site/pages.json').read_text(encoding='utf-8'))['pages']
    for page in site_pages:
        route = page['path']
        file = OUTPUT / route.strip('/') / 'index.html'
        nodes = list(Document(file.read_text(encoding='utf-8')).root.walk())
        canonicals = [n.attrs.get('href') for n in nodes if n.tag == 'link' and n.attrs.get('rel') == 'canonical']
        check(canonicals == [ORIGIN + route], 'Wrong site page canonical: ' + route)
        og_urls = [n.attrs.get('content') for n in nodes if n.tag == 'meta' and n.attrs.get('property') == 'og:url']
        check(og_urls == [ORIGIN + route], 'Wrong site page Open Graph URL: ' + route)
        titles = [content(n) for n in nodes if n.tag == 'title']
        check(len(titles) == 1 and titles[0], 'Missing/duplicate site page title: ' + route)
        for key in ('og:title', 'twitter:title'):
            values = [n.attrs.get('content') for n in nodes
                      if n.tag == 'meta' and (n.attrs.get('property') or n.attrs.get('name')) == key]
            check(values == titles, 'Site page title metadata differs: ' + route)

    registry = json.loads((ROOT / 'learn/pages.json').read_text(encoding='utf-8'))
    excluded_paths = set()
    route_source = (OUTPUT / 'assets/js/learn-routes.js').read_text(encoding='utf-8')
    for page in registry['pages']:
        if page.get('public_excluded'):
            check(not page.get('published'), 'Excluded page is marked published: ' + page['slug'])
            path = '/learn/' + page['slug'] + '/'
            excluded_paths.add(path)
            check(json.dumps(path) not in route_source, 'Excluded page is in public route allowlist: ' + path)
            for lang in ('en', 'ja'):
                route = localized(path, lang)
                check(not (OUTPUT / route.strip('/')).exists(), 'Excluded article remains in artifact: ' + route)
    articles = [p for p in registry['pages'] if p.get('published') and not p.get('planned')]
    new_categories = {category['id'] for category in registry.get('category_architectures', [])}
    v2_paths = {'/learn/' + p['slug'] + '/' for p in articles if p['category'] in new_categories}
    paths = ['/learn/'] + ['/learn/' + p['slug'] + '/' for p in articles]
    for path in paths:
        source = (ROOT / path.strip('/') / 'index.html').read_text(encoding='utf-8')
        for lang in ('en', 'ja'):
            localized_source = Document(source).root
            strip_language(localized_source, lang)
            source_scripts = [content(n) for n in localized_source.walk()
                              if n.tag == 'script' and n.attrs.get('type') != 'application/ld+json']
            route = localized(path, lang)
            file = OUTPUT / route.strip('/') / 'index.html'
            check(file.is_file(), 'Missing page: ' + route)
            nodes = list(Document(file.read_text(encoding='utf-8')).root.walk())
            root = next(n for n in nodes if n.tag == 'html')
            check(all(root.attrs.get(k) == lang for k in ('lang', 'data-lang', 'data-page-lang')), 'Wrong language: ' + route)
            new_index = path == '/learn/' and bool(new_categories)
            if path in v2_paths or new_index:
                shell = 'index' if new_index else 'article'
                check(root.attrs.get('data-static-shell') == shell, 'Missing static Learn shell: ' + route)
            canonicals = [n.attrs.get('href') for n in nodes if n.tag == 'link' and n.attrs.get('rel') == 'canonical']
            check(canonicals == [ORIGIN + route], 'Wrong self canonical: ' + route)
            alternates = {n.attrs.get('hreflang'): n.attrs.get('href') for n in nodes if n.tag == 'link' and n.attrs.get('rel') == 'alternate'}
            check(alternates == {'en': ORIGIN + path, 'ja': ORIGIN + '/ja' + path, 'x-default': ORIGIN + path}, 'Wrong alternates: ' + route)
            check(not any(n.tag == 'meta' and n.attrs.get('name') == 'robots' and 'noindex' in n.attrs.get('content', '') for n in nodes), 'Public page blocked')
            titles = [content(n) for n in nodes if n.tag == 'title']
            check(len(titles) == 1 and titles[0], 'Missing/duplicate title: ' + route)
            h1 = next(n for n in nodes if n.tag == 'h1')
            check(content(h1).strip() == titles[0], 'Title and heading differ: ' + route)
            descriptions = [n.attrs['content'] for n in nodes if n.tag == 'meta' and n.attrs.get('name') == 'description']
            check(len(descriptions) == 1 and descriptions[0], 'Missing/duplicate description')
            if lang == 'ja':
                check(any('\u3040' <= c <= '\u9fff' for c in descriptions[0]), 'Missing Japanese description')
            opposite = 'i18n-' + ('en' if lang == 'ja' else 'ja')
            check(not any(opposite in (n.attrs.get('class') or '').split() for n in nodes), 'Other language remains: ' + route)
            toggles = [n for n in nodes if 'lang-btn' in (n.attrs.get('class') or '').split()]
            check(len(toggles) == 1 and toggles[0].tag == 'a'
                  and toggles[0].attrs.get('href') == localized(path, 'ja' if lang == 'en' else 'en'), 'Switch is not an alternate link')
            if path in v2_paths:
                rails = [n for n in nodes if 'rail-right' in (n.attrs.get('class') or '').split()]
                for rail in rails:
                    blocks = [n for n in rail.walk() if 'nbblock' in (n.attrs.get('class') or '').split()]
                    check(all('nb-toc-wrap' in (n.attrs.get('class') or '').split() for n in blocks),
                          'Right rail must contain only the in-page contents: ' + route)
                    check(all(n.attrs.get('href', '').startswith('#') for n in rail.walk() if n.tag == 'a'),
                          'Right rail links outside the page: ' + route)
                exits = [n for n in nodes if 'learning-exit' in (n.attrs.get('class') or '').split()]
                footer_links = [n.attrs.get('href') for exit in exits for n in exit.walk() if n.tag == 'a']
                article = next(p for p in articles if path == '/learn/' + p['slug'] + '/')
                next_slug = registry.get('learning_relations', {}).get(article['slug'], {}).get('next', {}).get('page')
                next_page = next((p for p in articles if p['slug'] == next_slug), None)
                expected_next = [localized('/learn/' + next_page['slug'] + '/', lang)] if next_page else []
                check(footer_links == expected_next and len(exits) <= 1,
                      'Article footer must link only to its published successor: ' + route)
                check(not any('learning-exit-previous' in (n.attrs.get('class') or '').split() for n in nodes),
                      'Previous link remains in article footer: ' + route)
            for n in nodes:
                if n.tag == 'a':
                    target = urlsplit(n.attrs.get('href', ''))
                    if not target.netloc and target.path.startswith(('/learn/', '/ja/learn/')):
                        check((OUTPUT / target.path.strip('/') / 'index.html').is_file(), 'Broken link: ' + target.path)
                        if n not in toggles:
                            check(target.path.startswith('/ja/learn/') == (lang == 'ja'), 'Link changes language: ' + target.path)
                            plain = target.path.removeprefix('/ja') if lang == 'ja' else target.path
                            check(plain in paths, 'Public link exposes a draft: ' + target.path)
                if n.tag == 'script' and n.attrs.get('type') == 'application/ld+json':
                    data = json.loads(content(n))
                    if data.get('@type') == 'LearningResource':
                        check(data['inLanguage'] == lang and data['url'] == ORIGIN + route, 'Wrong structured language')
            scripts = [content(n) for n in nodes if n.tag == 'script' and n.attrs.get('type') != 'application/ld+json'
                       and n.attrs.get('src') != '/assets/js/learn-routes.js']
            check(scripts == source_scripts, 'Inline figure code changed: ' + route)
            figure_tags = ('canvas', 'svg', 'input', 'select')
            if path in v2_paths or new_index:
                before, after = list(article_figures(localized_source)), list(article_figures(root))
            else:
                before = [(n.tag, n.attrs) for n in localized_source.walk() if n.tag in figure_tags]
                after = [(n.tag, n.attrs) for n in nodes if n.tag in figure_tags]
            check(before == after, 'Figure markup changed: ' + route)
            if path == '/learn/':
                links = {n.attrs.get('href') for n in nodes if n.tag == 'a'}
                if new_index:
                    route_prefix = localized('/learn/', lang)
                    article_links = {link for link in links if link and link.startswith(route_prefix)
                                     and urlsplit(link).path != route_prefix}
                    check(article_links == {localized(p, lang) for p in v2_paths},
                          'Learn index articles must match the public curriculum: ' + route)
                else:
                    check(all(localized(p, lang) in links for p in paths[1:]),
                          'Index needs JS to discover articles')
    ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9', 'x': 'http://www.w3.org/1999/xhtml'}
    sitemap = ET.parse(OUTPUT / 'sitemap.xml')
    entries = sitemap.getroot().findall('s:url', ns)
    check(not (ROOT / 'sitemap.xml').exists(), 'Source sitemap must not exist')
    expected = {ORIGIN + p['path']: p.get('lastmod') for p in site_pages}
    for path in paths:
        article = next((p for p in articles if path == '/learn/' + p['slug'] + '/'), None)
        lastmod = article.get('lastmod') if article else registry.get('index_lastmod')
        for lang in ('en', 'ja'):
            expected[ORIGIN + localized(path, lang)] = lastmod
    for path in TOOL_PATHS:
        for lang in ('en', 'ja'):
            route = localized(path, lang)
            expected[ORIGIN + route] = None
            source = (OUTPUT / route.strip('/') / 'index.html').read_text(encoding='utf-8')
            check('noindex' not in source and 'rel="canonical" href="' + ORIGIN + route + '"' in source,
                  'Wrong public tool metadata: ' + route)
            check('/dev/' not in source, 'Development link on ' + route)
    actual = {n.findtext('s:loc', namespaces=ns): n.findtext('s:lastmod', namespaces=ns) for n in entries}
    check(actual == expected and len(entries) == len(expected), 'Sitemap page metadata or dates incorrect')

    learn = [n for n in entries if '/learn/' in n.findtext('s:loc', namespaces=ns)]
    check({n.findtext('s:loc', namespaces=ns) for n in learn}
          == {ORIGIN + localized(p, lang) for p in paths for lang in ('en', 'ja')}, 'Sitemap routes incorrect')
    check(all(len(n.findall('x:link', ns)) == 3 for n in learn), 'Sitemap language alternates missing')
    for prefix in ('learn', 'ja/learn', 'tools', 'ja/tools'):
        public = paths if prefix.endswith('learn') else TOOL_PATHS
        lang = 'ja' if prefix.startswith('ja/') else 'en'
        allowed = {OUTPUT / localized(path, lang).strip('/') / 'index.html' for path in public}
        check(set((OUTPUT / prefix).rglob('*.html')) == allowed, 'Unexpected page in ' + prefix)
    check(not any(OUTPUT.rglob('dev')), 'Development directory in production')
    print(f'PASS: {len(paths) * 2} Learn pages and {len(TOOL_PATHS) * 2} tool pages; metadata, links and sitemap.')

if __name__ == '__main__':
    validate()
