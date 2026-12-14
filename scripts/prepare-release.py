"""Apply a static review export to a copy of the existing official tree. No network access."""
from pathlib import Path
from html import escape
from urllib.parse import urlsplit
from lxml import html
import json,sys,re,shutil
root=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1]).resolve()
assert src!=root and (root/'CNAME').read_text().strip()=='smilecooking.jp'
origin='https://smilecooking.jp'
migration=json.loads((root/'URL_MIGRATION.json').read_text())
aliases=migration['redirects']
aliases.pop('/first-time/',None)
aliases['/first-time.html']='/first-time/'
migration['promoted']=['/first-time/']
(root/'URL_MIGRATION.json').write_text(json.dumps(migration,ensure_ascii=False,indent=2)+'\n')
for sub in ['assets/images','renewal']:
    shutil.copytree(src/sub,root/sub,dirs_exist_ok=True)
def target(route):
    path=urlsplit(route).path
    return root/(path.lstrip('/')+('index.html' if path.endswith('/') else ''))
notice='''<section id="privacy" class="guide-block"><h2>アクセス解析について</h2>
<p>スマイルクッキングでは、レッスンの情報や予約方法を探しやすくするため、Google アナリティクスを利用しています。Cookie などを使って、閲覧したページや公式LINEへのボタンのクリックなどを計測します。</p>
<p>このサイトのアクセス解析では、LINEのトーク内容や予約フォームの入力内容は取得しません。掲載写真やアクセス解析に関するお問い合わせは、<a class="textlink" href="https://lin.ee/vgqcSd6" data-track="line" data-location="privacy_contact" target="_blank" rel="noopener noreferrer">公式LINE</a>でお受けします。</p>
<p><a class="textlink" href="https://policies.google.com/technologies/partner-sites?hl=ja" target="_blank" rel="noopener noreferrer">Googleによるデータの利用について</a><br><a class="textlink" href="https://tools.google.com/dlpage/gaoptout?hl=ja" target="_blank" rel="noopener noreferrer">アクセス解析を無効にする方法</a></p></section>'''
ticket='''<details id="tickets"><summary>回数券をお持ちの方へ</summary><p>ご利用になるレッスンや有効期限については、<a class="textlink" href="https://lin.ee/vgqcSd6" data-track="line" data-location="tickets_consult" target="_blank" rel="noopener noreferrer">公式LINEで先生にご相談ください。</a></p></details>'''
routes=[]
for p in sorted(src.rglob('index.html')):
    rel=p.relative_to(src).as_posix()
    path='/'+rel.removesuffix('index.html')
    routes.append(path)
    s=p.read_text()
    assert 'noindex,nofollow,noarchive' in s and 'analytics.js' not in s
    s=s.replace('noindex,nofollow,noarchive','index,follow,max-image-preview:large').replace('name="referrer" content="no-referrer"','name="referrer" content="strict-origin-when-cross-origin"')
    s=s.replace('</head>','<script defer src="/site-config.js"></script><script defer src="/analytics.js?v=20261215"></script></head>')
    s=s.replace('All Rights Reserved.</small>', 'All Rights Reserved.</small><a class="textlink" href="/policy/#privacy">アクセス解析について</a>')
    if path=='/policy/':
        a='</section></div><section class="final"'
        assert a in s
        s=s.replace(a,'</section>'+notice+'</div><section class="final"')
    if path=='/guide/':
        a='<div class="fee-help"><a class="textlink" href="/lessons/">全レッスンを見る'
        assert a in s
        s=s.replace(a,ticket+a)
    if path=='/':
        def enrich(m):
            obj=json.loads(m[1])
            if obj.get('@type')=='EducationalOrganization':
                obj.update(logo=origin+'/assets/images/brand-logo-full.webp',address={'@type':'PostalAddress','addressRegion':'群馬県','addressLocality':'太田市','addressCountry':'JP'})
            if obj.get('@type')=='WebSite':obj['publisher']={'@id':origin+'/#organization'}
            return '<script type="application/ld+json">'+json.dumps(obj,ensure_ascii=False)+'</script>'
        s=re.sub('<script type="application/ld\\+json">(.*?)</script>',enrich,s)
    out=target(path)
    if out.is_file():
        assert set(html.parse(str(out)).xpath('//@id')) <= set(html.fromstring(s).xpath('//@id')),path
    out.parent.mkdir(exist_ok=True,parents=True)
    out.write_text(s)
assert len(routes)==19 and not (set(routes)&set(aliases))
for route in migration['retained']:
    f=target(route)
    s=re.sub(r'/analytics.js\?v=\d+', '/analytics.js?v=20261215',f.read_text())
    if '/policy/#privacy' not in s:
        s=s.replace('</footer>','<p style="text-align:center;padding:1em"><a href="/policy/#privacy">アクセス解析について</a></p></footer>')
    f.write_text(s)
# Preserve validated campaigns and ordinary section links. All destinations are fixed local paths.
for old,new in aliases.items():
    d=html.parse(str(target(new)))
    title=escape(d.findtext('head/title'))
    metadata=''.join(html.tostring(x,encoding="unicode") for x in d.xpath('//meta[@property or @name="description" or starts-with(@name,"twitter:")]|//link[@rel="canonical" or @rel="icon"]'))
    dest=escape(new,quote=True)
    short=escape(d.findtext('head/title').split('｜')[0])
    s=f'''<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>{metadata}
<script src="/renewal/redirect.js" data-destination="{dest}"></script>
<meta http-equiv="refresh" content="0;url={dest}"></head>
<body><p><a href="{dest}">スマイルクッキング　{short}を見る</a></p></body></html>'''
    target(old).parent.mkdir(exist_ok=True,parents=True)
    target(old).write_text(s)
(root/'renewal/redirect.js').write_text("""(() => {
  const next = new URL(document.currentScript.dataset.destination, location.origin);
  if (next.origin !== location.origin) return;
  const params = new URLSearchParams(location.search);
  for (const key of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','gclid','gbraid','wbraid']) {
    const value = params.get(key);
    if (/^[A-Za-z0-9_.~-]{1,150}$/.test(value || '')) next.searchParams.set(key,value);
  }
  if (/^#[a-zA-Z0-9_-]{1,64}$/.test(location.hash)) next.hash = location.hash;
  location.replace(next.href);
})();
""")
(root/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('  <url><loc>'+origin+path+'</loc></url>\n' for path in routes+migration['retained'])+'</urlset>\n')
