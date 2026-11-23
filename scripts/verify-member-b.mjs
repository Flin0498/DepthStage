// Browser integration checks for the new Member B camera assignment.
// Start Vite, then: URL=http://127.0.0.1:5173 node scripts/verify-member-b.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'previspass-camera-browser-'));
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'msedge' }),
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
let passed = 0;
function check(value, description) {
  assert.ok(value, description);
  passed++;
  console.log(`PASS ${description}`);
}
try {
  await page.goto(process.env.URL ?? 'http://127.0.0.1:5173/');
  await page.waitForFunction(() => window.__ready === true);
  check(await page.evaluate(() => {
    const s = window.__studio.studio;
    return s.activeCamera === s.cameraRig.directorCamera && s.camera !== s.activeCamera;
  }), 'director and shot are two independent cameras');
  const shotPosition = await page.evaluate(() => window.__studio.studio.camera.position.toArray());
  await page.mouse.move(800, 400);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(900, 450, { steps: 10 });
  await page.mouse.up({ button: 'right' });
  check(await page.evaluate((expected) => JSON.stringify(window.__studio.studio.camera.position.toArray()) === JSON.stringify(expected), shotPosition), 'director orbit leaves shot pose unchanged');
  for (const mm of [35, 50, 85]) {
    await page.selectOption('#cameraLens', String(mm));
    check(await page.evaluate((focal) => Math.abs(window.__studio.studio.camera.fov - 2 * Math.atan(20.25 / (2 * focal)) * 180 / Math.PI) < 1e-8, mm), `${mm}mm uses full-frame 16:9 formula`);
  }
  await page.click('#cameraView');
  check(await page.evaluate(() => {
    const s = window.__studio.studio;
    return s.activeCamera === s.cameraRig.shotViewCamera && s.gizmo.camera === s.activeCamera
      && s.composer.passes[0].camera === s.activeCamera && !s.cameraRig.helper.visible;
  }), 'shot switch updates renderer and TransformControls and hides editor helper');
  const exported = await page.evaluate(() => window.__studio.still('beauty', 320, 180));
  await page.click('#cameraView');
  await page.evaluate(() => {
    const s = window.__studio.studio;
    s.cameraRig.directorCamera.position.set(-8, 6, 9);
    s.orbit.target.set(0, 1, 0);
    s.orbit.update();
  });
  const exportedFromDirector = await page.evaluate(() => window.__studio.still('beauty', 320, 180));
  check(exported === exportedFromDirector, 'export pixels are independent of director pose/view');
  // Put director back on the shot axis so the focus plane is centered and easy to grab.
  await page.evaluate(() => {
    const s = window.__studio.studio;
    s.cameraRig.directorCamera.position.copy(s.camera.position);
    s.orbit.target.copy(s.shotOrbit.target);
    s.orbit.update();
    s.cameraRig.focusVisible = true;
    s.setFocusDistance(5);
  });
  const rect = await page.locator('#viewport canvas').first().boundingBox();
  assert.ok(rect);
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  await page.keyboard.down('Alt');
  await page.mouse.move(x, y);
  await page.mouse.down();
  check(await page.evaluate(() => !window.__studio.studio.orbit.enabled), 'focus drag disables OrbitControls');
  await page.mouse.move(x, y + 60, { steps: 8 });
  await page.mouse.up();
  await page.keyboard.up('Alt');
  check(await page.evaluate(() => {
    const s = window.__studio.studio;
    return Math.abs(s.cameraRig.focusDistance - 5) > 0.01 && s.orbit.enabled;
  }), 'focus plane drag updates distance and restores orbit');
  check(await page.evaluate((expected) => {
    const current = window.__studio.studio.camera.position.toArray();
    return Math.hypot(...current.map((v, i) => v - expected[i])) < 1e-8;
  }, shotPosition), 'focus dragging does not move the shot camera');
  check(await page.evaluate(() => {
    const s = window.__studio.studio;
    const before = s.cameraRig.helper.visible;
    for (const pass of ['beauty', 'depth', 'normal']) s.renderExport(160, 90, pass);
    return before && s.cameraRig.helper.visible;
  }), 'all existing export passes restore focus-helper visibility');
  // Recheck actual pointer picking after each view switch, using a near foreground box.
  const testId = await page.evaluate(() => {
    const s = window.__studio.studio;
    s.camera.updateWorldMatrix(true, false);
    const direction = s.camera.getWorldDirection(s.camera.position.clone().set(0, 0, 0));
    const position = s.camera.position.clone().addScaledVector(direction, 3);
    position.y -= 0.5;
    return s.addObject('box', { position: position.toArray(), name: 'Member B picking check' }).id;
  });
  for (const view of ['director', 'shot']) {
    await page.evaluate((view) => window.__studio.studio.setCameraView(view), view);
    await page.waitForTimeout(100);
    const point = await page.evaluate((id) => {
      const s = window.__studio.studio;
      s.select(null);
      s.cameraRig.updateHelpers();
      const root = s.entries.get(id).root;
      const center = root.position.clone();
      center.y += 0.5;
      const p = center.project(s.activeCamera);
      const r = s.renderer.domElement.getBoundingClientRect();
      return { x: r.left + (p.x + 1) * r.width / 2, y: r.top + (1 - p.y) * r.height / 2 };
    }, testId);
    await page.mouse.click(point.x, point.y);
    check(await page.evaluate((id) => {
      const s = window.__studio.studio;
      return s.selection?.entry.id === id && s.gizmo.camera === s.activeCamera;
    }, testId), `${view} ray picking and existing object gizmo share the active camera`);
  }
  await page.evaluate((id) => {
    const s = window.__studio.studio;
    s.removeEntry(id);
    s.setCameraView('director');
  }, testId);
  await page.screenshot({ path: path.join(out, 'director-focus.png') });
  await page.click('#cameraView');
  await page.screenshot({ path: path.join(out, 'shot-view.png') });
  check(errors.length === 0, `no browser runtime errors: ${errors.join('; ')}`);
  console.log(JSON.stringify({ passed, screenshots: out }));
} finally {
  await browser.close();
}
