import { WRAP_JACKETS } from './drop26.js';

const root = '/wardrobe/new-drop';
const shared = { category: 'new', isNew: true, inStock: true, sizes: ['S', 'M', 'L', 'XL'], functionalCategory: 'tops' };

export const NEW_DROP_PRODUCTS = [
  ...[
    ['green', 'Forest Green', '#347446', ['green', 'white']],
    ['black', 'Black', '#202020', ['black', 'white']],
    ['red', 'Red', '#b42d31', ['red', 'white']],
  ].map(([key, colorName, swatch, colors]) => ({
    ...shared,
    id: `top-raglan-${key}`,
    name: `The 23 Raglan — ${colorName}`,
    collectionName: 'The 23 Raglan',
    variantGroup: '23-raglan-drop',
    colorName, swatch, colors,
    price: 25000,
    image: `${root}/raglan-${key}-front.jpg`,
    images: [`${root}/raglan-${key}-front.jpg`, `${root}/raglan-${key}-back.jpg`],
    imageLabels: ['Front view', 'Back view'],
    description: 'A white canvas. A signature in color. Contrast raglan sleeves frame the twenty3ree wordmark, while an oversized 23 makes the back unmistakable. Easy to wear. Impossible to overlook.',
    writeUp: 'The 23 Raglan brings a sporting silhouette into the Twenty3 world. A contrast crew neckline and sleeves give the white body a confident frame. Gothic lettering across the chest, a small 23 at the front hem, and the bold number on the back tell the same story from every angle. Choose Forest Green, Black, or Red — one design, three expressions of you. ₦25,000 per shirt. Your Twenty3 identity is ready to make its entrance.',
  })),
];

export const NEW_DROP_GROUPS = [
  { id: 'wrap-jacket', title: 'The Wrap Jacket', subtitle: 'Leather, in four colours.', image: '/wardrobe/drop-26/wrap-orange-front.webp', products: WRAP_JACKETS },
  { id: '23-raglan-drop', title: 'The 23 Raglan', subtitle: 'Three colors. One unmistakable signature.', image: `${root}/raglan-collection.jpg`, products: NEW_DROP_PRODUCTS.filter(p => p.variantGroup === '23-raglan-drop') },
];
