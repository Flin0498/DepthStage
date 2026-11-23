// Regression checks for undo/redo fidelity: restoring a snapshot must not move mannequin
// bones or the user's current camera.
// Start Vite, then: URL=http://127.0.0.1:5173 node scripts/verify-history.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'msedge' }),
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
let passed = 0;
const check = (value, description) => {
  assert.ok(value, description);
  passed++;
  console.log(`PASS ${description}`);
};

const seat = () => page.evaluate(() => {
  const s = window.__studio.studio;
  const m = [...s.entries.values()].find((e) => e.name.includes('路人'));
  const hips = m.bones.get('Hips');
  return {
    rootY: m.root.position.y,
    hips: hips.position.toArray(),
  };
});
const cameras = () => page.evaluate(() => {
  const s = window.__studio.studio;
  return {
    director: s.cameraRig.directorCamera.position.toArray(),
    directorTarget: s.directorOrbit.target.toArray(),
    shot: s.camera.position.toArray(),
  };
});
const close = (a, b, eps = 1e-4) => {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < eps;
  return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < eps);
};

try {
  await page.goto(process.env.URL ?? 'http://127.0.0.1:5173/');
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 40000 });
  await page.waitForTimeout(800);

  const seatBefore = await seat();
  check(seatBefore.hips[1] < 100, 'seated mannequin starts with a dropped Hips bone');

  await page.selectOption('#addSelect', 'box');
  await page.waitForTimeout(250);
  await page.click('#btnUndo');
  await page.waitForTimeout(450);
  const seatUndo = await seat();
  check(close(seatUndo.rootY, seatBefore.rootY), 'undo keeps the mannequin root Y');
  check(close(seatUndo.hips, seatBefore.hips), 'undo keeps the seated Hips offset');

  await page.click('#btnRedo');
  await page.waitForTimeout(450);
  const seatRedo = await seat();
  check(close(seatRedo.rootY, seatBefore.rootY), 'redo keeps the mannequin root Y');
  check(close(seatRedo.hips, seatBefore.hips), 'redo keeps the seated Hips offset');

  // Director view: orbit, then undo an unrelated edit.
  await page.evaluate(() => {
    const s = window.__studio.studio;
    s.directorOrbit.object.position.set(2.5, 6.4, 10.5);
    s.directorOrbit.target.set(0.4, 1.2, 0.6);
    s.directorOrbit.update();
  });
  const directorBefore = await cameras();
  await page.selectOption('#addSelect', 'sphere');
  await page.waitForTimeout(250);
  await page.click('#btnUndo');
  await page.waitForTimeout(450);
  const directorAfter = await cameras();
  check(close(directorAfter.director, directorBefore.director), 'undo keeps the director camera position');
  check(close(directorAfter.directorTarget, directorBefore.directorTarget), 'undo keeps the director orbit target');

  // Shot view: move the export camera, then undo an unrelated edit.
  await page.evaluate(() => window.__studio.studio.setCameraView('shot'));
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const s = window.__studio.studio;
    s.camera.position.set(1.1, 2.3, 5.9);
    s.camera.lookAt(0, 1, 0);
    s.camera.updateMatrixWorld(true);
    s.cameraRig.updateHelpers();
  });
  const shotBefore = await cameras();
  await page.selectOption('#addSelect', 'cylinder');
  await page.waitForTimeout(250);
  await page.click('#btnUndo');
  await page.waitForTimeout(450);
  const shotAfter = await cameras();
  check(close(shotAfter.shot, shotBefore.shot), 'undo keeps the shot camera position in shot view');
  check((await page.evaluate(() => window.__studio.studio.cameraRig.view)) === 'shot', 'undo keeps the shot view mode');

  check(errors.length === 0, 'no page errors');
  console.log(`\n${passed} checks passed`);
} finally {
  await browser.close();
}
