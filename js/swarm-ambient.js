/**
 * Ambient Automation Layer (Post-Load)
 * 1. RPG Skill Tree Data-Packet Pulses
 * 2. Project Card Pipeline Telemetry
 * 3. XP Scroll Bar Pipeline Checkpoints
 * 4. Idle Agent Health-Check Micro-Patrol
 */
(() => {
  "use strict";

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let initialized = false;
  let patrolTimer = null;

  /* 1. RPG Skill Tree Data-Packet Pulses */
  function initSkillTreePulses() {
    const timeline = document.getElementById("timeline");
    if (!timeline || reducedMotionQuery.matches) return;

    let svg = timeline.querySelector(":scope > .skilltree-wires");
    if (!svg) {
      svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "skilltree-wires");
      svg.setAttribute("aria-hidden", "true");
      timeline.prepend(svg);
    }

    function drawWires() {
      const items = Array.from(timeline.querySelectorAll(".timeline-item"));
      if (items.length < 2) return;

      const tRect = timeline.getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${Math.max(1, tRect.width)} ${Math.max(1, tRect.height)}`);
      svg.innerHTML = "";

      for (let i = 0; i < items.length - 1; i++) {
        const a = items[i].querySelector(".timeline-bubble") || items[i];
        const b = items[i + 1].querySelector(".timeline-bubble") || items[i + 1];
        const rA = a.getBoundingClientRect();
        const rB = b.getBoundingClientRect();

        const x1 = rA.left - tRect.left + rA.width / 2;
        const y1 = rA.bottom - tRect.top;
        const x2 = rB.left - tRect.left + rB.width / 2;
        const y2 = rB.top - tRect.top;
        if (y2 <= y1) continue;

        const d = `M ${x1} ${y1} L ${x2} ${y2}`;

        const base = document.createElementNS("http://www.w3.org/2000/svg", "path");
        base.setAttribute("d", d);
        base.setAttribute("class", "skilltree-wire-base");
        svg.appendChild(base);

        const pulse = document.createElementNS("http://www.w3.org/2000/svg", "path");
        pulse.setAttribute("d", d);
        pulse.setAttribute("class", "skilltree-wire-pulse");
        pulse.dataset.fromIdx = String(i);
        pulse.dataset.toIdx = String(i + 1);
        svg.appendChild(pulse);
      }
    }

    drawWires();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(drawWires);
    }

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(drawWires, 150);
    }, { passive: true });

    let rafId = null;
    const scheduleDraw = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = null;
        drawWires();
      });
    };

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(scheduleDraw);
      ro.observe(timeline);
      timeline.querySelectorAll(".timeline-bubble").forEach((b) => ro.observe(b));
    }

    let animLoopId = null;
    const trackTransition = (durationMs = 460) => {
      if (animLoopId) cancelAnimationFrame(animLoopId);
      const start = performance.now();
      const step = (now) => {
        drawWires();
        if (now - start < durationMs) {
          animLoopId = requestAnimationFrame(step);
        } else {
          animLoopId = null;
        }
      };
      animLoopId = requestAnimationFrame(step);
    };

    const items = Array.from(timeline.querySelectorAll(".timeline-item"));
    items.forEach((item, idx) => {
      const bubble = item.querySelector(".timeline-bubble");
      if (!bubble) return;

      const setAccel = (on) => {
        svg.querySelectorAll(".skilltree-wire-pulse").forEach((p) => {
          if (Number(p.dataset.fromIdx) === idx || Number(p.dataset.toIdx) === idx) {
            p.classList.toggle("wire-accelerated", on);
          }
        });
      };

      bubble.addEventListener("mouseenter", () => {
        setAccel(true);
        trackTransition(460);
      });
      bubble.addEventListener("mouseleave", () => {
        setAccel(false);
        trackTransition(460);
      });
      bubble.addEventListener("click", () => {
        trackTransition(460);
      });
      bubble.addEventListener("transitionend", scheduleDraw);
    });
  }

  /* 2. Project Card Pipeline Telemetry */
  function initProjectTelemetry() {
    const cards = document.querySelectorAll(".project-card");
    if (!cards.length) return;

    cards.forEach((card) => {
      if (card.querySelector(".project-telemetry")) return;
      const typeEl = card.querySelector(".project-type");
      const firstBadge = card.querySelector(".tech-badge");
      const rawType = typeEl ? typeEl.textContent.split("|")[0].trim().toUpperCase() : "APP";
      const engine = firstBadge ? firstBadge.textContent.trim().toUpperCase() : "CORE";

      const strip = document.createElement("div");
      strip.className = "project-telemetry";
      strip.setAttribute("aria-hidden", "true");
      strip.textContent = `TRIGGER / ${rawType} -> ${engine} -> STATUS: SHIPPED`;
      card.appendChild(strip);
    });
  }

  /* 3. XP Scroll Bar Pipeline Checkpoints (disabled per user request) */
  function initXpPipelineBar() {
    const existing = document.querySelector(".xp-pipeline-bar");
    if (existing) existing.remove();
    return;

    const bar = document.createElement("div");
    bar.className = "xp-pipeline-bar";
    bar.setAttribute("aria-hidden", "true");
    const fill = document.createElement("div");
    fill.className = "xp-pipeline-fill";
    bar.appendChild(fill);
    document.body.appendChild(bar);

    let ticking = false;

    function getStageLabel(pct) {
      const skillsEl = document.getElementById("skills");
      const expEl = document.getElementById("experience");
      const contactEl = document.getElementById("contact");

      if (skillsEl && expEl && contactEl) {
        const y = window.scrollY + window.innerHeight * 0.35;
        if (y >= contactEl.offsetTop) return "04_DEPLOY";
        if (y >= expEl.offsetTop) return "03_BUILDS";
        if (y >= skillsEl.offsetTop) return "02_SKILLS";
        return "01_INIT";
      }

      if (pct >= 0.75) return "04_DEPLOY";
      if (pct >= 0.5) return "03_BUILDS";
      if (pct >= 0.25) return "02_SKILLS";
      return "01_INIT";
    }

    function updateProgress() {
      ticking = false;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      fill.style.width = `${(pct * 100).toFixed(1)}%`;

      const statusEl = document.querySelector(".swarm-dock [data-swarm-status]");
      if (statusEl) {
        statusEl.dataset.stageLocked = "1";
        statusEl.textContent = `STAGE: ${getStageLabel(pct)}`;
      }
    }

    window.addEventListener("scroll", () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateProgress);
      }
    }, { passive: true });

    updateProgress();
  }

  /* 4. Idle Agent Health-Check Micro-Patrol */
  function initIdlePatrol() {
    if (reducedMotionQuery.matches || patrolTimer) return;

    const PATROL_INTERVAL_MS = 18000;

    function animateCursor(el, x0, y0, x1, y1, ms) {
      return new Promise((resolve) => {
        const start = performance.now();
        function step(now) {
          const t = Math.min(1, (now - start) / ms);
          const ease = 1 - Math.pow(1 - t, 3);
          const x = x0 + (x1 - x0) * ease;
          const y = y0 + (y1 - y0) * ease;
          el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
          if (t < 1) requestAnimationFrame(step);
          else resolve();
        }
        requestAnimationFrame(step);
      });
    }

    async function runPatrol() {
      if (document.hidden || reducedMotionQuery.matches) return;
      const dock = document.querySelector(".swarm-dock");
      if (!dock) return;

      const candidates = Array.from(
        document.querySelectorAll(".experience-card, .project-card, .achievement-card, .timeline-bubble, .dialogue-box, .blog-placeholder")
      ).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.top >= 40 && r.top < window.innerHeight - 60;
      });

      if (!candidates.length) return;
      const target = candidates[Math.floor(Math.random() * candidates.length)];
      const tRect = target.getBoundingClientRect();
      const dRect = dock.getBoundingClientRect();

      const startX = dRect.left + dRect.width / 2;
      const startY = dRect.top + dRect.height / 2;
      const destX = Math.min(window.innerWidth - 90, Math.max(16, tRect.right - 28));
      const destY = Math.min(window.innerHeight - 40, Math.max(16, tRect.top + 10));

      const stage = document.createElement("div");
      stage.className = "swarm-patrol-stage";
      const cursor = document.createElement("div");
      cursor.className = "swarm-agent";
      cursor.style.setProperty("--agent-color", "#2ed573");
      cursor.innerHTML = `
        <svg class="swarm-agent-pointer" viewBox="0 0 24 24" fill="#2ed573" aria-hidden="true">
          <path d="M3 2l7.5 19 2.7-7.2L20.5 11 3 2z" stroke="#0b0b0e" stroke-width="1.5"/>
        </svg>
        <span class="swarm-agent-tag">PING</span>
      `;
      cursor.style.transform = `translate3d(${startX}px, ${startY}px, 0)`;

      const badge = document.createElement("div");
      badge.className = "swarm-patrol-ping";
      badge.textContent = "200 OK";
      badge.style.left = `${Math.max(8, destX - 42)}px`;
      badge.style.top = `${Math.max(8, destY - 22)}px`;

      stage.appendChild(cursor);
      stage.appendChild(badge);
      document.body.appendChild(stage);

      await animateCursor(cursor, startX, startY, destX, destY, 480);
      badge.classList.add("is-visible");
      window.SwarmSFX?.pingOk();

      await new Promise((r) => setTimeout(r, 950));
      badge.classList.remove("is-visible");
      await animateCursor(cursor, destX, destY, startX, startY, 420);
      stage.remove();
    }

    patrolTimer = setInterval(runPatrol, PATROL_INTERVAL_MS);
  }

  function boot() {
    if (initialized) return;
    initialized = true;
    initSkillTreePulses();
    initProjectTelemetry();
    initXpPipelineBar();
    initIdlePatrol();
  }

  document.addEventListener("swarm:complete", boot);
  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      if (!initialized && (window.PortfolioSwarm?.isDone() || reducedMotionQuery.matches)) {
        boot();
      }
    }, 3500);
  });
})();
