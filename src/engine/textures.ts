// NINOMIYA-RUSH の materials.ts (canvas/random/texture) を移植・拡張 (2026-12-07)。
// 手続き型キャンバステクスチャ: 木目・畳・瓦・漆喰・草・石畳・タイル。
import * as THREE from 'three';
import { compressBc1 } from './compressed-texture';

export function makeCanvas(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const node = document.createElement('canvas'); node.width = width; node.height = height;
  paint(node.getContext('2d')!); return node;
}
export function seededRandom(seed: number) {
  return () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
}
let s3tc = false;
export function setS3TCSupported(v: boolean) { s3tc = v; }

function toTexture(node: HTMLCanvasElement, rx = 1, ry = 1, compress = false): THREE.Texture {
  let tex: THREE.Texture;
  if (compress && s3tc) { try { tex = compressBc1(node); } catch { tex = new THREE.CanvasTexture(node); } }
  else tex = new THREE.CanvasTexture(node);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}
function grain(ctx: CanvasRenderingContext2D, size: number, base: [number, number, number], amp: number, rand: () => number) {
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const s = (rand() - .5) * amp;
    img.data[i] = base[0] + s; img.data[i + 1] = base[1] + s; img.data[i + 2] = base[2] + s; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

export type TexKind = 'grass' | 'wood' | 'tatami' | 'roof' | 'plaster' | 'stone' | 'tile' | 'soil';
const cache = new Map<string, THREE.Texture>();
export function surfaceTexture(kind: TexKind, rx = 1, ry = 1): THREE.Texture {
  const key = `${kind}:${rx}:${ry}`;
  if (cache.has(key)) return cache.get(key)!;
  if (typeof document === 'undefined') { const t = new THREE.Texture(); cache.set(key, t); return t; }
  const S = 256; const rand = seededRandom(977 + kind.length * 131);
  let node: HTMLCanvasElement;
  if (kind === 'grass') node = makeCanvas(S, S, ctx => {
    grain(ctx, S, [104, 132, 70], 42, rand);
    ctx.strokeStyle = 'rgba(70,100,44,0.5)'; ctx.lineWidth = 1;
    for (let i = 0; i < 900; i++) { const x = rand() * S, y = rand() * S; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - .5) * 3, y - 3 - rand() * 4); ctx.stroke(); }
    ctx.fillStyle = 'rgba(150,170,95,0.35)';
    for (let i = 0; i < 200; i++) ctx.fillRect(rand() * S, rand() * S, 2, 2);
  });
  else if (kind === 'wood') node = makeCanvas(S, S, ctx => {
    grain(ctx, S, [196, 164, 120], 26, rand);
    // 板目: 横の板 + 木目ライン
    for (let y = 0; y < S; y += 64) {
      ctx.fillStyle = 'rgba(120,84,44,0.55)'; ctx.fillRect(0, y, S, 2);
      for (let i = 0; i < 26; i++) {
        ctx.strokeStyle = `rgba(140,102,58,${0.10 + rand() * 0.16})`; ctx.lineWidth = 1 + rand();
        const yy = y + 4 + rand() * 58; ctx.beginPath(); ctx.moveTo(0, yy);
        for (let x = 0; x <= S; x += 32) ctx.lineTo(x, yy + Math.sin(x * .05 + i) * 2);
        ctx.stroke();
      }
    }
  });
  else if (kind === 'tatami') node = makeCanvas(S, S, ctx => {
    grain(ctx, S, [198, 184, 134], 18, rand);
    ctx.strokeStyle = 'rgba(150,138,92,0.5)';
    for (let x = 0; x < S; x += 3) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(96,110,66,0.85)'; ctx.lineWidth = 10; ctx.strokeRect(0, 0, S, S);
  });
  else if (kind === 'roof') node = makeCanvas(S, S, ctx => {
    grain(ctx, S, [226, 214, 204], 22, rand);
    // 瓦の列 (グレースケールで描き、材質色で着色)
    for (let y = 0; y < S; y += 42) {
      for (let x = -21; x < S; x += 42) {
        const ox = x + (Math.floor(y / 42) % 2) * 21;
        const gr = ctx.createLinearGradient(ox, y, ox + 42, y);
        gr.addColorStop(0, '#8f8f8f'); gr.addColorStop(.5, '#e8e8e8'); gr.addColorStop(1, '#7d7d7d');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(ox + 21, y + 42, 21, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(60,60,60,0.6)'; ctx.stroke();
      }
      ctx.fillStyle = 'rgba(70,70,70,0.65)'; ctx.fillRect(0, y + 40, S, 2);
    }
  });
  else if (kind === 'plaster') node = makeCanvas(S, S, ctx => {
    grain(ctx, S, [238, 233, 220], 14, rand);
    ctx.fillStyle = 'rgba(190,180,160,0.20)';
    for (let i = 0; i < 60; i++) { ctx.beginPath(); ctx.arc(rand() * S, rand() * S, 6 + rand() * 22, 0, 7); ctx.fill(); }
  });
  else if (kind === 'stone') node = makeCanvas(S, S, ctx => {
    grain(ctx, S, [178, 168, 148], 30, rand);
    ctx.strokeStyle = 'rgba(105,98,84,0.8)'; ctx.lineWidth = 3;
    for (let y = 0; y <= S; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke(); }
    for (let x = 0; x <= S; x += 85) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke(); }
  });
  else if (kind === 'tile') node = makeCanvas(S, S, ctx => {
    grain(ctx, S, [206, 214, 216], 12, rand);
    ctx.strokeStyle = 'rgba(120,130,132,0.9)'; ctx.lineWidth = 3;
    for (let i = 0; i <= S; i += 64) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke(); }
  });
  else node = makeCanvas(S, S, ctx => { // soil
    grain(ctx, S, [86, 62, 40], 34, rand);
    ctx.fillStyle = 'rgba(50,36,22,0.5)';
    for (let i = 0; i < 240; i++) ctx.fillRect(rand() * S, rand() * S, 3, 2);
  });
  const tex = toTexture(node, rx, ry, kind === 'grass');
  cache.set(key, tex); return tex;
}
