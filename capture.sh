#!/usr/bin/env bash
# Capture the running preview at desktop and mobile sizes.
# Exit 75 for temporary navigation/browser failures; exit 1 for script/rendering defects.
set -euo pipefail

: "${CAPTURE_URL:?CAPTURE_URL is required}"
: "${CAPTURE_DIR:?CAPTURE_DIR is required}"

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

run() {
  local label="$1"
  shift
  printf '\n[capture] %s\n' "$label"
  /usr/bin/time -p "$@"
}

run "create capture directory" mkdir -p "$CAPTURE_DIR"
printf '\n[capture] url=%s\n[capture] dir=%s\n' "$CAPTURE_URL" "$CAPTURE_DIR"

set +e
/usr/bin/time -p node --input-type=module - <<'NODE'
import { createRequire } from 'node:module'
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const url = process.env.CAPTURE_URL
const output = process.env.CAPTURE_DIR
if (!url || !output) {
  console.error('[capture] CAPTURE_URL and CAPTURE_DIR are required')
  process.exit(1)
}

const started = Date.now()
const step = (message) => console.log(`[capture +${((Date.now() - started) / 1000).toFixed(2)}s] ${message}`)
const withCode = (code, error) => Object.assign(error instanceof Error ? error : new Error(String(error)), { exitCode: code })
const transient = (error) => withCode(75, error)
const defect = (error) => withCode(1, error)

const runtime = join(process.env.HOME || '', '.local/share/omgithub-playwright')
if (process.platform === 'linux' && !process.env.DISPLAY) {
  process.env.DISPLAY = ':' + readFileSync(join(runtime, 'display'), 'utf8').trim()
}
const config = JSON.parse(readFileSync(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'))
const require = createRequire(join(runtime, 'package.json'))
const { chromium } = require('playwright')

const views = [
  { name: 'desktop', width: 1440, height: 900, mobile: false },
  { name: 'mobile', width: 390, height: 844, mobile: true },
]

let browser

async function capture(view) {
  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
    isMobile: view.mobile,
    hasTouch: view.mobile,
  }).catch((error) => { throw transient(error) })
  const page = await context.newPage().catch((error) => { throw transient(error) })
  page.setDefaultTimeout(30000)
  // Xvfb can keep an older browser window on top. Activating this page keeps
  // CSS animations and requestAnimationFrame running during capture.
  await page.bringToFront().catch(() => {})

  const pageErrors = []
  const httpFailures = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('response', (response) => {
    if (response.status() < 400) return
    let origin
    try { origin = new URL(response.url()).origin } catch { return }
    if (origin !== new URL(url).origin) return
    if (new URL(response.url()).pathname === '/favicon.ico') return
    httpFailures.push(`HTTP ${response.status()} ${response.url()}`)
  })

  step(`${view.name}: navigating to ${url}`)
  const response = await page.goto(url, { waitUntil: 'load', timeout: 60000 }).catch((error) => { throw transient(error) })
  if (!response) throw transient(new Error(`No response loading ${url}`))
  if (!response.ok()) {
    const status = response.status()
    const error = new Error(`HTTP ${status} loading ${url}`)
    throw [408, 425, 429].includes(status) || status >= 500 ? transient(error) : defect(error)
  }

  step(`${view.name}: waiting for the intro`)
  await page.locator('#intro:not(.hidden)').waitFor({ state: 'visible', timeout: 90000 }).catch((error) => {
    if (error.name === 'TimeoutError') throw defect(new Error(`Intro did not render: ${error.message}`))
    throw transient(error)
  })
  await page.waitForFunction(() => {
    const button = document.getElementById('start-btn')
    return Boolean(button && !button.disabled && button.getBoundingClientRect().width > 0)
  }, null, { timeout: 30000 }).catch((error) => {
    if (error.name === 'TimeoutError') throw defect(new Error(`Start button did not become ready: ${error.message}`))
    throw transient(error)
  })

  step(`${view.name}: starting gameplay`)
  await page.locator('#start-btn').click({ timeout: 15000 }).catch((error) => {
    if (error.name === 'TimeoutError') throw defect(new Error(`Start button was not clickable: ${error.message}`))
    throw transient(error)
  })
  await page.waitForFunction(() => window.__liberty?.state === 'playing', null, { timeout: 30000 }).catch((error) => {
    if (error.name === 'TimeoutError') throw defect(new Error(`Game did not enter playing state: ${error.message}`))
    throw transient(error)
  })
  await page.waitForFunction(() => {
    const canvas = document.getElementById('scene')
    const hud = document.getElementById('hud')
    return Boolean(canvas && canvas.width > 0 && canvas.height > 0 && hud && !hud.classList.contains('hidden'))
  }, null, { timeout: 15000 }).catch((error) => {
    if (error.name === 'TimeoutError') throw defect(new Error(`HUD or canvas missing: ${error.message}`))
    throw transient(error)
  })
  await page.waitForTimeout(1500)

  const stats = await page.evaluate(() => {
    const game = window.__liberty?.game
    return {
      state: window.__liberty?.state,
      triangles: game?.renderer?.info?.render?.triangles ?? 0,
      calls: game?.renderer?.info?.render?.calls ?? 0,
    }
  })
  step(`${view.name}: state=${stats.state} triangles=${stats.triangles} calls=${stats.calls}`)
  if (stats.state !== 'playing') throw defect(new Error(`${view.name}: unexpected state ${stats.state}`))
  if (!stats.triangles) throw defect(new Error(`${view.name}: renderer drew no triangles`))
  if (pageErrors.length) throw defect(new Error(`${view.name}: page errors: ${pageErrors.join('; ')}`))
  if (httpFailures.length) throw defect(new Error(`${view.name}: failed requests: ${httpFailures.join('; ')}`))

  const file = join(output, `final-${view.name}.png`)
  step(`${view.name}: screenshot -> ${file}`)
  await page.screenshot({ path: file, timeout: 30000 }).catch((error) => {
    if (error.name === 'TimeoutError' || !browser.isConnected()) throw transient(error)
    throw defect(error)
  })
  if (statSync(file).size < 24) throw defect(new Error(`${view.name}: screenshot is empty`))
  step(`${view.name}: done`)
  await context.close().catch(() => {})
}

try {
  step('launching Chromium')
  browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 45000 }).catch((error) => { throw transient(error) })
  for (const view of views) await capture(view)
  step('all captures complete')
} catch (error) {
  console.error(`[capture] ${error?.stack || error}`)
  process.exitCode = error.exitCode === 75 ? 75 : 1
} finally {
  if (browser) {
    await browser.close().catch((error) => {
      console.error('[capture] browser close failed:', error)
      if (!process.exitCode) process.exitCode = 75
    })
  }
}
NODE
status=$?
set -e

if [[ "$status" -eq 0 ]]; then
  for name in final-desktop.png final-mobile.png; do
    path="$CAPTURE_DIR/$name"
    if [[ ! -s "$path" ]]; then
      printf '[capture] missing or empty output: %s\n' "$path" >&2
      status=1
    fi
  done
fi

printf '\n[capture] finished with exit code %s\n' "$status"
exit "$status"
