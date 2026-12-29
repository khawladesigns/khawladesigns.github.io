// Portfolio behaviour. Plain JavaScript, no libraries, no tracking, no cookies.
// Without it, the page is still complete: projects are sections below each strip.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const dark = matchMedia("(prefers-color-scheme: dark)");
root.classList.add("is-ready");

/* ---- springs: everything that is let go of moves like a real thing, not on a fixed timer ---- */
const phone = matchMedia("(max-width: 900px)");
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const val = (x = 0) => ({ x, v: 0, to: x });
// response: how many seconds one swing would take; damping: 1 stops without overshoot, less gives a little bounce
const spring = (response, damping) => ({ k: ((2 * Math.PI) / response) ** 2, c: (4 * Math.PI * damping) / response });
const ease = (a, s, dt) => {
  for (let t = dt; t > 1e-6; t -= 1 / 240) {
    const h = Math.min(t, 1 / 240);
    a.v += (s.k * (a.to - a.x) - s.c * a.v) * h;
    a.x += a.v * h;
  }
};
const calm = (a, e = 0.4) => Math.abs(a.to - a.x) < e && Math.abs(a.v) < e * 25;
// Calls step(seconds since the last frame) on every frame until it returns false.
const ticker = (step) => {
  let raf = 0, last = 0;
  const tick = (t) => {
    const dt = clamp((t - last) / 1000, 0.001, 0.034);
    last = t;
    raf = 0;
    if (step(dt) && !raf) raf = requestAnimationFrame(tick);
  };
  return {
    start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } },
    stop() { cancelAnimationFrame(raf); raf = 0; }
  };
};
// The speed of a finger over its last moments, in pixels per second.
const speed = () => {
  let pts = [];
  return {
    add(x, y, t) { pts.push([x, y, t]); pts = pts.filter((p) => t - p[2] < 90); },
    now(t) {
      const a = pts[0], b = pts[pts.length - 1];
      if (!a || b[2] - a[2] < 8 || t - b[2] > 80) return [0, 0]; // held still before letting go
      const s = (b[2] - a[2]) / 1000;
      return [(b[0] - a[0]) / s, (b[1] - a[1]) / s];
    }
  };
};
const zoomed = () => !!window.visualViewport && visualViewport.scale > 1.02; // pinched closer: the finger moves the page as usual

/* ---- analytics: Google Analytics, only when an ID is set in the build and only after the visitor accepts ---- */
const GA = document.body.dataset.ga || "";
const CHOICE_KEY = "analytics-consent";
let gaOn = false;
window.dataLayer = window.dataLayer || [];
function gtag() { window.dataLayer.push(arguments); } // gtag.js reads the arguments object, so this must stay a plain function
const track = (name, params) => { if (gaOn) gtag("event", name, params || {}); };
const savedChoice = () => { try { return localStorage.getItem(CHOICE_KEY); } catch { return null; } };
function startAnalytics() {
  if (!GA || gaOn) return;
  gaOn = true;
  window["ga-disable-" + GA] = false;
  gtag("js", new Date());
  gtag("config", GA, { allow_google_signals: false, allow_ad_personalization_signals: false });
  if (!document.querySelector("script[data-gtag]")) {
    const s = document.createElement("script");
    s.async = true; s.dataset.gtag = "";
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA);
    document.head.append(s);
  }
}
function stopAnalytics() {
  if (!GA) return;
  gaOn = false;
  window["ga-disable-" + GA] = true; // tells gtag.js to send nothing for the rest of this visit
  const host = location.hostname, parts = host.split(".");
  const domains = ["", host, "." + host, parts.length > 2 ? "." + parts.slice(-2).join(".") : ""];
  for (const name of document.cookie.split(";").map((c) => c.split("=")[0].trim()).filter((n) => n === "_ga" || n.startsWith("_ga_"))) {
    for (const d of domains) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? "; domain=" + d : ""}`;
  }
}
{
  const banner = $(".consent"), reopen = $("[data-consent-open]");
  if (GA && banner) {
    const choice = savedChoice();
    if (choice === "granted") startAnalytics();
    else if (choice !== "denied") banner.hidden = false;
    if (reopen) {
      reopen.hidden = false;
      reopen.addEventListener("click", () => { banner.hidden = false; $("[data-consent]", banner).focus(); });
    }
    for (const b of $$("[data-consent]", banner)) {
      b.addEventListener("click", () => {
        const granted = b.dataset.consent === "granted";
        try { localStorage.setItem(CHOICE_KEY, b.dataset.consent); } catch {}
        banner.hidden = true;
        if (granted) startAnalytics(); else stopAnalytics();
        if (reopen) reopen.focus(); // the banner is gone, so focus moves to the footer link that brings it back
      });
    }
    banner.addEventListener("keydown", (e) => { if (e.key === "Escape") { banner.hidden = true; if (reopen) reopen.focus(); } });
  }
}

/* ---- theme (stored in this browser only) ---- */
{
  const btn = $(".theme-toggle");
  if (btn) {
    btn.hidden = false;
    const current = () => root.dataset.theme || (dark.matches ? "dark" : "light");
    const sync = () => btn.setAttribute("aria-pressed", String(current() === "dark"));
    sync();
    dark.addEventListener("change", sync);
    btn.addEventListener("click", () => {
      const next = current() === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch {}
      sync();
      track("theme_toggle", { theme: next });
    });
  }
}

/* ---- language menu: close on Escape and on outside click ---- */
const lang = $(".lang");
if (lang) {
  document.addEventListener("click", (e) => { if (lang.open && !lang.contains(e.target)) lang.open = false; });
  lang.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && lang.open) { lang.open = false; $("summary", lang).focus(); e.stopPropagation(); }
  });
  lang.addEventListener("focusout", (e) => { if (lang.open && e.relatedTarget && !lang.contains(e.relatedTarget)) lang.open = false; });
}

/* ---- sections fade in and rise once; numbers count up ---- */
{
  const seen = "IntersectionObserver" in window;
  const reveal = seen && !reduce.matches ? new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { e.target.classList.add("is-in"); reveal.unobserve(e.target); }
  }, { threshold: 0.06, rootMargin: "0px 0px -6% 0px" }) : null;
  for (const el of $$(".reveal")) {
    if (!reveal || el.getBoundingClientRect().top < innerHeight * 0.9) el.classList.add("is-in");
    else reveal.observe(el);
  }
  if (seen && !reduce.matches) {
    const count = new IntersectionObserver((es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        count.unobserve(e.target);
        const el = e.target, end = +el.dataset.count, t0 = performance.now();
        const tick = (t) => {
          const k = Math.min(1, (t - t0) / 1100);
          el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
          if (k < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    }, { threshold: 0.6 });
    for (const el of $$("[data-count]")) { el.textContent = "0"; count.observe(el); }
  }
}

/* ---- the strips: buttons, arrow keys, mouse drag ---- */
for (const sec of $$("[data-rail-section]")) {
  const sc = $(".rail__scroller", sec), prev = $("[data-rail-prev]", sec), next = $("[data-rail-next]", sec);
  const step = () => Math.max(sc.clientWidth * 0.8, 280);
  const go = (d) => sc.scrollBy({ left: d * step(), behavior: reduce.matches ? "auto" : "smooth" });
  const update = () => {
    if (!prev || !next) return;
    prev.disabled = sc.scrollLeft <= 2;
    next.disabled = sc.scrollLeft >= sc.scrollWidth - sc.clientWidth - 2;
  };
  if (prev) prev.addEventListener("click", () => go(-1));
  if (next) next.addEventListener("click", () => go(1));
  // The year above the strip: the year of the card at the left edge (the last card once the strip is at its end).
  // The label itself never moves. Only a digit that differs between the years (here the last one: 4, 5, 6) is a small roller
  // that turns up or down to the new number; the digits every year shares ("202") stay still.
  const yearEl = $("[data-year-label]", sec), dated = $$(".rail__item[data-year]", sc);
  const years = [...new Set(dated.map((li) => li.dataset.year))];
  const rollers = [];
  let shown = yearEl ? yearEl.textContent : "";
  const setYear = (y) => {
    if (!rollers.length) { yearEl.textContent = y; return; }
    [...y].forEach((ch, i) => { const r = rollers[i]; if (r) r.strip.style.transform = `translateY(calc(var(--lh) * ${r.lo - +ch}))`; });
  };
  if (yearEl && years.length > 1 && years.every((y) => y.length === shown.length && /^\d+$/.test(y))) {
    yearEl.textContent = "";
    for (let i = 0; i < shown.length; i++) {
      const ds = years.map((y) => +y[i]), lo = Math.min(...ds), hi = Math.max(...ds);
      if (lo === hi) { yearEl.append(shown[i]); rollers.push(null); continue; }
      const roll = document.createElement("span"), strip = document.createElement("span");
      roll.className = "yr-roll"; strip.className = "yr-strip";
      for (let d = lo; d <= hi; d++) { const s = document.createElement("span"); s.textContent = d; strip.append(s); }
      roll.append(strip); yearEl.append(roll); rollers.push({ strip, lo });
    }
    setYear(shown);
    void yearEl.offsetWidth;
    yearEl.classList.add("is-rolling"); // turning on only now, so the first number is placed without a move
  }
  const syncYear = () => {
    if (!yearEl || !dated.length || !sc.clientWidth) return;
    const maxLeft = sc.scrollWidth - sc.clientWidth;
    let pick = dated[dated.length - 1];
    if (sc.scrollLeft < maxLeft - 2) {
      const edge = sc.getBoundingClientRect().left + parseFloat(getComputedStyle(sc).paddingLeft);
      pick = dated.find((li) => { const r = li.getBoundingClientRect(); return r.right > edge + r.width * 0.5; }) || pick;
    }
    const y = pick.dataset.year;
    if (y === shown) return;
    shown = sc.dataset.year = y;
    setYear(y);
  };
  // The mouse wheel moves the strip sideways, eased. The home page has no vertical scroll of its own,
  // so nothing is taken away. Sideways swipes on a trackpad, Ctrl+wheel (zoom) and an open project are left alone.
  let target = 0, raf = 0, t0 = 0;
  const maxLeft = () => sc.scrollWidth - sc.clientWidth;
  const glide = (t) => {
    const d = target - sc.scrollLeft, dt = Math.min(48, t - t0);
    t0 = t;
    if (Math.abs(d) < 0.6) { sc.scrollLeft = target; raf = 0; return; }
    const step = d * (1 - Math.exp(-dt / 85));
    sc.scrollLeft += Math.abs(step) < 1 ? Math.sign(d) : step;
    raf = requestAnimationFrame(glide);
  };
  document.addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.metaKey || e.defaultPrevented || openId || maxLeft() <= 0 || !sc.clientWidth) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const overRail = sc.contains(e.target);
    const pageScrolls = root.scrollHeight > innerHeight + 1;
    if (pageScrolls && !overRail) return;
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? sc.clientWidth : 1;
    const delta = e.deltaY * unit * 2;
    const from = raf ? target : sc.scrollLeft;
    const to = Math.max(0, Math.min(maxLeft(), from + delta));
    if (pageScrolls && to === from) return; // at an end: let the page scroll on
    e.preventDefault();
    sc.classList.add("is-free");
    if (reduce.matches) { sc.scrollLeft = to; target = to; return; }
    target = to;
    if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(glide); }
  }, { passive: false });
  // How far along the strip visitors go: one event each at 25, 50, 75 and 100 per cent.
  const marks = new Set();
  const trackRail = () => {
    const m = maxLeft();
    if (m <= 0) return;
    const p = (sc.scrollLeft / m) * 100;
    for (const k of [25, 50, 75, 100]) if (p >= k - 1 && !marks.has(k)) { marks.add(k); track("rail_progress", { percent: k }); }
  };
  sc.addEventListener("scroll", () => { update(); syncYear(); trackRail(); if (!raf) target = sc.scrollLeft; }, { passive: true });
  addEventListener("resize", () => { update(); syncYear(); });
  update();
  syncYear();
  sc.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const d = e.key === "ArrowRight" ? 1 : -1;
    const cardEl = e.target.closest(".card");
    if (cardEl) {
      const items = $$(".card", sc), i = items.indexOf(cardEl) + d;
      if (items[i]) { e.preventDefault(); items[i].focus(); }
    } else if (e.target === sc) { e.preventDefault(); go(d); }
  });
  let down = false, moved = false, x0 = 0, s0 = 0;
  sc.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    down = true; moved = false; x0 = e.clientX; s0 = sc.scrollLeft;
  });
  sc.addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - x0;
    if (!moved && Math.abs(dx) > 6) { moved = true; sc.classList.add("is-dragging"); sc.setPointerCapture(e.pointerId); }
    if (moved) sc.scrollLeft = s0 - dx;
  });
  const end = () => { down = false; sc.classList.remove("is-dragging"); };
  sc.addEventListener("pointerup", end);
  sc.addEventListener("pointercancel", end);
  sc.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
}

/* ---- strips of pictures and videos inside a project: buttons and mouse drag ---- */
for (const strip of $$(".strip")) {
  const sc = $(".strip__scroller", strip), nav = $(".strip__nav", strip), btns = $$("[data-strip]", strip);
  const update = () => {
    const max = sc.scrollWidth - sc.clientWidth;
    if (nav) nav.hidden = max <= 4;
    for (const b of btns) b.disabled = b.dataset.strip === "1" ? sc.scrollLeft >= max - 4 : sc.scrollLeft <= 4;
  };
  for (const b of btns) b.addEventListener("click", () => sc.scrollBy({ left: b.dataset.strip * sc.clientWidth * 0.8, behavior: reduce.matches ? "auto" : "smooth" }));
  sc.addEventListener("scroll", update, { passive: true });
  if ("ResizeObserver" in window) new ResizeObserver(update).observe(sc); // also runs when the project opens
  let down = false, moved = false, x0 = 0, s0 = 0;
  sc.addEventListener("pointerdown", (e) => {
    moved = false;
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    down = true; x0 = e.clientX; s0 = sc.scrollLeft;
  });
  sc.addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - x0;
    if (!moved && Math.abs(dx) > 6) { moved = true; sc.classList.add("is-dragging"); sc.setPointerCapture(e.pointerId); }
    if (moved) sc.scrollLeft = s0 - dx;
  });
  const end = () => { down = false; sc.classList.remove("is-dragging"); };
  sc.addEventListener("pointerup", end);
  sc.addEventListener("pointercancel", end);
  sc.addEventListener("dragstart", (e) => e.preventDefault());
  sc.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
}

/* ---- the larger view: one picture or video at a time, with previous, next and close ---- */
const viewer = $(".viewer");
if (viewer && viewer.showModal) {
  const stage = $(".viewer__stage", viewer), cap = $("figcaption", viewer), count = $(".viewer__count", viewer), near = $("[data-near]", viewer);
  let items = [], at = 0;
  const empty = () => { const v = $("video", stage); if (v) { v.pause(); v.removeAttribute("src"); v.load(); } stage.replaceChildren(); };
  // A wide poster: drag or scroll to move around it, click or press + to come closer and read it.
  const come = (on, cx, cy) => {
    const el = stage.firstElementChild, s = stage.getBoundingClientRect(), a = el.getBoundingClientRect();
    const x = cx ?? s.left + s.width / 2, y = cy ?? s.top + s.height / 2;
    const fx = (x - a.left) / a.width, fy = (y - a.top) / a.height;
    stage.classList.toggle("is-near", on);
    near.setAttribute("aria-pressed", on);
    near.firstElementChild.textContent = on ? "\u2212" : "+";
    stage.scrollTo(fx * el.offsetWidth - (x - s.left), fy * el.offsetHeight - (y - s.top));
  };
  let grab = null, dragged = false;
  stage.addEventListener("pointerdown", (e) => {
    dragged = false;
    if (e.pointerType === "mouse" && e.button === 0 && stage.classList.contains("is-pan")) grab = { x: e.clientX, y: e.clientY, l: stage.scrollLeft, t: stage.scrollTop };
  });
  stage.addEventListener("pointermove", (e) => {
    if (!grab) return;
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
    if (!dragged && Math.hypot(dx, dy) > 6) { dragged = true; stage.classList.add("is-dragging"); stage.setPointerCapture(e.pointerId); }
    if (dragged) stage.scrollTo(grab.l - dx, grab.t - dy);
  });
  for (const n of ["pointerup", "pointercancel"]) stage.addEventListener(n, () => { grab = null; stage.classList.remove("is-dragging"); });
  stage.addEventListener("dragstart", (e) => e.preventDefault());
  const put = (i, ready) => {
    at = (i + items.length) % items.length;
    const a = items[at], d = a.dataset, alt = $("img", a).alt;
    empty();
    let el;
    if (d.video) {
      el = document.createElement("video");
      el.controls = el.playsInline = el.autoplay = true;
      el.loop = "loop" in d;
      el.poster = d.poster; el.src = d.video;
      el.setAttribute("aria-label", alt);
      track("video_play", { video: d.video.split("/").pop() });
    } else {
      el = ready || document.createElement("img");
      el.alt = alt;
      if (!ready) el.src = a.href;
      if ("pan" in d) el.style.backgroundImage = `url("${$("img", a).currentSrc}")`; // the smaller copy shows until the large one is there
      else if (d.h < 700) el.style.maxHeight = `min(100%, ${d.h * 1.8}px)`; // a small picture is not blown up until it blurs
    }
    el.width = d.w; el.height = d.h;
    const pan = "pan" in d;
    stage.classList.remove("is-near");
    stage.classList.toggle("is-pan", pan);
    near.hidden = !pan; near.setAttribute("aria-pressed", "false"); near.firstElementChild.textContent = "+";
    if (pan) stage.tabIndex = 0; else stage.removeAttribute("tabindex"); // the arrow keys move the poster
    stage.append(el);
    const sc = a.closest(".strip__scroller"); // the poster opens at the part that was in view
    stage.scrollTo(pan ? (sc.scrollLeft / Math.max(1, sc.scrollWidth - sc.clientWidth)) * (stage.scrollWidth - stage.clientWidth) : 0, 0);
    const c = $("figcaption", a.parentNode);
    cap.textContent = c ? c.textContent : "";
    count.textContent = items.length > 1 ? `${at + 1} / ${items.length}` : "";
    for (const b of $$(".viewer__prev, .viewer__next", viewer)) b.hidden = items.length < 2;
  };
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-zoom]");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    items = $$("[data-zoom]", a.closest(".strip"));
    viewer.showModal();
    put(items.indexOf(a));
    if (phone.matches && !reduce.matches) lift();
    if ("pan" in a.dataset) stage.focus({ preventScroll: true });
  });
  viewer.addEventListener("click", (e) => {
    if (dragged) { dragged = false; return; }
    if (e.target.closest("[data-near]")) return come(!stage.classList.contains("is-near"));
    if (stage.classList.contains("is-pan") && e.target.parentNode === stage) return come(!stage.classList.contains("is-near"), e.clientX, e.clientY);
    const b = e.target.closest("[data-viewer]");
    if (b && b.dataset.viewer !== "close") put(at + +b.dataset.viewer);
    else if (b || !e.target.closest("img, video, figcaption, .viewer__bar")) viewer.close();
  });
  viewer.addEventListener("keydown", (e) => {
    if (e.target.tagName === "VIDEO" || items.length < 2) return; // arrow keys seek in a focused video
    if (e.key === "ArrowRight") put(at + 1);
    if (e.key === "ArrowLeft") put(at - 1);
  });
  /* Touch: a picture is taken in the hand. Sideways moves to its neighbour, which is already waiting beside it, and at the
     first and last one the strip only stretches. Up or down puts the picture back where it came from. */
  // mode: "side" and "drop" follow the finger (X and Y are how far it was pulled); "fly" is on its own way to or from the strip.
  const X = val(), Y = val(), S = val(1), A = val(1);
  const HOP = spring(0.36, 0.94), BACK = spring(0.42, 0.74), FLY = spring(0.38, 0.84), DIM = spring(0.3, 1);
  let f = null, mode = "", sides = [], after = null, thumb = null, hold = { x: 0, y: 0 };
  const main = () => $(":scope > :not(.viewer__side)", stage);
  const extras = () => [$(".viewer__bar", viewer), cap, ...$$(".viewer__prev, .viewer__next", viewer)];
  // The picture as drawn: its box can be taller than the picture itself.
  const drawn = (el) => {
    const r = el.getBoundingClientRect(), w = +el.getAttribute("width"), h = +el.getAttribute("height"), k = Math.min(r.width / w, r.height / h);
    return { box: r, left: r.left + (r.width - w * k) / 2, top: r.top + (r.height - h * k) / 2, width: w * k };
  };
  // Where the picture has to go, and how small it has to be, to lie exactly on its small copy in the strip.
  const onThumb = (el) => {
    const d = drawn(el), r = $("img", items[at]).getBoundingClientRect(), s = r.width / d.width;
    return { x: r.left - d.box.left - (d.left - d.box.left) * s, y: r.top - d.box.top - (d.top - d.box.top) * s, s };
  };
  // The further it is pulled, the smaller it gets. The point under the finger stays under the finger.
  const pulled = () => {
    const p = Math.min(1, Math.abs(Y.x) / (innerHeight * 0.5)), s = 1 - 0.38 * p;
    return { x: X.x + hold.x * (1 - s), y: Y.x + hold.y * (1 - s), s, a: 1 - 1.15 * p };
  };
  const paint = () => {
    const el = main();
    if (!el) return;
    if (mode === "side") {
      el.style.transform = `translate3d(${X.x}px, 0, 0)`;
      for (const s of sides) s.box.style.transform = `translate3d(${X.x + s.dir * innerWidth}px, 0, 0)`;
      return;
    }
    const n = mode === "drop" ? pulled() : { x: X.x, y: Y.x, s: S.x, a: A.x };
    el.style.transformOrigin = "0 0";
    el.style.transform = `translate3d(${n.x}px, ${n.y}px, 0) scale(${n.s})`;
    viewer.style.backgroundColor = `rgb(12 12 12 / ${clamp(n.a, 0, 1)})`;
    for (const x of extras()) x.style.opacity = clamp(n.a * 3 - 2, 0, 1);
  };
  const anim = ticker((dt) => {
    const k = mode === "side" ? HOP : mode === "drop" ? BACK : FLY;
    for (const v of [X, Y, S]) ease(v, k, dt);
    ease(A, DIM, dt);
    paint();
    if (!calm(X) || !calm(Y) || !calm(S, 0.004)) return true;
    if (after) after(); else tidy();
    return false;
  });
  function tidy() {
    anim.stop();
    for (const s of sides) s.box.remove();
    sides = []; mode = ""; after = null;
    if (thumb) thumb.style.visibility = "";
    thumb = null;
    const el = main();
    if (el) el.style.transform = el.style.transformOrigin = "";
    viewer.style.backgroundColor = "";
    for (const x of extras()) x.style.opacity = "";
    for (const v of [X, Y]) v.x = v.to = v.v = 0;
    for (const v of [S, A]) { v.x = v.to = 1; v.v = 0; }
  }
  // The small copy stands in until the large picture has arrived.
  const stand = (im, a) => {
    if (im.complete && im.naturalWidth) return;
    im.style.background = `url("${$("img", a).currentSrc}") center / contain no-repeat`;
    im.addEventListener("load", () => { im.style.background = ""; }, { once: true });
  };
  // A tapped picture grows out of its place in the strip.
  const lift = () => {
    tidy();
    const el = main(), a = items[at];
    if (!el || "pan" in a.dataset) return;
    const n = onThumb(el);
    if (el.tagName === "IMG") stand(el, a);
    mode = "fly";
    thumb = a; thumb.style.visibility = "hidden";
    X.x = n.x; Y.x = n.y; S.x = n.s; A.x = 0;
    paint();
    anim.start();
  };
  const neighbour = (dir) => {
    const a = items[at + dir];
    if (!a) return;
    const d = a.dataset, box = document.createElement("div"), im = document.createElement("img");
    box.className = "viewer__side";
    im.width = d.w; im.height = d.h; im.alt = "";
    im.src = d.video ? d.poster : a.href;
    stand(im, a);
    if (!d.video && d.h < 700) im.style.maxHeight = `min(100%, ${d.h * 1.8}px)`;
    box.append(im);
    stage.append(box);
    sides.push({ box, im, dir });
  };
  viewer.addEventListener("touchstart", (e) => {
    const t = e.touches[0], el = main();
    if (e.touches.length > 1) { if (f && f.on) drop(e); f = null; return; }
    if (!el || after || mode === "fly" || reduce.matches || zoomed() || e.target.closest("button") || stage.classList.contains("is-near")) return;
    if (el.tagName === "VIDEO" && t.clientY > el.getBoundingClientRect().bottom - 70) return; // the video's own controls
    f = { x: t.clientX, y: t.clientY, on: !!mode, v: speed(), pan: stage.classList.contains("is-pan") };
    if (mode) { anim.stop(); f.x -= mode === "side" && !sides.some((s) => s.dir === (X.x > 0 ? -1 : 1)) ? X.x / 0.4 : X.x; f.y -= Y.x; } // caught while still moving: it stays in the hand
  }, { passive: true });
  viewer.addEventListener("touchmove", (e) => {
    if (!f) return;
    const t = e.touches[0];
    let dx = t.clientX - f.x, dy = t.clientY - f.y;
    if (!f.on) {
      const side = Math.abs(dx) > Math.abs(dy);
      // a wide poster is moved sideways by the browser itself, and a page that already scrolls is left alone
      if ((side && (f.pan || items.length < 2)) || !e.cancelable) { f = null; return; }
      e.preventDefault();
      if (Math.hypot(dx, dy) < 6) return;
      f.on = true; f.x = t.clientX; f.y = t.clientY; dx = dy = 0;
      mode = side ? "side" : "drop";
      if (side) { neighbour(-1); neighbour(1); }
      else {
        const r = main().getBoundingClientRect();
        hold = { x: t.clientX - r.left, y: t.clientY - r.top };
        thumb = items[at]; thumb.style.visibility = "hidden";
      }
    } else if (e.cancelable) e.preventDefault();
    f.v.add(t.clientX, t.clientY, e.timeStamp);
    if (mode === "side") X.x = sides.some((s) => s.dir === (dx > 0 ? -1 : 1)) ? dx : dx * 0.4;
    else { X.x = dx; Y.x = dy; }
    paint();
  }, { passive: false });
  function drop(e) {
    if (!f) return;
    const g = f, done = e.type === "touchend";
    f = null;
    if (!g.on) return;
    dragged = true; // a click that may follow is not a tap
    setTimeout(() => { dragged = false; }, 60);
    const [vx, vy] = done ? g.v.now(e.timeStamp) : [0, 0];
    X.to = Y.to = 0; X.v = vx; Y.v = mode === "side" ? 0 : vy;
    if (done && mode === "side") {
      const go = X.x + vx * 0.18, next = sides.find((s) => s.dir === (go > 0 ? -1 : 1));
      if (next && Math.abs(go) > innerWidth * 0.28) {
        X.to = -next.dir * innerWidth;
        after = () => { const i = at + next.dir; tidy(); put(i, items[i].dataset.video ? null : next.im); };
      }
    } else if (done && Math.abs(Y.x + vy * 0.16) > 110 && vy * Math.sign(Y.x) > -200) {
      const el = main(), n = pulled();
      items[at].scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      el.style.transform = "none";
      const to = onThumb(el);
      mode = "fly";
      X.x = n.x; Y.x = n.y; S.x = n.s; A.x = n.a;
      X.to = to.x; Y.to = to.y; S.to = to.s; A.to = 0;
      paint();
      after = () => { viewer.close(); tidy(); };
    }
    anim.start();
  }
  viewer.addEventListener("touchend", drop);
  viewer.addEventListener("touchcancel", drop);
  viewer.addEventListener("close", () => {
    f = null;
    tidy();
    empty();
    if (items[at]) { items[at].focus({ preventScroll: true }); items[at].scrollIntoView({ block: "nearest", inline: "nearest" }); }
  });
}

/* ---- the CV: the link opens it in a new tab, and the same click saves a copy ---- */
for (const a of $$("[data-cv]")) {
  a.addEventListener("click", (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const save = document.createElement("a");
    save.href = a.href;
    save.download = a.dataset.cv;
    save.click();
  });
}

/* ---- the hidden portrait: a tap shows it for a moment (with a mouse, hovering is enough) ---- */
for (const t of $$("[data-egg]")) {
  const egg = t.nextElementSibling;
  let timer = 0;
  t.addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse") return;
    egg.classList.add("is-on");
    clearTimeout(timer);
    timer = setTimeout(() => egg.classList.remove("is-on"), 2600);
  });
}

/* ---- the YouTube film: nothing is asked of YouTube until play is pressed ---- */
for (const a of $$("[data-youtube]")) {
  a.addEventListener("click", (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const f = document.createElement("iframe");
    f.src = `https://www.youtube-nocookie.com/embed/${a.dataset.youtube}?autoplay=1&rel=0`;
    f.title = a.dataset.title;
    f.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    f.allowFullscreen = true;
    f.referrerPolicy = "strict-origin-when-cross-origin";
    a.replaceWith(f);
    f.focus();
    track("video_play", { video: "youtube" });
  });
}

/* ---- touch: taking hold of a page and pulling it back ---- */
// On a phone, an open project and the Research, About and privacy pages can be pulled back to the home page: down from the
// top, or sideways from anywhere. The part under the finger stays under the finger, the parts further away come a little
// later and a little less, so the page stretches. The cover gets smaller in the hand and lands in its place in the strip,
// while the home page comes up behind it. Let go too early and everything springs back.
// scene: { parts, cover, behind, goal() -> where the cover goes, done(), undone() }
let now = null; // the pull in progress
function pull(scene, fx, fy, axis) {
  const reach = axis === "y" ? innerHeight * 0.42 : innerWidth * 0.62; // this far is all the way home
  const lead = { x: val(), y: val() }, see = val(0), ink = val(1), melt = val(0); // how far the finger pulled; home; the text; a stand-in turning into the cover
  const BACK = spring(0.45, 0.66), GO = spring(0.4, 0.84), QUICK = spring(0.17, 1), SLOW = spring(0.36, 1);
  const give = axis === "y" ? 0.4 : 0.55;
  const away = (r) => Math.min(1, Math.max(0, r.top - fy, fy - r.bottom) / (innerHeight * 0.75));
  const parts = scene.parts.map((el) => {
    const far = away(el.getBoundingClientRect());
    return { el, f: 1 - give * far, k: spring(0.1 + 0.34 * far, 0.86), x: val(), y: val() };
  });
  let cover = null;
  if (scene.cover) {
    const r = scene.cover.getBoundingClientRect();
    cover = { el: scene.cover, r, f: 1 - give * away(r), ax: clamp(fx - r.left, 0, r.width), ay: clamp(fy - r.top, 0, r.height), x: val(), y: val(), s: val(1) };
    cover.el.classList.add("is-cover");
  }
  for (const p of parts) p.el.classList.add("is-part");
  root.classList.add("is-pulled");
  let state = "held", age = 0;

  const follow = () => {
    const p = lead[axis].x / reach;
    ink.x = 1 - clamp((p - 0.03) / 0.33, 0, 1); // the text goes first, then the home page comes: never both to read at once
    see.x = clamp((p - 0.3) / 0.42, 0, 1);
    for (const q of parts) { q.x.to = lead.x.x * q.f; q.y.to = lead.y.x * q.f; }
    if (cover) {
      const s = 1 - 0.3 * clamp(p, -0.15, 1.1), f = cover.f + (1 - cover.f) * clamp(p * 2.5, 0, 1);
      cover.s.x = s;
      cover.x.x = lead.x.x * f + cover.ax * (1 - s);
      cover.y.x = lead.y.x * f + cover.ay * (1 - s);
    }
  };
  const paint = () => {
    for (const q of parts) {
      q.el.style.transform = `translate3d(${q.x.x}px, ${q.y.x}px, 0)`;
      q.el.style.opacity = clamp(ink.x, 0, 1);
    }
    if (scene.melt) scene.melt(clamp(melt.x, 0, 1));
    if (cover) cover.el.style.transform = `translate3d(${cover.x.x}px, ${cover.y.x}px, 0) scale(${cover.s.x})`;
    const shift = (1 - clamp(see.x, 0, 1)) * -16;
    for (const el of scene.behind()) {
      el.style.opacity = clamp(see.x, 0, 1);
      el.style.transform = axis === "y" ? `translate3d(0, ${shift}px, 0)` : `translate3d(${shift}px, 0, 0)`;
    }
  };
  const end = (home) => {
    anim.stop();
    now = null;
    if (home && scene.stays) return scene.done(); // the page is left as it is until the next one has loaded
    clear();
    if (home) scene.done(); else scene.undone();
  };
  const clear = () => {
    for (const q of parts) { q.el.classList.remove("is-part"); q.el.style.transform = q.el.style.opacity = ""; }
    if (cover) { cover.el.classList.remove("is-cover"); cover.el.style.transform = ""; }
    for (const el of scene.behind()) el.style.transform = el.style.opacity = "";
    root.classList.remove("is-pulled");
  };
  const anim = ticker((dt) => {
    age += dt;
    if (state === "held" || state === "back") {
      if (state === "back") { ease(lead.x, BACK, dt); ease(lead.y, BACK, dt); }
      follow();
    } else {
      ease(see, state === "home" ? SLOW : QUICK, dt); ease(ink, state === "home" ? QUICK : SLOW, dt);
      ease(melt, GO, dt);
      if (cover) for (const v of [cover.x, cover.y, cover.s]) ease(v, GO, dt);
    }
    for (const q of parts) { ease(q.x, q.k, dt); ease(q.y, q.k, dt); }
    paint();
    if (state === "held") return true;
    const still = state === "back"
      ? calm(lead.x) && calm(lead.y) && parts.every((q) => calm(q.x) && calm(q.y))
      : calm(see, 0.01) && calm(ink, 0.01) && (!cover || (calm(cover.x) && calm(cover.y) && calm(cover.s, 0.003)));
    if (!still && age < 2.5) return true;
    end(state === "home");
    return false;
  });
  now = {
    get state() { return state; },
    to(dx, dy) {
      const soften = (d) => (d < 0 ? d * 0.25 : d); // the wrong way only stretches
      lead.x.x = axis === "x" ? soften(dx) : dx;
      lead.y.x = axis === "y" ? soften(dy) : dy * 0.5;
      anim.start();
    },
    // caught on its way back: carries on from where it is
    grab() { state = "held"; lead.x.v = lead.y.v = 0; anim.start(); return [lead.x.x, axis === "x" ? lead.y.x * 2 : lead.y.x]; },
    let(vx, vy) {
      const v = axis === "y" ? vy : vx;
      if (lead[axis].x + v * 0.2 > reach * 0.33 && v > -160) return this.home(vx, vy);
      this.back(vx, vy);
    },
    back(vx = 0, vy = 0) { state = "back"; age = 0; lead.x.v = vx; lead.y.v = axis === "x" ? vy * 0.5 : vy; anim.start(); },
    home(vx = 0, vy = 0) {
      state = "home"; age = 0;
      see.to = melt.to = 1; ink.to = 0;
      const goal = cover && scene.goal();
      if (cover) { cover.x.to = goal.x; cover.y.to = goal.y; cover.s.to = goal.s; cover.x.v = vx; cover.y.v = vy; }
      for (const q of parts) { q.x.to = q.x.x + (axis === "x" ? 90 : 0); q.y.to = q.y.x + (axis === "y" ? 60 : 0); }
      anim.start();
    },
    // the other way round: the cover comes out of the strip and the text arrives after it
    open() {
      state = "open"; age = 0;
      const goal = cover && scene.goal();
      if (cover) { cover.x.x = goal.x; cover.y.x = goal.y; cover.s.x = goal.s; cover.s.to = 1; }
      see.x = 1; see.to = 0; ink.x = 0; ink.to = 1;
      parts.forEach((q, i) => { q.y.x = 28 + i * 14; q.k = spring(0.42 + i * 0.03, 0.9); });
      paint();
      anim.start();
    },
    stop() { end(false); }
  };
  paint();
  return now;
}
const inView = (els) => els.filter((el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > -40 && r.top < innerHeight + 40; });

/* ---- opening and closing a project ---- */
const panels = new Map($$(".project").map((p) => [p.id, p]));
let openId = null;
const sectionOf = (id) => panels.get(id).closest("[data-rail-section]");
const cardOf = (id) => $(`.card[data-open="${id}"]`);
const headerOffset = () => {
  const h = $(".site-header");
  return h && getComputedStyle(h).position === "sticky" ? h.offsetHeight : 0;
};
const scrollToEl = (el, gap = 0) => scrollTo({ top: el.getBoundingClientRect().top + scrollY - headerOffset() - gap, behavior: "instant" });

// The cover picture glides into the project picture (and back) where the browser supports view transitions.
function run(update, vt) {
  if (!vt || reduce.matches || !document.startViewTransition) return update();
  const name = (el, on) => { if (el) el.style.viewTransitionName = on ? "hero-media" : ""; };
  name(vt.from, true);
  const t = document.startViewTransition(() => {
    name(vt.from, false);
    update();
    name(vt.to(), true);
  });
  // A transition that is skipped (a new one starts, the tab is hidden) rejects its promises. That is fine, so swallow it.
  t.ready.catch(() => {});
  t.updateCallbackDone.catch(() => {});
  t.finished.catch(() => {}).then(() => name(vt.to(), false));
}

function setView(id) {
  for (const [k, p] of panels) p.classList.toggle("is-open", k === id);
  for (const sec of $$("[data-rail-section]")) sec.classList.toggle("is-viewing", !!id && sec === sectionOf(id));
  openId = id;
}

// An open project as something to pull: its visible parts, its cover, and the home page laid out behind it.
// (fx, fy): the finger. With the cover scrolled out of view, the picture nearest to it is held instead and melts into the
// cover when it lands, so there is always something in the hand.
function projectScene(id, fx = innerWidth / 2, fy = 0) {
  const p = panels.get(id), sec = sectionOf(id), card = cardOf(id), foot = $(".site-footer");
  const top = $(".top", sec), rail = $(".rail", sec), sc = $(".rail__scroller", sec), img = $(".card__media img", card);
  p.classList.remove("is-entering");
  const parts = inView($$(".project__bar, .project__title, .project__hook, .facts > div, .project__meta > .chips, .thanks, .site, .prose__block, .prose__head, .strip, .film, .diagram, .showcase img, .gallery__item", p));
  const hero = inView([$(".project__hero", p)])[0];
  const off = (el) => { const r = el.getBoundingClientRect(); return Math.max(0, r.top - fy, fy - r.bottom) + Math.max(0, r.left - fx, fx - r.right); };
  const stand = hero ? null : parts.filter((el) => el.matches(".strip, .film, .showcase img, .gallery__item")).sort((a, b) => off(a) - off(b))[0];
  const cover = hero || stand || null;
  if (stand) parts.splice(parts.indexOf(stand), 1);
  const footSeen = foot.getBoundingClientRect().top < innerHeight;
  if (footSeen) parts.push(foot);
  sec.classList.add("is-peeling");
  rail.style.top = `${top.offsetHeight}px`;
  if (!footSeen) {
    const page = top.offsetHeight + rail.offsetHeight + parseFloat(getComputedStyle(rail).marginTop) + parseFloat(getComputedStyle(sec).paddingBottom) + foot.offsetHeight;
    foot.style.top = `${Math.max(parseFloat(getComputedStyle(document.body).minHeight), page) - foot.offsetHeight}px`;
    foot.classList.add("is-behind");
  }
  sc.scrollLeft = +sec.dataset.scroll || 0;
  const at = card.getBoundingClientRect();
  if (at.left > innerWidth * 0.6 || at.right < innerWidth * 0.4) sc.scrollLeft += at.left - parseFloat(getComputedStyle(sc).paddingLeft);
  // Where the cover stands on its card: at the bottom left, as large as fits. Worked out from the card, because a picture
  // that has not loaded yet has no size of its own.
  const spot = img.parentNode.getBoundingClientRect(), w = +img.getAttribute("width"), h = +img.getAttribute("height"), k = Math.min(spot.width / w, spot.height / h);
  const box = cover && cover.getBoundingClientRect(), s = cover && (w * k) / box.width;
  img.loading = "eager";
  if (hero) img.style.visibility = "hidden"; // it is in the hand
  const behind = footSeen ? [top, rail] : [top, rail, foot];
  const reset = () => {
    img.style.visibility = img.style.opacity = "";
    if (stand) stand.style.opacity = "";
    sec.classList.remove("is-peeling");
    foot.classList.remove("is-behind");
    foot.style.top = rail.style.top = "";
  };
  return {
    parts, cover,
    behind: () => behind,
    melt: stand && ((m) => { img.style.opacity = clamp(m * 1.6 - 0.2, 0, 1); stand.style.opacity = 1 - clamp(m * 1.6 - 0.6, 0, 1); }),
    goal: () => ({ x: spot.left - box.left, y: spot.bottom - h * k - box.top + (stand ? (h * k - box.height * s) / 2 : 0), s }),
    undone: reset,
    done() {
      setView(null);
      reset();
      scrollTo({ top: 0, behavior: "instant" });
      card.focus({ preventScroll: true });
      if (this.leave) this.leave();
    }
  };
}
// Closing goes back in the history to where the project was opened from, so the phone's own back gesture never reopens it.
function leaveProject() {
  const d = history.state && history.state.depth;
  if (d > 0) history.go(-d);
  else history.pushState(null, "", `#${$("[data-rail-section]").id}`);
}
// Without a finger (the "All work" button, the phone's back button): the same way home, on its own.
function glideHome(leave) {
  if (now && now.state === "home") return;
  if (now) now.stop();
  const scene = projectScene(openId);
  if (leave) scene.leave = leaveProject;
  pull(scene, innerWidth / 2, innerHeight * 0.3, "y").home();
}

function show(id, { from, animate = true, focus = true } = {}) {
  const p = panels.get(id), sec = sectionOf(id);
  track("project_open", { project_id: id });
  if (now) now.stop();
  if (!sec.classList.contains("is-viewing")) sec.dataset.scroll = $(".rail__scroller", sec).scrollLeft;
  if (animate && from && !openId && phone.matches && !reduce.matches) {
    const small = $("img", from), large = $(".project__hero img", p);
    setView(id);
    scrollTo({ top: 0, behavior: "instant" });
    if (!large.complete || !large.naturalWidth) { // the small cover stands in until the large one has arrived
      large.style.background = `url("${small.currentSrc}") center / 100% 100% no-repeat`;
      large.addEventListener("load", () => { large.style.background = ""; }, { once: true });
    }
    pull(projectScene(id), innerWidth / 2, 0, "y").open();
    if (focus) $(".project__title", p).focus({ preventScroll: true });
    return;
  }
  const vt = animate ? { from: from ? $(".card__media", from) : null, to: () => $(".project__hero", p) } : null;
  run(() => {
    setView(id);
    p.classList.add("is-entering");
    setTimeout(() => p.classList.remove("is-entering"), 900);
    scrollToEl(p, 24);
    if (focus) $(".project__title", p).focus({ preventScroll: true });
  }, vt);
}

function hide({ animate = true, focus = true } = {}) {
  const id = openId;
  if (!id) return;
  if (animate && phone.matches && !reduce.matches) return glideHome(false);
  const p = panels.get(id), sec = sectionOf(id), card = cardOf(id);
  const vt = animate && card ? { from: $(".project__hero", p), to: () => $(".card__media", card) } : null;
  run(() => {
    setView(null);
    $(".rail__scroller", sec).scrollLeft = +sec.dataset.scroll || 0;
    scrollToEl(sec);
    if (focus && card) card.focus({ preventScroll: true });
  }, vt);
}

const idFromHash = () => {
  const id = decodeURIComponent(location.hash.slice(1));
  return panels.has(id) ? id : null;
};
// shown: the phone already played its own back or forward movement, so nothing moves a second time
function route(first, shown) {
  if (now && now.state === "home") return; // already on its way
  const id = idFromHash();
  if (now && (now.state !== "open" || id !== openId)) now.stop();
  if (id === openId) return;
  if (id) show(id, { from: cardOf(id), animate: !first && !shown, focus: !first });
  else hide({ animate: !shown });
}

document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const opener = e.target.closest("[data-open]");
  if (opener) {
    e.preventDefault();
    const id = opener.dataset.open;
    const depth = openId ? (history.state && history.state.depth ? history.state.depth + 1 : 0) : 1; // how many steps back to the home page
    history.pushState({ depth }, "", `#${id}`);
    show(id, { from: opener.classList.contains("card") ? opener : null });
    return;
  }
  const closer = e.target.closest("[data-close]");
  if (closer && openId) {
    e.preventDefault();
    if (phone.matches && !reduce.matches) return glideHome(true);
    history.pushState(null, "", `#${sectionOf(openId).id}`);
    hide();
  }
});
document.addEventListener("keydown", (e) => {
  if (viewer && viewer.open) return; // Escape closes the larger view first, not the project
  if (e.key === "Escape" && openId && !(lang && lang.open)) {
    history.pushState(null, "", `#${sectionOf(openId).id}`);
    hide();
  }
});
addEventListener("popstate", (e) => route(false, e.hasUAVisualTransition));
addEventListener("hashchange", () => route(false));
route(true);

/* ---- the Research, About and privacy pages: the real home page waits behind them ---- */
const back = $(".sub__back");
let peek = null, peekAsked = false, leaving = false;
async function askPeek() {
  if (peekAsked) return;
  peekAsked = true;
  try {
    const home = new URL(back.href), doc = new DOMParser().parseFromString(await (await fetch(home)).text(), "text/html");
    const work = $(".work", doc);
    $(".panels", work).remove();
    for (const im of $$("img", work)) {
      im.srcset = im.getAttribute("srcset").split(", ").map((x) => { const [u, w] = x.split(" "); return `${new URL(u, home).href} ${w}`; }).join(", ");
      im.src = new URL(im.getAttribute("src"), home).href;
    }
    for (const el of [work, ...$$("[id]", work)]) el.removeAttribute("id");
    const box = document.createElement("div");
    box.className = "peek";
    box.inert = true;
    box.setAttribute("aria-hidden", "true");
    box.append(document.importNode(work, true));
    const foot = $(".site-footer").cloneNode(true);
    for (const el of $$("[id]", foot)) el.removeAttribute("id");
    box.append(foot);
    box.style.opacity = 0;
    peek = box;
    if (now) { document.body.append(box); peekPlace(); }
  } catch { peekAsked = false; } // no connection: the pull still works, only nothing shows behind it
}
// The strip as it was left, where the browser can tell (its own session history; nothing is stored).
function peekPlace() {
  let was = null;
  try { const n = window.navigation; was = n && cameFromHome() && n.entries()[n.currentEntry.index - 1].getState(); } catch {}
  $(".rail__scroller", peek).scrollLeft = (was && was.rail) || 0;
  if (was && was.year) $("[data-year-label]", peek).textContent = was.year;
}
const cameFromHome = () => history.length > 1 && !!document.referrer && document.referrer.split("#")[0] === back.href.split("#")[0];
function subScene() {
  const foot = $(".site-footer"), all = $$(".sub__back, .sub__title, .sub__text, .sub__lead, .sub__rule, .entry > *, .sub__links > li, .sub__photo, .legal__version, .legal h2, .legal p", $(".sub"));
  const parts = inView(all);
  // On a page that fits the screen the footer is already where the home page has it, so it stays put.
  const fits = Math.abs(foot.getBoundingClientRect().bottom - parseFloat(getComputedStyle(document.body).minHeight)) < 3;
  if (!fits) parts.push(...inView([foot]));
  if (peek) { document.body.append(peek); peekPlace(); }
  return {
    parts, cover: null, stays: true,
    behind: () => { if (!peek) return []; peek.lastElementChild.style.visibility = fits ? "hidden" : ""; return [peek]; },
    undone() { if (peek) peek.remove(); },
    done() {
      leaving = true;
      if (cameFromHome()) history.back(); else location.href = back.href;
      setTimeout(() => { if (leaving) stayHere(); }, 6000); // the home page did not load: bring this one back
    }
  };
}
function stayHere() {
  leaving = false;
  if (peek) peek.remove();
  for (const el of $$(".is-part")) { el.classList.remove("is-part"); el.style.transform = el.style.opacity = ""; }
  root.classList.remove("is-pulled");
}
if (back) {
  // What was behind the page is what loads now, so the change of page itself is not animated.
  addEventListener("pageswap", (e) => { if (leaving && e.viewTransition) e.viewTransition.skipTransition(); });
  addEventListener("pageshow", (e) => { if (e.persisted) stayHere(); });
} else if (window.navigation && navigation.updateCurrentEntry) {
  // The strip is where it was left when coming back, also when the browser loads the page again.
  const was = navigation.currentEntry.getState(), type = performance.getEntriesByType("navigation")[0];
  if (was && was.rail && type && type.type === "back_forward") {
    const sc = $(".rail__scroller");
    if (openId) sectionOf(openId).dataset.scroll = was.rail; else sc.scrollTo({ left: was.rail, behavior: "instant" });
  }
  addEventListener("click", (e) => {
    if (e.target.closest(".top__nav a")) navigation.updateCurrentEntry({ state: { rail: $(".rail__scroller").scrollLeft, year: $(".rail__scroller").dataset.year || "" } });
  }, true);
}

/* ---- the finger ---- */
{
  let touch = null, caught = false;
  const sideways = (el) => { const s = el.closest(".strip__scroller, .diagram, .rail__scroller"); return !!s && s.scrollWidth > s.clientWidth + 4; };
  document.addEventListener("touchstart", (e) => {
    caught = false;
    const t = e.touches[0];
    if (e.touches.length > 1) { if (touch && touch.on && now) now.back(); touch = null; return; }
    touch = null;
    if (now) {
      if (now.state !== "back") return;
      const [dx, dy] = now.grab();
      touch = { x: t.clientX - dx, y: t.clientY - dy, on: true, v: speed() };
      caught = true;
      return;
    }
    if (!phone.matches || reduce.matches || zoomed() || !(openId || back) || (viewer && viewer.open) || (lang && lang.open)) return;
    if (e.target.closest("video, iframe, .consent, .lang")) return;
    // The very edge belongs to the phone's own back gesture; a strip of pictures keeps its own sideways movement.
    touch = { x: t.clientX, y: t.clientY, on: false, v: speed(), side: t.clientX > 24 && !sideways(e.target), down: scrollY <= 2 };
    if (back) askPeek();
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!touch) { if (now && now.state !== "open" && e.cancelable) e.preventDefault(); return; }
    const t = e.touches[0], dx = t.clientX - touch.x, dy = t.clientY - touch.y;
    if (!touch.on) {
      const side = touch.side && dx > 0 && dx > Math.abs(dy) * 1.15, down = touch.down && dy > 0 && dy >= Math.abs(dx);
      if (!side && !down) { if (Math.hypot(dx, dy) > 3) touch = null; return; }
      if (!e.cancelable) { touch = null; return; } // the page is already scrolling
      e.preventDefault();
      if (Math.hypot(dx, dy) < 6) return;
      touch.on = true; touch.x = t.clientX; touch.y = t.clientY;
      pull(back ? subScene() : Object.assign(projectScene(openId, t.clientX, t.clientY), { leave: leaveProject }), t.clientX, t.clientY, side ? "x" : "y");
      touch.v.add(t.clientX, t.clientY, e.timeStamp);
      return;
    }
    if (e.cancelable) e.preventDefault();
    if (!now) { touch = null; return; }
    touch.v.add(t.clientX, t.clientY, e.timeStamp);
    now.to(dx, dy);
  }, { passive: false });
  const release = (e) => {
    const t = touch;
    touch = null;
    if (!t || !t.on || !now) return;
    if (e.type === "touchend") now.let(...t.v.now(e.timeStamp)); else now.back();
  };
  document.addEventListener("touchend", release);
  document.addEventListener("touchcancel", release);
  // a finger that only stopped the movement did not mean to open what was under it
  document.addEventListener("click", (e) => { if (caught) { caught = false; e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener("visibilitychange", () => { if (document.hidden && now && now.state !== "home") { touch = null; now.stop(); } });
}

/* ---- analytics events for clicks: the email button, links to other sites, the language menu ---- */
document.addEventListener("click", (e) => {
  const el = e.target.closest("a[href], button[data-mail]");
  if (!el) return;
  if (el.matches("[data-mail]")) { track("contact_click", { method: "email" }); return; }
  if (el.closest(".lang")) { track("language_change", { to: el.getAttribute("hreflang") || el.textContent.trim() }); return; }
  if (el.hostname && el.hostname !== location.hostname) track("outbound_click", { link_domain: el.hostname });
});

/* ---- contact buttons: the address is put together only on click, so it is not shown on the page ---- */
for (const btn of $$("[data-mail]")) {
  btn.addEventListener("click", () => { location.href = ["mail", "to:", "khawlafazzani", "@", "gmail", ".com"].join(""); });
}


/* ---- the site's own cursor: a circle that follows the mouse ---- */
if (matchMedia("(hover: hover) and (pointer: fine)").matches && !matchMedia("(forced-colors: active), (prefers-contrast: more)").matches) {
  // Two layers of the same picture: one blends with the page, the faint one keeps it visible on black (see site.css).
  const dots = ["cursor", "cursor cursor--veil"].map((name) => {
    const d = document.createElement("div");
    d.className = name;
    d.setAttribute("aria-hidden", "true");
    document.body.append(d);
    return d;
  });
  let x = 0, y = 0, frame = 0, ready = false;
  // The normal cursor stays until the picture is there, so nobody is left without one.
  const pic = new Image();
  pic.onload = () => { ready = true; };
  pic.src = getComputedStyle(dots[0], "::before").backgroundImage.slice(5, -2);
  const mark = (name, on) => { for (const d of dots) d.classList.toggle(name, on); };
  const hide = () => { cancelAnimationFrame(frame); frame = 0; root.classList.remove("has-cursor"); };
  const draw = () => {
    frame = 0;
    for (const d of dots) d.style.transform = `translate(${x}px, ${y}px)`;
    root.classList.add("has-cursor");
  };
  const move = (e) => {
    const on = e.target.closest ? e.target : root;
    // Video controls, the YouTube player and full screen keep the normal cursor.
    if (!ready || e.pointerType !== "mouse" || document.fullscreenElement || on.closest("video[controls], iframe")) return hide();
    x = e.clientX; y = e.clientY;
    mark("is-link", !!on.closest("a, summary, button:not(:disabled)"));
    mark("is-plain", !!on.closest("img, .card:not(.card--soon), .strip__open"));
    // The larger view opens above the whole page, so the circle has to be inside it to be seen.
    const home = $("dialog[open]") || document.body;
    if (dots[0].parentNode !== home) home.append(...dots);
    frame ||= requestAnimationFrame(draw);
  };
  document.addEventListener("pointermove", move, { passive: true });
  document.addEventListener("pointerover", move, { passive: true });
  document.addEventListener("pointerdown", () => mark("is-down", true));
  for (const t of ["pointerup", "pointercancel"]) document.addEventListener(t, () => mark("is-down", false));
  root.addEventListener("pointerleave", hide);
  document.addEventListener("fullscreenchange", hide);
}
