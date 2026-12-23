import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const root = process.argv[2]
const chrome = process.argv[3]
assert.ok(root && chrome, 'Pass patched source directory and Chrome executable')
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
const folder = mkdtempSync(path.join(os.tmpdir(), 'agencyos-meet-resize-'))
try {
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const fixture = path.join(folder, 'fixture.html')
    writeFileSync(
      fixture,
      `<main>
      <div style="position:absolute;width:616px;height:400px;overflow:hidden;transform:translateX(0)"><div data-participant-id="share"><div style="width:616px;height:400px"><video style="position:absolute;width:618px;height:402px"></video><span>Shared screen</span></div></div></div>
      <div style="height:0;overflow:hidden"><div style="position:absolute;width:302px;height:251px"><div data-participant-id="speaker"><span>Speaker</span></div></div></div>
      </main><aside style="position:absolute;height:132px;overflow:hidden"><div data-participant-id="recorder"><span>AgencyOS Recorder</span></div></aside>
      <script>
      window.initialData = { videoFrameWidth: ${width}, videoFrameHeight: ${height} };
      window.userManager = { currentUserId: 'recorder', getUserByDeviceId: id => ({ parentDeviceId: id === 'share' ? 'speaker' : null }) };
      window.ws = { sendJson: message => { throw new Error(message.message); } };
      ${code.replaceAll('</script', '<\\/script')}
      (async () => {
        const manager = new StyleManager();
        await manager.onlyShowSubsetofGMeetUI();
        const main = document.querySelector('main');
        setTimeout(() => {
          main.style.cssText = 'position:absolute;left:16px;top:16px;width:1248px;height:400px';
          {
            const rect = main.getBoundingClientRect();
            const pass = rect.x === 10 && rect.y === 10 && rect.width === ${width} && rect.height === ${height};
            document.body.setAttribute('data-verdict', pass ? 'pass' : 'fail');
            document.body.setAttribute('data-rect', [rect.x, rect.y, rect.width, rect.height].join(','));
            const tiles = Array.from(document.querySelectorAll('[data-participant-id]')).map(tile => {
              const r = tile.getBoundingClientRect();
              return [r.x, r.y, r.width, r.height].map(Math.round);
            });
            const screen = tiles[0], camera = tiles[1], bot = tiles[2];
            const layoutPass = screen[0] === 10 && screen[1] === 10 && screen[2] === ${width * 0.75} && screen[3] === ${height}
              && camera[0] === ${10 + width * 0.75 + 12} && camera[1] === 10 && camera[3] === ${(height - 12) / 2}
              && bot[0] === camera[0] && bot[1] === ${10 + (height + 12) / 2} && bot[3] === camera[3];
            document.body.setAttribute('data-tile-verdict', layoutPass ? 'pass' : 'fail');
            document.body.setAttribute('data-tiles', JSON.stringify(tiles));
            const cameraTile = document.querySelector('[data-participant-id="speaker"]');
            const botTile = document.querySelector('[data-participant-id="recorder"]');
            const cameraParent = cameraTile.parentElement, botParent = botTile.parentElement;
            const shareTile = document.querySelector('[data-participant-id="share"]');
            shareTile.style.display = 'none';
            window.agencyosMeetLayout.update();
            const cameraRect = cameraTile.getBoundingClientRect(), botRect = botTile.getBoundingClientRect();
            const galleryPass = cameraRect.x === 10 && cameraRect.y === 10 && cameraRect.width === ${(width - 12) / 2}
              && cameraRect.height === ${height} && botRect.x === ${10 + (width + 12) / 2}
              && botRect.height === ${height} && !shareTile.hasAttribute('data-agencyos-capture-tile') && cameraTile.parentElement === cameraParent && botTile.parentElement === botParent;
            cameraTile.removeAttribute('data-participant-id');
            window.agencyosMeetLayout.update();
            const soloRect = botTile.getBoundingClientRect();
            const soloPass = !cameraTile.hasAttribute('data-agencyos-capture-tile') && soloRect.x === 10 && soloRect.y === 10 && soloRect.width === ${width} && soloRect.height === ${height};
            window.agencyosMeetLayout.stop();
            const cleaned = !document.querySelector('[data-agencyos-capture-tile]') && !window.agencyosMeetLayout;
            document.body.setAttribute('data-transition-verdict', galleryPass && soloPass && cleaned ? 'pass' : 'fail');

          }
        }, 100);
      })();
      </script>`,
    )
    const args = [
      '--headless',
      '--disable-gpu',
      '--no-sandbox',
      '--no-first-run',
      '--disable-background-networking',
      '--disable-component-update',
      `--user-data-dir=${path.join(folder, `profile-${width}`)}`,
      '--virtual-time-budget=2000',
      '--dump-dom',
      `file://${fixture}`,
    ]
    const dom = await new Promise((resolve, reject) => {
      const child = spawn(chrome, args, { detached: true, stdio: ['ignore', 'pipe', 'ignore'] })
      let output = ''
      const finish = (error) => {
        clearTimeout(timer)
        try {
          process.kill(-child.pid, 'SIGKILL')
        } catch {}
        child.stdout.destroy()
        if (error) reject(error)
        else resolve(output)
      }
      const timer = setTimeout(() => finish(new Error('Chrome did not return fixture DOM')), 15000)
      child.on('error', finish)
      child.stdout.on('data', (chunk) => {
        output += chunk
        if (output.includes('</html>')) finish()
      })
    })
    assert.equal(
      /data-tile-verdict="pass"/.test(dom),
      true,
      `Native tiles leave blank capture space: ${dom.match(/data-tiles="[^"]*"/)?.[0]}`,
    )
    assert.equal(
      /data-transition-verdict="pass"/.test(dom),
      true,
      'Native tiles must resize after sharing stops, retain their parents, and clean up',
    )
    assert.equal(
      /data-verdict="pass"/.test(dom),
      true,
      `Meet overwrote capture bounds: ${dom.match(/data-rect="[^"]*"/)?.[0]}`,
    )
  }
  console.log(
    'Chrome: native tile geometry, sharing/hidden/reused tile transitions and cleanup verified at 720p/1080p',
  )
} finally {
  try {
    rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
  } catch {
    console.warn(`Temporary Chrome profile retained: ${folder}`)
  }
}
