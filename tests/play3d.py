"""Automated play-through of all six missions (headless Chrome + Playwright).
Usage: pip install playwright && python tests/play3d.py
Screenshots go to tests/screens/. Prints any page errors at the end.
Relies on the debug hook window.__V (the current 3D view) set in view3D().
"""
import asyncio
from playwright.async_api import async_playwright
import pathlib,shutil
ROOT=pathlib.Path(__file__).resolve().parent.parent
SH=str(ROOT/'tests'/'screens')+'/'
pathlib.Path(SH).mkdir(exist_ok=True)
CHROME=shutil.which('google-chrome') or shutil.which('chromium') or None
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    pg=await b.new_page(viewport={'width':1366,'height':900})
    errs=[]
    pg.on('pageerror',lambda e:errs.append('PAGEERR '+str(e)))
    pg.on('console',lambda m: m.type in('error','warning') and errs.append(m.text[:200]))
    await pg.route('**/*', lambda r: r.abort() if r.request.url.startswith('http') else r.continue_())
    await pg.goto((ROOT/'dist'/'index.html').as_uri()); await pg.wait_for_timeout(1500)
    await pg.screenshot(path=SH+'d0.png')
    await pg.click('#go'); await pg.wait_for_timeout(400); await pg.click('#mgo'); await pg.wait_for_timeout(1500)
    await pg.screenshot(path=SH+'d1.png')
    for t in range(4):
      await pg.click(f'#ctabs [data-t="{t}"]'); await pg.click('#sups [data-j="1"]'); await pg.wait_for_timeout(800)
    await pg.wait_for_timeout(1500); await pg.screenshot(path=SH+'d1b.png')
    await pg.click('#confirm'); await pg.wait_for_timeout(1900)
    await pg.click('#next'); await pg.click('#mgo'); await pg.wait_for_timeout(800)
    async def slotxy(i):
      return await pg.evaluate('''i=>{const V=window.__V;const h=V.picks.find(o=>o.userData.drop===i);const p=new THREE.Vector3();h.getWorldPosition(p);const s=V.project(p);const b=V.r.domElement.getBoundingClientRect();return [b.left+s.x,b.top+s.y]}''',i)
    plan={'act1':10,'act2':11,'frame':12,'bat':9,'cam':0,'cpu':1,'ctl':2}
    first=True
    for k,c in plan.items():
      x,y=await slotxy(c)
      if first:
        src=await pg.query_selector(f'#tray [data-k="{k}"]');bb=await src.bounding_box()
        await pg.mouse.move(bb['x']+30,bb['y']+30);await pg.mouse.down();await pg.mouse.move(bb['x']+60,bb['y']+60,steps=4);await pg.mouse.move(x,y,steps=10);await pg.mouse.up();first=False
      else:
        await pg.click(f'#tray [data-k="{k}"]'); await pg.mouse.click(x,y)
      await pg.wait_for_timeout(250)
    await pg.wait_for_timeout(600); await pg.screenshot(path=SH+'d2.png')
    await pg.click('#depart'); await pg.wait_for_timeout(1200); await pg.screenshot(path=SH+'d2b.png'); await pg.wait_for_timeout(1200)
    await pg.click('#next'); await pg.click('#mgo'); await pg.wait_for_timeout(1800)
    # stage3: x-ray clicks via picks
    async def pickxy(key):
      return await pg.evaluate('''k=>{const V=window.__V;let tgt=null;V.picks.forEach(g=>g.traverse(o=>{if(o.userData.drop===k)tgt=o}));const p=new THREE.Vector3();tgt.getWorldPosition(p);const s=V.project(p);const b=V.r.domElement.getBoundingClientRect();return [b.left+s.x,b.top+s.y]}''',key)
    await pg.wait_for_timeout(600)
    x,y=await pickxy('x_dev'); await pg.mouse.click(x,y); await pg.wait_for_timeout(300)
    await pg.screenshot(path=SH+'d3.png')
    await pg.click('#pt [data-t="s"]'); await pg.wait_for_timeout(1200)
    x,y=await pickxy('s_b'); await pg.mouse.click(x,y); await pg.wait_for_timeout(300)
    await pg.screenshot(path=SH+'d3b.png')
    for tab,h in [('m','m_w'),('l','l_pcs'),('c','c_2')]:
      await pg.click(f'#pt [data-t="{tab}"]'); await pg.click(f'#doc [data-h="{h}"]')
    await pg.click('#dec [data-d="isolate"]'); await pg.wait_for_timeout(2000)
    print('clues', await pg.inner_text('#clues'))
    await pg.click('#next'); await pg.click('#mgo'); await pg.wait_for_timeout(800)
    await pg.screenshot(path=SH+'d4a.png')
    for u in ['led','mon','flow','ac']:
      await pg.click(f'#upg [data-u="{u}"]'); await pg.wait_for_timeout(200)
    await pg.wait_for_timeout(2500); await pg.screenshot(path=SH+'d4.png')
    await pg.click('#comm'); await pg.click('#next'); await pg.click('#mgo'); await pg.wait_for_timeout(800)
    async def slot5(k):
      return await pg.evaluate('''k=>{const V=window.__V;const h=V.picks.find(o=>o.userData.drop===k);const p=new THREE.Vector3();h.getWorldPosition(p);const s=V.project(p);const b=V.r.domElement.getBoundingClientRect();return [b.left+s.x,b.top+s.y]}''',k)
    for p_,s in [('camera','visor'),('processor','power'),('battery','crown'),('controller','core'),('actuators','joints')]:
      await pg.click(f'#parts [data-p="{p_}"]'); x,y=await slot5(s); await pg.mouse.click(x,y); await pg.wait_for_timeout(300)
    await pg.wait_for_timeout(500); await pg.screenshot(path=SH+'d5.png')
    await pg.click('#run'); await pg.wait_for_timeout(4000); await pg.screenshot(path=SH+'d5b.png')
    for s in ['power','crown']:
      x,y=await slot5(s); await pg.mouse.click(x,y); await pg.wait_for_timeout(200)
    for p_,s in [('processor','crown'),('battery','power')]:
      await pg.click(f'#parts [data-p="{p_}"]'); x,y=await slot5(s); await pg.mouse.click(x,y); await pg.wait_for_timeout(200)
    print('say5', await pg.inner_text('#say'))
    await pg.click('#run'); await pg.wait_for_timeout(5000)
    await pg.click('#next'); await pg.click('#mgo'); await pg.wait_for_timeout(800)
    for blk in ['fwd','fwd','pick','fwd','fwd','fwd','fwd','place']: await pg.click(f'#pal [data-b="{blk}"]')
    await pg.click('#go'); await pg.wait_for_timeout(2500); await pg.screenshot(path=SH+'d6.png')
    await pg.wait_for_timeout(3500); await pg.screenshot(path=SH+'d6b.png'); await pg.wait_for_timeout(1500)
    print('m6 modal', (await pg.inner_text('#modalBox'))[:200].replace('\n',' | '))
    await pg.click('#next'); await pg.wait_for_timeout(1500)
    await pg.screenshot(path=SH+'dfinal.png')
    print('final stars', await pg.evaluate("document.querySelector('.final .pill.star').innerText"))
    qr = await pg.evaluate('window.__SMQR')
    print('profile code', qr['code'])
    import base64
    png = await pg.evaluate("document.querySelector('#qr canvas').toDataURL('image/png')")
    open(SH+'qr.png','wb').write(base64.b64decode(png.split(',')[1]))
    try:
        import cv2
        txt, _, _ = cv2.QRCodeDetector().detectAndDecode(cv2.imread(SH+'qr.png'))
        print('QR decodes to game link:', txt == qr['text'], '|', txt[:90] + '...')
    except ImportError:
        print('cv2 not installed: skipped QR decode check')
    st=await pg.evaluate("(()=>{try{return actx?actx.state:'none'}catch(e){return 'scoped'}})()")
    await pg.click('#musBtn'); await pg.wait_for_timeout(500); await pg.click('#musBtn'); await pg.wait_for_timeout(500)
    print('pressed',await pg.get_attribute('#musBtn','aria-pressed'))
    print('ERRORS',[e for e in errs if 'GL Driver' not in e][:12])
    await b.close()
asyncio.run(main())
