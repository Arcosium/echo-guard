"""Offline browser acceptance tests for the bundled index.html."""
import json
import os
from pathlib import Path
import pytest
from playwright.sync_api import sync_playwright
from course import build

URL = os.environ.get("GAME_URL", Path("index.html").resolve().as_uri())
ROOT = Path(__file__).parent


@pytest.fixture(scope="module")
def browser():
    with sync_playwright() as pw:
        instance = pw.chromium.launch()
        yield instance
        instance.close()


def test_course():
    data = build()
    assert (ROOT / "course.js").read_text() == "const course = " + json.dumps(data) + ";\n"
    assert len(data["cargo"]) == 22 and len(data["fire"]) == 10


def test_replay(browser):
    page = browser.new_page()
    page.goto(URL)
    stats = page.evaluate("""() => [30,60,120].map(fps=>{
      const f=new Flight(), hits=[];
      function phase(){
        const log=[];
        for(let frame=1;frame<=fps*20;frame++){
          const t=Math.floor(frame*60/fps);
          f.advance(t, Math.round(2*Math.sin(Math.floor((t-1)/60))), (k,i)=>log.push([k,i]));
        }
        return [f.cargo,log];
      }
      const first=phase();
      f.run(true);
      const second=phase();
      return [first,second];
    })""")
    assert stats[0] == stats[1] == stats[2]
    assert stats[0][0] == stats[0][1] and len(stats[0][0][1]) > 0
    assert page.evaluate("""()=>{
      const f=new Flight(), noop=()=>{};
      f.advance(1200,0,noop);
      if(f.shield()) return false;
      f.run(true);
      f.advance(472,0,noop);
      if(!f.shield() || f.shield()) return false;
      f.advance(532,0,noop);
      if(f.blocks!==2 || !f.shield()) return false;
      f.advance(592,0,noop); if(!f.shield()) return false;
      f.advance(652,0,noop); if(f.shield()) return false;
      f.advance(1200,0,noop);
      return f.cargo===f.first+2;
    }""")
    page.close()


@pytest.mark.parametrize("width,height", [(1440,900),(390,844),(844,390)])
def test_booth(browser, width, height):
    page = browser.new_page(viewport=dict(width=width,height=height), has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("window.clock=0; performance.now=()=>clock;")
    page.goto(URL)
    page.context.set_offline(True)
    def at(ms, name):
        page.evaluate("(ms)=>{clock=since+ms;draw()}",ms)
        assert page.evaluate("state") == name
    def shot(name):
        if os.environ.get("SHOTS"):
            page.screenshot(path=f'{os.environ["SHOTS"]}/{width}-{name}.png')
    shot("home")
    page.locator("#start").tap()
    page.keyboard.down("KeyA")
    at(2750,"fly")
    page.keyboard.up("KeyA")
    assert page.evaluate("flight.x") < 0
    page.keyboard.press("Escape")
    assert page.evaluate("flight===null && !ranks.length")
    page.locator("#start").click()
    at(7600,"fly")
    shot("fly")
    at(20400,"rewind")
    shot("rewind")
    at(29900,"guard")
    shot("guard")
    page.locator("#charges").tap()
    at(30400,"guard")
    shot("block")
    at(41950,"guard")
    page.keyboard.down("Space")
    at(42000,"result")
    assert page.evaluate("flight.blocks===2 && flight.first+2===flight.cargo")
    page.keyboard.down("Space")
    page.keyboard.up("Space")
    assert page.evaluate("state==='result'")
    button = page.locator("#again")
    box = button.bounding_box()
    page.touchscreen.tap(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
    # Chromium processes native touch and key events on real time, outside the simulated clock.
    page.wait_for_timeout(700)
    at(42700,"result")
    shot("result")
    if width==1440:
        page.keyboard.press("Space", delay=55)
    else:
        button.tap()
    assert page.evaluate("state==='fly'")
    at(20000,"rewind")
    at(22000,"guard")
    at(42001,"result")
    assert page.evaluate("flight.first===flight.cargo && flight.blocks===0")
    page.keyboard.down("Space")
    at(42800,"result")
    page.keyboard.down("Space")
    page.keyboard.up("Space")
    assert page.evaluate("state==='result'")
    at(50000,"home")
    if width==1440:
        assert page.evaluate("""()=>{
          for(let n=0;n<30;n++){
            document.getElementById('start').click();
            if(flight.cargo || flight.hits.length || target || direction) return false;
            clock+=20000;draw();clock+=2000;draw();
            if(flight.charges!==3) return false;
            clock+=20000;draw();
            if(flight.first!==flight.cargo || state!=='result') return false;
            clock+=8000;draw();
            if(state!=='home'||flight!==null) return false;
          }
          return ranks.length===10;
        }""")
    assert not errors
    page.close()


def test_exit_during_sound(browser):
    page = browser.new_page()
    page.goto(URL)
    page.locator('#sound').click()
    page.locator('#start').click()
    page.keyboard.down('ArrowRight')
    page.wait_for_function('flight.x > 0')
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    assert page.evaluate("direction===0")
    page.keyboard.up('ArrowRight')
    page.keyboard.down('ArrowLeft')
    assert page.evaluate('direction===-1')
    page.keyboard.press('Escape')
    assert page.evaluate("audio===null && state==='home' && direction===0")
    page.keyboard.up('ArrowLeft')
    page.locator('#start').click()
    assert page.evaluate("!!audio && flight.x===0 && flight.cargo===0")
    page.close()


def test_hidden_frame(browser):
    page = browser.new_page()
    page.goto(URL)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.evaluate("""()=>{
        const frame=document.createElement('iframe');
        frame.style.display='none';
        frame.src=location.href;
        document.body.prepend(frame);
    }""")
    frame = page.frames[1]
    frame.wait_for_selector("#start", state="attached")
    assert not errors
    page.locator("iframe").evaluate("frame=>frame.style.display='block'")
    frame.locator("#start").click()
    frame.wait_for_function("flight.tick>0", timeout=3000)
    assert not errors
    page.close()


def test_weapons(browser):
    page=browser.new_page(viewport=dict(width=900,height=560))
    page.add_init_script("window.clock=0;performance.now=()=>clock;requestAnimationFrame=()=>0")
    page.goto(URL)
    page.evaluate('start();clock=1000;draw()')
    def aim_at(condition):
        # Find a screen point in the visible hit area, then fire through real pointer events.
        point=page.evaluate("""()=>{
          const points=[];
          for(let y=.74;y>-.6;y-=.024)for(let x=-.84;x<=.84;x+=.024){
            const s=world.shoot(flight,{x,y});
            if("""+condition+""")points.push([x,y]);
          }
          if(!points.length)return null;
          return [w*(1+points.reduce((n,p)=>n+p[0],0)/points.length)/2,
                  h*(1-points.reduce((n,p)=>n+p[1],0)/points.length)/2];
        }""")
        assert point,condition
        page.mouse.move(*point)
        page.mouse.down()
    aim_at('s.id===0')
    page.evaluate("clock=1200;draw()")
    page.mouse.up()
    assert page.evaluate('flight.down.has(0)&&flight.shots.length===3&&trigger===null')
    page.keyboard.press('v')
    page.evaluate('clock=20000;draw();clock=22000;draw();clock=23000;draw()')
    assert page.evaluate("flight.firstKills===1&&flight.echoShots.length===3&&flight.down.size===0")
    aim_at('s.id===0')
    page.mouse.up()
    assert page.evaluate('flight.down.size===1&&flight.shots.length===1')
    page.evaluate('clock=29800;draw()')
    aim_at('s.intercept===498')
    page.mouse.up()
    page.evaluate('clock=30350;draw()')
    assert page.evaluate("flight.blocks===1&&flight.charges===3&&flight.stopped.has(498)")
    page.keyboard.press("Space")
    page.evaluate("clock=42000;draw()")
    assert page.evaluate("flight.blocks===2&&flight.charges===2&&ranks[0]===flight.first+4")
    page.close()
