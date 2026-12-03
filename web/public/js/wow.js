// Kettle landing, Dec 3 "wow" layer: Lenis smooth scroll, a hero valley in real depth (scroll dolly + pointer
// parallax, product label cards floating between the ridges), the pinned "path of a sound" chapter, and the dock.
// landing.js still owns the live demos; this file only moves things. Transform/opacity/filter only, one rAF loop.
import Lenis from "/vendor/lenis/lenis.mjs";

const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- smooth scroll (every award winner we measured runs Lenis); off for reduced motion
if (!RM) new Lenis({ autoRaf: true, lerp: 0.1, anchors: { offset: -72 } });

// ---------- hero valley
const scene = $("#scene");
const parts = [...scene.querySelectorAll("[data-d]")].map((n, i) => ({
  n, d: +n.dataset.d, card: n.classList.contains("wx-card"),
  x: parseFloat(n.style.getPropertyValue("--x")) || 50, r: parseFloat(n.style.getPropertyValue("--r")) || 0,
}));
const small = () => innerWidth < 760;
parts.filter((p) => p.card).forEach((p, i) => {
  p.n.style.setProperty("--i", i);
  if (parseFloat(p.n.style.getPropertyValue("--y")) < 50) p.n.classList.add("hi");   // phones keep only the lower cards
});
let mx = 0, my = 0, tx = 0, ty = 0;
if (FINE && !RM) addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });

function hero(y, vh) {
  if (y > vh * 1.8) return;
  mx += (tx - mx) * 0.06; my += (ty - my) * 0.06;
  const p = clamp(y / vh, 0, 1.4), s0 = small() ? 0.82 : 1;
  for (const o of parts) {
    const d = o.d;
    if (!o.card) {
      // dolly into the valley: near ridges grow and sink faster than far ones; the sky barely moves
      const s = 1 + p * (0.02 + 0.42 * d * d);
      const dy = y * (0.55 - 0.5 * d);
      o.n.style.transform = `translate3d(${(-mx * 46 * d).toFixed(1)}px, ${(dy - my * 18 * d).toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
    } else {
      // label cards drift outward and up past the camera, nearer ones faster
      const out = (o.x - 50) / 50;
      const dx = out * p * vh * (0.25 + 0.6 * d) - mx * 70 * d;
      const dy = y * (0.5 - 0.9 * d) - p * vh * 0.2 * d - my * 30 * d;
      const s = s0 * (0.84 + 0.24 * d) * (1 + p * 0.5 * d);   // farther cards read smaller
      o.n.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotate(${(o.r * (1 + p)).toFixed(2)}deg) scale(${s.toFixed(4)})`;
      o.n.style.opacity = (1 - clamp((p - 0.35) / 0.5)).toFixed(3);
    }
  }
}

// ---------- privacy chapter: one sound through the room
const J = $("#journey");
const texts = [...J.querySelectorAll(".wx-jtext p")], rail = [...J.querySelectorAll(".wx-rail li")];
const wave = $("#wx-wave"), dev = $(".wx-dev"), tag = $("#wx-tag"), fam = $(".wx-fam"), famNew = $("#wx-fam-new");
const mem = $("#wx-mem"), ring = $("#wx-ring"), trail = $("#wx-trail-p"), devK = $("#wx-dev-k"), devH = $("#wx-dev-h"), famS = $("#wx-fam-s");
const BARS = 44, seed = Array.from({ length: BARS }, (_, i) => 0.35 + 0.65 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.43)));
const bars = seed.map(() => { const b = document.createElement("i"); wave.append(b); return b; });
let geo = null;
function measure() {     // the label's flight: an arc from the device's centre to the family card's day bar
  const S = $(".wx-jstage").getBoundingClientRect(), D = dev.getBoundingClientRect(), F = fam.querySelector(".bar").getBoundingClientRect();
  const ax = (small() ? D.left + D.width / 2 : D.right - 6) - S.left, ay = (small() ? D.bottom - 6 : D.top + D.height * 0.45) - S.top, bx = F.left + F.width * 0.38 - S.left, by = F.top + F.height / 2 - S.top;
  const cx = (ax + bx) / 2, cy = Math.min(ay, by) - (small() ? 0 : S.height * 0.42);
  geo = { ax, ay, bx, by, cx: small() ? ax + (bx - ax) * 0.2 + 60 : cx, cy: small() ? (ay + by) / 2 : cy, w: S.width };
  trail.setAttribute("d", `M${ax},${ay} Q${geo.cx},${geo.cy} ${bx},${by}`);
  geo.len = trail.getTotalLength();
}
const bez = (t, a, c, b) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b;
new ResizeObserver(() => { geo = null; }).observe(document.body);
let lastStep = -1, lastSec = null;
function journey(t) {
  const span = J.offsetHeight - innerHeight;
  const p = RM ? 1 : clamp(-J.getBoundingClientRect().top / span);
  if (!geo) measure();
  const step = p < 0.36 ? 0 : p < 0.68 ? 1 : 2;
  if (step !== lastStep) {
    lastStep = step;
    texts.forEach((x, i) => { x.classList.toggle("on", i === step); x.classList.toggle("past", i < step); });
    rail.forEach((x, i) => x.classList.toggle("on", i === step));
  }
  const p1 = clamp(p / 0.32), p2 = clamp((p - 0.36) / 0.3), p3 = clamp((p - 0.68) / 0.28);
  // the sound: grows louder as it plays, travels into the device, then dissolves there
  const amp = (0.25 + 0.75 * ease(p1)) * (1 - p2);
  bars.forEach((b, i) => { const k = seed[i] * (0.55 + 0.45 * Math.sin(t * 0.0042 + i * 0.62)); b.style.transform = `scaleY(${(0.12 + 3.6 * k * amp).toFixed(3)})`; });
  const vertical = small();
  const travel = vertical ? 0 : geo.w * (0.06 * ease(p1) + 0.16 * p2);
  const down = vertical ? 60 * p2 : 0;
  wave.style.transform = `translate3d(${travel.toFixed(1)}px, ${down.toFixed(1)}px, 0) scaleX(${(1 - 0.75 * ease(p2)).toFixed(3)})`;
  wave.style.opacity = (1 - ease(p2)).toFixed(3);
  wave.style.filter = `blur(${(10 * p2).toFixed(1)}px)`;
  // ten seconds in memory, counted down while it is named, then overwritten
  const sec = Math.ceil(10 * (1 - p2));
  if (sec !== lastSec) { lastSec = sec; mem.textContent = String(sec); }
  ring.style.strokeDashoffset = (ease(p2)).toFixed(4);                  // the ring drains as the ten seconds run out
  ring.style.opacity = p2 > 0.995 ? "0" : "1";
  devK.textContent = step === 0 ? "Listening" : step === 1 ? "Naming it here" : "Sent a label";
  devH.textContent = step === 0 ? "Hearing a sound" : step === 1 ? (p2 < 0.55 ? "Sounds like cooking" : "The sound is gone") : "Only “Cooking” left";
  // the label: born in the device at the end of step two, then carried to the family's day bar
  const born = clamp((p2 - 0.7) / 0.3), go = inOut(p3), land = clamp((p3 - 0.82) / 0.18);
  tag.style.opacity = (born * (1 - land)).toFixed(3);
  const tx2 = bez(go, geo.ax, geo.cx, geo.bx) - geo.ax, ty2 = bez(go, geo.ay, geo.cy, geo.by) - geo.ay;
  tag.style.transform = `translate3d(${tx2.toFixed(1)}px, ${ty2.toFixed(1)}px, 0) scale(${(0.86 + 0.14 * ease(born) - 0.2 * land).toFixed(3)})`;
  trail.style.strokeDasharray = `${(geo.len * go).toFixed(1)} ${geo.len.toFixed(1)}`;   // the path it took stays drawn
  trail.style.opacity = (0.55 * clamp(p3 * 4)).toFixed(3);
  famNew.style.transform = `scaleX(${ease(land).toFixed(3)})`;
  const sent = land > 0.6;
  if (famS.dataset.s !== String(sent)) { famS.dataset.s = String(sent); famS.textContent = sent ? "Cooking around 8:05 AM." : "Listening since 6:00 AM."; }
}
let jVisible = false;
new IntersectionObserver((es) => es.forEach((x) => (jVisible = x.isIntersecting)), { rootMargin: "100px 0px" }).observe(J);

// ---------- the dock: appears after the hero, steps aside for the closing call to action
const dock = $("#dock"), fin = $(".lx-final");
let finVisible = false;
new IntersectionObserver((es) => es.forEach((x) => (finVisible = x.isIntersecting)), { threshold: 0.1 }).observe(fin);

// ---------- one loop
let lastY = scrollY, dir = 0;
function loop(t) {
  const y = scrollY, vh = innerHeight;
  if (!RM) hero(y, vh);
  if (jVisible) journey(t);
  if (Math.abs(y - lastY) > 6) { dir = y > lastY ? 1 : -1; lastY = y; }   // the dock steps aside while reading down, returns on the way up
  dock.classList.toggle("on", y > vh * 0.9 && !finVisible);
  dock.classList.toggle("away", dir === 1 && y > vh * 1.4);
  requestAnimationFrame(loop);
}
if (RM) journey(0);
requestAnimationFrame(loop);
