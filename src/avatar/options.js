import { hairFor } from './hairstyles';
import { RAIL, SHOES } from './wardrobe';
import { POSES } from './poses';

export const SKINS = ['#2e1c17', '#3d251c', '#4f3023', '#633c2a', '#7a4b33', '#90593c', '#a86d4a', '#bd835d', '#d09c77', '#e2b594', '#efcbb0', '#f8dfcc'];
export const HAIR_COLORS = ['#16120f', '#2b1b15', '#4a2c1f', '#7a4527', '#b06a32', '#d9a95b', '#efe3c4', '#8f8d92', '#f4f3f1', '#8c1f2e', '#e4551f', '#d9669a', '#6c4bb5', '#2f5fc4', '#1d7a5a'];
export const EYE_COLORS = ['#4a2a17', '#7b4a22', '#a8732f', '#c58a1f', '#5a7a3c', '#2f8f7a', '#3f7fc0', '#6a7fa8', '#7d5bbf', '#b33a4a', '#8c8f96', '#e0661f'];
export const LIP_COLORS = ['', '#a3473f', '#c2555a', '#8a2b34', '#5c1122', '#d97a72', '#e08aa0', '#6d3a2c', '#33191c'];
export const SHADOW_COLORS = ['#c0813f', '#8c3f4c', '#e4551f', '#6c4bb5', '#2f5fc4', '#1d5a42', '#2a2224', '#e6a7b4'];
export { hairFor, fitHair } from './hairstyles';
export const FACES = [['oval', 'Oval'], ['round', 'Round'], ['heart', 'Heart'], ['square', 'Square'], ['long', 'Long'], ['sharp', 'Sharp']];
export const EYES = [['almond', 'Almond'], ['round', 'Round'], ['cat', 'Cat'], ['sleepy', 'Sleepy'], ['sharp', 'Sharp'], ['soft', 'Soft']];
export const BROWS = [['straight', 'Straight'], ['soft', 'Soft'], ['arched', 'Arched'], ['thick', 'Thick'], ['slit', 'Slit']];
export const EXPRESSIONS = [['calm', 'Calm'], ['smile', 'Smile'], ['grin', 'Grin'], ['joy', 'Joy'], ['smirk', 'Smirk'], ['wink', 'Wink'], ['fierce', 'Fierce'], ['surprised', 'Surprised'], ['sad', 'Sad']];
export const FACIAL_HAIR = [['none', 'None'], ['stubble', 'Stubble'], ['moustache', 'Moustache'], ['goatee', 'Goatee'], ['full', 'Full beard']];
export const MARKS = [['none', 'None'], ['mole', 'Beauty mark'], ['freckles', 'Freckles'], ['scar', 'Scar'], ['paint', 'Dot paint'], ['signature', '23 mark']];
export const MAKEUP = [['none', 'None'], ['shadow', 'Shadow'], ['liner', 'Wing liner']];
export const BODY = [['height', 'Height', 'Short', 'Tall'], ['build', 'Build', 'Slim', 'Full'], ['muscle', 'Muscle', 'Soft', 'Strong'], ['shoulders', 'Shoulders', 'Narrow', 'Broad'], ['chest', 'Chest', 'Flat', 'Full'], ['waist', 'Waist', 'Small', 'Wide'], ['hips', 'Hips', 'Slim', 'Curved'], ['legs', 'Legs', 'Short', 'Long']];
export const POSE_LIST = Object.entries(POSES).map(([id, p]) => [id, p.name]);
// The plain backgrounds. White is the one everybody starts with; any other colour
// can be picked, and the type and floor follow it.
export const WHITE = '#ffffff', BACKGROUNDS = [WHITE, '#f1efea', '#d8d8d6', '#f4cfd8', '#b9d6ec', '#e6d3a8', '#e4551f', '#174632', '#5c1122', '#171717'];
const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), toward = (hex, to, k) => `#${channels(hex).map(v => Math.round(v + (to - v) * k).toString(16).padStart(2, '0')).join('')}`;
function plainScene(hex) {
  const [r, g, b] = channels(hex), light = (r * 0.299 + g * 0.587 + b * 0.114) / 255, dark = light < 0.52, white = light > 0.985, stops = white ? [WHITE, WHITE, WHITE] : [toward(hex, 255, dark ? 0.07 : 0.16), hex, toward(hex, 0, dark ? 0.16 : 0.07)];
  return { id: hex, stops, ink: dark ? '#ffffff' : '#171717', film: { plain: true, stops, floor: white ? '#ffffff' : hex, lamp: '#ffffff', power: 0, beam: '#ffffff', haze: 0, bloom: dark ? 0.16 : 0, corner: 0, shine: dark ? 0.26 : 0.13, fill: dark ? 0.86 : 0.98, rim: dark ? 0.6 : 0.2, low: [0, 0, 0], high: [0, 0, 0] } };
}

export const SCENES = [
  { id: 'premiere', name: 'Premiere', stops: ['#4b4540', '#262321', '#0d0c0c'], ink: '#ffffff', film: { floor: '#131211', lamp: '#ffb27a', power: 2.3, beam: '#ffd9b0', beam2: '#bcd0ff', haze: 0.34, bloom: 0.42, corner: 0.42, shine: 0.62, fill: 0.62, rim: 1.0 } },
  { id: 'orange', name: 'Orange', stops: ['#f4743c', '#e4551f', '#b93d10'], ink: '#ffffff', film: { stops: ['#ef6a31', '#cf4a18', '#7c2607'], floor: '#8f2f0b', lamp: '#ffd2ae', power: 1.9, beam: '#ffd0a4', haze: 0.30, bloom: 0.38, corner: 0.30, shine: 0.5, fill: 0.78, rim: 0.8, low: [0.010, 0, 0.004] } },
  { id: 'forest', name: 'Forest', stops: ['#2c5f48', '#174632', '#0b2a1d'], ink: '#ffffff', film: { stops: ['#2f6a50', '#143f2d', '#051710'], floor: '#0a241a', lamp: '#c9ffdf', power: 1.9, beam: '#e6ffd9', beam2: '#a9f0dc', haze: 0.32, bloom: 0.40, corner: 0.40, shine: 0.58, fill: 0.68, rim: 0.9 } },
  { id: 'wine', name: 'Wine', stops: ['#8a2a40', '#5c1122', '#350812'], ink: '#ffffff', film: { stops: ['#8e2c43', '#4f0e1c', '#1b0309'], floor: '#2a060e', lamp: '#ffc0b0', power: 1.9, beam: '#ffd0c0', beam2: '#ffb0d0', haze: 0.32, bloom: 0.42, corner: 0.40, shine: 0.58, fill: 0.68, rim: 0.9, low: [0.006, 0, 0.006] } },
  { id: 'night', name: 'Night', stops: ['#33343c', '#1c1c21', '#0c0c0f'], ink: '#ffffff', film: { stops: ['#2f3a56', '#141824', '#05060a'], floor: '#0a0c13', lamp: '#8fb4ff', power: 2.4, beam: '#bcd2ff', beam2: '#e0b8ff', haze: 0.36, bloom: 0.46, corner: 0.44, shine: 0.66, fill: 0.6, rim: 1.1 } },
  { id: 'sky', name: 'Sky', stops: ['#dcecf8', '#b4d3ec', '#8fb8db'], ink: '#171717', film: { stops: ['#dcecf8', '#a9cbe8', '#6d9cc8'], floor: '#96bbdb', lamp: '#ffffff', power: 1.6, beam: '#fff6e2', haze: 0.42, bloom: 0.36, corner: 0.16, shine: 0.5, fill: 0.92, rim: 0.5 } },
];

// A saved background is a colour or the name of a film set.
export const sceneOf = id => SCENES.find(s => s.id === id) || plainScene(/^#[0-9a-f]{6}$/i.test(id || '') ? id.toLowerCase() : WHITE);

const mid = { height: 0.5, build: 0.4, muscle: 0.4, shoulders: 0.5, chest: 0, waist: 0.5, hips: 0.4, legs: 0.5 };
export const GENDERS = {
  woman: { name: 'Woman', body: { ...mid, height: 0.42, build: 0.36, muscle: 0.28, shoulders: 0.26, chest: 0.62, waist: 0.26, hips: 0.66, legs: 0.62 }, face: { lashes: true, jaw: 0.34, lips: 0.55, brows: 'soft', browWeight: 0.35, facialHair: 'none' } },
  man: { name: 'Man', body: { ...mid, height: 0.62, build: 0.42, muscle: 0.6, shoulders: 0.72, chest: 0.06, waist: 0.5, hips: 0.34, legs: 0.54 }, face: { lashes: false, jaw: 0.62, lips: 0.22, brows: 'thick', browWeight: 0.55 } },
  neutral: { name: 'Neutral', body: { ...mid, chest: 0.2, legs: 0.58 }, face: { lashes: false, jaw: 0.48, lips: 0.36, brows: 'straight', browWeight: 0.45, facialHair: 'none' } },
};

// What changes with the switch between woman, man and neutral besides the body.
const STYLE = { woman: { hair: 'boxbraids', makeup: 'liner', earrings: 'hoops', eyes: 'cat' }, man: { hair: 'cornrows', makeup: 'none', earrings: 'studs', eyes: 'sharp' }, neutral: { hair: 'twists', makeup: 'none', earrings: 'studs', eyes: 'almond' } };
export const lookFor = id => ({ gender: id, body: GENDERS[id].body, ...GENDERS[id].face, ...STYLE[id] });
export const LOOK_KEYS = Object.keys({ gender: 1, body: 1, facialHair: 1, ...GENDERS.woman.face, ...STYLE.woman });

const common = {
  face: 'oval', eyes: 'almond', eyeSize: 0.55, eyeGap: 0.5, eyeHeight: 0.5, nose: 0.42, mouthSize: 0.45, lipColor: '', blush: 0.3, mark: 'none', facialHair: 'none', makeup: 'none', makeupColor: '#c0813f', expression: 'smile', headSize: 0.7,
  hairLength: 0.5, hairVolume: 0.5, hairTips: 'none', browColor: '#1a1310', metal: 'gold', base: '#2b2a2c',
  headwear: 'none', eyewear: 'none', neckwear: 'none', earrings: 'none', wrist: 'none',
  jacket: null, top: null, bottom: null, set: null, shoes: 'sneaker', jacketOpen: true, jacketOff: false, pose: 'relaxed', scene: '#ffffff',
};
export const PLAYERS = {
  ada: { ...common, gender: 'woman', name: 'Ada', ...GENDERS.woman.face, body: GENDERS.woman.body, skin: '#7a4b33', hair: 'boxbraids', hairColor: '#1b1411', hairTips: '#e4551f', eyes: 'cat', eyeColor: '#a8732f', makeup: 'liner', earrings: 'hoops', jacket: 'jacket-wrap-orange', top: 'halo-tee-white', bottom: 'script-wide-black', pose: 'hip' },
  tobi: { ...common, gender: 'man', name: 'Tobi', ...GENDERS.man.face, body: GENDERS.man.body, skin: '#4f3023', hair: 'cornrows', hairColor: '#16120f', eyes: 'sharp', eyeColor: '#7b4a22', face: 'oval', expression: 'smirk', facialHair: 'none', earrings: 'studs', neckwear: 'chain', jacket: 'jacket-wrap-green', top: 'halo-tee-white', bottom: 'script-barrel-bone', pose: 'pockets' },
};

const any = list => list[Math.floor(Math.random() * list.length)];
export function randomOutfit() {
  if (Math.random() < 0.2) return { set: any(RAIL.sets).id, jacket: null, jacketOff: false, top: Math.random() < 0.5 ? null : 'halo-tee-white', shoes: any(SHOES.slice(0, 3)).id };
  return { set: null, jacketOff: false, jacket: Math.random() < 0.45 ? any(RAIL.jackets).id : null, top: any(RAIL.tops).id, bottom: any(RAIL.bottoms).id, shoes: any(SHOES.slice(0, 5)).id, jacketOpen: true };
}
export function randomCharacter() {
  const gender = any(Object.keys(GENDERS)), G = GENDERS[gender], hairColor = any(HAIR_COLORS.slice(0, Math.random() < 0.7 ? 4 : HAIR_COLORS.length));
  const body = Object.fromEntries(Object.entries(G.body).map(([k, v]) => [k, Math.min(1, Math.max(0, v + (Math.random() - 0.5) * 0.3))]));
  return {
    ...common, gender, name: any(['Kemi', 'Zuri', 'Femi', 'Amara', 'Dayo', 'Nia', 'Kola', 'Ife', 'Sade', 'Tunde']), ...G.face, body, skin: any(SKINS), hairColor, hair: any(hairFor(gender))[0], hairTips: Math.random() < 0.2 ? any(HAIR_COLORS.slice(9)) : 'none', hairLength: Math.random(), hairVolume: 0.3 + Math.random() * 0.5,
    face: any(FACES)[0], eyes: any(EYES)[0], eyeColor: any(EYE_COLORS), eyeSize: 0.35 + Math.random() * 0.45, expression: any(EXPRESSIONS.slice(0, 7))[0], mark: any(MARKS)[0], facialHair: gender === 'man' ? any(FACIAL_HAIR)[0] : 'none', earrings: any(['none', 'studs', 'hoops']), neckwear: any(['none', 'none', 'chain', 'pendant']), eyewear: any(['none', 'none', 'none', 'shades', 'round']),
    ...randomOutfit(), pose: any(POSE_LIST)[0],
  };
}
