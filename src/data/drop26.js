const root = '/wardrobe/drop-26';

// The Wrap Jacket: one cut, four colours.

export const WRAP_JACKETS = [
  ['orange', 'Orange', '#e4551f', ['orange', 'black']],
  ['black', 'Black', '#1b1a1a', ['black', 'white']],
  ['green', 'Dark Green', '#123a28', ['green', 'white']],
  ['wine', 'Wine', '#5c1122', ['red', 'white']],
].map(([key, colorName, swatch, colors]) => ({
  id: `jacket-wrap-${key}`,
  name: `The Wrap Jacket — ${colorName}`,
  collectionName: 'The Wrap Jacket',
  variantGroup: 'wrap-jacket',
  category: 'new',
  functionalCategory: 'outerwear',
  isNew: true,
  inStock: true,
  colorName, swatch, colors,
  price: 100000,
  sizes: ['S', 'M', 'L', 'XL'],
  cutout: true,
  image: `${root}/wrap-${key}-front.webp`,
  images: [`${root}/wrap-${key}-front.webp`, `${root}/wrap-${key}-back.webp`],
  imageLabels: ['Front view', 'Back view'],
  description: `A leather jacket cut like a kimono. The front wraps across the body and closes on a single metal snap. Signature on one side of the chest, your code on the other. Shown in ${colorName.toLowerCase()}.`,
  writeUp: 'The Wrap Jacket starts with a kimono and ends in Lagos. One long band runs from the collar, across the chest, to a single snap at the hem. Close it for a clean diagonal line, or leave it open over a tee. Dropped shoulders and a cropped, oversized body keep it easy. Turn around and the back says it plainly: Wear Your World.',
}));

// The Script capsule. Not on sale yet, so there is no price to show.
const piece = (id, name, type, colors, sides, description, writeUp) => ({
  id, name,
  category: 'unreleased',
  functionalCategory: type,
  isNew: false,
  inStock: false,
  priceOnRelease: true,
  price: 0,
  sizes: ['coming soon'],
  cutout: true,
  colors,
  image: `${root}/${id}-${sides[0]}.webp`,
  images: sides.map(side => `${root}/${id}-${side}.webp`),
  imageLabels: sides.map(side => ({ front: 'Front view', back: 'Back view', detail: 'Close up' })[side]),
  description, writeUp,
});
const both = ['front', 'back'];
const backFirst = ['back', 'front'];
const close = ['front', 'detail'];

export const SCRIPT_CAPSULE = [
  piece('script-longsleeve-black', 'The Script Long Sleeve, Black', 'tops', ['black', 'white'], backFirst, 'Twentythree in cursive across the shoulders. Signature and code on the chest.', 'Quiet from the front, signed from behind. The name runs shoulder to shoulder in one stroke, with Wear Your World set small beneath it.'),
  piece('script-barrel-bone', 'The Script Barrel Trouser, Bone', 'bottoms', ['cream', 'black'], close, 'A full, pleated leg with the name written across the hips, and a code on the thigh.', 'Pleated at the waist and wide all the way down, breaking softly over the shoe, with twentythree written across the front in black.'),
  piece('monogram-tee-black', 'The Halo Script Tee, Black', 'tops', ['black', 'cream'], both, 'The name in gold cursive inside a drawn halo. A full-size code on the back.', 'A ring of light around one word. On the back sits a code large enough to scan from across the room.'),
  piece('cargo-white', 'The Script Cargo, White', 'bottoms', ['white', 'green'], close, 'Big patch pockets, dark green cursive down the leg, and a code on the pocket.', 'White cotton with the work left visible: deep patch pockets, contrast stitching, and the name in dark green from hem to thigh.'),
  piece('halo-tee-white', 'The Signature Tee, White', 'tops', ['white', 'red'], both, 'Wine-red cursive on white. On the back, the code sits inside the halo.', 'The cleanest piece in the capsule. One line of wine-red script on the chest, and the scannable halo behind.'),
  piece('script-wide-black', 'The Script Wide Leg, Black', 'bottoms', ['black', 'white'], close, 'The name runs down one leg in cursive. The code sits at the opposite hip.', 'A clean pleated waist and a straight, wide leg. Twentythree is written from thigh to hem, so it moves when you do.'),
  piece('script-longsleeve-bone', 'The Script Long Sleeve, Bone', 'tops', ['cream', 'black'], backFirst, 'The same signed back, in warm bone with black script.', 'Bone cotton and black ink. The long sleeve that goes with everything else in the capsule.'),
  piece('cargo-bone', 'The Script Cargo, Bone', 'bottoms', ['cream', 'black'], close, 'Big patch pockets, black cursive down the leg, and a code on the pocket.', 'A wide utility trouser in bone with deep patch pockets, and the name written from hem to thigh.'),
  piece('washed-tee-charcoal', 'The Washed Script Tee, Charcoal', 'tops', ['grey', 'black'], both, 'A faded charcoal wash with the name in black, and the code at the hem.', 'Made to look lived in. Black script on washed charcoal, close enough in tone that people have to lean in.'),
  piece('script-denim-charcoal', 'The Script Denim, Charcoal', 'bottoms', ['grey', 'white'], ['front', 'back', 'detail'], 'Washed charcoal denim with the name climbing one leg and a code on the back pocket.', 'A straight, wide jean in a dusty charcoal wash. The script climbs from hem to thigh in off-white.'),
];

export const DROP_26 = [...WRAP_JACKETS, ...SCRIPT_CAPSULE];
