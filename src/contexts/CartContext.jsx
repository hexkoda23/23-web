
import { createContext, useContext, useState, useEffect } from 'react';
import { track } from '../lib/analytics';

import { PRODUCTS } from '../data/products';

const CartContext = createContext();

// A bag kept from an earlier visit takes today's price and picture, and pieces no longer sold leave it.
const upToDate = items => items.flatMap(item => {
  const product = PRODUCTS.find(p => p.id === item.id);
  return product && !product.hidden && !product.priceOnRelease ? [{ ...item, name: product.name, price: product.price, image: product.image, images: product.images }] : [];
});

export const useCart = () => useContext(CartContext);

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState(() => {
    try {
      const localData = localStorage.getItem('23_cart');
      return localData ? upToDate(JSON.parse(localData)) : [];
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('23_cart', JSON.stringify(cart));
  }, [cart]);

  const addToCart = (product, size, quantity = 1) => {
    track('add_to_cart', { productId: product.id, quantity });
    setCart(prevCart => {
      const existingItemIndex = prevCart.findIndex(
        item => item.id === product.id && item.size === size && item.customization?.profileId === product.customization?.profileId
      );

      if (existingItemIndex > -1) {
        const newCart = [...prevCart];
        newCart[existingItemIndex].quantity += quantity;
        return newCart;
      } else {
        return [...prevCart, { ...product, size, quantity }];
      }
    });
    setIsCartOpen(true);
  };

  const removeFromCart = (id, size) => {
    track('remove_from_cart', { productId: id });
    setCart(prevCart => prevCart.filter(item => !(item.id === id && item.size === size)));
  };

  const updateQuantity = (id, size, newQuantity) => {
    if (newQuantity < 1) return;
    setCart(prevCart => 
      prevCart.map(item => 
        (item.id === id && item.size === size) ? { ...item, quantity: newQuantity } : item
      )
    );
  };

  const clearCart = () => setCart([]);

  const getCartTotal = () => {
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const getCartCount = () => {
    return cart.reduce((count, item) => count + item.quantity, 0);
  };

  const toggleCart = () => setIsCartOpen(!isCartOpen);

  return (
    <CartContext.Provider value={{
      cart,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      getCartTotal,
      getCartCount,
      isCartOpen,
      setIsCartOpen,
      toggleCart
    }}>
      {children}
    </CartContext.Provider>
  );
};
