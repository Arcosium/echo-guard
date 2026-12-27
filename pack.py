"""Build an offline game. Point NODE_PATH at node_modules with three and esbuild."""
import os, subprocess, base64
from pathlib import Path
modules=Path(os.environ['NODE_PATH'])
bundle=subprocess.check_output([modules/'.bin/esbuild','range.js','--bundle','--minify','--format=iife','--global-name=Hangar'],text=True)
s=Path('template.html').read_text().replace('courier.svg','data:image/svg+xml;base64,'+base64.b64encode(Path('courier.svg').read_bytes()).decode())
s=s.replace('<link rel="stylesheet" href="style.css">','<style>'+Path('style.css').read_text()+'</style>')
for name in ['course','engine','range','game']:
 code=bundle if name=='range' else Path(name+'.js').read_text()
 s=s.replace('<script src="'+name+'.js"></script>','<script>'+code.replace('</script','<\\/script')+'</script>')
assert '<script src=' not in s
Path('index.html').write_text(s+'\n<!-- Three.js\n'+(modules/'three/LICENSE').read_text()+'-->\n')
