import * as THREE from 'three';
import { buildHouse, resolveCollision, WALL_MATS, FLOOR_MATS } from './house';
import { loadModelHouse } from './modelhouse';
import { buildStage } from './stage';
import { createSky } from './engine/atmosphere';
import { loadPBRSet, applyPBR } from './engine/remoteTextures';
import { loadGeo, makeHeightFn } from './geo';
import { buildRealStage } from './realstage';
import { surfaceTexture, setS3TCSupported } from './engine/textures';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CATALOG, catalogById } from './furniture';
import { defaultSave, loadWorld, saveWorld, clearWorld, snap, type PlacedData, type WorldSave } from './save';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;
setS3TCSupported((renderer as any).extensions?.has?.('WEBGL_compressed_texture_s3tc') ?? false);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9fc7e8, 45, 130);
{ // 環境光 (IBL): NINOMIYA-RUSH atmosphere と同方式
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .12).texture;
  (scene as any).environmentIntensity = 0.38;
  pmrem.dispose();
}
const sky = createSky(scene);
const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 600);
function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x5a6b46, 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d8, 2.2); sun.castShadow = true;
sun.shadow.camera.left = -22; sun.shadow.camera.right = 22; sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -22;
sun.shadow.camera.far = 120; sun.shadow.normalBias = 0.08; sun.shadow.bias = -0.0002;
scene.add(sun); scene.add(sun.target);

// ---------- 描画品質 (NINOMIYA-RUSH simulation.ts の設定を移植) ----------
type Quality = 'low' | 'medium' | 'high' | 'ultra';
const QSET: Record<Quality, { dpr: number; shadow: number }> = {
  low: { dpr: 0.8, shadow: 0 }, medium: { dpr: 1, shadow: 512 },
  high: { dpr: 1.3, shadow: 1024 }, ultra: { dpr: 1.75, shadow: 2048 },
};
let quality: Quality = (localStorage.getItem('rebuild-quality') as Quality) || (matchMedia('(pointer:coarse)').matches ? 'medium' : 'high');
if (!QSET[quality]) quality = 'high';
function applyQuality() {
  const q = QSET[quality];
  renderer.setPixelRatio(Math.min(q.dpr, devicePixelRatio || 1));
  renderer.shadowMap.enabled = q.shadow > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.castShadow = q.shadow > 0;
  if (q.shadow > 0 && sun.shadow.mapSize.x !== q.shadow) {
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null as any; }
  }
  const sel = document.getElementById('qualitySel') as HTMLSelectElement | null; if (sel) sel.value = quality;
  localStorage.setItem('rebuild-quality', quality);
}

const house = buildHouse(); scene.add(house.group);
let activeColliders = house.colliders; // 0.10: モデル読込成功時にシェル準拠セット (collidersModel) へ切替
let modelMode = false;
const stage = buildStage(); scene.add(stage.group);
let groundH: ((x: number, z: number) => number) | null = null;

// ---------- 状態 ----------
let state: WorldSave = defaultSave();
const placedGroup = new THREE.Group(); scene.add(placedGroup);
const placedMap = new Map<string, THREE.Group>();
let uid = 1;
const newId = () => 'p' + Date.now().toString(36) + (uid++);

function addPlaced(d: PlacedData, select = false) {
  const item = catalogById(d.assetId); if (!item) return;
  const g = item.build(); g.position.set(d.x, d.y, d.z); g.rotation.y = d.rotY;
  g.userData.placedId = d.id; g.userData.assetId = d.assetId;
  if (d.photo) applyPhoto(g, d.photo);
  placedGroup.add(g); placedMap.set(d.id, g);
  if (select) selectObject(g);
}
function applyPhoto(g: THREE.Group, dataUrl: string) {
  const surf = g.getObjectByName('posterSurface') as THREE.Mesh | undefined;
  if (!surf) return;
  new THREE.TextureLoader().load(dataUrl, t => { t.colorSpace = THREE.SRGBColorSpace; (surf.material as THREE.MeshStandardMaterial) = new THREE.MeshStandardMaterial({ map: t, roughness: .9 }); });
}
function serialize(): WorldSave {
  const placed: PlacedData[] = [];
  placedMap.forEach((g, id) => placed.push({ id, assetId: g.userData.assetId, x: +g.position.x.toFixed(3), y: +g.position.y.toFixed(3), z: +g.position.z.toFixed(3), rotY: +g.rotation.y.toFixed(3), photo: g.userData.photo }));
  return { schemaVersion: 1, wallMat: state.wallMat, floorMat: state.floorMat, timeOfDay: state.timeOfDay, cleaned: state.cleaned, placed };
}
let saveTimer: any = null;
function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(() => saveWorld(serialize()), 400); }
async function doSave(show = true) { await saveWorld(serialize()); if (show) toast('💾 保存しました'); }

// ---------- 時刻・照明 ----------
const timeSlider = document.getElementById('timeSlider') as HTMLInputElement;
const timeLabel = document.getElementById('timeLabel')!;
function applyTime(h: number) {
  state.timeOfDay = h;
  const { sunDir, day } = sky.update(h);
  sun.position.copy(sunDir).multiplyScalar(45); sun.target.position.set(0, 0, 0);
  sun.intensity = 0.12 + day * 2.4;
  sun.color.setHSL(0.09 + day * 0.03, 0.55 - day * 0.25, 0.72);
  hemi.intensity = 0.22 + day * 0.65;
  const night = day < 0.25;
  (scene.fog as THREE.Fog).color.setHSL(0.58, 0.32, 0.06 + day * 0.55);
  house.lampLights.forEach(l => l.intensity = night ? 14 : 0);
  placedMap.forEach(g => { const l = g.getObjectByName('lampLight') as THREE.PointLight | undefined; if (l) l.intensity = night ? 8 : 0; });
  timeLabel.textContent = `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? '30' : '00'}`;
  (document.querySelector('[data-act="daynight"]') as HTMLButtonElement).textContent = night ? '☀️ 昼にする' : '🌙 夜にする';
}
timeSlider.addEventListener('input', () => { applyTime(+timeSlider.value); scheduleSave(); });
const sensSlider = document.getElementById('sensSlider') as HTMLInputElement;
sensSlider.addEventListener('input', () => { sens = +sensSlider.value; document.getElementById('sensLabel')!.textContent = sens.toFixed(1); });
(document.getElementById('qualitySel') as HTMLSelectElement).addEventListener('change', e => { quality = (e.target as HTMLSelectElement).value as Quality; applyQuality(); toast('描画品質: ' + quality); });

// ---------- プレイヤー ----------
const player = { x: 3.9, z: 9.5, y: 0, vy: 0, yaw: 0, pitch: 0, tYaw: 0, tPitch: 0, vx: 0, vz: 0 };
let camMode = 0; // 0=一人称 1=三人称 2=俯瞰
let overview = false;
let sens = 1;
const avatar = new THREE.Group();
{
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.85, 4, 10), new THREE.MeshStandardMaterial({ color: 0x3d5a80, roughness: .9 }));
  body.position.y = 0.85; body.castShadow = true; avatar.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe8c39a, roughness: .8 }));
  head.position.y = 1.72; avatar.add(head);
  avatar.visible = false; scene.add(avatar);
}
// テスト用デバッグフック (tests/*.mjs が位置取得・モード確認に使用)
(window as any).__debug = {
  pos: () => ({ x: player.x, z: player.z }),
  setYaw: (r: number) => { player.yaw = player.tYaw = r; },
  setPos: (x: number, z: number) => { player.x = x; player.z = z; player.vx = 0; player.vz = 0; },
  modelMode: () => modelMode,
};
const keys = new Set<string>();
addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.code === 'KeyE') toggleBuild();
  if (e.code === 'KeyC' || e.code === 'KeyV') toggleCamera();
  if (e.code === 'KeyR' && selected) { selected.rotation.y += Math.PI / 4; scheduleSave(); }
  if ((e.code === 'Delete' || e.code === 'Backspace') && selected) deleteSelected();
});
addEventListener('keyup', e => keys.delete(e.code));

// ポインタロック (PC移動モード)
canvas.addEventListener('click', () => { if (!buildMode && !overview && matchMedia('(pointer:fine)').matches) canvas.requestPointerLock(); });
document.addEventListener('mousemove', e => {
  if (document.pointerLockElement === canvas) { player.tYaw -= e.movementX * 0.0016 * sens; player.tPitch = THREE.MathUtils.clamp(player.tPitch - e.movementY * 0.0016 * sens, -1.35, 1.35); }
});
// タッチ視点
let lookTouch: { id: number; x: number; y: number } | null = null;
// ジョイスティック
const joy = { x: 0, y: 0, id: -1 };
const joyEl = document.getElementById('joystick')!; const stickEl = document.getElementById('stick')!;
joyEl.addEventListener('touchstart', e => { const t = e.changedTouches[0]; joy.id = t.identifier; }, { passive: true });
addEventListener('touchmove', e => {
  for (const t of Array.from(e.changedTouches)) {
    if (t.identifier === joy.id) {
      const r = joyEl.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      joy.x = THREE.MathUtils.clamp((t.clientX - cx) / 40, -1, 1); joy.y = THREE.MathUtils.clamp((t.clientY - cy) / 40, -1, 1);
      stickEl.style.transform = `translate(calc(-50% + ${joy.x * 32}px), calc(-50% + ${joy.y * 32}px))`;
    } else if (lookTouch && t.identifier === lookTouch.id && !buildMode) {
      player.tYaw -= (t.clientX - lookTouch.x) * 0.0032 * sens; player.tPitch = THREE.MathUtils.clamp(player.tPitch - (t.clientY - lookTouch.y) * 0.0032 * sens, -1.35, 1.35);
      lookTouch = { id: t.identifier, x: t.clientX, y: t.clientY };
    }
  }
}, { passive: true });
addEventListener('touchend', e => { for (const t of Array.from(e.changedTouches)) { if (t.identifier === joy.id) { joy.id = -1; joy.x = joy.y = 0; stickEl.style.transform = 'translate(-50%,-50%)'; } if (lookTouch && t.identifier === lookTouch.id) lookTouch = null; } });
canvas.addEventListener('touchstart', e => { const t = e.changedTouches[0]; if (!lookTouch) lookTouch = { id: t.identifier, x: t.clientX, y: t.clientY }; }, { passive: true });
canvas.addEventListener('touchmove', e => { if (!buildMode) e.preventDefault(); }, { passive: false }); // 引っ張り更新/スクロールに視点ドラッグを奪われない
addEventListener('touchcancel', e => { for (const t of Array.from(e.changedTouches)) { if (t.identifier === joy.id) { joy.id = -1; joy.x = joy.y = 0; stickEl.style.transform = 'translate(-50%,-50%)'; } if (lookTouch && t.identifier === lookTouch.id) lookTouch = null; } });

// ---------- 建築モード ----------
let buildMode = false; let ghost: THREE.Group | null = null; let ghostAsset = '';
let selected: THREE.Group | null = null; let dragging = false;
const panel = document.getElementById('panel')!; const modeLabel = document.getElementById('modeLabel')!;
const raycaster = new THREE.Raycaster(); const pointer = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.15);
const hitPoint = new THREE.Vector3();
const snapOn = () => (document.getElementById('snapToggle') as HTMLInputElement).checked;

function toggleBuild(force?: boolean) {
  buildMode = force ?? !buildMode;
  panel.classList.toggle('hidden', !buildMode);
  document.querySelector('[data-act="mode"]')!.classList.toggle('on', buildMode);
  modeLabel.textContent = buildMode ? '🏠 建築モード（選んで配置 / クリックで選択）' : '🚶 移動モード';
  if (!buildMode) { clearGhost(); document.exitPointerLock?.(); }
}
function toggleCamera() {
  camMode = (camMode + 1) % 3; overview = camMode === 2;
  avatar.visible = camMode === 1;
  modeLabel.textContent = ['🚶 一人称', '🧍 三人称', '📷 俯瞰カメラ（ドラッグで回転）'][camMode];
  if (overview) document.exitPointerLock?.();
  toast(['一人称カメラ', '三人称カメラ', '俯瞰カメラ'][camMode]);
}
function clearGhost() { if (ghost) { scene.remove(ghost); ghost = null; ghostAsset = ''; } document.querySelectorAll('#catalog button').forEach(b => b.classList.remove('on')); }
function setGhost(assetId: string) {
  clearGhost(); const item = catalogById(assetId); if (!item) return;
  ghost = item.build(); ghostAsset = assetId;
  ghost.traverse(o => { const mesh = o as THREE.Mesh; if (mesh.isMesh) { const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]; mesh.material = mats.map((mm: THREE.Material) => { const c = (mm as THREE.MeshStandardMaterial).clone(); c.transparent = true; c.opacity = .55; return c; }); mesh.castShadow = false; } });
  ghost.position.set(player.x, 0.15, player.z - 2); scene.add(ghost);
}
function pointerNDC(e: PointerEvent | MouseEvent) { pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); raycaster.setFromCamera(pointer, camera); }
function groundHit(): boolean { return !!raycaster.ray.intersectPlane(floorPlane, hitPoint); }
canvas.addEventListener('pointermove', e => {
  if (!buildMode) return; pointerNDC(e);
  if (ghost && groundHit()) { ghost.position.set(snap(hitPoint.x, snapOn()), 0.15, snap(hitPoint.z, snapOn())); }
  else if (dragging && selected && groundHit()) { selected.position.set(snap(hitPoint.x, snapOn()), selected.position.y, snap(hitPoint.z, snapOn())); }
});
canvas.addEventListener('pointerdown', e => {
  if (!buildMode) return; pointerNDC(e);
  if (ghost && groundHit()) {
    const d: PlacedData = { id: newId(), assetId: ghostAsset, x: snap(hitPoint.x, snapOn()), y: 0.15, z: snap(hitPoint.z, snapOn()), rotY: ghost.rotation.y, photo: ghost.userData.photo };
    addPlaced(d, true); scheduleSave(); toast('配置しました'); return;
  }
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(placedGroup.children, true);
  if (hits.length) { let o: THREE.Object3D = hits[0].object; while (o.parent && o.parent !== placedGroup) o = o.parent; selectObject(o as THREE.Group); dragging = true; }
  else selectObject(null);
});
addEventListener('pointerup', () => { if (dragging) { dragging = false; scheduleSave(); } });

const selBox = document.getElementById('selectedBox')!; const selName = document.getElementById('selName')!;
const hl = new THREE.BoxHelper(new THREE.Object3D(), 0xffc37a); hl.visible = false; scene.add(hl);
function selectObject(g: THREE.Group | null) {
  selected = g; selBox.classList.toggle('hidden', !g);
  if (g) { selName.textContent = catalogById(g.userData.assetId)?.name ?? g.userData.assetId; hl.setFromObject(g); hl.visible = true; } else hl.visible = false;
}
function deleteSelected() { if (!selected) return; placedGroup.remove(selected); placedMap.delete(selected.userData.placedId); selectObject(null); scheduleSave(); toast('削除しました'); }
document.querySelectorAll('[data-sel]').forEach(b => b.addEventListener('click', () => {
  if (!selected) return; const a = (b as HTMLElement).dataset.sel;
  if (a === 'del') deleteSelected(); else { selected.rotation.y += a === 'rotR' ? Math.PI / 4 : -Math.PI / 4; scheduleSave(); }
}));

// カタログ・内装UI
const catalogEl = document.getElementById('catalog')!;
CATALOG.forEach(c => { const b = document.createElement('button'); b.textContent = `${c.icon} ${c.name}`; b.addEventListener('click', () => { document.querySelectorAll('#catalog button').forEach(x => x.classList.remove('on')); b.classList.add('on'); setGhost(c.id); if (!buildMode) toggleBuild(true); }); catalogEl.appendChild(b); });
function chips(el: HTMLElement, mats: Record<string, { name: string }>, cur: string, fn: (k: string) => void) {
  el.innerHTML = ''; Object.entries(mats).forEach(([k, v]) => { const b = document.createElement('button'); b.textContent = v.name; if (k === cur) b.classList.add('on'); b.addEventListener('click', () => fn(k)); el.appendChild(b); });
}
let remoteFloor: import('./engine/remoteTextures').PBRSet | null = null;
function applyFloorTex() {
  const kind = state.floorMat;
  if (remoteFloor && (kind === 'wood' || kind === 'darkwood' || kind === 'worn')) {
    applyPBR(house.floorMaterial, remoteFloor);
    if (kind === 'darkwood') house.floorMaterial.color.setHex(0x9a7a5c);
    if (kind === 'worn') house.floorMaterial.color.setHex(0xb8a88e);
    return;
  }
  house.floorMaterial.normalMap = null; house.floorMaterial.roughnessMap = null;
  house.floorMaterial.map = kind === 'tatami' ? surfaceTexture('tatami', 7, 4) : kind === 'tile' ? surfaceTexture('tile', 7, 4) : surfaceTexture('wood', 5, 3);
  house.floorMaterial.needsUpdate = true;
}
function refreshChips() {
  chips(document.getElementById('wallMats')!, WALL_MATS, state.wallMat, k => { state.wallMat = k; const m = WALL_MATS[k]; house.wallMaterial.color.setHex(m.color); house.wallMaterial.roughness = m.rough; refreshChips(); scheduleSave(); });
  chips(document.getElementById('floorMats')!, FLOOR_MATS, state.floorMat, k => { state.floorMat = k; const m = FLOOR_MATS[k]; house.floorMaterial.color.setHex(m.color); house.floorMaterial.roughness = m.rough; applyFloorTex(); refreshChips(); scheduleSave(); });
}
refreshChips();

// 写真インポート → ポスター
document.getElementById('photoInput')!.addEventListener('change', e => {
  const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
  if (f.size > 1_500_000) { toast('画像が大きすぎます（1.5MBまで）'); return; }
  const r = new FileReader();
  r.onload = () => { const url = r.result as string; setGhost('poster'); if (ghost) { ghost.userData.photo = url; applyPhoto(ghost, url); } toast('ポスターを置く場所をタップしてください'); };
  r.readAsDataURL(f);
});

// ツールバー
document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', async () => {
  const a = (b as HTMLElement).dataset.act;
  if (a === 'mode') toggleBuild();
  else if (a === 'camera') toggleCamera();
  else if (a === 'clean') { if (!state.cleaned) { state.cleaned = true; house.debris.visible = false; scheduleSave(); toast('🧹 片付け完了！部屋が明るくなりました'); } else toast('もう片付いています'); }
  else if (a === 'daynight') { const night = sun.intensity > 1; timeSlider.value = String(night ? 20 : 10); applyTime(night ? 20 : 10); scheduleSave(); }
  else if (a === 'save') doSave();
  else if (a === 'reset') { if (confirm('初期状態に戻しますか？（保存データ削除）')) { await clearWorld(); location.reload(); } }
  else if (a === 'help') document.getElementById('helpModal')!.classList.remove('hidden');
}));
document.getElementById('closeHelp')!.addEventListener('click', () => document.getElementById('helpModal')!.classList.add('hidden'));

let toastTimer: any = null;
function toast(msg: string) { const t = document.getElementById('toast')!; t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200); }

// 俯瞰カメラ操作
let ovDrag: { x: number; y: number } | null = null; let ovYaw = 0.7, ovDist = 22;
canvas.addEventListener('pointerdown', e => { if (overview) ovDrag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { if (overview && ovDrag && (e.buttons & 1) && !buildMode) { ovYaw -= (e.clientX - ovDrag.x) * 0.005; ovDrag = { x: e.clientX, y: e.clientY }; } });
addEventListener('pointerup', () => ovDrag = null);
canvas.addEventListener('wheel', e => { if (overview) ovDist = THREE.MathUtils.clamp(ovDist + e.deltaY * 0.02, 10, 40); }, { passive: true });

// ---------- メインループ ----------
const clock = new THREE.Clock();
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  stage.update(dt, clock.elapsedTime);
  // すすわたり: 近づくと逃げる
  house.susuwatari.children.forEach(s => {
    const home = s.userData.home as THREE.Vector3; const ph = s.userData.phase as number;
    const dx = s.position.x - player.x, dz = s.position.z - player.z; const d = Math.hypot(dx, dz);
    if (d < 1.5 && d > 0.01) { s.position.x += (dx / d) * dt * 2.4; s.position.z += (dz / d) * dt * 2.4; s.position.y = home.y + Math.abs(Math.sin(clock.elapsedTime * 14 + ph)) * 0.12; }
    else { s.position.x += (home.x - s.position.x) * dt * 1.5; s.position.z += (home.z - s.position.z) * dt * 1.5; s.position.y = home.y + Math.sin(clock.elapsedTime * 2 + ph) * 0.015; }
  });
  // 視点スムージング
  const k = Math.min(1, dt * 16);
  player.yaw += (player.tYaw - player.yaw) * k; player.pitch += (player.tPitch - player.pitch) * k;
  if (!overview) {
    const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 7.5 : 4.2);
    let mx = 0, mz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    mx += joy.x; mz += joy.y;
    const len = Math.hypot(mx, mz); if (len > 1) { mx /= len; mz /= len; }
    const f = -mz;
    const wishX = (-Math.sin(player.yaw) * f + Math.cos(player.yaw) * mx) * speed;
    const wishZ = (-Math.cos(player.yaw) * f - Math.sin(player.yaw) * mx) * speed;
    const acc = Math.min(1, dt * 9); // 加減速を滑らかに
    player.vx += (wishX - player.vx) * acc; player.vz += (wishZ - player.vz) * acc;
    let nx = player.x + player.vx * dt;
    let nz = player.z + player.vz * dt;
    [nx, nz] = resolveCollision(nx, nz, 0.35, activeColliders);
    player.x = THREE.MathUtils.clamp(nx, -24, 24); player.z = THREE.MathUtils.clamp(nz, -24, 24);
    // 0.10: 床高の判定もモードで切替 (モデル時はシェルのフットプリント + 縁側デッキ)
    const inHouse = modelMode
      ? (player.x > -5.55 && player.x < 5.5 && player.z > -5.05 && player.z < 4.0) ||
        (Math.abs(player.x) < 6.2 && player.z >= 4.0 && player.z < 5.4)
      : Math.abs(player.x) < 6.2 && player.z > -4.2 && player.z < 5.4;
    const floorY = inHouse ? 0.15 : (groundH ? groundH(player.x, player.z) : 0);
    if (keys.has('Space') && player.y <= floorY + 0.01) player.vy = 4.2;
    player.vy -= 12 * dt; player.y += player.vy * dt; if (player.y < floorY) { player.y = floorY; player.vy = 0; }
    avatar.position.set(player.x, player.y, player.z); avatar.rotation.y = player.yaw + Math.PI;
    if (camMode === 1) {
      const bx = player.x + Math.sin(player.yaw) * 4.2, bz = player.z + Math.cos(player.yaw) * 4.2;
      const [cx2, cz2] = resolveCollision(bx, bz, 0.3, activeColliders);
      camera.position.set(cx2, player.y + 2.1 - player.pitch * 1.6, cz2);
      camera.lookAt(player.x, player.y + 1.3, player.z);
    } else {
      camera.position.set(player.x, player.y + 1.62, player.z);
      camera.rotation.set(0, 0, 0); camera.rotateY(player.yaw); camera.rotateX(player.pitch);
    }
  } else {
    camera.position.set(Math.sin(ovYaw) * ovDist, ovDist * 0.75, Math.cos(ovYaw) * ovDist);
    camera.lookAt(0, 0, 0);
  }
  if (selected) hl.setFromObject(selected);
  renderer.render(scene, camera);
}

// ---------- 起動: セーブ復元 ----------
(async () => {
  const loaded = await loadWorld();
  if (loaded) state = loaded;
  house.wallMaterial.color.setHex(WALL_MATS[state.wallMat]?.color ?? 0xefe9dc);
  house.floorMaterial.color.setHex(FLOOR_MATS[state.floorMat]?.color ?? 0xb0804a);
  applyFloorTex(); applyQuality();
  house.debris.visible = !state.cleaned;
  state.placed.forEach(d => addPlaced(d));
  timeSlider.value = String(state.timeOfDay); applyTime(state.timeOfDay);
  refreshChips(); tick();
  // 外部CC0テクスチャ (Poly Haven) を非同期で差し替え。失敗しても手続きテクスチャで継続。
  loadGeo().then(geo => {
    if (!geo?.dem) return;
    const hfn = makeHeightFn(geo.dem);
    scene.add(buildRealStage(geo, hfn));
    stage.fictional.visible = false; stage.ground.visible = false;
    stage.sea.position.set(0, -0.4, 715); stage.sea.scale.set(4, 6, 1);
    groundH = hfn;
  }).catch(() => {});
  loadPBRSet('wood_floor_deck', 5, 3).then(s => { remoteFloor = s; applyFloorTex(); }).catch(() => {});
  loadPBRSet('clay_roof_tiles', 9, 3).then(s => applyPBR(house.roofMaterial, s, true)).catch(() => {});
  loadPBRSet('painted_plaster_wall', 4, 1).then(s => { applyPBR(house.wallMaterial, s, true); }).catch(() => {}); // 外壁は清潔な漆喰(手続き)を維持
  // 草壁家モデル (0.08〜, 0.09で外観シェルのみ): 読込成功後に手続き側の外観シェルと差し替える。失敗時は手続きハウスのまま。
  // 0.10: 外観の差し替えと同じタイミングで、当たり判定と床もシェル準拠に切り替える (デュアルモード)。
  //       読込失敗時は 0.07 来の手続き外壁コライダ + 12m×8m 床のまま (フォールバック不変)。
  loadModelHouse().then(g => {
    if (!g) return;
    scene.add(g);
    house.exterior.visible = false;
    modelMode = true;
    activeColliders = house.collidersModel;
    // 床をシェルのフットプリント (x -5.55..5.5 / z -5.05..4.0) に合わせる (上面 y=0.15 は不変)
    house.floorMesh.scale.set(11.05 / 12, 1, 9.05 / 8);
    house.floorMesh.position.set(-0.025, 0.075, -0.525);
    // 畳をシェル内寸 (西壁内面 -5.45 〜 間仕切り -1.56) にフィットさせる
    house.tatamiGroup.scale.x = 0.909;
    house.tatamiGroup.position.x = -0.119;
    (window as any).__modelHouse = true;
  }).catch(() => {});
  toast(loaded ? 'セーブデータを復元しました' : 'ようこそ！ 建築ボタンから家具を置けます');
  (window as any).__gameReady = true;
})();
