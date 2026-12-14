from fontTools import subset
from fontTools.ttLib import TTFont
from pathlib import Path
from lxml.html import fromstring
import sys,subprocess,types,io
def compress(data,mode=2,quality=9,**kw):
    return subprocess.run(['/usr/bin/python3','-c','import brotli,sys;sys.stdout.buffer.write(brotli.compress(sys.stdin.buffer.read(),mode=2,quality=9))'],input=data,capture_output=True,check=True).stdout
try: import brotli
except ImportError:
    sys.modules['brotli']=types.SimpleNamespace(compress=compress,MODE_FONT=2,decompress=lambda data:subprocess.run(["/usr/bin/python3","-c","import brotli,sys;sys.stdout.buffer.write(brotli.decompress(sys.stdin.buffer.read()))"],input=data,capture_output=True,check=True).stdout)
from fontTools.ttLib import woff2
def font():
    pages=[fromstring(p.read_text()) for p in Path('.').rglob('index.html') if '/renewal/smile.css' in p.read_text()]
    text=''.join(''.join(p.find('body').itertext())+''.join(p.xpath('//@alt')) for p in pages)+'0123456789＋−！＆？「」％、。'
    source=sys.argv[1]  # Original full Noto Sans JP, not the older subset
    f=TTFont(source)
    missing=set(ord(c) for c in text if not c.isspace()).difference(f.getBestCmap())
    assert not missing,missing
    opts=subset.Options()
    opts.flavor='woff2'
    ss=subset.Subsetter(options=opts)
    ss.populate(text=text)
    ss.subset(f)
    f.flavor='woff2'
    f.save("renewal/NotoSansJP.woff2")
    print(len(f.getBestCmap()),'characters')

font()
