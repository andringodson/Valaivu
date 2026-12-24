// Draws the problem panel and end card with the site's own fonts and colours.
// node video/cards.mjs PLAYWRIGHT_PACKAGE_JSON   -> video/out/problem.png, video/out/end.png
import { createRequire } from 'module'
const { chromium } = createRequire(process.argv[2])('@playwright/test')
const out = (n) => new URL(`./out/${n}.png`, import.meta.url).pathname.replace(/^\/(\w:)/, '$1')

const css = `html,body{background:transparent!important;margin:0} #c{position:fixed;inset:0;font-family:inherit;color:#e8eeec}
.p{position:absolute;right:0;top:0;width:640px;height:1080px;box-sizing:border-box;padding:110px 56px 0;background:#12181a}
.p h1{font-size:46px;line-height:1.15;margin:0 0 56px;color:#fff} .p b{display:block;font-size:132px;line-height:1;color:#f5c518}
.p span{display:block;font-size:32px;margin:6px 0 48px} .p small{font-size:21px;line-height:1.4;color:#9fb0ab;display:block}
.e{position:absolute;inset:0;background:#12181a;padding:210px 160px 0;box-sizing:border-box} .e h1{font-size:150px;line-height:1.1;margin:0;color:#fff}
.e h1 i{font-style:normal;color:#9fb0ab;font-size:96px;margin-left:24px} .e p{font-size:58px;margin:36px 0 90px;color:#f5c518} .e div{font-size:38px;line-height:1.6}`
const cards = {
  problem: `<div class="p"><h1>Crashes on curved roads, Tamil Nadu, 2024</h1><b>9,333</b><span>accidents, the most of any state</span><b>2,438</b><span>deaths</span>
    <small>MoRTH, Road Accidents in India 2024. Police record the road feature; it does not mean the curve caused the crash. Map: bends found by Valaivu.</small></div>`,
  end: `<div class="e"><h1>Valaivu<i lang="ta">வளைவு</i></h1><p>Fix the bend before the deaths are counted.</p>
    <div>valaivu.vercel.app<br>github.com/andringodson/Valaivu<br>Team Error404</div></div>`,
}
const browser = await chromium.launch()
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, bypassCSP: true })).newPage()
await page.goto('https://valaivu.vercel.app/method'); await page.waitForLoadState('networkidle')
for (const [name, html] of Object.entries(cards)) {
  await page.evaluate(([h, c]) => { document.body.innerHTML = `<style>${c}</style><div id="c">${h}</div>` }, [html, css])
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500)
  await page.screenshot({ path: out(name), omitBackground: true })
}
await browser.close()
