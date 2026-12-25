
import { useState, useEffect, useRef } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Minus, Plus, ArrowLeft, Camera, Sparkles } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { PRODUCTS } from '../data/products';
import GarmentMeasurements from '../components/GarmentMeasurements';
import ColorwayPicker from '../components/ColorwayPicker';
import { canWear } from '../avatar/wardrobe';

// Slide-up animation variants
const slideUp = {
  hidden: { opacity: 0, y: 40 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1], delay },
  }),
};

const staggerContainer = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.08 },
  },
};

// Splits text into individual lines/words for animated reveal
function AnimatedText({ text, className, delay = 0, tag: Tag = 'p' }) {
  return (
    <div className="overflow-hidden">
      <motion.div
        initial={{ y: '110%', opacity: 0 }}
        animate={{ y: '0%', opacity: 1 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay }}
      >
        <Tag className={className}>{text}</Tag>
      </motion.div>
    </div>
  );
}

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { currentUser } = useAuth();

  const product = PRODUCTS.find(p => p.id === id);
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [storyExpanded, setStoryExpanded] = useState(false);
  const [showBar, setShowBar] = useState(false);
  const buyButton = useRef(null);
  const swipeStart = useRef(null);
  const isUnreleased = product?.category === 'unreleased';
  const siblingVariants = product?.variantGroup
    ? PRODUCTS.filter(p => p.variantGroup === product.variantGroup && p.id !== product.id)
    : [];

  useEffect(() => {
    if (!product) {
      navigate('/shop');
    }
    // reset image when product changes
    setSelectedImageIndex(0);
    setStoryExpanded(false);
  }, [product, navigate]);

  // The phone bar steps aside while the page's own button is on screen.
  useEffect(() => {
    if (!buyButton.current) return undefined;
    const observer = new IntersectionObserver(([entry]) => setShowBar(!entry.isIntersecting));
    observer.observe(buyButton.current);
    return () => observer.disconnect();
  }, [product]);

  if (!product) return null;

  const handleAddToCart = () => {
    if (!selectedSize && product.sizes.length > 0 && product.sizes[0] !== 'coming soon') {
      setError('Please select a size');
      return;
    }
    setError('');
    setIsModalOpen(true);
  };

  const confirmAddToCart = (customize) => {
    if (customize) {
      const productData = { product, selectedSize, quantity };
      if (!currentUser) {
        try {
          localStorage.setItem('pendingCustomization', JSON.stringify(productData));
        } catch (e) { }
        navigate('/login?redirect=/identity-forge');
        return;
      }
      navigate('/identity-forge', { state: { productData } });
    } else {
      addToCart(product, selectedSize, quantity);
      setIsModalOpen(false);
    }
  };

  const allImages = product.images?.length ? product.images : [product.image];
  const cannotBuy = product.priceOnRelease || !product.inStock && !product.preorderAvailable && !isUnreleased;
  const buyLabel = product.priceOnRelease ? 'Coming soon' : isUnreleased ? 'Add to Cart' : product.comingSoon && product.preorderAvailable ? 'Pre-Order' : product.inStock ? 'Add to Cart' : 'Out of Stock';
  const needsSize = !selectedSize && product.sizes.length > 0 && product.sizes[0] !== 'coming soon';
  // The bar at the bottom of a phone: go to the sizes first if none is chosen.
  const buyFromBar = () => {
    if (needsSize) document.getElementById('choose-size')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    handleAddToCart();
  };
  const swipe = event => {
    if (swipeStart.current === null || allImages.length < 2) return;
    const distance = swipeStart.current - event.changedTouches[0].clientX;
    if (Math.abs(distance) > 45) setSelectedImageIndex(i => (i + (distance > 0 ? 1 : -1) + allImages.length) % allImages.length);
  };

  return (
    <div className="pdp pb-20 min-h-screen relative">
      {/* Customization Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 20 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white p-8 max-w-md w-full shadow-2xl space-y-6 text-center"
            >
              <h2 className="attention-product attention-heading text-3xl">Link this piece to your work?</h2>
              <p className="text-gray-600 text-sm">
                Your code can open your own page, so anyone who scans you sees your work and can hire you. Or keep the standard 23 code.
              </p>

              <div className="space-y-3 pt-4">
                <button
                  onClick={() => confirmAddToCart(true)}
                  className="w-full bg-black text-white py-4 text-sm font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
                >
                  Link my work
                </button>
                <button
                  onClick={() => confirmAddToCart(false)}
                  className="w-full bg-transparent border border-gray-200 text-black py-4 text-sm font-bold uppercase tracking-widest hover:border-black transition-colors"
                >
                  Keep the standard code
                </button>
              </div>

              <button
                onClick={() => setIsModalOpen(false)}
                className="text-xs text-gray-400 hover:text-black uppercase tracking-widest mt-4"
              >
                Cancel
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="container mx-auto px-6">
        <motion.button
          onClick={() => navigate(-1)}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4 }}
          className="pdp-back flex items-center text-xs font-bold uppercase tracking-widest hover:text-gray-500 transition-colors"
        >
          <ArrowLeft size={16} className="mr-2" /> Back
        </motion.button>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-20">
          {/* Image Gallery */}
          <motion.div
            className="space-y-4"
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedImageIndex}
                initial={{ opacity: 0, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.45, ease: 'easeInOut' }}
                className="pdp-photo aspect-[3/4] overflow-hidden flex items-center justify-center"
                onTouchStart={e => { swipeStart.current = e.touches[0].clientX; }}
                onTouchEnd={swipe}
              >
                <img
                  src={allImages[selectedImageIndex] || product.image}
                  alt={`${product.name}, ${product.imageLabels?.[selectedImageIndex] || 'product view'}`}
                  className="w-full h-full object-contain"
                />
              </motion.div>
            </AnimatePresence>
            {product.imageLabels && <p className="product-view-caption">{product.imageLabels[selectedImageIndex]}{product.generatedBackView && selectedImageIndex === 1 && ' — inferred from the supplied front; rear details are not verified.'}</p>}

            {/* Thumbnail Strip */}
            <div className="flex gap-3 overflow-x-auto pb-1">
              {allImages.map((img, idx) => (
                <button
                  key={img + idx}
                  aria-label={product.imageLabels?.[idx] || `${product.name} view ${idx + 1}`}
                  aria-pressed={selectedImageIndex === idx}
                  onClick={() => setSelectedImageIndex(idx)}
                  className={`w-20 h-24 border flex-shrink-0 transition-all duration-200 ${
                    selectedImageIndex === idx ? 'border-black' : 'border-gray-200 hover:border-gray-400'
                  }`}
                >
                  <img src={img} alt={product.name + ' view ' + idx} className="w-full h-full object-contain bg-white" />
                </button>
              ))}
            </div>

            {/* Sibling Variants */}
            {!product.collectionName && siblingVariants.length > 0 && (
              <div className="pt-2">
                <h4 className="text-xs font-bold uppercase tracking-widest mb-3 text-gray-700">
                  Other Colourways
                </h4>
                <div className="flex gap-3 overflow-x-auto pb-1">
                  {siblingVariants.map(v => (
                    <button
                      key={v.id}
                      onClick={() => navigate(`/product/${v.id}`)}
                      className="w-16 h-20 border border-gray-200 hover:border-black transition-colors flex-shrink-0"
                      title={v.name}
                    >
                      <img src={v.image} alt={v.name} className="w-full h-full object-contain bg-white" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>

          {/* Product Info — slide-up entrance */}
          <motion.div
            className="md:pt-10 space-y-8"
            key={product.id}
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
          >
            {/* Title */}
            <div>
              <div className="overflow-hidden mb-2">
                <motion.h1
                  className="attention-product attention-heading text-attention-outline text-black text-[2.35rem] sm:text-5xl lg:text-6xl max-w-[12ch]"
                  initial={{ y: '110%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1], delay: 0.05 }}
                >
                  {product.collectionName || product.name}
                </motion.h1>
              </div>
              <div className="overflow-hidden">
                <motion.p
                  className="text-xl text-gray-900"
                  initial={{ y: '110%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
                >
                  {isUnreleased ? 'Price on release' : `₦${Number(product.price).toLocaleString('en-NG')}`}
                </motion.p>
              </div>
            </div>

            {/* Description */}
            <ColorwayPicker product={product} />
            <motion.div
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1], delay: 0.22 }}
            >
              <p className="text-gray-600 leading-relaxed text-sm md:text-base">
                {product.description}
              </p>
            </motion.div>

            {/* Sizes */}
            {!product.priceOnRelease && <motion.div
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1], delay: 0.42 }}
            >
              <h3 id="choose-size" className="text-xs font-bold uppercase tracking-widest mb-4 text-gray-900">Size</h3>
              <div className="flex flex-wrap gap-3">
                {product.sizes.map(size => (
                  <button
                    key={size}
                    onClick={() => {
                      setSelectedSize(size);
                      setError('');
                    }}
                    className={`w-12 h-12 flex items-center justify-center border text-sm transition-all ${
                      selectedSize === size
                        ? 'border-black bg-black text-white'
                        : 'border-gray-200 hover:border-black'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
              {error && <p className="text-red-500 text-xs mt-2">{error}</p>}
            </motion.div>}

            {/* Quantity */}
            {!product.priceOnRelease && <motion.div
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1], delay: 0.5 }}
            >
              <h3 className="text-xs font-bold uppercase tracking-widest mb-4 text-gray-900">Quantity</h3>
              <div className="flex items-center border border-gray-200 w-32">
                <button
                  onClick={() => setQuantity(q => Math.max(1, q - 1))}
                  className="w-10 h-10 flex items-center justify-center hover:bg-gray-50"
                >
                  <Minus size={16} />
                </button>
                <div className="flex-1 text-center text-sm">{quantity}</div>
                <button
                  onClick={() => setQuantity(q => q + 1)}
                  className="w-10 h-10 flex items-center justify-center hover:bg-gray-50"
                >
                  <Plus size={16} />
                </button>
              </div>
            </motion.div>}

            {/* Alerts & CTA */}
            <motion.div
              className="space-y-4"
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1], delay: 0.58 }}
            >
              {product.comingSoon && (
                <div className="rounded-md bg-yellow-50 border border-yellow-200 p-3 text-xs text-yellow-800">
                  This item is a new arrival. Pre-order now to reserve yours.
                </div>
              )}
              {product.priceOnRelease && <p className="pdp-soon">This piece is not on sale yet. You can already try it on your character, and <Link to="/contact">ask us about the release</Link>.</p>}
              {isUnreleased && !product.priceOnRelease && (
                <div className="rounded-md bg-amber-50 border border-amber-300 p-4 text-sm text-amber-900 space-y-1">
                  <p className="font-bold uppercase tracking-wide text-xs">⚠️ Unreleased Item</p>
                  <p>This item is not yet in full production. You can still order it, but delivery may take <strong>1 week</strong> as it will be specially crafted for you. We appreciate your patience.</p>
                </div>
              )}
              <button
                ref={buyButton}
                onClick={handleAddToCart}
                disabled={cannotBuy}
                className="w-full bg-black text-white py-4 text-sm font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {buyLabel}
              </button>
              <Link to="/creatives" className="product-scan-strip">
                <strong>This piece can open your page.</strong>
                <span>Anyone who scans it sees your work and can hire you. How it works →</span>
              </Link>
            </motion.div>

            {/* Garment Measurements + Size Guide */}
            {product.collectionName ? <div className="border-t border-gray-100 pt-5 text-sm text-gray-600"><Link className="text-link" to="/size-guide">Size guide</Link><p className="mt-3">For help choosing your size, <Link className="underline" to="/contact">contact Twenty3</Link>.</p></div> : <GarmentMeasurements
              product={product}
              selectedSize={selectedSize}
              onSelectSize={(size) => { setSelectedSize(size); setError(''); }}
            />}

            <motion.div
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1], delay: 0.27 }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <Link
                to={`/ai-studio?style=${product.id}`}
                className="border border-black/10 px-4 py-4 flex items-center gap-3 hover:border-black transition-colors"
              >
                <Sparkles size={18} />
                <span>
                  <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-gray-400">23 Studio</span>
                  <span className="block attention-product text-base">{canWear(product.id) ? 'Try it on a character' : 'Open the studio'}</span>
                </span>
              </Link>
              <Link
                to={`/stylist?tryOn=${product.id}`}
                className="border border-black/10 px-4 py-4 flex items-center gap-3 hover:border-black transition-colors"
              >
                <Camera size={18} />
                <span>
                  <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-gray-400">Preview</span>
                  <span className="block attention-product text-base">Try with photo</span>
                </span>
              </Link>
            </motion.div>

            {/* The Story — animated slide-up with expand toggle */}
            {product.writeUp && (
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.32 }}
                className="pt-4 border-t border-gray-100"
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-gray-900">
                    — The Story
                  </h3>
                  <button
                    onClick={() => setStoryExpanded(!storyExpanded)}
                    className="text-[10px] font-bold uppercase tracking-widest text-gray-400 hover:text-black transition-colors"
                  >
                    {storyExpanded ? 'Collapse' : 'Read Full'}
                  </button>
                </div>

                {/* Story text with slide-up line reveal */}
                <div className="relative overflow-hidden">
                  <AnimatePresence initial={false}>
                    <motion.div
                      key={storyExpanded ? 'expanded' : 'collapsed'}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                    >
                      {/* Always show first sentence */}
                    </motion.div>
                  </AnimatePresence>

                  {/* First chunk always visible */}
                  <motion.p
                    className="text-gray-700 leading-relaxed text-sm italic font-serif"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.4 }}
                  >
                    {storyExpanded
                      ? `"${product.writeUp}"`
                      : `"${product.writeUp.split('. ').slice(0, 2).join('. ')}${product.writeUp.split('. ').length > 2 ? '...' : ''}"`
                    }
                  </motion.p>
                </div>

                {/* Animated gradient fade hint when collapsed */}
                {!storyExpanded && product.writeUp.split('. ').length > 2 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 }}
                    className="mt-3"
                  >
                    <button
                      onClick={() => setStoryExpanded(true)}
                      className="group flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-black border-b border-black pb-0.5 hover:gap-3 transition-all duration-300"
                    >
                      Continue Reading
                      <span className="group-hover:translate-x-1 transition-transform duration-300">→</span>
                    </button>
                  </motion.div>
                )}
              </motion.div>
            )}

            {/* Additional Info */}
            <motion.div
              className="pt-8 border-t border-gray-200 space-y-4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1], delay: 0.65 }}
            >
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Delivery</span>
                <span className="text-right">Across Nigeria, 1-3 business days<br />Free on orders of ₦50,000 and above</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Returns</span>
                <span>7-day returns, unworn with tags</span>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
      <div className={`buybar ${showBar ? 'is-shown' : ''}`} inert={!showBar}>
        <div><strong>{product.collectionName || product.name}</strong><span>{isUnreleased ? 'Price on release' : `₦${Number(product.price).toLocaleString('en-NG')}`}{selectedSize && ` · Size ${selectedSize}`}</span></div>
        <button onClick={buyFromBar} disabled={cannotBuy}>{needsSize && !cannotBuy ? 'Choose size' : buyLabel}</button>
      </div>
    </div>
  );
}
