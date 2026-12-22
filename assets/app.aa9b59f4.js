// Portfolio behaviour. Plain JavaScript, no libraries, no tracking, no cookies.
// Without it, the page is still complete: projects are sections below each strip.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const dark = matchMedia("(prefers-color-scheme: dark)");
root.classList.add("is-ready");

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
    shown = y;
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
  sc.addEventListener("scroll", () => { update(); syncYear(); if (!raf) target = sc.scrollLeft; }, { passive: true });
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

function show(id, { from, animate = true, focus = true } = {}) {
  const p = panels.get(id), sec = sectionOf(id);
  if (!sec.classList.contains("is-viewing")) sec.dataset.scroll = $(".rail__scroller", sec).scrollLeft;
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
function route(first) {
  const id = idFromHash();
  if (id === openId) return;
  if (id) show(id, { animate: !first, focus: !first });
  else hide({ animate: true });
}

document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const opener = e.target.closest("[data-open]");
  if (opener) {
    e.preventDefault();
    const id = opener.dataset.open;
    history.pushState(null, "", `#${id}`);
    show(id, { from: opener.classList.contains("card") ? opener : null });
    return;
  }
  const closer = e.target.closest("[data-close]");
  if (closer && openId) {
    e.preventDefault();
    history.pushState(null, "", `#${sectionOf(openId).id}`);
    hide();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && openId && !(lang && lang.open)) {
    history.pushState(null, "", `#${sectionOf(openId).id}`);
    hide();
  }
});
addEventListener("popstate", () => route(false));
addEventListener("hashchange", () => route(false));
route(true);

/* ---- contact buttons: the address is put together only on click, so it is not shown on the page ---- */
for (const btn of $$("[data-mail]")) {
  btn.addEventListener("click", () => { location.href = ["mail", "to:", "khawlafazzani", "@", "gmail", ".com"].join(""); });
}

