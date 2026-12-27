"""Check simultaneous touch controls on an emulated phone."""
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch()
    try:
        page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        page.add_init_script('window.clock=0;performance.now=()=>clock;requestAnimationFrame=()=>0')
        page.goto(Path('index.html').resolve().as_uri())
        page.evaluate('start()')
        session=page.context.new_cdp_session(page)
        def event(kind,points):
            session.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":points})
        box=page.locator('#left').bounding_box()
        pad={'x':box['x']+20,'y':box['y']+20,'id':1}
        shot={'x':214,'y':293,'id':2}
        event('touchStart',[pad])
        event('touchStart',[pad,shot])
        page.evaluate('clock=400;draw()')
        assert page.evaluate('flight.x< -1.5&&flight.shots.length===5&&direction===-1')
        event('touchEnd',[])
        page.evaluate('clock=900;draw()')
        assert page.evaluate('trigger===null&&direction===0&&flight.shots.length===5')
        page.touchscreen.tap(195,35)
        assert page.evaluate("el('view').getAttribute('aria-pressed')==='true'")
        page.evaluate('clock=22500;draw()')
        page.locator('#charges').tap(timeout=4000)
        assert page.evaluate("flight.charges===2&&flight.shots.length===0")
        print('390x844: simultaneous movement + 5 shots, release, FPS and shield passed')
    finally:
        browser.close()
