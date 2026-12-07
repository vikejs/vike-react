export { testRun }

import { autoRetry, expect, fetchHtml, getServerUrl, page, run, test } from '@brillout/test-e2e'

function testRun(cmd: 'pnpm run dev' | 'pnpm run preview') {
  run(cmd, {
    tolerateError: ({ logSource, logText }) =>
      (cmd === 'pnpm run preview' && logSource === 'stderr' && logText.includes('[PLUGIN_TIMINGS]')) ||
      logText.includes("is slow: it's taking more than"),
  })

  test('the page is rendered to HTML', async () => {
    expect(await fetchHtml('/')).toContain('<h1>Rendered on the server</h1>')
  })

  test('the hydrated page loads a server component and calls a server action', async () => {
    await page.goto(getServerUrl() + '/')
    expect(await page.textContent('#details')).toBe('Details from the server')

    expect(await page.textContent('#counter')).toBe('Counter 0')
    await page.click('#counter')
    await autoRetry(async () => expect(await page.textContent('#counter')).toBe('Counter 1'))

    await page.click('#action')
    expect(await page.textContent('#hello')).toBe('Hello from a server action')
  })
}
