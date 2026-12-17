from playwright.sync_api import sync_playwright
from pathlib import Path
import subprocess
import sys, zipfile
from xml.etree.ElementTree import fromstring
out=Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
subprocess.run([sys.executable,'tools/bundle.py',str(out/'Risetku.html')],check=True)
html=(out/'Risetku.html').read_text()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=__import__('shutil').which('chromium'))
 t=b.new_page(viewport={'width':1440,'height':980})
 t.set_default_timeout(2300)
 errors=[]
 t.on('pageerror',lambda e: errors.append(str(e)))
 t.route('https://prototype.test/',lambda route:route.fulfill(content_type='text/html',body=html))
 t.goto('https://prototype.test/')
 t.evaluate('document.fonts.ready')
 t.screenshot(path=out/'desk.png',full_page=True)
 t.set_viewport_size({'width':390,'height':844})
 t.screenshot(path=out/'phone.png',full_page=True)
 def click(key):
  t.locator('[data-do="'+key+'"]:visible').last.click()
 def nav(n):
  if t.viewport_size['width']<=980:click('menu')
  t.locator('nav [data-do=g'+str(n)+']').click()
 def shot(k):t.screenshot(path=out/(k+'.png'),full_page=True)
 for w in [360,768,1024,1366]:
  t.set_viewport_size({'width':w,'height':940})
  for i in range(7):
   nav(i)
   width=t.evaluate('document.documentElement.scrollWidth')
   assert width<=w,(i,w,width)
   if w==1366:shot('ui'+str(i))
  print('Nav',w,flush=True)
 nav(0);click('task5');click('g3')
 t.fill('[name=note]','Sampel satu fakultas yang dipilih secara acak.')
 t.locator('form#mapping button').click()
 nav(0);click('task5');click('finish5');click('done5')
 nav(2);click('source0');click('link')
 click('example');click('replace');click('verify');click('done7')
 assert '7 dari 8' in t.inner_text('main')
 nav(4);click('versions');click('v0');click('restore')
 t.fill('#editor','Naskah khusus untuk uji DOCX & <aman>.')
 nav(6)
 with t.expect_download() as save:click('docx')
 file=save.value;file.save_as(out/'test.docx')
 with zipfile.ZipFile(out/'test.docx') as doc:
  xml=fromstring(doc.read('word/document.xml'))
  assert 'DOCX & <aman>' in ''.join(xml.itertext())
 t.reload()
 click('projects');click('project1')
 nav(5);click('preview');shot('impact');click('close')
 nav(0);assert '5 dari 8' in t.inner_text('main')
 nav(5);click('preview');click('confirm')
 assert '4 dari 8' in t.inner_text('main')
 click('task4');click('g4')
 assert 'perusahaan besar' in t.input_value('#editor')
 click('verify');click('close');click('example');click('replace');click('verify');click('done4')
 assert '5 dari 8' in t.inner_text('main')
 click('mentor');click('settings');t.select_option('[name=mode]',index=1);t.locator('form#settings button').click();click('mentor');click('mentor0');click('close')
 click('projects');click('new');t.fill('[name=name]','Contoh baru');t.locator('#new button').click()
 assert 'Eksplorasi' in t.inner_text('header')
 assert not errors, errors
 print('Scenarios OK')
