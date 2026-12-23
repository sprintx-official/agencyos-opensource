import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { JSDOM } from 'jsdom'

const root = process.argv[2]
assert.ok(root, 'Pass the patched Attendee source directory')
const source = readFileSync(
  path.join(root, 'bots/google_meet_bot_adapter/google_meet_chromedriver_payload.js'),
  'utf8',
)
const code = source.slice(
  source.includes('function installAgencyosMeetLayout')
    ? source.indexOf('function installAgencyosMeetLayout')
    : source.indexOf('class StyleManager {'),
  source.indexOf('// Video track manager'),
)
for (const [width, height] of [
  [1280, 720],
  [1920, 1080],
]) {
  const dom = new JSDOM(
    '<main><div data-participant-id="speaker">Camera</div></main><aside><div data-participant-id="recorder">AgencyOS Recorder</div><button>Controls</button></aside><footer>Toolbar</footer>',
  )
  const { window } = dom
  window.initialData = { videoFrameWidth: width, videoFrameHeight: height }
  window.userManager = { currentUserId: 'recorder' }
  window.ws = {
    sendJson: (message) => {
      throw new Error(message.message)
    },
  }
  let resized = false
  window.addEventListener('resize', () => {
    resized = true
  })
  const context = vm.createContext({
    window,
    document: window.document,
    Event: window.Event,
    MutationObserver: window.MutationObserver,
    setInterval: window.setInterval.bind(window),
    clearInterval: window.clearInterval.bind(window),
    console,
  })
  vm.runInContext(`${code}\nthis.manager = new StyleManager();`, context)
  context.manager.hideBotVideoElement = () => {
    throw new Error('Bot must not be minimized')
  }
  await context.manager.onlyShowSubsetofGMeetUI()
  const main = window.document.querySelector('main')
  assert.equal(main.style.width, `${width}px`)
  assert.equal(main.style.height, `${height}px`)
  assert.equal(main.style.left, '10px')
  assert.equal(main.style.top, '10px')
  assert.ok(resized)
  assert.notEqual(
    window.document.querySelector('[data-participant-id="recorder"]').style.display,
    'none',
  )
  assert.notEqual(window.document.querySelector('aside').style.display, 'none')
  assert.equal(window.document.querySelector('button').style.display, 'none')
  assert.equal(window.document.querySelector('footer').style.display, 'none')
  dom.window.close()
}
console.log(
  'Meet layout: native bot tile preserved, controls hidden, capture bounds verified at 720p/1080p',
)
