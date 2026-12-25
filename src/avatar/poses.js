// Elbow and wrist directions are written for one side (out, up, forward) and
// mirrored for the other.
const down = { e: [0.24, -1, -0.02], w: [0.10, -1, 0.16], hand: 'relaxed' };
const stand = { x: 0.098, z: 0.0, turn: 0.22 };
export const POSES = {
  relaxed: { name: 'Relaxed', r: down, l: down, feet: { r: stand, l: { ...stand, z: 0.03 } }, head: [0, 0, 0] },
  pockets: { name: 'Pockets', r: { e: [0.44, -1, -0.24], w: [-0.36, -1, 0.42], hand: 'fist' }, l: { e: [0.44, -1, -0.24], w: [-0.36, -1, 0.42], hand: 'fist' }, feet: { r: { ...stand, x: 0.115 }, l: { ...stand, x: 0.115, z: 0.02 } }, head: [0.07, -0.16, 0.03] },
  hip: { name: 'Hand on hip', r: down, l: { e: [0.78, -0.86, -0.20], w: [-0.62, -0.74, 0.42], hand: 'fist' }, feet: { r: stand, l: { x: 0.14, z: 0.05, turn: 0.42, kx: 0.012, kz: 0.03 } }, head: [0, 0.10, -0.07], lean: 0.022, shift: -0.006 },
  peace: { name: 'Peace', r: { e: [0.56, -0.92, 0.16], w: [0.10, 0.96, 0.44], hand: 'peace' }, l: { e: [0.40, -1, -0.20], w: [-0.32, -1, 0.42], hand: 'fist' }, feet: { r: stand, l: { x: 0.13, z: 0.045, turn: 0.36, kz: 0.02 } }, head: [0, -0.10, 0.12], lean: -0.018 },
  crossed: { name: 'Arms crossed', r: { e: [0.26, -0.92, 0.40], w: [-0.98, 0.10, 0.36], hand: 'fist' }, l: { e: [0.26, -0.98, 0.50], w: [-0.98, 0.16, 0.20], hand: 'relaxed' }, feet: { r: { ...stand, x: 0.12 }, l: { ...stand, x: 0.12 } }, head: [-0.05, 0.08, 0] },
  walk: { name: 'Walk', r: { e: [0.22, -1, 0.34], w: [0.02, -0.86, 0.62], hand: 'relaxed' }, l: { e: [0.24, -1, -0.40], w: [0.10, -1, -0.04], hand: 'relaxed' }, feet: { r: { x: 0.066, z: -0.15, turn: 0.1, tip: 0.34, y: 0.022, kz: 0.055 }, l: { x: 0.066, z: 0.15, turn: 0.08, kz: 0.02 } }, head: [0, 0.08, 0] },
  collar: { name: 'Collar', r: { e: [0.42, -0.94, 0.30], w: [-0.62, 0.84, 0.16], hand: 'fist' }, l: { e: [0.42, -0.94, 0.30], w: [-0.62, 0.84, 0.16], hand: 'fist' }, feet: { r: { ...stand, x: 0.12 }, l: { ...stand, x: 0.12, z: 0.03 } }, head: [0.10, 0.12, 0.02] },
  victory: { name: 'Celebrate', r: { e: [0.86, 0.56, 0.02], w: [0.16, 1, 0.05], hand: 'fist' }, l: { e: [0.86, 0.56, 0.02], w: [0.16, 1, 0.05], hand: 'peace' }, feet: { r: { x: 0.15, z: 0, turn: 0.34 }, l: { x: 0.15, z: 0.02, turn: 0.34 } }, head: [-0.12, 0, 0] },
};
const num = (a, b, t) => a + (b - a) * t;
export function blendPose(a, b, t) {
  const arm = k => ({ e: b[k].e.map((v, i) => num(a[k].e[i], v, t)), w: b[k].w.map((v, i) => num(a[k].w[i], v, t)), hand: t > 0.5 ? b[k].hand : a[k].hand });
  const leg = k => Object.fromEntries(['x', 'z', 'y', 'turn', 'tip', 'kx', 'kz'].map(p => [p, num(a.feet[k][p] ?? (p === 'turn' ? 0.2 : 0), b.feet[k][p] ?? (p === 'turn' ? 0.2 : 0), t)]));
  return { r: arm('r'), l: arm('l'), feet: { r: leg('r'), l: leg('l') }, head: (b.head || [0, 0, 0]).map((v, i) => num(a.head?.[i] || 0, v, t)), lean: num(a.lean || 0, b.lean || 0, t), shift: num(a.shift || 0, b.shift || 0, t) };
}
