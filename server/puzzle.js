// The puzzle in every piece's story. Each piece has its own three secret words,
// worked out from a seed that only the database holds, because this code is
// public. The letters shown to customers really do lead back to the answer:
// write the words together, turn them back to front, add the letters of the
// piece's name over and over, then move every letter on by 23.
import { createHmac } from 'node:crypto';

const WORDS = `amber anchor antique arrow atlas autumn avenue bamboo banner beacon blanket blossom border bottle branch brass bridge bronze button cabin camera candle canvas captain carbon carpet castle cavern cedar chapel chorus cinder cinema circle citrus clover cobalt collar comet compass copper coral corner cotton courage crystal curtain dagger dancer denim desert diamond dinner doctor dragon drummer eagle echo eleven ember emerald engine evening fabric falcon feather festival fiddle flame forest fortune fountain galaxy garden garment gentle ginger glacier golden granite guitar hammer harbor harvest hazel helmet hidden honest honey horizon hunter indigo island ivory jacket jasmine jewel journey jungle kingdom kitchen ladder lagoon lantern leather legend lemon letter lighthouse linen magnet mango marble market meadow melody mercury midnight mirror monday monsoon morning mosaic mountain museum needle nephew nickel noble nomad nutmeg ocean olive onyx orange orchard orchid origin palace panther paper parade parcel pattern pearl pebble pencil pepper phoenix pilot planet pocket poet prince promise purple quarry quartz quiet rabbit raffia rainbow raven ribbon river rocket rubber saffron sailor salute satin scarlet season secret shadow signal silver singer sister sleeve smoke spider spirit stadium statue stitch stone street summer sunday sunset table tailor temple thimble thread thunder tiger timber tobacco tomorrow topaz tower traffic train trumpet tunnel twelve twilight umbrella uniform valley vanilla velvet victor village violet violin voyage walnut warrior water weather whisper willow window winter wisdom wonder yellow yonder zebra zenith zipper`.split(' ');
const A = 65, STEP = 23;
export const letters = value => String(value ?? '').normalize('NFD').toUpperCase().replace(/[^A-Z]/g, '');
const shift = (text, by) => [...text].map((c, i) => String.fromCharCode(A + ((c.charCodeAt(0) - A + by(i)) % 26 + 26) % 26)).join('');
const nameKey = name => { const key = letters(name) || 'TWENTYTHREE'; return i => key.charCodeAt(i % key.length) - A; };

export function secretWords(seed, round, id) {
  const bytes = createHmac('sha256', seed).update(`${round}:${id}`).digest(), words = [];
  for (let at = 0; words.length < 3; at += 4) { const word = WORDS[bytes.readUInt32BE(at) % WORDS.length]; if (!words.includes(word)) words.push(word); }
  return words;
}
export function encode(words, name) {
  const key = nameKey(name);
  return shift([...letters(words.join(''))].reverse().join(''), i => key(i) + STEP);
}
// The way back, used by the tests to prove that every puzzle can be solved.
export function solve(code, name) {
  const key = nameKey(name);
  return [...shift(code, i => -key(i) - STEP)].reverse().join('');
}
export const isRight = (answer, words) => letters(answer) === letters(words.join(''));
