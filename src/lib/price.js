export const naira = value => `₦${Number(value).toLocaleString('en-NG')}`;
export const priceLabel = product => (product.priceOnRelease ? 'Price on release' : naira(product.price));
// A piece that has not been priced yet can be seen and tried on, but not ordered.
export const canOrder = product => !product.priceOnRelease && (product.inStock || product.preorderAvailable || product.category === 'unreleased');
// Delivery within Nigeria is free when the clothes come to this or more.
export const FREE_DELIVERY_FROM = 50000;
export const freeDelivery = total => total >= FREE_DELIVERY_FROM;
