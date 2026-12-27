import { RAIL } from '../../avatar/wardrobe';

// Where the body sits inside each garment picture. Points are shares of the
// picture's width and height, given for the left half and mirrored for the right.
//   body  width of the body panel        wide / long  its real size in centimetres
//   top, pit  the armhole, from the shoulder down to the underarm
//   elbow, cuff  the middle of the sleeve    hem  where the body panel ends
//   neck  the opening the wearer's own neck shows through: an oval or a shape
const oval = (rx, ry, y = 0) => ({ rx, ry, y });
const SHIRT = { body: 0.60, wide: 62, long: 70, top: [0.26, 0.11], pit: [0.20, 0.55], cuff: [0.055, 0.50], sleeve: 'half', neck: [[0.425, -0.02], [0.575, -0.02], [0.565, 0.09], [0.5, 0.205], [0.435, 0.09]] };
const RUGBY = { body: 0.62, wide: 64, long: 72, top: [0.25, 0.12], pit: [0.19, 0.62], cuff: [0.08, 0.62], sleeve: 'half', neck: [[0.42, -0.02], [0.58, -0.02], [0.575, 0.07], [0.545, 0.15], [0.5, 0.19], [0.455, 0.15], [0.425, 0.07]] };
const TEE = { body: 0.665, wide: 58, long: 78, top: [0.27, 0.06], pit: [0.185, 0.52], cuff: [0.085, 0.515], sleeve: 'half', neck: oval(0.090, 0.088) };
const SWEAT = { body: 0.70, wide: 60, long: 80, top: [0.20, 0.10], pit: [0.19, 0.50], elbow: [0.10, 0.55], cuff: [0.085, 0.97], sleeve: 'long', hem: 0.98, neck: oval(0.104, 0.098) };
const WRAP = { body: 0.76, wide: 62, long: 76, top: [0.20, 0.10], pit: [0.20, 0.42], elbow: [0.10, 0.58], cuff: [0.095, 0.975], sleeve: 'long', hem: 0.855, neck: [[0.40, -0.02], [0.60, -0.02], [0.588, 0.07], [0.505, 0.275], [0.424, 0.07]] };
const STRIPE = { body: 0.66, wide: 62, long: 76, top: [0.20, 0.14], pit: [0.20, 0.50], elbow: [0.085, 0.58], cuff: [0.12, 0.985], sleeve: 'long', hem: 0.925, neck: [[0.39, -0.02], [0.61, -0.02], [0.575, 0.05], [0.5, 0.10], [0.425, 0.05]] };
const TRACK = { body: 0.513, wide: 62, long: 74, top: [0.29, 0.13], pit: [0.235, 0.55], elbow: [0.125, 0.62], cuff: [0.11, 0.985], sleeve: 'long', hem: 0.98, neck: oval(0.085, 0.030, 0.012) };
const GYM = { body: 1, wide: 54, long: 72, sleeve: 'none', neck: oval(0.170, 0.120) };
const RAGLAN = { body: 0.60, wide: 58, long: 68, top: [0.30, 0.08], pit: [0.21, 0.50], cuff: [0.07, 0.44], sleeve: 'half', neck: oval(0.090, 0.125), trim: 6 };

const TOPS = {
  'monogram-tee-black': { ...TEE, pit: [0.17, 0.50], cuff: [0.085, 0.47], neck: oval(0.096, 0.098) }, 'halo-tee-white': TEE, 'washed-tee-charcoal': TEE,
  'top-8': { body: 0.50, wide: 58, long: 74, top: [0.28, 0.12], pit: [0.245, 0.60], elbow: [0.17, 0.60], cuff: [0.09, 0.955], sleeve: 'long', hem: 0.905, neck: oval(0.076, 0.088) },
  'top-20': RUGBY, 'top-7': RUGBY,
};
const shapeOf = id => TOPS[id]
  || (/^top-xxiii-(black|white)$/.test(id) ? { ...TEE, body: 0.63, wide: 62, long: 76, top: [0.26, 0.10], pit: [0.19, 0.50], cuff: [0.075, 0.44], neck: oval(0.100, 0.086) }
    : /^top-xxiii-/.test(id) ? RUGBY : /^top-raglan-/.test(id) ? RAGLAN : /^script-longsleeve/.test(id) ? SWEAT : /^jacket-wrap/.test(id) ? WRAP
      : /^top-2[6-9]$/.test(id) ? STRIPE : /^top-3[0-3]$/.test(id) ? TRACK : /^gym-/.test(id) ? GYM : /^top-(1|2|3|4|5|25)$/.test(id) ? SHIRT : null);

// Trousers: middle and crotch in the picture, then half widths in centimetres at
// the waist, hip, thigh, knee and hem.
const LEGS = {
  'script-barrel-bone': { mid: 0.48, crotch: 0.33, half: [19, 25, 15.5, 16, 11.5] }, 'script-wide-black': { mid: 0.5, crotch: 0.36, half: [19, 25, 15, 14, 14] },
  'cargo-white': { mid: 0.5, crotch: 0.40, half: [19, 26, 15.5, 14.5, 14.5] }, 'cargo-bone': { mid: 0.5, crotch: 0.40, half: [19, 26, 15.5, 14.5, 14.5] },
  'script-denim-charcoal': { mid: 0.5, crotch: 0.29, half: [19, 24, 14, 12.5, 12.5] }, 'top-21': { mid: 0.5, crotch: 0.36, half: [19, 25.5, 15.5, 16, 12.5] },
};
const legsOf = id => LEGS[id] || (/^gym-/.test(id) ? { mid: 0.485, crotch: 0.40, half: [19, 25, 14.5, 13, 13] } : { mid: 0.47, crotch: 0.42, half: [19, 24.5, 14, 12, 12] });

const cut = name => `/wardrobe/cutouts/${name}.webp`;
const BACKS = /^(halo-tee-white|monogram-tee-black|washed-tee-charcoal|jacket-wrap-.+|script-longsleeve-.+|script-denim-charcoal|top-(1|2|3|4|5|20|21|25)|top-raglan-.+)$/;
const upper = (id, w, layer) => { const art = w.alias || id, shape = shapeOf(art); return shape && { kind: 'top', layer, shape, front: cut(/^top-3[0-3]$/.test(art) ? `${art}-fit-f` : `${art}-f`), back: BACKS.test(art) ? cut(`${art}-b`) : null }; };
const lower = (id, art = id) => ({ kind: 'legs', layer: 0, shape: legsOf(id), front: cut(`${art}-f`), back: BACKS.test(art) ? cut(`${art}-b`) : null });

// Everything that can be fitted on a photo, in the same groups as the studio.
const list = (items, make) => items.map(w => ({ id: w.id, product: w.product, parts: make(w).filter(Boolean) })).filter(p => p.parts.length);
export const FITS = {
  jackets: list(RAIL.jackets, w => [upper(w.id, w, 2)]),
  tops: list(RAIL.tops, w => [upper(w.id, w, 1)]),
  bottoms: list(RAIL.bottoms, w => [lower(w.id)]),
  sets: list(RAIL.sets, w => [lower(w.id, `${w.id}-pant`), upper(w.id, w, w.upper.layer === 'outer' ? 2 : 1)]),
};
export const fitGroup = id => Object.keys(FITS).find(group => FITS[group].some(p => p.id === id)) || null;
