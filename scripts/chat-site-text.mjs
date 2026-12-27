// Collects the words customers can read on every public Twenty3 page and writes
// them to server/chat-site-text.js, which the chat assistant (api/chat.js)
// reads. Runs before every build (npm "prebuild"), so the assistant always
// knows what the live site says. Run it by hand with: npm run chat:knowledge
import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from '@babel/parser';

const SOURCES = [
  ['Home page', '/', 'src/pages/Home.jsx'],
  ['Shop / the collection', '/shop', 'src/pages/Shop.jsx'],
  ['Product page (every product)', '/product/<id>', 'src/pages/ProductDetails.jsx'],
  ['Lookbook', '/lookbook', 'src/pages/Lookbook.jsx'],
  ['About / the house', '/about', 'src/pages/About.jsx'],
  ['For creatives', '/creatives', 'src/pages/Creatives.jsx'],
  ['Contact / client services', '/contact', 'src/pages/Contact.jsx'],
  ['Questions & answers', '/faq', 'src/pages/FAQ.jsx'],
  ['Size guide', '/size-guide', 'src/pages/SizeGuide.jsx'],
  ['Garment measurements (shown on product pages)', '/product/<id>', 'src/components/GarmentMeasurements.jsx'],
  ['Cart', '/cart', 'src/pages/Cart.jsx'],
  ['Shopping bag drawer', '(drawer)', 'src/components/CartDrawer.jsx'],
  ['Checkout and payment', '/checkout', 'src/pages/Checkout.jsx'],
  ['23 Studio (3D characters)', '/ai-studio', 'src/pages/AvatarStudio.jsx'],
  ['Stylist and photo try-on', '/stylist', 'src/pages/AIStudio.jsx'],
  ['Try a piece on your own photo', '/stylist?tab=tryon', 'src/components/PhotoFit.jsx'],
  ['Home: the rail', '/', 'src/components/HangingRail.jsx'],
  ['Home: the Wrap Jacket', '/', 'src/components/WrapJacket.jsx'],
  ['Home: characters', '/', 'src/components/PlayerTeaser.jsx'],
  ['Your creative profile (Identity Forge)', '/identity-forge', 'src/pages/IdentityForge.jsx'],
  ['Privacy', '/privacy', 'src/pages/Privacy.jsx'],
  ['Header and menu', '(every page)', 'src/components/Navbar.jsx'],
  ['Footer', '(every page)', 'src/components/Footer.jsx'],
  ['New drop popup', '(every page)', 'src/components/NewDropPopup.jsx'],
  ['Welcome offer popup (first visit)', '(every page)', 'src/components/FirstOrder.jsx'],
  ['Discount and free piece notes in the bag and checkout', '(bag, cart, checkout)', 'src/components/BillRows.jsx'],
];

const SKIP_KEYS = ['className', 'style', 'src', 'image', 'images', 'href', 'to', 'id', 'key', 'icon', 'video', 'poster', 'transition', 'kind', 'x', 'y', 'angle', 'size', 'width', 'height', 'variant', 'tone', 'mode', 'align', 'shape', 'type', 'variantGroup', 'category'];
const KEEP_ATTRIBUTES = new Set(['alt', 'aria-label', 'title', 'placeholder', 'label']);
const SKIP_CALLS = new Set(['console', 'fetch', 'require', 'import', 'addEventListener', 'removeEventListener', 'querySelector', 'querySelectorAll', 'getItem', 'setItem', 'removeItem', 'setProperty', 'matchMedia', 'track', 'createElement']);

const clean = text => text.replace(/\s+/g, ' ').trim();
const looksLikeClasses = text => {
  const tokens = text.split(' ');
  // Class lists: every token is lowercase code-like, and most carry a - or :
  return tokens.every(t => /^[!a-z0-9:[\]\-/.#%_()&>~+=,]+$/.test(t)) && tokens.filter(t => t.includes('-') || t.includes(':')).length * 2 >= tokens.length;
};
const isCss = text => /\b(calc|clamp|min|max|var|rgb|rgba|translate|scale)\(/.test(text) || /^[\d.\s%]+(px|vw|vh|svh|em|rem|ms|s|deg)?$/.test(text);
const isCode = text => /^[a-z][a-z0-9]*(_[a-z0-9]+)+$/.test(text) || /^[a-z]{2}-[A-Z]{2}$/.test(text) || /^[?&_]/.test(text) || /^[a-z-]+$/.test(text);
const isProse = text => /[A-Za-z]{2,}/.test(text) && !isCss(text) && !isCode(text) && !looksLikeClasses(text) && !/^(https?:)?\/[\w\-/.?=&#%]*$/.test(text) && !/^[\w-]+\.(jpe?g|png|webp|svg|mp4|mp3)$/i.test(text) && !/^#[0-9a-f]{3,8}$/i.test(text);
const calleeName = node => node?.type === 'Identifier' ? node.name : node?.type === 'MemberExpression' ? (node.property?.name || calleeName(node.object)) : '';

function extract(file) {
  const ast = parse(readFileSync(file, 'utf8'), { sourceType: 'module', plugins: ['jsx'] });
  const lines = [];
  const seen = new Set();
  const add = value => {
    const text = clean(value);
    if (text.length < 2 || seen.has(text) || !isProse(text)) return;
    seen.add(text);
    lines.push(text);
  };
  const walk = (node, skip = false) => {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'ImportDeclaration' || node.type === 'ExportAllDeclaration') return;
    if (node.type === 'JSXAttribute') {
      const name = node.name?.name;
      if (!KEEP_ATTRIBUTES.has(name)) return;
      if (node.value?.type === 'StringLiteral') add(node.value.value);
      else walk(node.value, skip);
      return;
    }
    if (node.type === 'CallExpression' && SKIP_CALLS.has(calleeName(node.callee))) return;
    if (node.type === 'ObjectProperty' && SKIP_KEYS.includes(node.key?.name || node.key?.value)) return;
    if (node.type === 'JSXText') { if (!skip) add(node.value); return; }
    if (node.type === 'StringLiteral') { if (!skip) add(node.value); return; }
    if (node.type === 'TemplateLiteral') { if (!skip) node.quasis.forEach(q => add(q.value.cooked || '')); node.expressions.forEach(e => walk(e, skip)); return; }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'loc' || key === 'start' || key === 'end' || key === 'leadingComments' || key === 'trailingComments' || key === 'innerComments' || key === 'extra') continue;
      if (key === 'key' && node.type === 'ObjectProperty') continue;
      if (Array.isArray(value)) value.forEach(child => walk(child, skip));
      else if (value && typeof value === 'object') walk(value, skip);
    }
  };
  walk(ast.program);
  return lines;
}

const sections = SOURCES.map(([title, path, file]) => `### ${title} (${path})\n${extract(file).map(line => `- ${line}`).join('\n')}`);
const text = sections.join('\n\n');
const notes = ['brand_info', 'clothing_care', 'sustainability'].map(name => readFileSync(`src/data/knowledge/${name}.txt`, 'utf8').replace(/\r/g, '').trim()).join('\n\n');
writeFileSync('server/chat-site-text.js', `// Generated by scripts/chat-site-text.mjs. Do not edit by hand: change the\n// pages, then run "npm run chat:knowledge" (it also runs before every build).\nexport const SITE_TEXT = ${JSON.stringify(text)};\nexport const HOUSE_NOTES = ${JSON.stringify(notes)};\n`);
console.log(`chat knowledge: ${SOURCES.length} pages, ${text.length.toLocaleString()} characters`);
