"use strict";

// Keep the year current even when a static release spans a new year.
const currentYear = new Intl.DateTimeFormat("en", {
  year: "numeric",
  timeZone: "Europe/Amsterdam",
}).format(new Date());
document.querySelectorAll("[data-copyright-year]").forEach((element) => {
  element.textContent = currentYear;
  element.setAttribute("datetime", currentYear);
});

// Language links work without JavaScript. Preserve the section when switching.
document.querySelectorAll("[data-lang]").forEach((link) => {
  link.addEventListener("click", () => {
    const target = new URL(link.href);
    target.hash = window.location.hash;
    link.href = target.href;
  });
});

const languageMenu = document.getElementById("languages");
document.addEventListener("click", (event) => {
  if (!languageMenu.contains(event.target)) languageMenu.open = false;
});
languageMenu.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !languageMenu.open) return;
  languageMenu.open = false;
  languageMenu.querySelector("summary").focus();
});

// The Decisphere symbol: drag its bar from "wondering" to "cooking".
const play = document.getElementById("play");
const playInput = document.getElementById("play-input");
const playHint = document.getElementById("play-hint");
const flood = document.getElementById("flood");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Horizontal positions in the drawing's own units.
const BAR_WIDTH = 28;
const BAR_GAP = 17;
const BAR_START = 10;
const BAR_END = 525;
const VIEW_LEFT = -6;
const VIEW_WIDTH = 547;
const SNAP_FROM = 85;

let position = 50;
let animation = 0;

function setPosition(value) {
  position = Math.min(100, Math.max(0, value));
  const share = position / 100;
  const centre = BAR_START + (BAR_END - BAR_START) * share;
  const left = centre - BAR_WIDTH / 2;
  document.getElementById("bar").setAttribute("x", left);
  document
    .getElementById("decided-area")
    .setAttribute("width", Math.max(0, left - BAR_GAP - VIEW_LEFT));
  document
    .getElementById("undecided-area")
    .setAttribute("x", left + BAR_WIDTH + BAR_GAP);

  const root = document.documentElement;
  root.style.setProperty("--wondering", Math.round(700 - 460 * share));
  root.style.setProperty("--cooking", Math.round(240 + 460 * share));
  root.style.setProperty("--gift", Math.max(0, (share - 0.8) / 0.2));

  playInput.value = position;
  playInput.setAttribute(
    "aria-valuetext",
    position >= SNAP_FROM ? playInput.dataset.end : playInput.dataset.start,
  );
  const decided = position >= 99;
  if (decided) placeFlood();
  root.classList.toggle("is-decided", decided);
}

// The orange spreads from the middle of the symbol to the sign-up section.
function placeFlood() {
  const symbol = play.getBoundingClientRect();
  const register = document.getElementById("register").getBoundingClientRect();
  flood.style.height = `${register.top + window.scrollY}px`;
  flood.style.setProperty("--x", `${symbol.left + symbol.width / 2}px`);
  flood.style.setProperty(
    "--y",
    `${symbol.top + window.scrollY + symbol.height / 2}px`,
  );
}

function moveTo(target, duration = 350) {
  window.cancelAnimationFrame(animation);
  if (reducedMotion.matches) {
    setPosition(target);
    return Promise.resolve();
  }
  const from = position;
  const start = window.performance.now();
  return new Promise((resolve) => {
    const step = (now) => {
      const time = Math.min(1, Math.max(0, (now - start) / duration));
      setPosition(from + (target - from) * (1 - (1 - time) ** 3));
      if (time < 1) animation = window.requestAnimationFrame(step);
      else resolve();
    };
    animation = window.requestAnimationFrame(step);
  });
}

function setUpPlay() {
  let dragging = false;
  let grabOffset = 0;
  const pointerPosition = (event) => {
    const box = play.getBoundingClientRect();
    const x = VIEW_LEFT + ((event.clientX - box.left) / box.width) * VIEW_WIDTH;
    return ((x - BAR_START) / (BAR_END - BAR_START)) * 100;
  };
  const markTouched = () => {
    window.cancelAnimationFrame(animation);
    playHint.classList.add("is-used");
  };
  const release = () => {
    if (position >= SNAP_FROM && position < 100) moveTo(100, 200);
  };

  play.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    markTouched();
    // Grabbing the bar keeps it under the finger. Elsewhere, it comes to you.
    const pressed = pointerPosition(event);
    grabOffset = Math.abs(pressed - position) < 8 ? position - pressed : 0;
    if (!grabOffset) moveTo(pressed, 200).then(() => dragging || release());
    dragging = true;
    play.setPointerCapture(event.pointerId);
  });
  play.addEventListener("pointermove", (event) => {
    if (!dragging || (event.movementX === 0 && event.movementY === 0)) return;
    window.cancelAnimationFrame(animation);
    setPosition(pointerPosition(event) + grabOffset);
  });
  for (const type of ["pointerup", "pointercancel"])
    play.addEventListener(type, () => {
      dragging = false;
      release();
    });

  playInput.addEventListener("keydown", (event) => {
    const target = {
      ArrowRight: position + 10,
      ArrowUp: position + 10,
      ArrowLeft: position - 10,
      ArrowDown: position - 10,
      PageUp: position + 25,
      PageDown: position - 25,
      Home: 0,
      End: 100,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    markTouched();
    setPosition(target);
  });
  // Assistive technology can change the value without any key events.
  playInput.addEventListener("input", () => {
    markTouched();
    setPosition(Number(playInput.value));
  });
  window.addEventListener("resize", () => {
    if (position >= 99) placeFlood();
  });

  playInput.hidden = false;
  playHint.hidden = false;
  play.classList.add("is-ready");
  setPosition(50);

  // One small nudge shows that the bar moves.
  if (!reducedMotion.matches)
    window.setTimeout(async () => {
      // Registering also moves the bar, so it counts as used from then on.
      if (playHint.classList.contains("is-used")) return;
      await moveTo(66, 550);
      if (!playHint.classList.contains("is-used")) moveTo(50, 700);
    }, 900);
}

setUpPlay();

// The form also works without JavaScript, through a normal page submission.
const form = document.getElementById("register-form");
const email = document.getElementById("email");
const emailError = document.getElementById("email-error");
const registered = document.getElementById("registered");
const registeredEmail = document.getElementById("registered-email");
const registerSection = document.getElementById("register");
const registerAgain = document.getElementById("register-again");
form.noValidate = true;
registerAgain.hidden = false;

// Remembers only that this tab registered, not the address, so the
// confirmation survives a reload or a language switch.
const REGISTERED_KEY = "registered";
function rememberRegistered(value) {
  try {
    if (value) window.sessionStorage.setItem(REGISTERED_KEY, "yes");
    else window.sessionStorage.removeItem(REGISTERED_KEY);
  } catch {
    // Storage can be blocked. The confirmation still shows this time.
  }
}
function wasRegistered() {
  try {
    return window.sessionStorage.getItem(REGISTERED_KEY) === "yes";
  } catch {
    return false;
  }
}
registerSection.classList.toggle("is-registered", wasRegistered());

registerAgain.addEventListener("click", () => {
  rememberRegistered(false);
  registerSection.classList.remove("is-registered");
  // Without JavaScript the confirmation is shown by the address's #registered.
  if (window.location.hash === "#registered") window.location.hash = "register";
  form.reset();
  email.focus();
});

function clearError() {
  emailError.textContent = "";
  email.removeAttribute("aria-invalid");
}

function showError(message, invalid) {
  clearError();
  emailError.textContent = message;
  if (invalid) email.setAttribute("aria-invalid", "true");
  email.focus();
}

email.addEventListener("input", clearError);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  if (button.getAttribute("aria-disabled") === "true") return;
  email.value = email.value.trim();
  if (!email.checkValidity()) {
    showError(form.dataset.invalid, true);
    return;
  }
  clearError();
  const label = button.textContent;
  button.setAttribute("aria-disabled", "true");
  button.textContent = form.dataset.sending;
  let status = 0;
  try {
    const response = await fetch(form.action, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: new URLSearchParams(new FormData(form)),
    });
    // A page served in place of the API must not look like a saved address.
    const { result } = await response.json();
    status = result === "registered" ? 200 : response.status;
  } catch {
    status = 0;
  }
  button.removeAttribute("aria-disabled");
  button.textContent = label;
  if (status === 200) {
    registeredEmail.textContent = email.value;
    rememberRegistered(true);
    registerSection.classList.add("is-registered");
    registered.focus({ preventScroll: true });
    registered.scrollIntoView({ block: "center" });
    playHint.classList.add("is-used");
    moveTo(100, 600);
  } else if (status === 400) showError(form.dataset.invalid, true);
  else showError(form.dataset.unavailable, false);
});
