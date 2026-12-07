import * as THREE from 'three';
import { surfaceTexture } from './engine/textures';

function signTexture(main: string, sub: string, bg = '#3f5a36', fg = '#ffffff'): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d')!; x.fillStyle = bg; x.fillRect(0, 0, 512, 256);
  x.strokeStyle = fg; x.lineWidth = 10; x.strokeRect(14, 14, 484, 228);
  x.fillStyle = fg; x.textAlign = 'center';
  x.font = 'bold 92px sans-serif'; x.fillText(main, 256, 128);
  x.font = '36px sans-serif'; x.fillText(sub, 256, 200);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeSign(main: string, sub: string, w = 2.4): THREE.Group {
  const g = new THREE.Group();
  const fictional = new THREE.Group(); g.add(fictional);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 0.14), new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 1 }));
  post.position.y = 1.2; post.castShadow = true; g.add(post);
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, w / 2, 0.08), new THREE.MeshStandardMaterial({ map: signTexture(main, sub), roughness: .8 }));
  board.position.y = 2.2; board.castShadow = true; g.add(board);
  return g;
}

export interface StageRefs { group: THREE.Group; fictional: THREE.Group; ground: THREE.Mesh; sea: THREE.Mesh; update: (dt: number, t: number) => void }

export function buildStage(): StageRefs {
  const g = new THREE.Group();
  const fictional = new THREE.Group(); g.add(fictional);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), new THREE.MeshStandardMaterial({ color: 0xaebba0, roughness: 1, map: surfaceTexture('grass', 90, 90) }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.06; g.add(outer);
  const azuma = new THREE.Group();
  const mtnMat = new THREE.MeshStandardMaterial({ color: 0x4d7040, roughness: 1, flatShading: true });
  const mtn = new THREE.Mesh(new THREE.ConeGeometry(38, 20, 7), mtnMat);
  mtn.position.y = 10; azuma.add(mtn);
  const azalea = new THREE.MeshStandardMaterial({ color: 0xd4698a, roughness: 1, flatShading: true });
  const rape = new THREE.MeshStandardMaterial({ color: 0xe8cf4a, roughness: 1, flatShading: true });
  for (let i = 0; i < 9; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(2.2 + (i % 3), 6, 5), i % 3 ? azalea : rape);
    const a = i * 2.4; p.position.set(Math.sin(a) * (10 + (i % 4) * 4), 3 + (i % 5) * 2.6, Math.cos(a) * (10 + (i % 4) * 4));
    p.scale.y = .45; azuma.add(p);
  }
  azuma.position.set(-55, 0, -62); fictional.add(azuma);
  // 遠景の低い山並み
  [[40, -70, 30, 13], [85, -30, 26, 10], [-95, -25, 30, 12]].forEach(([x, z, r, h]) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mtnMat); m.position.set(x, h / 2, z); fictional.add(m);
  });
  // --- 相模湾 (南の水平線) ---
  const seaMat = new THREE.MeshStandardMaterial({ color: 0x2f6f9f, roughness: .25, metalness: .35 });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(300, 70), seaMat);
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.4, 78); g.add(sea);
  const beach = new THREE.Mesh(new THREE.PlaneGeometry(300, 10), new THREE.MeshStandardMaterial({ color: 0xd8c9a0, roughness: 1 }));
  beach.rotation.x = -Math.PI / 2; beach.position.set(0, -0.15, 40); fictional.add(beach);
  // --- 坂道と遠景の住宅 ---
  const road = new THREE.Mesh(new THREE.BoxGeometry(4, 0.06, 60), new THREE.MeshStandardMaterial({ color: 0x5c5c60, roughness: 1 }));
  road.position.set(20, 0.02, 20); road.rotation.y = 0.25; fictional.add(road);
  const houseCols = [0xe8e0cc, 0xd8cfc0, 0xc9d4d8, 0xe4d4b8];
  for (let i = 0; i < 14; i++) {
    const h = new THREE.Group();
    const w = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.8, 3.6), new THREE.MeshStandardMaterial({ color: houseCols[i % 4], roughness: 1 }));
    w.position.y = 1.4; h.add(w);
    const r = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.25, 4.3), new THREE.MeshStandardMaterial({ color: 0x707a84, roughness: 1 }));
    r.position.y = 3; r.rotation.z = 0; h.add(r);
    h.position.set(-34 + (i % 7) * 10 + (i % 3), 0, -26 - Math.floor(i / 7) * 9);
    fictional.add(h);
  }
  // --- 駅舎風の建物 + 線路 + 電車 (東側・遠景) ---
  const station = new THREE.Group();
  const stBody = new THREE.Mesh(new THREE.BoxGeometry(10, 3.4, 4), new THREE.MeshStandardMaterial({ color: 0xe6ddc8, roughness: .95 }));
  stBody.position.y = 1.7; station.add(stBody);
  const stRoof = new THREE.Mesh(new THREE.BoxGeometry(11, 0.3, 5), new THREE.MeshStandardMaterial({ color: 0x4c5866, roughness: .9 }));
  stRoof.position.y = 3.6; station.add(stRoof);
  const stSign = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.1, 0.1), new THREE.MeshStandardMaterial({ map: signTexture('二ノ宮駅', 'NINOMIYA', '#20406e'), roughness: .8 }));
  stSign.position.set(0, 2.6, 2.06); station.add(stSign);
  station.position.set(38, 0, -14); station.rotation.y = Math.PI / 2; fictional.add(station);
  // 線路
  const railMat = new THREE.MeshStandardMaterial({ color: 0x8a8d90, roughness: .4, metalness: .7 });
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x9a8f7c, roughness: 1 });
  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 110), bedMat); bed.position.set(42, 0.05, 8); fictional.add(bed);
  [-0.7, 0.7].forEach(dx => { const r = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 110), railMat); r.position.set(42 + dx, 0.16, 8); fictional.add(r); });
  // 電車 (東海道線風: 緑×オレンジの帯)
  const train = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const car = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.6, 11), new THREE.MeshStandardMaterial({ color: 0xd8d8d8, roughness: .35, metalness: .5 }));
    body.position.y = 1.7; car.add(body);
    const stripeG = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.55, 11.02), new THREE.MeshStandardMaterial({ color: 0x2e7d46, roughness: .4 }));
    stripeG.position.y = 2.1; car.add(stripeG);
    const stripeO = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.4, 11.02), new THREE.MeshStandardMaterial({ color: 0xe07b2a, roughness: .4 }));
    stripeO.position.y = 1.75; car.add(stripeO);
    car.position.z = i * 11.6; train.add(car);
  }
  train.position.set(42, 0.2, -50); fictional.add(train);
  // --- 案内看板 ---
  const town = makeSign('二ノ宮町', 'NINOMIYA TOWN'); town.position.set(6.5, 0, 13.5); town.rotation.y = Math.PI; g.add(town);
  const az = makeSign('吾妻山', 'MT. AZUMA', 1.8); az.position.set(-13, 0, -13); az.rotation.y = 0.7; g.add(az);
  const rad = makeSign('ラディアン', '文化会館', 2); rad.position.set(30, 0, 22); rad.rotation.y = -0.8; g.add(rad);
  // ラディアン風ホール (遠景・東南)
  const hall = new THREE.Group();
  const hallBody = new THREE.Mesh(new THREE.BoxGeometry(12, 5, 8), new THREE.MeshStandardMaterial({ color: 0xd9c9a8, roughness: .95 }));
  hallBody.position.y = 2.5; hall.add(hallBody);
  const hallRoof = new THREE.Mesh(new THREE.BoxGeometry(13, 0.4, 9), new THREE.MeshStandardMaterial({ color: 0x7a4a38, roughness: .9 }));
  hallRoof.position.y = 5.2; hall.add(hallRoof);
  hall.position.set(34, 0, 30); hall.rotation.y = -0.5; fictional.add(hall);

  let trainZ = -50;
  function update(dt: number) {
    trainZ += dt * 11; if (trainZ > 75) trainZ = -85;
    train.position.z = trainZ;
    seaMat.color.offsetHSL(0, 0, Math.sin(performance.now() * 0.0004) * 0.004);
  }
  return { group: g, fictional, ground: outer, sea, update };
}
