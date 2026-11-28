import * as THREE from 'three';
import type { Studio } from '../studio';
import { renderPass, download, type PassName } from '../exporters';

export function mountLighting(studio: Studio): void {
  const syncUI: (() => void)[] = [];
  const panel = document.createElement('details');
  panel.open = true;
  panel.className = 'lighting-panel';
  panel.innerHTML = '<summary>三点布光 · Key / Fill / Rim</summary><p>拖动场景中的彩色灯球移动灯位；面板圆点调整 XZ，滑块调整高度、强度和色温。</p>';
  for (const light of studio.studioLights) {
    const row = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = light.name;
    row.append(legend);
    const pad = document.createElement('div');
    pad.className = 'light-pad';
    pad.setAttribute('aria-label', `${light.name} 灯位 XZ 拖拽区`);
    const dot = document.createElement('span');
    pad.append(dot);
    const sync = () => { dot.style.left = `${(light.position.x + 12) / 24 * 100}%`; dot.style.top = `${(light.position.z + 12) / 24 * 100}%`; };
    sync();
    syncUI.push(sync);
    pad.onpointerdown = (event) => { pad.setPointerCapture(event.pointerId); move(event); };
    const move = (event: PointerEvent) => {
      if (!pad.hasPointerCapture(event.pointerId)) return;
      const rect = pad.getBoundingClientRect();
      light.position.x = THREE.MathUtils.clamp((event.clientX - rect.left) / rect.width, 0, 1) * 24 - 12;
      light.position.z = THREE.MathUtils.clamp((event.clientY - rect.top) / rect.height, 0, 1) * 24 - 12;
      sync();
    };
    pad.onpointermove = move;
    pad.onpointerup = (event) => pad.releasePointerCapture(event.pointerId);
    row.append(pad);
    const slider = (name: string, min: number, max: number, read: () => number, apply: (value: number) => void) => {
      const value = read();
      const label = document.createElement('label');
      const input = document.createElement('input');
      const output = document.createElement('output');
      input.type = 'range'; input.min = String(min); input.max = String(max); input.step = name === '高度' ? '0.1' : '1'; input.value = String(value);
      input.setAttribute('aria-label', `${light.name} ${name}`);
      output.value = String(value);
      syncUI.push(() => { const value = String(Math.round(read() * 10) / 10); if (input.value !== value) input.value = value; output.value = value; });
      input.oninput = () => { output.value = input.value; apply(Number(input.value)); };
      label.append(name, input, output); row.append(label);
    };
    slider('高度', 0.5, 15, () => light.position.y, v => { light.position.y = v; });
    slider('强度', 0, 500, () => light.intensity, v => { light.intensity = v; });
    slider('色温 K', 2000, 10000, () => light.userData.temperature ?? 6500, kelvin => {
      light.userData.temperature = kelvin;
      const t = kelvin / 100;
      const red = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
      const green = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
      const blue = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
      light.color.setRGB(...[red, green, blue].map(v => THREE.MathUtils.clamp(v / 255, 0, 1)) as [number, number, number], THREE.SRGBColorSpace);
    });
    panel.append(row);
  }
  document.querySelector('#right')!.prepend(panel);
  const markers = new THREE.Group();
  markers.name = '__lightingHelpers';
  studio.scene.add(markers);
  const markerMeshes = studio.studioLights.map((light, index) => {
    const marker = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: [0xffcf70, 0x80cfff, 0xff90d0][index], depthTest: false }));
    marker.renderOrder = 1000;
    marker.position.copy(light.position);
    marker.userData.lightIndex = index;
    markers.add(marker);
    return marker;
  });
  const canvas = studio.renderer.domElement;
  const ray = new THREE.Raycaster();
  let drag: { index: number; plane: THREE.Plane; offset: THREE.Vector3; orbit: boolean } | null = null;
  const pointerRay = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1), studio.activeCamera);
  };
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    pointerRay(event);
    markers.updateMatrixWorld(true);
    const hit = ray.intersectObjects(markerMeshes)[0];
    if (!hit) return;
    const index = hit.object.userData.lightIndex as number;
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(studio.activeCamera.getWorldDirection(new THREE.Vector3()), studio.studioLights[index].position);
    const point = ray.ray.intersectPlane(plane, new THREE.Vector3());
    if (!point) return;
    drag = { index, plane, offset: studio.studioLights[index].position.clone().sub(point), orbit: studio.orbit.enabled };
    studio.orbit.enabled = false;
    canvas.setPointerCapture(event.pointerId);
    event.stopImmediatePropagation();
  }, true);
  canvas.addEventListener('pointermove', event => {
    if (!drag) return;
    pointerRay(event);
    const point = ray.ray.intersectPlane(drag.plane, new THREE.Vector3());
    if (point) { point.add(drag.offset); point.y = THREE.MathUtils.clamp(point.y, 0.5, 15); point.x = THREE.MathUtils.clamp(point.x, -12, 12); point.z = THREE.MathUtils.clamp(point.z, -12, 12); studio.studioLights[drag.index].position.copy(point); markerMeshes[drag.index].position.copy(point); }
    event.stopImmediatePropagation();
  }, true);
  const endDrag = (event: PointerEvent) => {
    if (!drag) return;
    studio.orbit.enabled = drag.orbit;
    drag = null;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    event.stopImmediatePropagation();
  };
  canvas.addEventListener('pointerup', endDrag, true);
  canvas.addEventListener('pointercancel', endDrag, true);
  canvas.addEventListener('lostpointercapture', endDrag, true);
  window.addEventListener('blur', () => { if (drag) { studio.orbit.enabled = drag.orbit; drag = null; } });
  const syncMarkers = () => {
    syncUI.forEach(sync => sync());
    markerMeshes.forEach((marker, i) => marker.position.copy(studio.studioLights[i].position));
    requestAnimationFrame(syncMarkers);
  };
  requestAnimationFrame(syncMarkers);
  const strip = document.createElement('section'); strip.className = 'four-pass-preview';
  const refresh = document.createElement('button'); refresh.textContent = '刷新四通道预览'; strip.append(refresh);
  const grid = document.createElement('div'); grid.className = 'pass-grid'; strip.append(grid);
  const passes: [PassName, string, string][] = [['beauty', '原图', 'color.png'], ['depth', '深度 · 近白远黑', 'depth.png'], ['normal', '相机空间法线', 'normal.png'], ['shadow', '白模主光阴影', 'shadow.png']];
  refresh.onclick = async () => {
    refresh.disabled = true;
    try {
      for (const image of grid.querySelectorAll('img')) URL.revokeObjectURL(image.src);
      grid.replaceChildren();
      for (const [pass, title, filename] of passes) {
        const blob = await renderPass(studio, 640, 360, pass);
        const card = document.createElement('figure'); const image = document.createElement('img');
        image.src = URL.createObjectURL(blob); image.alt = title;
        const caption = document.createElement('figcaption'); caption.textContent = title;
        const save = document.createElement('button'); save.textContent = '下载 PNG'; save.onclick = () => download(blob, filename);
        card.append(image, caption, save); grid.append(card);
      }
    } catch (error) { alert(String(error)); } finally { refresh.disabled = false; }
  };
  document.querySelector('#app')!.append(strip);
  const initialPreview = window.setInterval(() => {
    if ((window as unknown as { __ready?: boolean }).__ready) {
      window.clearInterval(initialPreview);
      refresh.click();
    }
  }, 500);
}
