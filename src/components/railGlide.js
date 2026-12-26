// The movement of the rail: one position that runs along the clothes, eased so it
// never jumps, and a lean so the pieces swing a little as they travel.
const mod = (n, k) => ((n % k) + k) % k;

export class Glide {
  constructor({ onMove, onFront, onRest }) {
    Object.assign(this, { onMove, onFront, onRest, count: 1, front: 0, pos: 0, to: 0, push: 0, flow: 0, lean: 0, leaning: 0, held: false, calm: true, raf: 0 });
    this.frame = this.frame.bind(this);
  }
  reset(count) { cancelAnimationFrame(this.raf); clearTimeout(this.wheeling); Object.assign(this, { count, front: 0, pos: 0, to: 0, push: 0, flow: 0, lean: 0, leaning: 0, held: false, raf: 0, wheeling: 0 }); this.rest(true); this.onMove(); }
  // How far piece i is from the middle, the short way round.
  away(i) { return mod(i - this.pos + this.count / 2, this.count) - this.count / 2; }
  goTo(index) { const base = Math.round(this.to), d = mod(index - base, this.count); this.push = 0; this.held = false; this.to = base + (d > this.count / 2 ? d - this.count : d); this.wake(); }
  step(n) { this.push = 0; this.held = false; this.to = Math.round(this.to) + n; this.wake(); }
  // The cursor near an end keeps the clothes coming. Zero lets them settle on the closest piece.
  slide(push) { if (push === this.push || (this.held && push)) return; if (!push && !this.held) this.to = Math.round(this.pos + this.flow * 0.25); this.push = push; this.wake(); }
  grab() { this.push = 0; this.held = true; this.to = this.pos; this.start = this.pos; this.from = Math.round(this.pos); }
  pull(d) { this.to += d; this.wake(); }
  drop(speed = 0) {
    if (!this.held) return;
    const travel = this.to - this.start; let end = Math.round(this.to + Math.max(-12, Math.min(12, speed)) * 0.25);
    if (end === this.from && Math.abs(travel) > 0.1) end += Math.sign(travel);
    this.held = false; this.to = end; this.wake();
  }
  wheel(d) { if (!this.wheeling) this.grab(); this.pull(d); clearTimeout(this.wheeling); this.wheeling = setTimeout(() => { this.wheeling = 0; this.drop(); }, 130); }
  rest(calm) { if (calm !== this.calm) { this.calm = calm; this.onRest(calm); } }
  wake() { if (!this.raf && !this.gone) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); } }
  frame(now) {
    const dt = Math.min(0.04, Math.max(0.001, (now - this.last) / 1000)), was = this.pos; this.last = now;
    this.flow = this.push || this.flow > 0.01 || this.flow < -0.01 ? this.flow + (this.push - this.flow) * (1 - Math.exp(-dt * 4)) : 0;
    if (this.push) this.to += this.flow * dt;
    this.pos += (this.to - this.pos) * (1 - Math.exp(-dt * (this.held ? 24 : this.push ? 14 : 7)));
    const speed = (this.pos - was) / dt, aim = Math.max(-7, Math.min(7, speed * -3));
    this.leaning += ((aim - this.lean) * 60 - this.leaning * 7) * dt; this.lean += this.leaning * dt;
    const still = !this.held && !this.push && Math.abs(this.to - this.pos) < 0.004;
    const done = still && Math.abs(this.lean) < 0.03 && Math.abs(this.leaning) < 0.2;
    if (done) { this.pos = this.to = mod(Math.round(this.to), this.count); this.lean = 0; this.leaning = 0; }
    const front = mod(Math.round(this.pos), this.count); if (front !== this.front) { this.front = front; this.onFront(front); }
    this.onMove(); this.rest(still);
    this.raf = done || this.gone ? 0 : requestAnimationFrame(this.frame);
  }
  dispose() { this.gone = true; cancelAnimationFrame(this.raf); clearTimeout(this.wheeling); }
}
