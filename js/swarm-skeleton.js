/**
 * Autonomous Cursor Swarm + Blueprint Skeleton Hydration Engine
 * Tag layout containers with: data-swarm-target="HERO_CORE"
 */
const PortfolioSwarm = (() => {
  const AGENT_ROSTER = [
    { id: "UI_BOT",   color: "#5d34af", verb: "MOUNTING" },
    { id: "PIPE_02",  color: "#3e8948", verb: "LINKING" },
    { id: "SHDR_AI",  color: "#f97316", verb: "COMPILING" },
    { id: "SYNC_04",  color: "#0284c7", verb: "HYDRATING" },
    { id: "WORKFLOW", color: "#a855f7", verb: "DEPLOYING" },
  ];

  const MAX_FAILSAFE_MS = 3200;
  const SESSION_KEY = "portfolio_swarm_seen";

  let activeCleanup = null;
  let hasCompletedOnce = false;
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function createMask(el) {
    if (el.querySelector(":scope > .swarm-blueprint-mask")) return;
    const mask = document.createElement("div");
    mask.className = "swarm-blueprint-mask";
    mask.setAttribute("aria-hidden", "true");

    // Snapshot child geometry into detailed internal wireframe sub-blocks (CLS = 0)
    const parentRect = el.getBoundingClientRect();
    const parentArea = Math.max(1, parentRect.width * parentRect.height);
    const candidates = Array.from(
      el.querySelectorAll(
        "img, canvas, .floating-role, .side-note, .game-button, .start-hint, .timeline-bubble, .experience-card, .dialogue-box, .contact-form, .dialogue-option, .form-group, .project-image, .project-info, .achievement-icon, .achievement-info, .nav-logo, .nav-link, .nav-toggle"
      )
    );

    let blockCount = 0;
    for (const child of candidates) {
      if (blockCount >= 14) break;
      const r = child.getBoundingClientRect();
      if (r.width < 16 || r.height < 14) continue;
      const area = r.width * r.height;
      if (area / parentArea > 0.92) continue;

      const block = document.createElement("div");
      block.className = "swarm-wire-block";
      block.style.left = `${(r.left - parentRect.left).toFixed(1)}px`;
      block.style.top = `${(r.top - parentRect.top).toFixed(1)}px`;
      block.style.width = `${r.width.toFixed(1)}px`;
      block.style.height = `${r.height.toFixed(1)}px`;
      block.style.animationDelay = `${blockCount * 18}ms`;

      if (r.width >= 68 && r.height >= 24) {
        const tag = document.createElement("span");
        tag.className = "swarm-wire-tag";
        const kind = child.tagName === "IMG" ? "IMG" : child.tagName === "CANVAS" ? "VIZ" : child.tagName === "BUTTON" || child.classList.contains("game-button") ? "CTA" : "BLK";
        tag.textContent = `${kind}_${String(blockCount + 1).padStart(2, "0")}`;
        block.appendChild(tag);
      }

      mask.appendChild(block);
      blockCount++;
    }

    const label = el.dataset.swarmTarget || "NODE";
    const badge = document.createElement("span");
    badge.className = "swarm-node-badge";
    badge.textContent = `WAIT // ${label}`;
    mask.appendChild(badge);

    el.setAttribute("data-swarm-state", "skeleton");
    el.appendChild(mask);
  }

  function revealTarget(el, revealMs = 280) {
    el.setAttribute("data-swarm-state", "live");
    const mask = el.querySelector(":scope > .swarm-blueprint-mask");
    if (!mask) return Promise.resolve();
    return new Promise((resolve) => {
      mask.style.opacity = "0";
      setTimeout(() => {
        mask.remove();
        resolve();
      }, revealMs);
    });
  }

  function createAgentEl(agent) {
    const node = document.createElement("div");
    node.className = "swarm-agent";
    node.style.setProperty("--agent-color", agent.color);
    node.innerHTML = `
      <svg class="swarm-agent-pointer" viewBox="0 0 24 24" fill="${agent.color}" aria-hidden="true">
        <path d="M3 2l7.5 19 2.7-7.2L20.5 11 3 2z" stroke="#0b0b0e" stroke-width="1.5"/>
      </svg>
      <span class="swarm-agent-tag">${agent.id}</span>
    `;
    return node;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function spawnEdgePoint() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const edge = Math.floor(Math.random() * 4);
    if (edge === 0) return { x: Math.random() * Math.max(40, w - 90), y: -24 };
    if (edge === 1) return { x: w + 16, y: Math.random() * Math.max(40, h - 40) };
    if (edge === 2) return { x: Math.random() * Math.max(40, w - 90), y: h + 24 };
    return { x: -24, y: Math.random() * Math.max(40, h - 40) };
  }

  function animateMove(agentObj, targetX, targetY, durationMs, tetherLine) {
    return new Promise((resolve) => {
      const startX = agentObj.x;
      const startY = agentObj.y;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const jitterRange = vw < 768 ? 40 : 90;
      const midX = clamp((startX + targetX) / 2 + (Math.random() - 0.5) * jitterRange, 8, Math.max(16, vw - 96));
      const midY = clamp((startY + targetY) / 2 + (Math.random() - 0.5) * jitterRange, 8, Math.max(16, vh - 40));
      const startTime = performance.now();

      function tick(now) {
        if (agentObj.aborted) return resolve();
        const rawT = Math.min(1, (now - startTime) / Math.max(16, durationMs));
        const t = easeInOutCubic(rawT);
        const inv = 1 - t;

        agentObj.x = inv * inv * startX + 2 * inv * t * midX + t * t * targetX;
        agentObj.y = inv * inv * startY + 2 * inv * t * midY + t * t * targetY;
        agentObj.el.style.transform = `translate3d(${agentObj.x}px,${agentObj.y}px, 0)`;

        if (tetherLine) {
          tetherLine.setAttribute("x1", agentObj.x + 6);
          tetherLine.setAttribute("y1", agentObj.y + 6);
          tetherLine.setAttribute("x2", targetX);
          tetherLine.setAttribute("y2", targetY);
        }

        if (rawT < 1) requestAnimationFrame(tick);
        else resolve();
      }
      requestAnimationFrame(tick);
    });
  }

  function mountDock(agentCount) {
    let dock = document.querySelector(".swarm-dock");
    if (dock) {
      const statusEl = dock.querySelector("[data-swarm-status]");
      if (statusEl && !statusEl.dataset.stageLocked) {
        statusEl.textContent = `AGENTS: ${agentCount} IDLE`;
      }
      return;
    }
    dock = document.createElement("div");
    dock.className = "swarm-dock";
    dock.innerHTML = `
      <span class="swarm-dock-dot" aria-hidden="true"></span>
      <span data-swarm-status>AGENTS: ${agentCount} IDLE</span>
      <button type="button" data-swarm-replay aria-label="Replay agent swarm">REPLAY</button>
    `;
    dock.querySelector("[data-swarm-replay]").addEventListener("click", () => {
      window.SwarmSFX?.unlock();
      run({ forceFull: true });
    });
    document.body.appendChild(dock);
  }

  async function run({ forceFull = false } = {}) {
    if (activeCleanup) activeCleanup();

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const allTargets = Array.from(document.querySelectorAll("[data-swarm-target]"));
    if (!allTargets.length || reducedMotion) {
      allTargets.forEach(revealTarget);
      if (!reducedMotion) {
        mountDock(0);
      }
      document.dispatchEvent(new CustomEvent("swarm:complete", { detail: { reducedMotion } }));
      return;
    }

    const isRepeat = !forceFull && sessionStorage.getItem(SESSION_KEY) === "1";
    if (isRepeat) {
      allTargets.forEach((el) => el.setAttribute("data-swarm-state", "live"));
      mountDock(window.innerWidth < 768 ? 3 : 4);
      hasCompletedOnce = true;
      document.dispatchEvent(new CustomEvent("swarm:complete", { detail: { reducedMotion: false, skipped: true } }));
      return;
    }

    // Lower = faster swarm. 0.45 roughly halves the full intro sequence.
    const speedScale = 0.45;

    const vh = window.innerHeight;
    const vw = window.innerWidth;

    const visibleTargets = allTargets.filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });

    if (!visibleTargets.length) {
      allTargets.forEach(revealTarget);
      mountDock(vw < 768 ? 2 : 4);
      document.dispatchEvent(new CustomEvent("swarm:complete", { detail: { reducedMotion: false } }));
      return;
    }

    // Build tour targets (up to 7 evenly spaced if a page has many cards like projects.html)
    let tourTargets = visibleTargets;
    if (visibleTargets.length > 7) {
      tourTargets = [];
      const step = (visibleTargets.length - 1) / 5;
      for (let i = 0; i < 6; i++) {
        tourTargets.push(visibleTargets[Math.round(i * step)]);
      }
    }

    // Mask all targets upfront so below-the-fold sections appear in blueprint state on scroll
    allTargets.forEach(createMask);

    const stage = document.createElement("div");
    stage.className = "swarm-stage";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "swarm-tethers");
    stage.appendChild(svg);
    document.body.appendChild(stage);

    const isMobile = vw < 768;
    const agentCount = Math.min(isMobile ? 3 : 4, Math.max(1, tourTargets.length));
    const agents = AGENT_ROSTER.slice(0, agentCount).map((cfg) => {
      const start = spawnEdgePoint();
      const el = createAgentEl(cfg);
      el.style.transform = `translate3d(${start.x}px,${start.y}px, 0)`;
      stage.appendChild(el);

      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("class", "swarm-tether-line");
      svg.appendChild(line);

      return { ...cfg, ...start, el, tag: el.querySelector(".swarm-agent-tag"), line, aborted: false };
    });

    let finished = false;
    const finishAll = () => {
      if (finished) return;
      finished = true;
      agents.forEach((a) => (a.aborted = true));
      allTargets.forEach(revealTarget);
      stage.remove();
      sessionStorage.setItem(SESSION_KEY, "1");
      mountDock(agentCount);
      window.SwarmSFX?.pipelineDone();
      activeCleanup = null;
      hasCompletedOnce = true;
      document.dispatchEvent(new CustomEvent("swarm:complete", { detail: { reducedMotion: false } }));
    };

    activeCleanup = finishAll;
    // Failsafe stays generous and is no longer scaled down with the animation speed.
    const dynamicFailsafeMs = Math.max(8000, tourTargets.length * 2000 + 3000);
    const failsafeTimer = setTimeout(finishAll, dynamicFailsafeMs);

    const MOVE_MS = 750 * speedScale;
    const HYDRATE_MS = 600 * speedScale;
    const REVEAL_MS = 300 * speedScale;
    // Keep scroll waits long enough for the smooth scroll to settle, but not full-length.
    const SCROLL_MS = Math.max(420, 700 * speedScale);

    document.documentElement.style.setProperty("--swarm-hydrate-ms", `${Math.round(HYDRATE_MS)}ms`);
    document.documentElement.style.setProperty("--swarm-reveal-ms", `${Math.round(REVEAL_MS)}ms`);

    for (let i = 0; i < tourTargets.length && !finished; i++) {
      const target = tourTargets[i];
      const agent = agents[i % agents.length];

      // Auto-scroll smoothly to this play's section if it's outside the comfortable viewport
      const preRect = target.getBoundingClientRect();
      if (preRect.top < 50 || preRect.bottom > vh - 30) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        await new Promise((r) => setTimeout(r, SCROLL_MS));
        if (finished) break;
      }

      const rect = target.getBoundingClientRect();
      const rawDestX = rect.left + rect.width * 0.5;
      const rawDestY = rect.top + rect.height * 0.5;
      const destX = clamp(rawDestX, 12, Math.max(20, vw - 110));
      const destY = clamp(rawDestY, 12, Math.max(20, vh - 44));

      agent.tag.textContent = `${agent.id} // ROUTE`;
      await animateMove(agent, destX, destY, MOVE_MS, agent.line);
      if (finished) break;

      target.setAttribute("data-swarm-state", "hydrating");
      window.SwarmSFX?.lockOn();
      const badge = target.querySelector(".swarm-node-badge");
      if (badge) badge.textContent = `${agent.verb} // ${target.dataset.swarmTarget || "NODE"}`;
      agent.tag.textContent = `${agent.id} // ${agent.verb}`;

      await new Promise((r) => setTimeout(r, HYDRATE_MS));
      if (finished) break;

      window.SwarmSFX?.hydrate();
      // Pass to next play only after this part finishes building/revealing
      await revealTarget(target, REVEAL_MS);
    }

    // Scroll back to top after reaching the bottom
    if (!finished && window.scrollY > 40) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      await new Promise((r) => setTimeout(r, SCROLL_MS));
    }

    if (!finished) {
      await Promise.all(
        agents.map(async (agent) => {
          agent.line.remove();
          agent.tag.textContent = `${agent.id} // OK`;
          const exit = spawnEdgePoint();
          await animateMove(agent, exit.x, exit.y, 500 * speedScale, null);
          agent.el.style.opacity = "0";
        })
      );
    }

    clearTimeout(failsafeTimer);
    finishAll();
  }

  return {
    run,
    isDone: () => hasCompletedOnce,
  };
})();

window.PortfolioSwarm = PortfolioSwarm;
