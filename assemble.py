from pathlib import Path
from base64 import b64encode
ui=Path('ui')
images=''.join('--'+p.stem+':url(data:image/png;base64,'+b64encode(p.read_bytes()).decode()+');' for p in sorted((ui/'images').glob('*.png')))
page=(ui/'page.html').read_text()
page=page.replace('{{CSS}}',':root{'+images+'}'+(ui/'style.css').read_text())
Path('index.html').write_text(page.replace('{{JS}}',(ui/'app.js').read_text()))
