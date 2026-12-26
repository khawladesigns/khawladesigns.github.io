// Portfolio behaviour. Plain JavaScript, no libraries, no tracking, no cookies.
// Without it, the page is still complete: projects are sections below each strip.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const dark = matchMedia("(prefers-color-scheme: dark)");
root.classList.add("is-ready");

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
  const put = (i) => {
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
      el = document.createElement("img");
      el.alt = alt; el.src = a.href;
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
  viewer.addEventListener("close", () => {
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
  track("project_open", { project_id: id });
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
  if (viewer && viewer.open) return; // Escape closes the larger view first, not the project
  if (e.key === "Escape" && openId && !(lang && lang.open)) {
    history.pushState(null, "", `#${sectionOf(openId).id}`);
    hide();
  }
});
addEventListener("popstate", () => route(false));
addEventListener("hashchange", () => route(false));
route(true);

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
