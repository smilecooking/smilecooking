"""Check the published static tree. Run at the repository root with Python + lxml."""
from pathlib import Path
from urllib.parse import urlsplit, urljoin, unquote
from lxml import html,etree
import json,sys,re
root=Path(__file__).resolve().parents[1]
base='https://smilecooking.jp'
def file(url):
    path=unquote(urlsplit(url).path)
    return root/(path.lstrip('/')+('index.html' if path.endswith('/') else ''))
def parse(url):return html.parse(str(file(url)))
def req(value,where):
    if not value: raise ValueError(where)
m=json.loads((root/'URL_MIGRATION.json').read_text())
aliases=m['redirects']
pages=etree.parse(str(root/'sitemap.xml')).xpath('//*[local-name()="loc"]/text()')
assert len(set(pages))==len(pages)==23
assert all(base+x in pages for x in m['retained']+m['promoted'])
assert base+'/first-time/' in pages and base+'/trial/' in pages
assert 'Sitemap: '+base+'/sitemap.xml' in (root/'robots.txt').read_text()
assert 'Disallow: /' not in (root/'robots.txt').read_text()
assert (root/'CNAME').read_text().strip()=='smilecooking.jp' and (root/'.nojekyll').is_file()
titles=set();descs=set();links=set();cta=0;ids={};new=[]
for page in pages:
    doc=parse(page)
    path=urlsplit(page).path
    assert page.startswith(base+'/') and path not in aliases
    assert doc.xpath('//link[@rel="canonical"]/@href')==[page],page
    assert doc.xpath('//meta[@property="og:url"]/@content')==[page],page
    assert len(doc.xpath('//h1'))==1
    title=doc.xpath('//title/text()')[0];desc=doc.xpath('//meta[@name="description"]/@content')[0]
    assert title not in titles and title and desc not in descs and desc,page
    titles.add(title);descs.add(desc)
    assert not any('noindex' in x or 'nofollow' in x for x in doc.xpath('//meta[@name="robots"]/@content'))
    assert len(doc.xpath('//script[starts-with(@src,"/analytics.js")]'))==len(doc.xpath('//script[@src="/site-config.js"]'))==1
    schemas=[json.loads(s) for s in doc.xpath('//script[@type="application/ld+json"]/text()')]
    assert schemas and any(t['@type']=='WebPage' and t['url']==page for t in schemas),page
    allids=doc.xpath('//@id')
    assert len(allids)==len(set(allids))
    ids[path]=set(allids)
    for el in doc.xpath('//img'):
        assert el.get('alt') or (el.get('aria-hidden')=='true' and el.get('alt')==''),page
    for val in doc.xpath('//a/@href|//img/@src|//link/@href|//script/@src|//meta[@property="og:image"]/@content'):
        link=urljoin(page,val)
        if urlsplit(link).hostname=='lin.ee':
            assert link=='https://lin.ee/vgqcSd6'
            cta+=1
        if link.startswith(base+'/'):
            links.add(link)
    if path not in m['retained']:
        new.append(path)
        assert doc.xpath('//meta[@property="og:title"]/@content')==[title]
        assert doc.xpath('//meta[@property="og:description"]/@content')==[desc]
        assert doc.xpath('//footer//a[@href="/policy/#privacy"]')
        assert doc.xpath('//a[@data-track="line"]/@href')==doc.xpath('//a[starts-with(@href,"https://lin.ee/")]/@href'),page
        assert not re.search('ワンタイム|ワンコイン|2027年4月|クーポン|[68],800円|小学生体験は約60分',file(page).read_text())
        assert 'brand-logo-full.webp' in file(page).read_text()
for old,dest in aliases.items():
    d=parse(old)
    assert d.xpath('//meta[@http-equiv="refresh"]/@content')==['0;url='+dest]
    assert d.xpath('//script/@data-destination')==[dest]
    assert d.xpath('//meta[@property="og:title"]/@content')==parse(dest).xpath('//meta[@property="og:title"]/@content')
    assert d.xpath('//link[@rel="canonical"]/@href')==[base+urlsplit(dest).path]
    links.add(base+dest)
for link in links:
    u=urlsplit(link)
    req(file(link).is_file(),link)
    if u.fragment:req(unquote(u.fragment) in ids.get(u.path,set()),link)
for key in ['parent-observation','sibling-companion','allergy','cancel','fees','booking']:
    assert len(parse('/faq/').xpath(f'//details[@id="{key}"]'))==1
for part in ['price','trial','try-lessons','reserve','day','bring','cancel','start','cancellation','servings-2027','faq','tickets','monthly']:
    assert part in ids['/guide/']
assert {'bring','parking'}<=ids['/access/']
assert 'club' in ids['/lessons/shogakusei/']
assert {'regular','events','trial','contact','privacy'}<=ids['/policy/']
assert len(new)==19
print(dict(renewed=len(new),retained=len(m['retained']),redirects=len(aliases),internal_targets=len(links),line_buttons=cta))
