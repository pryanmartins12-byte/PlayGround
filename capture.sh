#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence output directory}"
export PROJECT_DIR CAPTURE_URL CAPTURE_DIR

/usr/bin/time -p node --input-type=module <<'NODE'
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const runtime = join(process.env.HOME, '.local/share/omgithub-playwright')
const require = createRequire(join(runtime, 'package.json'))
const { chromium } = require('playwright')
const config = JSON.parse(readFileSync(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'))
if (process.platform === 'linux') process.env.DISPLAY ||= ':' + readFileSync(join(runtime, 'display'), 'utf8').trim()
const url = process.env.CAPTURE_URL
const output = resolve(process.env.CAPTURE_DIR)
const origin = new URL(url).origin
mkdirSync(output, { recursive: true })

let browser
let exitCode = 0
const fail = (message, code = 1) => {
  console.error(message)
  exitCode = Math.max(exitCode, code)
}
const transient = error => {
  error.exitCode = 75
  throw error
}

try {
  try {
    browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 })
  } catch (error) {
    transient(error)
  }

  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    let page
    try {
      page = await browser.newPage({
        viewport: { width, height },
        ...(name === 'mobile' ? { isMobile: true, hasTouch: true } : {})
      })
    } catch (error) {
      transient(error)
    }

    page.setDefaultTimeout(45000)
    const renderErrors = []
    page.on('pageerror', error => renderErrors.push(error.message))
    page.on('response', response => {
      try {
        if (new URL(response.url()).origin === origin && response.status() >= 400) {
          renderErrors.push(`HTTP ${response.status()} for ${response.url()}`)
        }
      } catch {}
    })

    let response
    try {
      response = await page.goto(url, { waitUntil: 'load', timeout: 60000 })
    } catch (error) {
      console.error(`Navigation failed (${name}): ${error.message}`)
      await page.close().catch(() => {})
      transient(error)
    }
    if (!response?.ok()) {
      const status = response?.status()
      await page.close().catch(() => {})
      fail(`Preview returned HTTP ${status ?? 'no response'} (${name}).`, !status || [408, 429, 500, 502, 503, 504].includes(status) ? 75 : 1)
      break
    }

    try {
      await page.waitForFunction(() => {
        const canvas = document.querySelector('#scene')
        const menu = document.querySelector('#menu')
        return document.readyState === 'complete' && window.__game && canvas?.width > 0 && canvas?.height > 0 && menu && !menu.classList.contains('hidden')
      }, { timeout: 60000 })
      await page.waitForFunction(() => !document.querySelector('#boot') || document.querySelector('#boot').classList.contains('done'), { timeout: 30000 })
      await page.waitForFunction(() => document.fonts.status === 'loaded', { timeout: 30000 })
      await page.waitForTimeout(1200)

      const rendered = await page.evaluate(() => ({
        title: document.title,
        canvas: [document.querySelector('#scene')?.width, document.querySelector('#scene')?.height],
        startVisible: (() => {
          const button = document.querySelector('#btn-start')
          return !!button && button.getClientRects().length > 0 && getComputedStyle(button).visibility !== 'hidden'
        })()
      }))
      if (!rendered.title.includes('IRON STORM') || !rendered.startVisible || rendered.canvas.some(size => !size)) {
        throw new Error(`App did not render expected menu content: ${JSON.stringify(rendered)}`)
      }
      if (renderErrors.length) throw new Error(`Rendering errors (${name}): ${renderErrors.join('; ')}`)

      await page.screenshot({ path: join(output, `final-${name}.png`), timeout: 30000 })
      console.log(`Captured ${name} ${width}x${height}: ${join(output, `final-${name}.png`)}`)
    } catch (error) {
      fail(`Capture/rendering defect (${name}): ${error.message}`, error.name === 'TimeoutError' && !browser.isConnected() ? 75 : 1)
    } finally {
      await page.close().catch(error => fail(`Could not close ${name} page: ${error.message}`, 75))
    }
    if (exitCode) break
  }
} catch (error) {
  fail(`Browser capture infrastructure failure: ${error.message}`, error.exitCode || 75)
} finally {
  if (browser) {
    try { await browser.close() }
    catch (error) { fail(`Could not close capture browser: ${error.message}`, 75) }
  }
}
process.exitCode = exitCode
NODE
