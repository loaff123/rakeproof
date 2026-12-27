"""Exercise the release assets at the actual project prefix. Keep screenshots outside the source."""
import argparse
import csv
import io
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import tempfile
from threading import Thread
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

WEB = ('.nojekyll LICENSE index.html style.css app.mjs core.mjs import.mjs model.mjs '
       'rake.mjs samples.mjs verify.mjs curve.mjs').split()
ROOT = Path(__file__).resolve().parent


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, url, width, height, out):
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=width < 500)
    page.set_default_timeout(9000)
    problems = []
    requests = set()
    page.on('pageerror', lambda e: problems.append(str(e)))
    page.on('console', lambda m: problems.append(m.text) if m.type in ('warning', 'error') else None)
    page.on('requestfailed', lambda r: problems.append(r.url) if r.failure != 'net::ERR_ABORTED' else None)
    page.on('response', lambda r: requests.add(r.url) if r.ok or r.status==304 else problems.append(str(r.status)))
    loc = page.locator

    def click(name):
        loc('#'+name).click()

    def paste(data):
        loc('#json').fill(data)
        click('apply')

    def download(name):
        with page.expect_download() as d:
            click(name)
        return d.value.path().read_text()

    def layout():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not page.evaluate("""[...document.querySelectorAll('button,select,input,textarea')].some(
        e=>e.offsetWidth>0 && !(e.textContent.trim() || e.labels?.length || e.getAttribute('aria-label')))""")
        assert loc('#matrix [aria-pressed=true]').evaluate("e=>getComputedStyle(e).color") == 'rgb(18, 47, 56)'

    page.goto(url, wait_until='networkidle')
    for lang in ['en', 'zh']:
        loc('#chart svg').wait_for()
        assert loc('#result').inner_text() == '53.47% – 65.79%'
        assert page.locator('html').get_attribute('lang').startswith(lang)
        layout()
        page.evaluate('window.scrollTo(0,0)')
        page.screenshot(path=out/f'{lang}-{width}.png', full_page=True)
        loc('#lang').focus()
        loc('#lang').press('Enter')
    assert loc('#cap').input_value() == '350'
    loc('#cap').press('Home')
    assert 'No feasible' in loc('#result').inner_text()
    click('fit')
    assert loc('#cap').input_value() == '263'
    loc('#cap').press('ArrowLeft')
    assert 'No feasible' in loc('#result').inner_text()
    loc('#cap').press('ArrowRight')
    click('high')
    loc('td button').last.press('Enter')
    assert 'C · C3' in loc('#detail').inner_text()
    loc('#case').select_option('gap')
    page.get_by_text("Only 10×").wait_for()
    assert '42' in loc('#cut').inner_text()
    layout()
    click('fit')
    assert loc('#cap').input_value() == '1000'
    assert 'Proof checked' in loc('#status').inner_text()
    loc('#case').select_option('archive')
    loc('#chart svg').wait_for()
    assert '38.26% – 39.76%' in loc('#result').inner_text()
    assert '38.78%' in loc('#facts').inner_text()
    loc('#case').select_option('panel')
    loc('#chart svg').wait_for()
    source = json.loads(download('export'))
    assert source == json.loads((ROOT/'examples/panel.json').read_text())
    proof = download('proof')
    assert json.loads(proof) == json.loads((ROOT/'evidence/panel.json').read_text())
    template = download('template')
    assert template == (ROOT/'examples/panel.csv').read_text()
    data = list(csv.DictReader(io.StringIO(download('csv'))))
    assert len(data) == 9
    for k, row in enumerate(data):
        i, j = divmod(k, 3)
        for side in ('low','high'):
            assert int(row[side+'_mass_x100']) == json.loads(proof)[side]['mass'][i][j]
    click('audit')
    paste(proof)
    assert 'Valid' in loc('#error').inner_text()
    paste((ROOT/'evidence/rejected.json').read_text())
    assert 'rejected' in loc('#error').inner_text()
    page.keyboard.press('Escape')
    click('edit')
    paste(template.replace('210','1',1))
    assert 'agree' in loc('#error').inner_text()
    paste(template.replace('350','300'))
    assert loc('#case').input_value() == 'custom'
    loc('#case').select_option('gap')
    loc('#case').select_option('custom')
    assert loc('#cap').input_value() == '300'
    click('edit')
    paste(json.dumps(dict(source, rows=[211,170,220])))
    assert 'total' in loc('#error').inner_text()
    paste(json.dumps(dict(rows=[10],cols=[10],floor=1000,cap=1000,n=[[1]],y=[[1]])))
    page.get_by_text("Only 10×").wait_for()
    layout()
    click('edit')
    paste(json.dumps(dict(rows=[1]*12,cols=[1]*12,floor=0,cap=100,n=[[1]*12]*12,y=[[1]*12]*12)))
    loc('#chart svg').wait_for()
    layout()
    loc('td button').last.press('Enter')
    assert 'L · C12' in loc('#detail').inner_text()
    page.reload(wait_until='networkidle')
    loc('#chart svg').wait_for()
    assert loc('#case').input_value() == 'panel'
    assert {url+x for x in WEB if x not in ('.nojekyll','index.html','curve.mjs','LICENSE')} <= requests
    assert all(u.startswith(url) for u in requests)
    assert not problems, problems
    print('PASS',width,height,'layout, keys, chart, edits, languages, negative proof, four downloads',flush=True)
    page.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('output',type=Path)
    ap.add_argument('--live',action='store_true')
    args = ap.parse_args()
    args.output.mkdir(parents=True,exist_ok=False)
    with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
        if args.live:
            url='https://loaff123.github.io/rakeproof/'
        else:
            stage=Path(temp)/'rakeproof'
            stage.mkdir()
            for f in WEB:
                shutil.copyfile(ROOT/f,stage/f)
            srv=ThreadingHTTPServer(('127.0.0.1',0),lambda *a:Quiet(*a,directory=temp))
            Thread(target=srv.serve_forever,daemon=True).start()
            url=f'http://127.0.0.1:{srv.server_port}/rakeproof/'
        for f in WEB:
            if f!='.nojekyll':
                with urlopen(url+('' if f=='index.html' else f),timeout=20) as r:
                    assert r.read()==(ROOT/f).read_bytes(), f
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
        print(url,browser.version,flush=True)
        for w,h in [(1366,900),(390,844),(320,720),(768,1024)]:
            exercise(browser,url,w,h,args.output)
        browser.close()
        if not args.live:
            srv.shutdown()
            srv.server_close()


if __name__=='__main__':
    main()
