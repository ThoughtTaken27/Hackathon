// Kettle landing (Dec 3 redesign). Same data and the same real app pieces as before (core.js, ui.js, sample.js);
// new layout. Motion budget: one hero entrance, the path of a sound (once), the day bar (once), the reading scrub.
import { DISPLAY, COLOUR, KIND_NAMES, clock, rawLabel, describe } from "./core.js";
import { $, el, setText, dayBar, legend, readout, rulesList, homes, reduceMotion, emoji } from "./ui.js";
import { play } from "./sample.js";
import { words, scrub, ticker, onScrollFrame } from "./fx.js";

const RM = reduceMotion();
const NAMES = { parent: "someone at home", caregiver: "You" };   // the landing names nobody and assumes no relationship
const once = (node, fn, opts = { rootMargin: "0px 0px -12% 0px" }) => {
  if (!node) return;
  const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { fn(x.target); io.disconnect(); } }), opts);
  io.observe(node);
};
const whileVisible = (node, on, off, threshold = 0.2) => {
  let live = false;
  new IntersectionObserver((es) => es.forEach((x) => {
    if (x.isIntersecting && !live) { live = true; on(); } else if (!x.isIntersecting && live) { live = false; off(); }
  }), { threshold }).observe(node);
};

// ---------- nav: frosts once you scroll; a returning family member gets a way back to their own screen
const nav = $("#nav");
let solid = null;
const onScroll = () => { const v = scrollY > 12; if (v !== solid) { solid = v; nav.classList.toggle("solid", v); } };
addEventListener("scroll", onScroll, { passive: true }); onScroll();
const mine = Object.values(homes()).sort((a, b) => b.saved - a.saved)[0];
if (mine) { const a = $("#nav-home"); a.href = mine.familyKey ? "/family" : "/kitchen"; a.textContent = mine.familyKey ? "Open your timeline" : "Room screen"; }

// ---------- hero headline: words arrive one after another (the page's one orchestrated moment)
const h1 = $("#hero-h");
if (!RM) { words(h1, "kx-w"); h1.classList.add("kx-words"); }

// ---------- a family screen at phone size, built from the real family view's parts
function familyScreen(root, id) {
  root.append(el("div", { class: "f-mini fam" },
    el("div", { class: "notch" }), el("div", { class: "sbar" }, el("span", { class: "num", id: `${id}-clock`, text: "9:41" }), el("span", { text: "●●●" })),
    el("header", { class: "fam-head" },
      el("p", { class: "fam-date num", id: `${id}-date`, text: "Today" }),
      el("h1", { class: "fam-title" }, "The kitchen ", el("span", { class: "dim", text: "today" })),
      el("p", { class: "hb", "data-state": "listening" }, el("span", { class: "dot" }), el("span", { class: "text", text: "Listening · last heard just now" }))),
    el("p", { class: "fam-summary summary", id: `${id}-sum` }),
    el("section", { class: "day-card" }, el("div", { id: `${id}-ro` }), el("div", { id: `${id}-bar` })),
    el("div", { class: "rules", id: `${id}-rules` })));
  const ro = readout($(`#${id}-ro`));
  const bar = dayBar($(`#${id}-bar`), { onSelect: (b) => ro(b) });
  const lg = legend($(`#${id}-bar`));
  ro.bind(bar);
  return (t) => {
    setText($(`#${id}-sum`), t.summary || "Nothing heard yet today.");
    $(`#${id}-clock`).textContent = t.now_text.replace(/ (AM|PM)$/, "");
    setText($(`#${id}-date`), `${t.date_text} · ${t.now_text}`);
    bar.render(t); lg(t); rulesList($(`#${id}-rules`), t.rules);
    if (!bar.selected()) ro(null, t.blocks.length > 0);
  };
}

// ---------- hero: the family's phone, plus what the device in the room heard
const heroPhone = familyScreen($("#hero-canvas"), "hf");
const heardList = $("#kx-heard");
let heard = [];
// a fixed four-slot ledger: empty slots stay as faint lines, so the card never changes height
const fillSlots = () => { heardList.querySelectorAll(".ph").forEach((n) => n.remove()); for (let i = heardList.children.length; i < 4; i++) heardList.append(el("li", { class: "ph", "aria-hidden": "true" })); };
fillSlots();
function heardRow(x, t) {
  let lab = rawLabel(x, 0.66);
  if (lab === "not_sure") lab = describe(x);
  const ns = lab === "not_sure";
  const name = ns ? "Not sure" : lab === "talk_or_tv" ? "Talking / TV" : DISPLAY[lab];
  const sound = (x.kinds || []).map((k) => KIND_NAMES[k]).filter(Boolean)[0] || "";
  return el("li", { class: (ns ? "ns " : "") + (RM ? "" : "enter"), "data-k": String(x.end) },
    el("span", { class: "t num", text: clock(x.end, t.tz_offset) }),
    el("span", { class: "sw", style: `--c:var(${COLOUR[lab] || COLOUR[x.label] || "--act-moving"})` }, emoji(ns ? "not_sure" : lab) || ""),
    el("span", { class: "lab" }, name, el("small", { text: sound })),
    el("span", { class: "conf num" }, el("i", {}, el("b", { style: `--p:${x.conf}` })), x.conf.toFixed(2)));
}
function heroFrame(t) {
  heroPhone(t);
  const e = t.last_event;
  if (t.sample.i === 1) { heard = []; heardList.textContent = ""; fillSlots(); }
  if (!e) return;
  heard.unshift(e); heard = heard.slice(0, 4);
  // FLIP: rows keep their element, so the list slides down by one row instead of being redrawn
  const before = new Map([...heardList.children].map((n) => [n.dataset.k, n.getBoundingClientRect().top]));
  const keep = new Set(heard.map((x) => String(x.end)));
  for (const n of [...heardList.children]) if (!keep.has(n.dataset.k)) n.remove(); else n.classList.remove("enter");
  heard.forEach((x, i) => {
    const li = heardList.querySelector(`[data-k="${x.end}"]`) || heardRow(x, t);
    if (heardList.children[i] !== li) heardList.insertBefore(li, heardList.children[i] || null);
  });
  if (!RM) for (const n of heardList.children) {
    const b = before.get(n.dataset.k);
    const d = b == null ? 0 : b - n.getBoundingClientRect().top;
    if (d) n.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.22,1,.36,1)" });
  }
  fillSlots();
}
let heroPlayer = null;
whileVisible($(".kx-hero-visual"),
  async () => { heard = []; heroPlayer = await play("usual", heroFrame, { seconds: RM ? 0.5 : 46, loop: true, names: NAMES }); },
  () => { heroPlayer && heroPlayer.stop(); heroPlayer = null; });

// ---------- why: the paragraph lights up as you read it
const whyBlock = $("#why"), why = scrub(whyBlock);
const absTop = (n) => { let t = 0; for (; n; n = n.offsetParent) t += n.offsetTop; return t; };
let whyTop = absTop(whyBlock);
new ResizeObserver(() => { whyTop = absTop(whyBlock); }).observe(document.body);
const prog = (top, start, end) => { const vh = innerHeight; return Math.min(1, Math.max(0, (start * vh - (top - scrollY)) / ((start - end) * vh))); };
onScrollFrame(() => why(prog(whyTop, 0.85, 0.3)));

// ---------- privacy: the swash draws and a sound takes its path, once
once($("#privacy"), (s) => s.classList.add("seen"), { rootMargin: "0px 0px -25% 0px" });
const path = $("#path");
once(path, () => { if (!RM) path.classList.add("play"); }, { threshold: 0.6 });
path.addEventListener("click", () => { if (RM) return; path.classList.remove("play"); void path.offsetWidth; path.classList.add("play"); });

// ---------- how it works: four steps, auto-advancing while on screen
const flowUI = $("#flow-ui"), steps = [...document.querySelectorAll(".kx-step")], stepBox = $(".kx-steps");
const STEP_MS = 6500;
let cur = 0, timer = null, flowBar = null, flowFrames = null, flowVisible = false;
const meter = () => el("span", { class: "su-meter", "aria-hidden": "true" }, el("i"), el("i"), el("i"), el("i"), el("i"));
const views = [
  () => [el("p", { class: "su-k", text: "Your phone, step 3 of 3" }), el("p", { class: "su-h", text: "Now connect the room device" }),
    el("p", { class: "su-p", text: "On the room device, open Kettle and type:" }), el("p", { class: "su-code num", text: "K7P 4QX" }),
    el("p", { class: "su-p", text: "The code works for 48 hours." })],
  () => [el("p", { class: "su-k", text: "The room device" }), el("p", { class: "su-h", text: "This device listens for the sounds of the room." }),
    el("p", { class: "su-p", text: "It only notes the kind of sound, like dishes or TV. It keeps no recordings and no words. You can pause it or turn it off any time." }),
    el("div", {}, el("span", { class: "su-btn", text: "Yes, my family can see this" }), el("span", { class: "su-btn ghost", text: "Not now" }))],
  () => [el("p", { class: "su-k" }, el("i"), "The room device, listening"), el("p", { class: "su-h", text: "Listening for the sounds of the room" }),
    el("span", { class: "su-chip" }, "Sounds like cooking", meter()),
    el("div", { class: "su-list" }, el("p", {}, el("span", { text: "Sound, 10 seconds" }), el("b", { text: "dropped" })), el("p", {}, el("span", { text: "Label sent to the family" }), el("b", { text: "Cooking, 8:05 AM" })))],
  () => { const box = el("div"); const out = [el("p", { class: "su-k", text: "Your phone" }), el("p", { class: "su-h", text: "The kitchen today" }),
    el("p", { class: "su-p", id: "su-sum", text: "So far today: cooking around 8:05 AM, eating around 8:30 AM and talking / TV from about 9:30 AM." }), box, el("div", { class: "lp-rules", id: "su-rules", style: "display:grid;gap:8px" })];
    flowBar = dayBar(box); return out; },
];
function arm() {
  clearTimeout(timer);
  const live = flowVisible && !document.hidden && !RM;
  stepBox.classList.toggle("paused", !live);
  if (live) timer = setTimeout(() => show((cur + 1) % views.length), STEP_MS);
}
function show(i) {
  cur = i;
  steps.forEach((a, j) => { a.setAttribute("aria-selected", String(j === i)); a.style.setProperty("--dur", `${STEP_MS}ms`); const p = a.querySelector(".p i"); p.style.animation = "none"; void p.offsetWidth; p.style.animation = ""; });
  flowUI.textContent = ""; flowUI.append(...views[i]());
  flowUI.classList.remove("swap"); void flowUI.offsetWidth; flowUI.classList.add("swap");
  if (flowFrames) { flowFrames.stop(); flowFrames = null; }
  if (i === 3) play("usual", (t) => { flowBar && flowBar.render(t); const s = $("#su-sum"); if (s) s.textContent = t.summary; const r = $("#su-rules"); if (r) rulesList(r, t.rules); }, { seconds: 4, names: NAMES }).then((p) => (flowFrames = p));
  arm();
}
let flowStarted = false;
steps.forEach((a, i) => a.addEventListener("click", () => { flowStarted = true; show(i); }));   // a click counts as arriving: never reset it to step 1
show(0); stepBox.classList.add("paused"); clearTimeout(timer);
new IntersectionObserver((es) => es.forEach((x) => {
  flowVisible = x.isIntersecting;
  if (flowVisible && !flowStarted) { flowStarted = true; show(0); return; }
  if (flowVisible) show(cur); else arm();
}), { rootMargin: "0px 0px -35% 0px" }).observe($(".kx-flow"));
document.addEventListener("visibilitychange", () => (document.hidden ? arm() : flowVisible && show(cur)));

// ---------- sample day: the real kitchen screen and family view in device frames
const K = $("#kitchen-canvas");
K.append(el("div", { class: "kitchen k-mini" },
  el("div", { class: "k-status", "data-state": "listening" }, el("span", { class: "dot" }), el("div", {},
    el("h1", { class: "k-head", text: "Listening for the sounds of the room" }), el("p", { class: "k-body", text: "The family sees the kinds of sounds, not recordings or words." }))),
  el("div", { class: "chip big" }, el("span", { class: "txt", id: "k-chip", text: "Waiting for the first sound…" })),
  el("div", { class: "k-controls" }, el("span", { class: "btn kbtn primary pause", text: "Pause" }), el("span", { class: "btn kbtn", text: "Turn it off" })),
  el("div", { id: "k-bar" })));
const kBar = dayBar($("#k-bar"), { big: true });
const stagePhone = familyScreen($("#family-canvas"), "sf");
let stage = null;
const seg = $(".kx-seg"), ind = el("i", { class: "ind", "aria-hidden": "true" }); seg.prepend(ind);
function moveInd() {
  const b = seg.querySelector('[aria-pressed="true"]'); if (!b) return;
  ind.style.width = b.offsetWidth + "px"; ind.style.height = b.offsetHeight + "px";
  ind.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`;
}
function centerSeg() {
  const b = seg.querySelector('[aria-pressed="true"]');
  if (b && seg.scrollWidth > seg.clientWidth + 2) seg.scrollTo({ left: b.offsetLeft - (seg.clientWidth - b.offsetWidth) / 2, behavior: RM ? "auto" : "smooth" });
}
async function startStage(sid) {
  if (stage) stage.stop();
  seg.querySelectorAll("[data-sid]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sid === sid)));
  moveInd();
  stage = await play(sid, (t) => { setText($("#k-chip"), t.chip || "Waiting for the first sound…"); kBar.render(t); stagePhone(t); }, { seconds: RM ? 0.5 : 18, loop: true, names: NAMES });
}
seg.querySelectorAll("[data-sid]").forEach((b) => b.addEventListener("click", () => { startStage(b.dataset.sid); requestAnimationFrame(centerSeg); }));
let stageSid = "nobreakfast";
seg.addEventListener("click", (e) => { const b = e.target.closest("[data-sid]"); if (b) stageSid = b.dataset.sid; });
whileVisible($("#stage"), () => startStage(stageSid), () => { stage && stage.stop(); stage = null; });
const segRo = new ResizeObserver(moveInd); segRo.observe(seg); seg.querySelectorAll("button").forEach((b) => segRo.observe(b));
moveInd();

function fit() {
  document.querySelectorAll(".dev").forEach((d) => {
    const g = d.querySelector(".glass"), c = d.querySelector(".canvas"), s = g.clientWidth / +d.dataset.w;
    c.style.width = d.dataset.w + "px"; c.style.height = d.dataset.h + "px"; c.style.transform = `scale(${s})`;
  });
}
new ResizeObserver(fit).observe(document.body); fit();

// ---------- numbers from results.json (never typed by hand)
const tickSeen = new WeakSet();
const runTick = (n) => { if (n.dataset.to && tickSeen.has(n) && !n.dataset.ran) { n.dataset.ran = "1"; ticker(n, n.dataset.to); } };
const tickIO = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { tickSeen.add(x.target); runTick(x.target); tickIO.unobserve(x.target); } }), { rootMargin: "0px 0px -12% 0px" });
document.querySelectorAll("[data-k]").forEach((n) => tickIO.observe(n));
fetch("/data/results.json").then((r) => r.json()).then((r) => {
  const set = (k, v) => document.querySelectorAll(`[data-k="${k}"]`).forEach((n) => { if (v != null) { n.textContent = v; n.dataset.to = v; runTick(n); } });
  const ev = r.dcase_eval;
  if (ev) set("f1", ev.ours_ch0.macro_f1.value.toFixed(1));
  fetch("/data/app.json").then((x) => x.json()).then((a) => { const m = a.app_live;
    set("caught", String(Math.round(m.caught.value))); set("fa", m.false_alarm_rate.value.toFixed(1)); }).catch(() => {});
  if (r.offlist && r.offlist.confident_wrong != null) set("ns", Number(r.offlist.confident_wrong.value ?? r.offlist.confident_wrong).toFixed(1));
}).catch(() => {});

// ---------- the closing day bar draws once
once($("#ribbon"), (n) => n.classList.add("seen"), { threshold: 0.6 });

// ---------- nav: the section you're reading
const spyLinks = [...document.querySelectorAll('.kx-links a[href^="#"]')];
const spy = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) spyLinks.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + x.target.id)); }), { rootMargin: "-45% 0px -50% 0px" });
spyLinks.forEach((a) => { const t = document.querySelector(a.getAttribute("href")); if (t) spy.observe(t); });

// ---------- FAQ: answers unfold (height via grid rows) instead of snapping open
document.querySelectorAll(".kx-faq details").forEach((d) => {
  d.querySelector("summary").addEventListener("click", (e) => {
    e.preventDefault();
    if (d.open) { d.classList.remove("shown"); setTimeout(() => { if (!d.classList.contains("shown")) d.open = false; }, RM ? 0 : 320); }
    else { d.open = true; requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add("shown"))); }
  });
});
