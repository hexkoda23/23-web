export const naira = value => `₦${Number(value).toLocaleString('en-NG')}`;
export const priceLabel = product => (product.priceOnRelease ? 'Price on release' : naira(product.price));
// A piece that has not been priced yet can be seen and tried on, but not ordered.
export const canOrder = product => !product.priceOnRelease && (product.inStock || product.preorderAvailable || product.category === 'unreleased');
// Delivery within Nigeria is free when the clothes come to this or more.
export const FREE_DELIVERY_FROM = 50000;
export const freeDelivery = total => total >= FREE_DELIVERY_FROM;
// How a piece can be bought right now, in the same words everywhere.
export const stockLabel = product => (product.priceOnRelease ? 'Unreleased: not on sale yet, but it can be tried on in the 23 Studio'
  : !canOrder(product) ? 'Sold out'
    : product.comingSoon ? 'Coming soon: open for pre-order'
      : product.madeToOrder || product.category === 'unreleased' ? 'Can be ordered now. It is made for you, so delivery may take about 1 week'
        : 'In stock');
export const sizesLabel = product => (!product.sizes?.length || product.sizes[0] === 'coming soon' ? 'not listed yet, ask the team' : product.sizes.join(', '));
