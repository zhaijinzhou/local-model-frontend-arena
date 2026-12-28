# 交互探针：真实鼠标点击画布 + DOM chip 点击，验证高亮/换材质/循环/取消
import json
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(r"E:\test1\studio-lamp-configurator")
SHOTS = pathlib.Path(r"E:\test1\interact-shots")
SHOTS.mkdir(exist_ok=True)
URL = (ROOT / "index.html").as_uri()

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge', headless=True, timeout=15000, args=[
        '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-background-networking',
        '--disable-quic', '--disable-extensions'])
    ctx = browser.new_context(viewport={'width': 1152, 'height': 648},
                              device_scale_factor=1, offline=True)
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e).split('\n')[0][:160]))
    page.goto(URL, wait_until='load')
    page.wait_for_function('window.__studioConfig && window.__studioConfig.scene')
    page.wait_for_timeout(600)

    def shade_pos():
        return page.evaluate("""() => {
            const B = window.BABYLON, sc = window.__studioConfig;
            const m = sc.partState.shade.meshes[0];
            const eng = sc.scene.getEngine();
            const vp = sc.camera.viewport.toGlobal(eng.getRenderWidth(), eng.getRenderHeight());
            const p = B.Vector3.Project(m.getBoundingInfo().boundingBox.centerWorld,
                B.Matrix.Identity(), sc.scene.getTransformMatrix(), vp);
            return {x: p.x, y: p.y};
        }""")

    def state():
        return page.evaluate("""() => {
            const sc = window.__studioConfig;
            const mesh = sc.partState.shade.meshes[0];
            const fams = ['ceramic', 'metal', 'lacquer', 'resin'];
            const em = fams.map(k => {
                const c = sc.library.shade[k].emissiveColor;
                return [c.r, c.g, c.b];
            });
            const m = mesh.material;
            return {
                selected: sc.getSelected(),
                family: sc.getFamily('shade'),
                matName: m ? m.name : null,
                refIsMetal: m === sc.library.shade.metal,
                refIsLacquer: m === sc.library.shade.lacquer,
                emissives: em,
                glow: sc.scene.effectLayers.length ? sc.scene.effectLayers[0].intensity : null,
                ccEnabled: m ? m.clearCoat.isEnabled : null,
                ccIntensity: m ? m.clearCoat.intensity : null,
                ccRough: m ? m.clearCoat.roughness : null,
                ccIor: m ? m.clearCoat.indexOfRefraction : null,
                metallic: m ? m.metallic : null,
                rough: m ? m.roughness : null,
                status: document.getElementById('statusLine').textContent,
            };
        }""")

    out = {}
    pos = shade_pos()
    page.mouse.click(pos['x'], pos['y'])
    page.wait_for_timeout(300)
    out['select'] = state()
    page.screenshot(path=str(SHOTS / 'interact-1-select.png'))

    page.click('#famChips button:nth-child(2)')  # 拉丝金属
    page.wait_for_timeout(300)
    out['metal'] = state()
    page.screenshot(path=str(SHOTS / 'interact-2-metal.png'))

    pos = shade_pos()
    page.mouse.click(pos['x'], pos['y'])  # 再点同一部件 -> 循环 metal -> lacquer
    page.wait_for_timeout(300)
    out['cycle'] = state()
    page.screenshot(path=str(SHOTS / 'interact-3-cycle.png'))

    page.mouse.click(150, 500)  # 点空处 -> 取消选中
    page.wait_for_timeout(300)
    out['deselect'] = state()

    out['pageErrors'] = errs
    browser.close()

print(json.dumps(out, ensure_ascii=False, indent=1))