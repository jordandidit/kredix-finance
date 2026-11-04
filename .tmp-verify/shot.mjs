import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: 'new',
  args: ['--hide-scrollbars', '--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900 },
})

const page = await browser.newPage()
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0', timeout: 20000 })
await new Promise((r) => setTimeout(r, 1000))

const size = await page.evaluate(() => ({ w: window.innerWidth, h: window.innerHeight }))
console.log('viewport', size)

const metrics = await page.evaluate(async () => {
  const section = document.querySelector('#solutions')
  const items = [...section.querySelectorAll('button[aria-pressed]')]
  const last = items[items.length - 1]
  const wrap = last.closest('.relative') || last.parentElement
  wrap.scrollIntoView({ block: 'center', behavior: 'instant' })
  await new Promise((r) => setTimeout(r, 700))
  const sticky = section.querySelector('[class*="sticky"]')
  const s = sticky?.getBoundingClientRect()
  const i = last.getBoundingClientRect()
  const w = wrap.getBoundingClientRect()
  const cs = getComputedStyle(wrap)
  return {
    title: last.innerText.split('\n').slice(0, 3),
    innerWidth: window.innerWidth,
    wrapMinH: cs.minHeight,
    wrapH: Math.round(w.height),
    wrapTop: Math.round(w.top),
    itemTop: Math.round(i.top),
    itemH: Math.round(i.height),
    stickyTop: s ? Math.round(s.top) : null,
    stickyH: s ? Math.round(s.height) : null,
    panelText: section.innerText.includes('Personal') || section.innerText.includes('Moneylending'),
    scrollY: Math.round(window.scrollY),
  }
})

fs.writeFileSync('d:\\Kredix\\.tmp-verify\\metrics.json', JSON.stringify(metrics, null, 2))
console.log(metrics)
await page.screenshot({ path: 'd:\\Kredix\\.tmp-verify\\item3.png' })

await browser.close()
