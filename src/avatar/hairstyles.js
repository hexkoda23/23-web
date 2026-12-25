// Men and women have their own styles, each with its own hairline.
export const MEN_HAIR = [
  ['fade', 'Low fade'], ['waves', '360 waves'], ['buzz', 'Buzz, line-up'], ['taperfro', 'Tapered afro'], ['boxfade', 'Box fade'], ['sponge', 'Sponge curls'], ['curltop', 'Curly undercut'], ['twists', 'Twists, faded'],
  ['cornrows', 'Straight-backs'], ['zigzag', 'Zig-zag rows'], ['shortbraids', 'Braids, faded'], ['shortlocs', 'Short locs'], ['locs', 'Long locs'], ['locbun', 'Loc bun'], ['frohawk', 'Frohawk'], ['spiky', 'Spiky'], ['bald', 'Clean shave'],
];
export const WOMEN_HAIR = [
  ['boxbraids', 'Knotless braids'], ['fulani', 'Fulani braids'], ['stitch', 'Stitch braids'], ['shuku', 'Shuku'], ['koroba', 'Koroba'], ['bantu', 'Bantu knots'], ['kiko', 'Irun kiko'], ['goddess', 'Goddess locs'],
  ['afro', 'Big afro'], ['highpuff', 'High puff'], ['puffs', 'Two puffs'], ['buns', 'Space buns'], ['curls', 'Loose curls'], ['lowcut', 'Low cut'], ['fingerwaves', 'Finger waves'], ['ponytail', 'Sleek ponytail'],
  ['bubble', 'Bubble ponytail'], ['bob', 'Bob'], ['long', 'Long, fringe'], ['halfup', 'Half up'], ['wolf', 'Wolf cut'],
];
const MEN = new Set(MEN_HAIR.map(h => h[0])), WOMEN = new Set(WOMEN_HAIR.map(h => h[0]));
export const hairlineFor = cfg => (MEN.has(cfg.hair) ? 'man' : WOMEN.has(cfg.hair) ? 'woman' : cfg.gender === 'man' ? 'man' : 'woman');
// Neutral can wear everything.
const ALL_HAIR = [...MEN_HAIR, ...WOMEN_HAIR];
export const hairFor = gender => (gender === 'man' ? MEN_HAIR : gender === 'woman' ? WOMEN_HAIR : ALL_HAIR);
// A character saved before the lists were split gets the nearest style on its own list.
const TO_MAN = { afro: 'taperfro', stitch: 'cornrows', boxbraids: 'shortbraids', curls: 'curltop', bob: 'locs', long: 'locs', ponytail: 'locbun', halfup: 'locbun', wolf: 'spiky', puffs: 'taperfro', buns: 'locbun' };
const TO_WOMAN = { bald: 'lowcut', buzz: 'lowcut', waves: 'fingerwaves', fade: 'lowcut', twists: 'goddess', cornrows: 'stitch', locs: 'goddess', spiky: 'wolf' };
export const fitHair = (hair, gender) => (hairFor(gender).some(h => h[0] === hair) ? hair : gender === 'man' ? TO_MAN[hair] || 'cornrows' : gender === 'woman' ? TO_WOMAN[hair] || 'boxbraids' : 'twists');
