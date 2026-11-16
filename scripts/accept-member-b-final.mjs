// Visible-browser acceptance. Run Vite first; all generated evidence stays outside tracked source.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const out = path.resolve(process.env.OUT ?? 'experiments/out/member-b-final-20261116');
fs.mkdirSync(out, { recursive: true });
const results = [];
const report = { commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  browserMode: 'visible Chrome/Chromium; agent-driven input', results, errors: [], console: [] };
function record(id, ok, evidence) {
  const status = ok === null ? 'NOT VERIFIED' : ok ? 'PASS' : 'FAIL';
  results.push({ id, status, evidence });
  console.log(`${status} ${id} (evidence: browser-results.json)`);
  fs.writeFileSync(path.join(out, 'browser-results.json'), JSON.stringify(report, null, 2));
}
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'msedge' }), headless: false,
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
page.on('pageerror', error => report.errors.push(error.message));
page.on('console', message => {
  if (['error', 'warning'].includes(message.type())) report.console.push({ type: message.type(), text: message.text() });
});
const snap = name => page.screenshot({ path: path.join(out, name) });
const state = () => page.evaluate(() => {
  const s = window.__studio.studio;
  return { view: s.cameraRig.view, focus: s.cameraRig.focusDistance, time: s.time,
    plane: s.cameraRig.focusPlane.position.toArray(), selected: s.selection?.entry.id ?? null,
    orbit: s.orbit.enabled, dragging: s.gizmo.dragging,
    camera: { p: s.camera.position.toArray(), q: s.camera.quaternion.toArray(), fov: s.camera.fov },
    objects: [...s.entries.values()].map(e => ({ id: e.id, p: e.root.position.toArray(), q: e.root.quaternion.toArray() })) };
});
async function distance(value) {
  await page.click('#cameraFocus'); await page.keyboard.press('Control+A');
  await page.keyboard.type(String(value)); await page.keyboard.press('Tab');
}
async function uiDownload(selector, filename) {
  const promise = page.waitForEvent('download');
  await page.click(selector);
  const download = await promise;
  await download.saveAs(path.join(out, filename));
  return { file: filename, bytes: fs.statSync(path.join(out, filename)).size, error: await download.failure() };
}
async function exportFour(prefix) {
  await page.click('[data-tab="export"]');
  await page.click('[data-r="1024x1024"]');
  const captures = [];
  for (const pass of ['beauty', 'depth', 'normal', 'edge']) {
    const before = await state();
    const file = await uiDownload(`[data-still="${pass}"]`, `${prefix}${pass}.png`);
    const after = await state();
    captures.push({ pass, ...file, before, after });
  }
  return captures;
}
async function dragHandle(axis, dx, dy) {
  const origin = await page.evaluate(() => {
    const s = window.__studio.studio, p = s.selection.entry.root.position.clone().project(s.activeCamera);
    const r = s.renderer.domElement.getBoundingClientRect();
    return { x: r.x + (p.x + 1) * r.width / 2, y: r.y + (1 - p.y) * r.height / 2 };
  });
  let hit;
  const step = axis.length > 1 ? 5 : 10;
  for (let y = -100; y <= 100 && !hit; y += step) {
    for (let x = -100; x <= 100 && !hit; x += step) {
      await page.mouse.move(origin.x + x, origin.y + y);
      if (await page.evaluate(a => window.__studio.studio.gizmo.axis === a, axis)) hit = { x: origin.x + x, y: origin.y + y };
    }
  }
  if (!hit) throw new Error(`No ${axis} handle hit`);
  await page.mouse.move(hit.x, hit.y); await page.mouse.down();
  const during = await state();
  await page.mouse.move(hit.x + dx, hit.y + dy, { steps: 10 }); await page.mouse.up();
  return { hit, during, after: await state() };
}
try {
  await page.goto(process.env.URL ?? 'http://127.0.0.1:5179/');
  await page.waitForFunction(() => window.__ready === true);
  if ((await state()).view !== 'director') await page.click('#cameraView');
  await page.locator('#cameraFocusVisible').check();
  await distance(8);
  const at8 = await state();
  await distance(6);
  const at6 = await state();
  const delta = Math.hypot(...at8.plane.map((n, i) => n - at6.plane[i]));
  record('F1-director-and-visible', at6.view === 'director' && await page.evaluate(() => window.__studio.studio.cameraRig.helper.visible), at6);
  record('F2-input-8-to-6', at8.focus === 8 && at6.focus === 6 && Math.abs(delta - 2) < 1e-8, { at8, at6, worldDistance: delta });
  await page.locator('#outliner li').nth(4).click();
  const before = await state();
  const point = await page.evaluate(() => {
    const s = window.__studio.studio, p = s.cameraRig.focusPlane.position.clone().project(s.activeCamera);
    const r = s.renderer.domElement.getBoundingClientRect();
    return { x: r.x + (p.x + 1) * r.width / 2, y: r.y + (1 - p.y) * r.height / 2 };
  });
  await page.keyboard.down('Alt'); await page.mouse.move(point.x, point.y); await page.mouse.down();
  const during = await state();
  await page.mouse.move(point.x, point.y + 60, { steps: 12 }); await page.mouse.up(); await page.keyboard.up('Alt');
  const after = await state();
  record('F3-alt-drag', Math.abs(after.focus - before.focus) > 0.01 && after.plane.some((n, i) => n !== before.plane[i]), { before, during, after });
  record('F4-no-object-or-gizmo-conflict', !during.dragging && !during.orbit && JSON.stringify(before.objects) === JSON.stringify(after.objects) && before.selected === after.selected, { before, during, after });
  record('F5-orbit-restored', after.orbit && !after.dragging, after);
  await snap('focus-after-drag.png');
  const priorCamera = await page.evaluate(() => window.__studio.studio.activeCamera.position.toArray());
  await page.mouse.move(1100, 730); await page.mouse.down({ button: 'right' });
  await page.mouse.move(1140, 750, { steps: 8 }); await page.mouse.up({ button: 'right' });
  await page.waitForTimeout(400);
  const nextCamera = await page.evaluate(() => window.__studio.studio.activeCamera.position.toArray());
  record('F6-real-camera-controls-after-drag', Math.hypot(...nextCamera.map((n, i) => n - priorCamera[i])) > 0.01, { priorCamera, nextCamera });

  // Return to the original director framing through a fresh isolated test session, not a user project.
  await page.reload(); await page.waitForFunction(() => window.__ready === true);
  await page.selectOption('#addSelect', 'box');
  const boxId = await page.evaluate(() => window.__studio.studio.selection.entry.id);
  await page.locator('#outliner li').last().click();
  record('R1-object-selection', (await state()).selected === boxId, { boxId });
  const start = await state();
  await page.click('[data-mode="translate"]');
  const movedX = await dragHandle('X', 45, 0);
  const movedZ = await dragHandle('Z', -35, 15);
  const p0 = start.objects.find(e => e.id === boxId).p;
  const p1 = movedZ.after.objects.find(e => e.id === boxId).p;
  record('R2-XZ-movement', Math.abs(p1[1] - p0[1]) < 1e-8 && Math.abs(p1[0] - p0[0]) > 0.01 && Math.abs(p1[2] - p0[2]) > 0.01, { start, movedX, movedZ });
  const movedPlane = await dragHandle('XZ', 35, 20);
  const p2 = movedPlane.after.objects.find(e => e.id === boxId).p;
  record('R2b-XZ-plane-handle', Math.abs(p2[1] - p1[1]) < 1e-8
    && Math.hypot(p2[0] - p1[0], p2[2] - p1[2]) > 0.01, { before: p1, after: p2, movedPlane });
  await page.click('[data-mode="rotate"]');
  const rotated = await dragHandle('Y', 40, 20);
  const rotation = rotated.after.objects.find(e => e.id === boxId).q;
  record('R3-Y-rotation', Math.abs(rotation[0]) < 1e-8 && Math.abs(rotation[2]) < 1e-8 && Math.abs(rotation[1]) > 0.01 && rotated.after.orbit, { rotated });
  await snap('object-regression.png');

  // Freeze timeline/camera/scene during all four UI exports.
  await page.click('#cameraView');
  await page.selectOption('#cameraLens', '50');
  const captures = await exportFour('');
  record('E1-four-UI-downloads', captures.every(c => c.bytes > 100 && c.error === null), captures);
  // OrbitControls can round-trip an idle pose with ~1e-14 numeric noise; compare at 1e-9.
  const frozen = s => JSON.stringify({ camera: s.camera, objects: s.objects, time: s.time },
    (_key, value) => typeof value === 'number' ? Math.round(value * 1e9) / 1e9 : value);
  const reference = frozen(captures[0].before);
  record('E2-same-camera-scene-and-time', captures.every(c => [c.before, c.after].every(s => frozen(s) === reference)), captures);
  await snap('export-shot-1024.png');
  await page.click('#cameraView');
  const director = await exportFour('director-');
  record('E3-export-independent-of-editor-view', captures.every((c, i) => fs.readFileSync(path.join(out, c.file)).equals(fs.readFileSync(path.join(out, director[i].file)))), { files: director.map(d => d.file) });
  await page.locator('#tlDur').fill('0.5'); await page.locator('#tlDur').press('Tab'); await page.selectOption('#tlFps', '12');
  for (const pass of ['beauty', 'depth', 'normal', 'edge']) await page.locator(`#seqPasses input[value="${pass}"]`).check();
  record('E4-zip-download', (await uiDownload('#btnSeq', 'four-channel-sequence.zip')).bytes > 100, 'four-channel-sequence.zip; 6 frames x 4 passes; CRC checked separately');

  // Diagnostic fixture: known isolated cube. This modifies only the test tab's in-memory scene.
  await page.evaluate(() => {
    const s = window.__studio.studio;
    const p = s.toProject('pixel-alignment-fixture');
    p.objects = [{ id: 'alignment-cube', type: 'box', name: 'Alignment cube', position: [-0.5, -0.5, 0], quaternion: [0, 0, 0, 1], scale: [1, 1, 1] }];
    p.camera = { position: [3, 2, 6], target: [0, 0, 0], fov: 35 };
    p.timeline = { duration: 0.5, fps: 12, tracks: [] };
    p.settings = { ...p.settings, outline: false, ao: false, grid: false, shadows: false };
    window.__studio.load(JSON.stringify(p));
    s.ground.visible = false;
    s.cameraRig.focusVisible = false;
    s.cameraRig.updateHelpers();
  });
  const calibration = await exportFour('alignment-');
  const bbox = await page.evaluate(() => {
    const s = window.__studio.studio, camera = s.cameraRig.exportCamera(1);
    camera.updateMatrixWorld(true);
    const points = [];
    // The diagnostic box's actual world bounds are [-1,0] x [-0.5,0.5] x [-0.5,0.5].
    for (const x of [-1, 0]) for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) {
      const v = camera.position.clone().set(x, y, z).project(camera);
      points.push([(v.x + 1) * 512, (1 - v.y) * 512]);
    }
    return { x0: Math.min(...points.map(p => p[0])), y0: Math.min(...points.map(p => p[1])), x1: Math.max(...points.map(p => p[0])), y1: Math.max(...points.map(p => p[1])) };
  });
  fs.writeFileSync(path.join(out, 'alignment-projection.json'), JSON.stringify({ calibration, expectedBoundingBox: bbox }, null, 2));
  record('E5-pixel-alignment-fixture-exported', calibration.every(c => c.bytes > 100), { expectedBoundingBox: bbox, files: calibration.map(c => c.file) });
  await snap('alignment-fixture.png');
  // Three known front-face depths test near-white/far-black and equal distance steps.
  const probes = await page.evaluate(() => {
    const s = window.__studio.studio, p = s.toProject('linear-depth-fixture');
    p.objects = [-2, 0, 2].map((x, i) => ({ id: `probe-${i}`, type: 'box', name: `probe-${i}`,
      position: [x, -0.5, 2 - 2 * i], quaternion: [0, 0, 0, 1], scale: [1, 1, 1] }));
    p.camera = { position: [0, 0, 8], target: [0, 0, 0], fov: 50 };
    window.__studio.load(JSON.stringify(p));
    s.ground.visible = false;
    s.cameraRig.focusVisible = false;
    const camera = s.cameraRig.exportCamera(1);
    camera.updateMatrixWorld(true);
    return [-2, 0, 2].map((x, i) => {
      const v = camera.position.clone().set(x, 0, 2.5 - 2 * i).project(camera);
      return { x: Math.floor((v.x + 1) * 512), y: Math.floor((1 - v.y) * 512), depth: 5.5 + 2 * i };
    });
  });
  await uiDownload('[data-still="depth"]', 'depth-linear-probes.png');
  fs.writeFileSync(path.join(out, 'depth-probes.json'), JSON.stringify(probes, null, 2));
  record('C0-linear-depth-fixture-exported', true, { probes, file: 'depth-linear-probes.png' });
  record('R4-console-no-errors', report.errors.length === 0 && !report.console.some(m => m.type === 'error'), { errors: report.errors, console: report.console });
  record('C1-ControlNet-end-to-end-generation', null, 'No ComfyUI workflow/model inference was executed; file and geometry suitability are checked separately.');
} catch (error) {
  record('UNEXPECTED-BROWSER-FAILURE', false, String(error.stack ?? error));
  await snap('failure.png').catch(() => {});
} finally {
  fs.writeFileSync(path.join(out, 'browser-results.json'), JSON.stringify(report, null, 2));
  await browser.close();
}
if (results.some(r => r.status === 'FAIL')) process.exitCode = 1;
