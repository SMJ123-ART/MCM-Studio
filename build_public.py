from pathlib import Path
import re
import json
import shutil

root = Path(__file__).resolve().parent
p = root / 'web'
def read(f):
    return (p / f).read_text(encoding='utf8')

h = re.sub(r'  <(?:link |script src=).*?\n', '', read('index.html'))
h = h.replace('</head>', '<style>' + read('studio.css') + read('research.css') + '</style></head>')
scripts = [read('studio-data.js'), "window.StudioAPI={hosted:false,snapshot:async()=>({is_demo:true})}", read('research.js'),read('studio.js')]
h = h.replace('</body>', ''.join('<script>' + s.replace('</script>', r'<\/script>') + '</script>' for s in scripts) + '</body>')

kb = json.loads((root / 'tribody/knowledge.json').read_text(encoding='utf8'))
# Static bundle ships the original PDFs next to index.html; attachments stay in the server install.
static_kb = [dict(t, files_local=[]) for t in kb]
h = h.replace(
    "hosted:false,snapshot:",
    'hosted:false,knowledge:async()=>(' +
    json.dumps(dict(topics=static_kb, related={}), ensure_ascii=False).replace('</', '<\\/') +
    '),snapshot:'
)
out = root / 'public'
out.mkdir(exist_ok=True)
shutil.copytree(p/'fonts',out/'fonts',dirs_exist_ok=True)
(out / 'index.html').write_text(h, encoding='utf8')

lib_src = root / 'library'
lib_dst = out / 'library'
if lib_src.exists():
    lib_dst.mkdir(exist_ok=True)
    for pdf in lib_src.glob('*.pdf'):
        shutil.copy2(pdf, lib_dst / pdf.name)
print('built public/index.html', (out / 'index.html').stat().st_size, 'bytes;', len(list(lib_dst.glob('*.pdf'))) if lib_dst.exists() else 0, 'pdfs')
