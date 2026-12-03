// ─────────────────────────────────────────────────────────────────────────────
// SCRIPT DEL NAVEGADOR - main.ts
// Todo lo interactivo de la web, sin frameworks:
//   1. Idioma ES/GL
//   2. Header que aparece al bajar + animaciones de entrada al hacer scroll
//   3. Vídeo CV (propio, con Vimeo de respaldo; con sonido si el navegador lo permite)
//   4. Visor de proyectos (lightbox)
// ─────────────────────────────────────────────────────────────────────────────
type Lang = "es" | "gl";
type UiText = { titular: string; soundHint: string; scrollHint: string; pause: string; play: string; unmute: string; mute: string; close: string };
type GalleryItem = {
  type: "video" | "soon";
  src?: string;
  srcs?: string[];
  title: Record<Lang, string>;
  desc: Record<Lang, string>;
};

const data = JSON.parse(document.getElementById("client-data")!.textContent!) as {
  ui: Record<Lang, UiText>;
  gallery: GalleryItem[];
};
const root = document.documentElement;
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

const hero = $("#hero");
const heroLayer = $("#hero-layer");
const heroHint = $("#hero-hint");
const heroPlayBtn = $("#hero-play");
const heroMuteBtn = $("#hero-mute");
const lightbox = $("#lightbox");

// ── 1. IDIOMA ────────────────────────────────────────────────────────────────
// El idioma inicial ya lo fijó el script del <head> (?lang=gl o el último
// elegido). Aquí se actualizan los textos que no están en los dos bloques.
let lang: Lang = root.dataset.lang === "gl" ? "gl" : "es";

function heroLabels() {
  const t = data.ui[lang];
  const playing = hero.hasAttribute("data-playing");
  const muted = hero.hasAttribute("data-muted");
  heroLayer.setAttribute("aria-label", muted ? t.unmute : playing ? t.pause : t.play);
  heroPlayBtn.setAttribute("aria-label", playing ? t.pause : t.play);
  heroPlayBtn.title = playing ? t.pause : t.play;
  heroMuteBtn.setAttribute("aria-label", muted ? t.unmute : t.mute);
  heroMuteBtn.title = muted ? t.unmute : t.mute;
}

function applyLang(l: Lang) {
  lang = l;
  root.lang = l;
  root.dataset.lang = l;
  try { localStorage.setItem("lang", l); } catch {}
  document.querySelectorAll<HTMLElement>("[data-set-lang]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.setLang === l));
  });
  const t = data.ui[l];
  document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
    el.textContent = t[el.dataset.i18n as keyof UiText];
  });
  const closeBtn = $("#lightbox-close");
  closeBtn.setAttribute("aria-label", t.close);
  closeBtn.title = t.close;
  // El enlace "Ver perfil" del vídeo apunta al bloque del idioma activo.
  $("[data-about-link]").setAttribute("href", l === "gl" ? "#about-gl" : "#about");
  heroLabels();
  if (currentItem) fillLightbox(currentItem);
}

document.querySelectorAll<HTMLElement>("[data-set-lang]").forEach((b) => {
  b.addEventListener("click", () => applyLang(b.dataset.setLang as Lang));
});

// ── 2. HEADER Y ANIMACIONES DE SCROLL ────────────────────────────────────────
// Dispositivos táctiles: los controles del vídeo se ven siempre (ver global.css).
if ("ontouchstart" in window || navigator.maxTouchPoints > 0) root.dataset.touch = "";

document.querySelectorAll<HTMLElement>("[data-year]").forEach((el) => {
  el.textContent = String(new Date().getFullYear());
});

// El header solo aparece al dejar atrás buena parte del vídeo, para que nada
// tape el vídeo CV.
const headers = document.querySelectorAll<HTMLElement>("[data-header]");
const onScroll = () => {
  const on = window.scrollY > hero.offsetHeight * 0.6;
  headers.forEach((h) => h.toggleAttribute("data-scrolled", on));
};
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

// El titular sobre el vídeo se ve unos segundos al entrar y luego deja el vídeo libre.
// (Con "reducir movimiento" no hay desvanecimiento, pero sí se oculta igual.)
setTimeout(() => hero.removeAttribute("data-intro"), 6000);

// Alternativa al scroll animado por CSS (global.css, "Scrollytelling"): solo se usa
// en navegadores sin animation-timeline. Layout.astro marca html.fx-fallback antes
// de pintar; aquí se hace el trabajo que allí hace el CSS.
if (root.classList.contains("fx-fallback")) {
  // Títulos y bloques: entran una vez, al verse (el CSS anima transform y opacity).
  const seen = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-in");
        seen.unobserve(e.target);
      });
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  document.querySelectorAll("[data-fx]").forEach((el) => seen.observe(el));

  // Portada: zoom y velo del vídeo y texto que sube y se funde, según el scroll.
  const media = hero.querySelector<HTMLElement>(".hero-fx-media")!;
  const dim = hero.querySelector<HTMLElement>(".hero-fx-dim")!;
  const text = hero.querySelector<HTMLElement>(".hero-fx-text")!;
  let queued = false;
  const paint = () => {
    queued = false;
    const p = Math.min(Math.max(window.scrollY / hero.offsetHeight, 0), 1);
    const t = Math.min(p / 0.6, 1); // el texto termina de fundirse antes que el vídeo
    media.style.transform = `scale(${1 + 0.22 * p})`;
    dim.style.opacity = String(0.78 * p);
    text.style.transform = `translateY(${-16 * t}vh)`;
    text.style.opacity = String(1 - t);
  };
  window.addEventListener(
    "scroll",
    () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(paint);
      }
    },
    { passive: true },
  );
  paint();
}

// "Expandir todo": abre o cierra todos los puestos de la experiencia a la vez.
document.querySelectorAll<HTMLButtonElement>("[data-expand-all]").forEach((btn) => {
  const jobs = btn.closest("section")!.querySelectorAll<HTMLDetailsElement>("details[data-job]");
  const label = btn.querySelector("span")!;
  const refresh = () => {
    const allOpen = [...jobs].every((d) => d.open);
    label.textContent = allOpen ? btn.dataset.labelCollapse! : btn.dataset.labelExpand!;
    btn.setAttribute("aria-expanded", String(allOpen));
  };
  btn.addEventListener("click", () => {
    const open = ![...jobs].every((d) => d.open);
    jobs.forEach((d) => (d.open = open));
    refresh();
  });
  jobs.forEach((d) => d.addEventListener("toggle", refresh));
});

// ── 3. VÍDEO CV CON SONIDO ───────────────────────────────────────────────────
// Los navegadores NO dejan que un vídeo empiece con sonido si el visitante aún
// no ha tocado la página. Por eso:
//   1. El vídeo arranca solo y en silencio.
//   2. Se intenta activar el sonido; si el navegador lo permite, suena directamente.
//   3. Si no, el primer clic, toque o tecla en la página activa el sonido y
//      reinicia el vídeo desde el principio.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let player: any = null;
let soundStarted = false;

function setHeroState(playing: boolean, muted: boolean) {
  hero.toggleAttribute("data-playing", playing);
  hero.toggleAttribute("data-muted", muted);
  heroLabels();
}
const heroPlaying = () => hero.hasAttribute("data-playing");
const heroMuted = () => hero.hasAttribute("data-muted");

async function startWithSound() {
  if (!player || soundStarted) return;
  soundStarted = true;
  try {
    await player.setCurrentTime(0);
    await player.setVolume(1);
    await player.setMuted(false);
    await player.play();
    setHeroState(true, false);
  } catch {
    soundStarted = false; // El navegador lo bloqueó: se reintenta en el siguiente gesto
  }
}

async function togglePlay() {
  if (!player) return;
  if (heroPlaying()) {
    await player.pause();
    setHeroState(false, heroMuted());
  } else {
    await player.play();
    setHeroState(true, heroMuted());
  }
}

async function toggleMute() {
  if (!player) return;
  if (!soundStarted) return startWithSound();
  const muted = heroMuted();
  await player.setMuted(!muted);
  setHeroState(heroPlaying(), !muted);
}

// Los dos reproductores (el <video> propio y el de Vimeo) se manejan con los
// mismos métodos, así que el resto del código no sabe cuál está activo.
const heroVideo = document.getElementById("hero-video") as HTMLVideoElement;

// Paso 2: intento de sonido automático. Si el navegador lo bloquea, el vídeo
// se pausa o da error; entonces se vuelve a silenciar y sigue.
async function tryAutoSound() {
  if (!player) return;
  try {
    await player.setVolume(1);
    await player.setMuted(false);
    await player.play();
    if (!(await player.getPaused()) && !(await player.getMuted())) {
      soundStarted = true;
      setHeroState(true, false);
      return;
    }
  } catch {}
  await player.setMuted(true).catch(() => {});
  await player.play().catch(() => {});
}

// Adaptador: hace que un <video> normal responda como el reproductor de Vimeo.
function htmlPlayer(v: HTMLVideoElement) {
  return {
    ready: () => Promise.resolve(),
    setVolume: async (n: number) => void (v.volume = n),
    setMuted: async (m: boolean) => void (v.muted = m),
    setCurrentTime: async (t: number) => void (v.currentTime = t),
    play: () => v.play(),
    pause: async () => v.pause(),
    getPaused: async () => v.paused,
    getMuted: async () => v.muted,
  };
}

// Plan B: si el vídeo propio no carga, se monta el iframe de Vimeo.
function loadVimeo() {
  heroVideo.remove();
  const iframe = document.createElement("iframe");
  iframe.id = "hero-iframe";
  iframe.src =
    "https://player.vimeo.com/video/1220785662?title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479&autoplay=1&loop=1&muted=1&background=1";
  iframe.style.cssText = "position:absolute;top:0;left:0;width:100%;height:100%;border:0;";
  iframe.allow = "autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media";
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  iframe.title = "Vídeo CV de Pablo Blázquez Gil";
  document.getElementById("hero-video-box")!.appendChild(iframe);

  const vimeoScript = document.createElement("script");
  vimeoScript.src = "https://player.vimeo.com/api/player.js";
  vimeoScript.async = true;
  vimeoScript.onload = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const Vimeo = (window as any).Vimeo;
    if (!Vimeo) return;
    player = new Vimeo.Player(iframe);
    soundStarted = false;
    player.ready().then(tryAutoSound);
  };
  document.head.appendChild(vimeoScript);
}

if (heroVideo) {
  player = htmlPlayer(heroVideo);
  let fellBack = false;
  const fallback = () => {
    if (fellBack) return;
    fellBack = true;
    loadVimeo();
  };
  // Error de red o de formato: respaldo. Si en 8 s no hay ni un fotograma, también.
  heroVideo.addEventListener("error", fallback);
  const timer = window.setTimeout(() => {
    if (heroVideo.readyState < 2) fallback();
  }, 8000);
  heroVideo.addEventListener("loadeddata", () => window.clearTimeout(timer), { once: true });
  tryAutoSound();
}

// Paso 3: primer gesto del visitante en cualquier parte de la página. Solo si
// el vídeo sigue a la vista: si ya ha bajado a leer, no se le pone a sonar un
// vídeo que no ve. (Los clics dentro del vídeo los gestionan sus propios botones.)
const onFirstGesture = () => {
  if (hero.getBoundingClientRect().bottom > window.innerHeight * 0.5) startWithSound();
};
window.addEventListener("pointerdown", onFirstGesture);
window.addEventListener("keydown", onFirstGesture);
$("#hero-inner").addEventListener("pointerdown", (e) => e.stopPropagation());

// Capa invisible: el primer clic activa el sonido; los siguientes pausan o reanudan.
heroLayer.addEventListener("click", () => (soundStarted ? togglePlay() : startWithSound()));
heroHint.addEventListener("click", startWithSound);
heroPlayBtn.addEventListener("click", togglePlay);
heroMuteBtn.addEventListener("click", toggleMute);

// ── 4. VISOR DE PROYECTOS (LIGHTBOX) ─────────────────────────────────────────
let currentItem: GalleryItem | null = null;
let lastFocused: HTMLElement | null = null; // para devolver el foco al cerrar
const videosBox = $("#lightbox-videos");

function fillLightbox(item: GalleryItem) {
  lightbox.setAttribute("aria-label", item.title[lang]);
  $("#lightbox-title").textContent = item.title[lang];
  $("#lightbox-desc").textContent = item.desc[lang];
}

function makeVideo(src: string, autoplay: boolean, muted: boolean, className: string) {
  const v = document.createElement("video");
  v.className = className;
  v.controls = true;
  v.autoplay = autoplay;
  v.muted = muted;
  v.playsInline = true;
  v.setAttribute("referrerpolicy", "no-referrer"); // evita que el hosting de los vídeos bloquee por referer
  const source = document.createElement("source");
  source.src = src;
  source.type = "video/mp4";
  v.appendChild(source);
  return v;
}

function openLightbox(item: GalleryItem) {
  if (item.type !== "video") return;
  // Al abrir otro vídeo, se pausa el vídeo CV para que no suenen los dos.
  player?.pause();
  setHeroState(false, heroMuted());

  videosBox.replaceChildren();
  if (item.srcs && item.srcs.length > 1) {
    videosBox.className = "grid grid-cols-1 md:grid-cols-2 gap-4 w-full";
    item.srcs.forEach((s, i) => {
      const wrap = document.createElement("div");
      wrap.className = "rounded-2xl overflow-hidden bg-black border border-[#D3DED7] shadow-2xl";
      wrap.appendChild(makeVideo(s, i === 0, i !== 0, "w-full h-full object-contain"));
      videosBox.appendChild(wrap);
    });
  } else {
    videosBox.className = "relative w-full aspect-video rounded-2xl overflow-hidden bg-black border border-[#D3DED7] shadow-2xl";
    videosBox.appendChild(makeVideo(item.src!, true, false, "w-full h-full object-contain"));
  }
  currentItem = item;
  fillLightbox(item);
  lastFocused = document.activeElement as HTMLElement | null;
  lightbox.hidden = false;
  document.body.style.overflow = "hidden"; // bloquea el scroll del fondo
  $("#lightbox-close").focus(); // el teclado y los lectores de pantalla entran en el visor
}

function closeLightbox() {
  currentItem = null;
  lightbox.hidden = true;
  videosBox.replaceChildren(); // para el vídeo y libera el reproductor
  document.body.style.overflow = "";
  lastFocused?.focus(); // vuelve a la tarjeta que se abrió
  lastFocused = null;
}

document.querySelectorAll<HTMLElement>("[data-gallery]").forEach((card) => {
  card.addEventListener("click", () => openLightbox(data.gallery[Number(card.dataset.gallery)]));
});
lightbox.addEventListener("click", closeLightbox);
$("#lightbox-body").addEventListener("click", (e) => e.stopPropagation());
$("#lightbox-close").addEventListener("click", closeLightbox);
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && currentItem) closeLightbox();
  // Mientras el visor está abierto, Tab no se escapa a la página de detrás.
  if (e.key === "Tab" && currentItem) {
    const f = [...lightbox.querySelectorAll<HTMLElement>("button, video[controls]")];
    const first = f[0], last = f[f.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  }
});

// Estado inicial de los textos según el idioma con el que arrancó la página.
applyLang(lang);
