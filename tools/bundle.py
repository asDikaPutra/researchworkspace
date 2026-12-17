"""Build a standalone offline HTML file using the standard library."""
from pathlib import Path
from base64 import b64encode
from sys import argv
folder=Path(__file__).resolve().parents[1]/'prototype'
html=(folder/'index.html').read_text().replace('<link rel="stylesheet" href="style.css">','<style>'+(folder/'style.css').read_text()+'</style>')
for file in ['assets/fflate.js','icons.js','art.js','app.js']:
 html=html.replace(f'<script src="{file}"></script>','<script>'+(folder/file).read_text()+'</script>')
for f in (folder/'assets').glob('*'):
 if f.suffix in ['.svg','.woff2']:
  mime='image/svg+xml' if f.suffix=='.svg' else 'font/woff2'
  html=html.replace('assets/'+f.name,'data:'+mime+';base64,'+b64encode(f.read_bytes()).decode())
 if f.suffix=='.txt':html+='\n<!-- '+f.name+'\n'+f.read_text().replace('--','—')+' -->'
Path(argv[1] if len(argv)>1 else 'risetku.html').write_text(html)
