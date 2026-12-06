import { describe, it, expect } from 'vitest';
import { resolveCollision, type Collider } from '../src/house';
import { snap, defaultSave } from '../src/save';
import { CATALOG } from '../src/furniture';

describe('collision', () => {
  const walls: Collider[] = [{ minX: -0.1, maxX: 0.1, minZ: -4, maxZ: 4 }];
  it('壁をすり抜けない', () => {
    const [x] = resolveCollision(0.05, 0, 0.35, walls);
    expect(Math.abs(x)).toBeGreaterThanOrEqual(0.34);
  });
  it('開口部は通れる', () => {
    const [x, z] = resolveCollision(0, 6, 0.35, walls);
    expect(x).toBe(0); expect(z).toBe(6);
  });
});
describe('snap & save', () => {
  it('0.25mスナップ', () => { expect(snap(1.13, true)).toBe(1.25); expect(snap(1.13, false)).toBe(1.13); });
  it('初期セーブに家具がある', () => { const s = defaultSave(); expect(s.schemaVersion).toBe(1); expect(s.placed.length).toBeGreaterThan(0); });
});
describe('catalog', () => {
  it('家具が10種類以上', () => { expect(CATALOG.length).toBeGreaterThanOrEqual(10); });
  it('全家具が生成できる', () => { CATALOG.forEach(c => { const g = c.build(); expect(g.children.length).toBeGreaterThan(0); }); });
});
