"""Exercise the bundled WebGL scene, including repeated warning and impact frames."""
from pathlib import Path
from playwright.sync_api import sync_playwright

url=Path('index.html').resolve().as_uri()
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    try:
        page=browser.new_page(viewport={'width':640,'height':400})
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.add_init_script('window.clock=0;performance.now=()=>clock')
        page.context.set_offline(True)
        page.goto(url)
        assert page.evaluate("!!world && gl instanceof WebGL2RenderingContext")
        page.wait_for_function("!gl.isContextLost()&&!el('start').disabled")
        print('offline WebGL2',page.evaluate('gl.getParameter(gl.VERSION)'))
        page.evaluate('start();target=-1;clock=2600;draw();clock=20000;draw();clock=22000;draw();clock=24200;draw();defend()')
        for ms in (24500,24600,24650,25167,25210):
            page.evaluate('t=>{clock=t;draw()}',ms)
            assert page.evaluate('gl.getError()===gl.NO_ERROR&&!gl.isContextLost()')
        page.evaluate("clock=42000;draw()")
        assert page.evaluate("state==='result'&&flight.blocks===2&&flight.cargo===flight.first+2")
        print('first,cargo,blocks',page.evaluate('[flight.first,flight.cargo,flight.blocks]'))
        page.evaluate("clock=50000;draw()")
        assert page.evaluate("state==='home'")
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_function('w===390')
        page.evaluate("start();window.lose=gl.getExtension('WEBGL_lose_context');lose.loseContext()")
        page.wait_for_function("el('start').disabled&&state==='home'")
        page.evaluate('lose.restoreContext()')
        page.wait_for_function("!gl.isContextLost()&&!el('start').disabled&&back")
        page.evaluate('start();clock+=1200;draw()')
        assert page.evaluate("state==='fly'&&flight.tick===72&&gl.getError()===gl.NO_ERROR")
        print('context restored and new flight reached 72 ticks')
        assert not errors,errors
        page.close()
        page=browser.new_page()
        page.add_init_script("const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==='webgl2'?null:original.call(this,kind,...args)}")
        page.goto(url)
        assert page.locator('#start').is_disabled() and 'WebGL' in page.locator('#start').text_content()
        print('reset, resize and unsupported WebGL message passed')
    finally:
        browser.close()
