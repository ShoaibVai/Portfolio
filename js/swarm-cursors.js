/**
 * Swarm Cursors
 * A dependency-free vanilla adaptation of the "swarm of cursors" construction
 * effect by cxyax (https://github.com/cxyax/swarm-cursors-skills, MIT).
 *
 * A flock of named, coloured design-tool cursors draws a box around each
 * [data-swarm-target], types its label, then the construction sheet fades away
 * to reveal the real content. New targets are built as they scroll into view.
 * After the build the flock keeps orbiting the pointer (or a slow drift path).
 */
(() => {
  "use strict";

  const SESSION_KEY = "portfolio_swarm_cursors_seen";
  const STATE_PENDING = "pending";
  const STATE_BUILDING = "building";
  const STATE_LIVE = "live";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isMobile = () => window.innerWidth < 768;
  const cursorLimit = () => (isMobile() ? 8 : 18);
  const activeLimit = () => (isMobile() ? 4 : 9);

  const NAMES = [
    "Ada", "Linus", "Grace", "Alan", "Margaret", "Ken", "Barbara", "Dennis",
    "Radia", "Guido", "Frances", "Bjarne", "Hedy", "Tim", "Katherine", "Edsger",
    "Joan", "Donald", "Sophie", "Niklaus", "Anita", "Brian", "Mary", "Rob",
    "Ida", "Yukihiro", "Shafi", "Leslie", "Jean", "Vint", "Lynn", "Bram",
  ];

  const COLORS = [
    "#F24E1E", "#A259FF", "#1ABCFE", "#0ACF83", "#FF7262", "#FFC700",
    "#9747FF", "#E8467C", "#14AE5C", "#0D99FF", "#FF8A00", "#00B5CE",
  ];

  const ARROW_PATH =
    "M4.6 3.9 C4.2 3.1 4.9 2.4 5.7 2.8 L20.6 9.4 C21.5 9.8 21.4 11.1 20.4 11.3 L13.9 12.9 C13.4 13 13 13.4 12.9 13.9 L11.3 20.4 C11.1 21.4 9.8 21.5 9.4 20.6 Z";
  const TEXT_PATH =
    "M8.5 4.5 H10.5 Q12 4.5 12 6 Q12 4.5 13.5 4.5 H15.5 M12 6 V18 M8.5 19.5 H10.5 Q12 19.5 12 18 Q12 19.5 13.5 19.5 H15.5";
  const RESIZE_PATH =
    "M2.5 12 L7 7.5 V10.4 H17 V7.5 L21.5 12 L17 16.5 V13.6 H7 V16.5 Z";

  const HOTSPOTS = {
    arrow: [5, 3.5],
    cross: [12, 12],
    text: [12, 12],
    resizeX: [12, 12],
    resizeY: [12, 12],
  };

  /**
   * Every visible block we build. Groups are listed first in document order,
   * so their children are skipped by the greedy discovery pass below.
   */
  const AUTO_SELECTOR = [
    ".project-card",
    ".experience-card",
    ".achievement-card",
    ".timeline-item",
    ".blog-placeholder",
    ".avatar-visualizer-wrapper",
    ".side-note",
    ".floating-role",
    ".nav-logo",
    ".nav-link",
    ".nav-toggle",
    ".section-header",
    ".game-button",
    ".dialogue-option",
    ".form-group",
    ".footer p",
    ".footer a",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "p",
    "button",
    "a",
    "label",
  ].join(",");

  const SKIP_SELECTOR = [
    ".swarm-layer",
    ".swarm-dock",
    ".swarm-construct",
    ".anchored-decoration",
    ".skip-link",
    "#ping-pong-canvas",
    "#avatar-visualizer",
    "script",
    "style",
    "noscript",
  ].join(",");

  const clamp = (value, minimum, maximum) =>
    Math.max(minimum, Math.min(maximum, value));
  const randomBetween = (minimum, maximum) =>
    minimum + Math.random() * (maximum - minimum);
  const easeInOutCubic = (t) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const delay = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

  /** State ------------------------------------------------------------------ */

  let booted = false;
  let initialCompleted = false;
  let introDone = false;
  let discovered = false;
  let generation = 0;

  let layer = null;
  let guideH = null;
  let guideV = null;
  let dock = null;
  let statusEl = null;

  const cursors = [];
  const queue = [];
  const queued = new Set();
  const inFlight = new Set();
  const processed = new Set();
  const tweens = new Set();

  let activeJobs = 0;
  let guideUsers = 0;
  let pointer = null;
  let lastLockOnAt = 0;
  let lastHydrateAt = 0;

  function playLockOn() {
    const now = performance.now();
    if (now - lastLockOnAt < 120) return;
    lastLockOnAt = now;
    window.SwarmSFX?.lockOn?.();
  }

  function playHydrate() {
    const now = performance.now();
    if (now - lastHydrateAt < 90) return;
    lastHydrateAt = now;
    window.SwarmSFX?.hydrate?.();
  }
  let time = 0;
  let lastTs = 0;
  let rafId = 0;

  /** Cursor shapes ---------------------------------------------------------- */

  function shapeMarkup(shape, color) {
    const outline = 'stroke="#fff" stroke-width="1.5" stroke-linejoin="round"';
    switch (shape) {
      case "cross":
        return `<g stroke-linecap="round"><path d="M12 3.5 V20.5 M3.5 12 H20.5" stroke="#fff" stroke-width="3.6"/><path d="M12 3.5 V20.5 M3.5 12 H20.5" stroke="${color}" stroke-width="1.5"/></g>`;
      case "text":
        return `<g fill="none" stroke-linecap="round"><path d="${TEXT_PATH}" stroke="#fff" stroke-width="3.6"/><path d="${TEXT_PATH}" stroke="${color}" stroke-width="1.5"/></g>`;
      case "resizeX":
      case "resizeY":
        return `<path d="${RESIZE_PATH}" transform="${shape === "resizeY" ? "rotate(90 12 12)" : ""}" fill="${color}" ${outline}/>`;
      default:
        return `<path d="${ARROW_PATH}" fill="${color}" ${outline}/>`;
    }
  }

  /** Tweening --------------------------------------------------------------- */

  function tween(duration, onUpdate, ease = easeInOutCubic) {
    return new Promise((resolve) => {
      tweens.add({ duration, onUpdate, ease, resolve, start: null });
    });
  }

  function advanceTweens(now) {
    if (!tweens.size) return;
    for (const item of Array.from(tweens)) {
      if (item.start === null) item.start = now;
      const progress = clamp((now - item.start) / item.duration, 0, 1);
      item.onUpdate(item.ease(progress));
      if (progress >= 1) {
        tweens.delete(item);
        item.resolve();
      }
    }
  }

  /** Cursor pool ------------------------------------------------------------ */

  function makeCursor(index) {
    const edge = Math.floor(Math.random() * 4);
    let x;
    let y;
    if (edge === 0) {
      x = Math.random() * window.innerWidth;
      y = -30;
    } else if (edge === 1) {
      x = window.innerWidth + 30;
      y = Math.random() * window.innerHeight;
    } else if (edge === 2) {
      x = Math.random() * window.innerWidth;
      y = window.innerHeight + 30;
    } else {
      x = -30;
      y = Math.random() * window.innerHeight;
    }

    const fast = Math.random() < 0.25;
    return {
      id: index,
      x,
      y,
      vx: 0,
      vy: 0,
      name: NAMES[index % NAMES.length],
      color: COLORS[index % COLORS.length],
      shape: "arrow",
      press: 0,
      angle: 0,
      speed: fast ? randomBetween(420, 600) : randomBetween(180, 360),
      force: fast ? randomBetween(1400, 2200) : randomBetween(500, 1000),
      curl: randomBetween(-1, 1),
      orbit: randomBetween(70, 170),
      spin: 0,
      task: null,
      el: null,
    };
  }

  function spawnCursors() {
    const total = cursorLimit();
    for (let index = 0; index < total; index++) {
      const cursor = makeCursor(index);
      const el = document.createElement("div");
      el.className = "swarm-cursor";
      el.dataset.agent = cursor.name;
      el.innerHTML = `<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">${shapeMarkup("arrow", cursor.color)}</svg>`;
      cursor.el = el;
      layer.appendChild(el);
      cursors.push(cursor);
    }
  }

  function setShape(cursor, shape) {
    if (cursor.shape === shape) return;
    cursor.shape = shape;
    cursor.el.firstElementChild.innerHTML = shapeMarkup(shape, cursor.color);
  }

  function renderCursors() {
    for (const cursor of cursors) {
      const [hotspotX, hotspotY] = HOTSPOTS[cursor.shape] || HOTSPOTS.arrow;
      const scale = 1 - cursor.press * 0.12;
      cursor.el.style.transform = `translate3d(${cursor.x.toFixed(1)}px, ${cursor.y.toFixed(1)}px, 0)`;
      const svg = cursor.el.firstElementChild;
      svg.style.transform =
        `translate(${-hotspotX}px, ${-hotspotY}px) rotate(${cursor.shape === "arrow" ? cursor.angle : 0}deg) scale(${scale})`;
      svg.style.transformOrigin = `${hotspotX}px ${hotspotY}px`;
    }
  }

  function takeCursor() {
    const free = [];
    for (const cursor of cursors) if (!cursor.task) free.push(cursor);
    if (!free.length) return null;
    return free[Math.floor(Math.random() * free.length)];
  }

  function releaseCursor(cursor) {
    if (!cursor) return;
    cursor.task = null;
    cursor.press = 0;
    setShape(cursor, "arrow");
  }

  /** Flocking --------------------------------------------------------------- */

  function stepFlocking(dt) {
    const idle = cursors.filter((cursor) => !cursor.task);
    if (!idle.length) return;

    const center = pointer
      ? { x: pointer.x, y: pointer.y }
      : {
          x: window.innerWidth * (0.5 + 0.28 * Math.sin(time * 0.37)),
          y: window.innerHeight * (0.5 + 0.25 * Math.sin(time * 0.53 + 1)),
        };

    const orbitScale = Math.min(1, window.innerWidth / 700);
    const radius =
      135 * orbitScale * (1 + 0.18 * Math.sin(time * 0.55));
    const circulation = Math.tanh(Math.cos(time * 0.11) * 3);
    const desired = [];

    for (const cursor of idle) {
      const offsetX = cursor.x - center.x;
      const offsetY = cursor.y - center.y;
      const distance = Math.hypot(offsetX, offsetY) || 0.01;
      const normalX = offsetX / distance;
      const normalY = offsetY / distance;
      const phase = Math.atan2(offsetY, offsetX);
      const personalRadius =
        (cursor.orbit - 120) * 0.55 * orbitScale;
      const orbitRadius =
        radius * (1 + 0.3 * Math.sin(3 * phase + time * 0.7)) + personalRadius;
      const tangentialSpeed = 160 * (0.7 + cursor.spin * 0.2) * circulation;
      const radialSpeed = clamp((orbitRadius - distance) * 4, -2600, 1400);
      const curlFactor = clamp((distance - orbitRadius) / 600, 0, 1);

      desired.push([
        -normalY * tangentialSpeed +
          normalX * radialSpeed -
          normalY * cursor.curl * 400 * curlFactor,
        normalX * tangentialSpeed +
          normalY * radialSpeed +
          normalX * cursor.curl * 400 * curlFactor,
      ]);
    }

    for (let index = 0; index < idle.length; index++) {
      const cursor = idle[index];
      let neighbourX = 0;
      let neighbourY = 0;
      let neighbourWeight = 0;

      for (let otherIndex = 0; otherIndex < idle.length; otherIndex++) {
        if (otherIndex === index) continue;
        const other = idle[otherIndex];
        const distance = Math.hypot(other.x - cursor.x, other.y - cursor.y);
        if (distance > 90) continue;
        const weight = 1 - distance / 90;
        neighbourX += other.vx * weight;
        neighbourY += other.vy * weight;
        neighbourWeight += weight;
      }

      let [velocityX, velocityY] = desired[index];
      if (neighbourWeight > 0) {
        velocityX = velocityX * 0.7 + (neighbourX / neighbourWeight) * 0.3;
        velocityY = velocityY * 0.7 + (neighbourY / neighbourWeight) * 0.3;
      }

      const catchupDistance = Math.max(
        0,
        Math.hypot(cursor.x - center.x, cursor.y - center.y) - 180
      );
      const maxSpeed =
        cursor.speed * (1.3 + Math.min(3.2, catchupDistance / 90));
      const speed = Math.hypot(velocityX, velocityY);
      if (speed > maxSpeed) {
        velocityX *= maxSpeed / speed;
        velocityY *= maxSpeed / speed;
      }

      let accelerationX = (velocityX - cursor.vx) * 6;
      let accelerationY = (velocityY - cursor.vy) * 6;
      const maxAcceleration =
        cursor.force * (1.4 + Math.min(5, catchupDistance / 50));
      const acceleration = Math.hypot(accelerationX, accelerationY);
      if (acceleration > maxAcceleration) {
        accelerationX *= maxAcceleration / acceleration;
        accelerationY *= maxAcceleration / acceleration;
      }

      cursor.vx += accelerationX * dt;
      cursor.vy += accelerationY * dt;
      cursor.x += cursor.vx * dt;
      cursor.y += cursor.vy * dt;

      const margin = 14;
      if (cursor.x < margin) {
        cursor.x = margin;
        cursor.vx = Math.abs(cursor.vx) * 0.6;
      } else if (cursor.x > window.innerWidth - margin) {
        cursor.x = window.innerWidth - margin;
        cursor.vx = -Math.abs(cursor.vx) * 0.6;
      }
      if (cursor.y < margin) {
        cursor.y = margin;
        cursor.vy = Math.abs(cursor.vy) * 0.6;
      } else if (cursor.y > window.innerHeight - margin) {
        cursor.y = window.innerHeight - margin;
        cursor.vy = -Math.abs(cursor.vy) * 0.6;
      }
    }

    if (pointer) {
      const avoidanceRadius = 48;
      for (const cursor of idle) {
        const offsetX = cursor.x - pointer.x;
        const offsetY = cursor.y - pointer.y;
        const distance = Math.hypot(offsetX, offsetY) || 0.01;
        if (distance >= avoidanceRadius) continue;
        const normalX = offsetX / distance;
        const normalY = offsetY / distance;
        cursor.x = pointer.x + normalX * avoidanceRadius;
        cursor.y = pointer.y + normalY * avoidanceRadius;
        const relativeSpeed =
          cursor.vx * normalX + cursor.vy * normalY;
        if (relativeSpeed < 0) {
          cursor.vx -= normalX * relativeSpeed * 1.6;
          cursor.vy -= normalY * relativeSpeed * 1.6;
        }
        cursor.vx += normalX * 260;
        cursor.vy += normalY * 260;
      }
    }

    for (const cursor of idle) {
      if (Math.hypot(cursor.vx, cursor.vy) < 30) continue;
      const difference =
        ((Math.atan2(cursor.vy, cursor.vx) * 180) / Math.PI +
          128 -
          cursor.angle +
          540) %
          360 -
        180;
      cursor.angle += difference * Math.min(1, dt * 8);
      cursor.press = Math.max(0, cursor.press - dt * 6);
    }
  }

  /** Overlay and construction ----------------------------------------------- */

  function buildLayer() {
    layer = document.createElement("div");
    layer.className = "swarm-layer";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML =
      '<span class="swarm-guide-h"></span><span class="swarm-guide-v"></span>';
    document.body.appendChild(layer);
    guideH = layer.querySelector(".swarm-guide-h");
    guideV = layer.querySelector(".swarm-guide-v");
  }

  function buildDock() {
    dock = document.createElement("div");
    dock.className = "swarm-dock";
    dock.innerHTML =
      '<span class="swarm-dock-dot" aria-hidden="true"></span>' +
      '<span data-swarm-status></span>' +
      '<button type="button" data-swarm-replay aria-label="Replay swarm construction">REPLAY</button>';
    dock
      .querySelector("[data-swarm-replay]")
      .addEventListener("click", replay);
    document.body.appendChild(dock);
    statusEl = dock.querySelector("[data-swarm-status]");
    updateDock();
  }

  function updateDock() {
    if (!statusEl) return;
    statusEl.textContent = `AGENTS: ${cursors.length} ${
      activeJobs > 0 ? "BUILDING" : "IDLE"
    }`;
  }

  function showGuides(visible) {
    if (!layer) return;
    if (visible) {
      guideUsers += 1;
      layer.classList.add("is-guiding");
    } else {
      guideUsers = Math.max(0, guideUsers - 1);
      if (guideUsers === 0) layer.classList.remove("is-guiding");
    }
  }

  function resetGuides() {
    guideUsers = 0;
    if (layer) layer.classList.remove("is-guiding");
  }

  function updateGuides(x, y) {
    if (!guideH || !guideV) return;
    guideH.style.transform = `translate3d(0, ${y}px, 0)`;
    guideV.style.transform = `translate3d(${x}px, 0, 0)`;
  }

  function buildOverlay(target) {
    const existing = target.querySelector(":scope > .swarm-construct");
    if (existing) {
      // Cloned DOM nodes keep the markup but not the JS references we cache
      // on the element, so rebuild instead of trusting a detached copy.
      if (existing.rect && existing.size && existing.labelText && existing.caret) {
        return existing;
      }
      existing.remove();
    }
    const box = target.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return null;

    const width = target.clientWidth || box.width;
    const height = target.clientHeight || box.height;
    const inset = clamp(Math.round(Math.min(width, height) * 0.035), 3, 10);

    const overlay = document.createElement("span");
    overlay.className = "swarm-construct";
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML =
      `<span class="swarm-rect" style="left:${inset}px;top:${inset}px">` +
      ["nw", "n", "ne", "e", "se", "s", "sw", "w"]
        .map((position) => `<span class="swarm-handle ${position}"></span>`)
        .join("") +
      "</span>" +
      '<span class="swarm-size">0 × 0</span>' +
      '<span class="swarm-label"><span class="swarm-label-text"></span><i class="swarm-caret"></i></span>';

    overlay.rect = overlay.querySelector(".swarm-rect");
    overlay.size = overlay.querySelector(".swarm-size");
    overlay.labelText = overlay.querySelector(".swarm-label-text");
    overlay.caret = overlay.querySelector(".swarm-caret");
    target.appendChild(overlay);
    return overlay;
  }

  function moveCursor(cursor, destinationX, destinationY, baseDuration) {
    if (
      !Number.isFinite(destinationX) ||
      !Number.isFinite(destinationY) ||
      !Number.isFinite(cursor.x) ||
      !Number.isFinite(cursor.y)
    ) {
      console.warn("[swarm-cursors] non-finite move", {
        fromX: cursor.x,
        fromY: cursor.y,
        toX: destinationX,
        toY: destinationY,
      });
      cursor.x = Number.isFinite(destinationX) ? destinationX : window.innerWidth / 2;
      cursor.y = Number.isFinite(destinationY) ? destinationY : window.innerHeight / 2;
      return Promise.resolve();
    }

    const startX = cursor.x;
    const startY = cursor.y;
    const deltaX = destinationX - startX;
    const deltaY = destinationY - startY;
    const distance = Math.hypot(deltaX, deltaY);
    if (distance < 0.5) {
      cursor.x = destinationX;
      cursor.y = destinationY;
      return Promise.resolve();
    }

    const duration = clamp(
      baseDuration * (0.7 + Math.min(0.7, distance / 1600)),
      160,
      900
    );
    const bend =
      (Math.random() < 0.5 ? -1 : 1) *
      randomBetween(0.03, 0.1) *
      Math.min(distance, 420);
    const length = distance || 1;

    return tween(
      duration,
      (progress) => {
        const eased = progress < 0.15 ? easeInOutCubic(progress) : easeOutCubic(progress);
        const arc = Math.sin(Math.PI * eased) * bend;
        cursor.x = startX + deltaX * eased - (deltaY / length) * arc;
        cursor.y = startY + deltaY * eased + (deltaX / length) * arc;
      },
      easeInOutCubic
    ).then(() => {
      cursor.x = destinationX;
      cursor.y = destinationY;
    });
  }

  async function drawBox(target, overlay, jobGeneration, cursor) {
    let guidesShown = false;
    try {
      const rect = target.getBoundingClientRect();
      const width = target.clientWidth || rect.width;
      const height = target.clientHeight || rect.height;
      const baseX = rect.left + target.clientLeft;
      const baseY = rect.top + target.clientTop;
      const styleInset = parseFloat(overlay.rect.style.left);
      const inset = Number.isFinite(styleInset) ? styleInset : 4;
      const startX = baseX + inset;
      const startY = baseY + inset;
      const endX = baseX + Math.max(inset + 1, width - inset);
      const endY = baseY + Math.max(inset + 1, height - inset);

      setShape(cursor, "cross");
      await moveCursor(cursor, startX, startY, 300);
      if (jobGeneration !== generation) return;

      cursor.press = 1;
      playLockOn();
      showGuides(true);
      guidesShown = true;
      updateGuides(startX, startY);
      overlay.rect.classList.add("is-drawing");

      const duration = clamp(
        280 + Math.hypot(endX - startX, endY - startY) * 0.28,
        300,
        680
      );

      await tween(
        duration,
        (progress) => {
          const x = startX + (endX - startX) * progress;
          const y = startY + (endY - startY) * progress;
          cursor.x = x;
          cursor.y = y;
          const drawnWidth = Math.max(1, x - startX);
          const drawnHeight = Math.max(1, y - startY);
          overlay.rect.style.width = `${drawnWidth}px`;
          overlay.rect.style.height = `${drawnHeight}px`;
          if (drawnWidth > 22 && drawnHeight > 22) {
            overlay.classList.add("is-drawing");
          }
          overlay.size.textContent = `${Math.round(drawnWidth)} × ${Math.round(
            drawnHeight
          )}`;
          updateGuides(x, y);
        },
        easeInOutCubic
      );

      cursor.press = 0;
      showGuides(false);
      guidesShown = false;
      overlay.rect.classList.remove("is-drawing");
      overlay.rect.classList.add("is-drawn");
      overlay.classList.remove("is-drawing");
      setShape(cursor, "arrow");
      await delay(150);
    } finally {
      releaseCursor(cursor);
      if (guidesShown) showGuides(false);
    }
  }

  async function typeLabel(target, overlay, jobGeneration, cursor) {
    try {
      const rect = target.getBoundingClientRect();
      const labelX = clamp(rect.left + 18, 10, window.innerWidth - 40);
      const labelY = clamp(rect.top + 20, 10, window.innerHeight - 30);

      setShape(cursor, "text");
      await moveCursor(cursor, labelX, labelY, 260);
      if (jobGeneration !== generation) return;

      cursor.press = 1;
      await delay(60);
      cursor.press = 0;
      overlay.caret.classList.add("is-on");
      overlay.classList.add("has-label");

      const text =
        target.dataset.swarmLabel || target.dataset.swarmTarget || "NODE";
      for (const character of text) {
        if (jobGeneration !== generation || !overlay.isConnected) return;
        overlay.labelText.textContent += character;
        await delay(randomBetween(14, 30));
      }

      await delay(90);
      overlay.caret.classList.remove("is-on");
      setShape(cursor, "arrow");
      await delay(80);
    } finally {
      releaseCursor(cursor);
    }
  }

  function revealTarget(target) {
    target.setAttribute("data-swarm-state", STATE_LIVE);
    const overlay = target.querySelector(":scope > .swarm-construct");
    if (!overlay) return;
    overlay.classList.add("is-done");
    window.setTimeout(() => overlay.remove(), 420);
  }

  async function constructTarget(target, boxCursor, labelCursor) {
    const jobGeneration = generation;
    const overlay = buildOverlay(target);
    if (!overlay) {
      releaseCursor(boxCursor);
      releaseCursor(labelCursor);
      revealTarget(target);
      return;
    }

    target.setAttribute("data-swarm-state", STATE_BUILDING);

    const results = await Promise.allSettled([
      drawBox(target, overlay, jobGeneration, boxCursor),
      typeLabel(target, overlay, jobGeneration, labelCursor),
    ]);
    for (const result of results) {
      if (result.status === "rejected") {
        console.warn("[swarm-cursors] task rejected", result.reason);
      }
    }

    if (jobGeneration !== generation) return;
    await delay(140);
    if (jobGeneration !== generation) return;

    overlay.classList.add("is-done");
    target.setAttribute("data-swarm-state", STATE_LIVE);
    playHydrate();
    window.setTimeout(() => overlay.remove(), 420);
    document.dispatchEvent(
      new CustomEvent("swarm:reveal", { detail: { target } })
    );
  }

  /** Scheduling ------------------------------------------------------------- */

  function labelFor(element) {
    if (element.dataset.swarmTarget) return element.dataset.swarmTarget;
    const tag = element.tagName;
    const classes = element.classList;
    if (classes.contains("project-card")) return "PROJECT_CARD";
    if (classes.contains("experience-card")) return "EXPERIENCE";
    if (classes.contains("achievement-card")) return "ACHIEVEMENT";
    if (classes.contains("timeline-item")) return "MILESTONE";
    if (classes.contains("blog-placeholder")) return "BLOG_FEED";
    if (classes.contains("avatar-visualizer-wrapper")) return "AVATAR_CORE";
    if (classes.contains("floating-role")) return "ROLE";
    if (classes.contains("side-note")) return "NOTE";
    if (classes.contains("nav-logo")) return "LOGO";
    if (classes.contains("nav-link")) return "NAV";
    if (classes.contains("nav-toggle")) return "MENU";
    if (classes.contains("section-header")) return "SECTION";
    if (classes.contains("game-button")) return "ACTION";
    if (classes.contains("dialogue-option")) return "LINK";
    if (classes.contains("form-group")) return "FIELD";
    if (tag === "H1") return "TITLE";
    if (/^H[2-6]$/.test(tag)) return `HEADING_${tag[1]}`;
    if (tag === "P") return "TEXT";
    if (tag === "BUTTON") return "ACTION";
    if (tag === "A") return "LINK";
    if (tag === "LABEL") return "LABEL";
    return "BLOCK";
  }

  function discoverTargets() {
    if (discovered) return;
    discovered = true;

    const candidates = Array.from(document.body.querySelectorAll(AUTO_SELECTOR));
    for (const element of candidates) {
      if (element.closest(SKIP_SELECTOR)) continue;
      if (element.hasAttribute("data-swarm-build")) continue;

      const selectedAncestor = element.parentElement
        ? element.parentElement.closest("[data-swarm-build]")
        : null;
      // Hero roles sit outside the avatar sheet's clipped area, so they can be
      // built individually even when their wrapper is already a target.
      if (selectedAncestor && !element.classList.contains("floating-role")) {
        continue;
      }

      element.setAttribute("data-swarm-build", "1");
      element.dataset.swarmLabel = labelFor(element);
      if (getComputedStyle(element).position === "static") {
        element.classList.add("swarm-relative");
      }
    }
  }

  function targets() {
    return Array.from(document.querySelectorAll("[data-swarm-build]"));
  }

  function enqueue(target) {
    if (!target) return;
    if (processed.has(target) || inFlight.has(target) || queued.has(target)) {
      return;
    }
    if (target.getAttribute("data-swarm-state") === STATE_LIVE) return;
    queued.add(target);
    queue.push(target);
    pump();
  }

  function enqueueVisible() {
    const viewportHeight = window.innerHeight;
    const visible = targets()
      .filter((target) => {
        const rect = target.getBoundingClientRect();
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          rect.bottom > 0 &&
          rect.top < viewportHeight * 0.92
        );
      })
      .sort(
        (first, second) =>
          first.getBoundingClientRect().top -
          second.getBoundingClientRect().top
      );
    visible.forEach(enqueue);
  }

  function pickNextTarget() {
    if (!queue.length) return null;
    const viewportHeight = window.innerHeight;
    let bestIndex = -1;
    let bestScore = Infinity;

    for (let index = 0; index < queue.length; index++) {
      const target = queue[index];
      const rect = target.getBoundingClientRect();
      const visible = rect.bottom > 0 && rect.top < viewportHeight;
      const center = (rect.top + rect.bottom) / 2;
      // Prefer targets in the viewport, closest to its centre. Off-screen
      // targets are only built when nothing visible is waiting.
      const score = visible
        ? Math.abs(center - viewportHeight / 2)
        : 1e6 + Math.abs(center - viewportHeight / 2);
      if (score < bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    }

    const [target] = queue.splice(bestIndex, 1);
    queued.delete(target);
    return target;
  }

  function pump() {
    if (!introDone) return;

    while (queue.length && activeJobs < activeLimit()) {
      const free = cursors.filter((cursor) => !cursor.task);
      if (free.length < 2) break;

      const target = pickNextTarget();
      if (!target) break;
      if (
        processed.has(target) ||
        inFlight.has(target) ||
        target.getAttribute("data-swarm-state") === STATE_LIVE
      ) {
        continue;
      }

      const boxCursor = takeCursor();
      if (!boxCursor) break;
      boxCursor.task = true;
      boxCursor.press = 0;

      const labelCursor = takeCursor();
      if (!labelCursor) {
        releaseCursor(boxCursor);
        queued.add(target);
        queue.unshift(target);
        break;
      }
      labelCursor.task = true;
      labelCursor.press = 0;

      inFlight.add(target);
      activeJobs += 1;
      updateDock();

      constructTarget(target, boxCursor, labelCursor)
        .catch((error) => {
          console.warn("[swarm-cursors]", error);
          revealTarget(target);
        })
        .finally(() => {
          inFlight.delete(target);
          processed.add(target);
          activeJobs = Math.max(0, activeJobs - 1);
          updateDock();
          pump();
          if (activeJobs === 0) handleIdle();
        });
    }

    updateDock();
  }

  function handleIdle() {
    if (initialCompleted || !introDone) return;
    if (queue.length || activeJobs > 0) return;
    resetGuides();
    initialCompleted = true;
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch (error) {
      /* storage can be unavailable in private mode */
    }
    window.SwarmSFX?.pipelineDone?.();
    document.dispatchEvent(
      new CustomEvent("swarm:complete", { detail: { reducedMotion: false } })
    );
  }

  function observeTargets() {
    if (!("IntersectionObserver" in window)) {
      targets().forEach(enqueue);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) enqueue(entry.target);
        }
      },
      { rootMargin: "160px 0px 35% 0px", threshold: 0.01 }
    );
    targets().forEach((target) => {
      if (target.getAttribute("data-swarm-state") !== STATE_LIVE) {
        observer.observe(target);
      }
    });
  }

  function beginConstruction() {
    if (introDone) return;
    introDone = true;
    enqueueVisible();
    pump();
    updateDock();
    if (activeJobs === 0 && !queue.length) handleIdle();
  }

  /** Lifecycle -------------------------------------------------------------- */

  function bindPointer() {
    window.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType === "touch") return;
        pointer = { x: event.clientX, y: event.clientY };
      },
      { passive: true }
    );
    window.addEventListener(
      "pointerdown",
      () => window.SwarmSFX?.unlock?.(),
      { passive: true }
    );
    document.addEventListener(
      "mouseleave",
      () => {
        pointer = null;
      },
      { passive: true }
    );
  }

  function loop(now) {
    rafId = window.requestAnimationFrame(loop);
    if (document.hidden) return;
    if (!lastTs) lastTs = now;
    const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    time += dt;
    advanceTweens(now);
    stepFlocking(dt);
    renderCursors();
  }

  function startLoop() {
    if (rafId) return;
    lastTs = 0;
    rafId = window.requestAnimationFrame(loop);
  }

  function revealEverything() {
    resetGuides();
    for (const target of targets()) {
      const overlay = target.querySelector(":scope > .swarm-construct");
      if (overlay) overlay.remove();
      target.setAttribute("data-swarm-state", STATE_LIVE);
      processed.add(target);
    }
  }

  function replay() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (error) {
      /* ignore */
    }
    window.location.reload();
  }

  function init() {
    if (booted) return;
    booted = true;

    if (reduceMotion.matches) {
      revealEverything();
      document.dispatchEvent(
        new CustomEvent("swarm:complete", {
          detail: { reducedMotion: true },
        })
      );
      return;
    }

    discoverTargets();
    const items = targets();

    document.documentElement.classList.add("swarm-active");
    buildLayer();
    spawnCursors();
    bindPointer();
    startLoop();

    let seen = false;
    try {
      seen = sessionStorage.getItem(SESSION_KEY) === "1";
    } catch (error) {
      /* ignore */
    }

    if (seen) {
      revealEverything();
      introDone = true;
      initialCompleted = true;
      buildDock();
      updateDock();
      document.dispatchEvent(
        new CustomEvent("swarm:complete", {
          detail: { reducedMotion: false, skipped: true },
        })
      );
      return;
    }

    for (const target of items) {
      if (target.getAttribute("data-swarm-state") !== STATE_LIVE) {
        target.setAttribute("data-swarm-state", STATE_PENDING);
      }
    }

    // Cover every laid-out target immediately so real content never flashes
    // before its construction sheet is drawn.
    for (const target of items) buildOverlay(target);

    buildDock();
    observeTargets();
    window.setTimeout(beginConstruction, 700);
  }

  /** Public facade (main.js calls PortfolioSwarm.run) ----------------------- */

  window.SwarmCursors = {
    run: scheduleInit,
    replay,
    isDone: () => initialCompleted,
  };
  window.PortfolioSwarm = {
    run: scheduleInit,
    isDone: () => initialCompleted,
  };

  function scheduleInit() {
    window.setTimeout(init, 0);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scheduleInit, {
      once: true,
    });
  } else {
    scheduleInit();
  }
  window.addEventListener("load", scheduleInit);
})();
