/**
 * Cursor-reactive Technical HUD / Blueprint Deconstruction Hover Effect
 * Target: #intro h1
 * Lightweight Canvas + per-character CSS wireframe with zero layout shift.
 */
(function () {
    'use strict';

    const PAD = 36;
    const PROXIMITY_RADIUS = 64;
    const GLYPHS = ['░', '▒', '┼', '▪', '▫', '⌖', 'Δ', '×'];

    function initHudBlueprint() {
        const h1 = document.querySelector('#intro h1');
        if (!h1 || h1.dataset.hudInit === '1') return;

        const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (reducedMotionQuery.matches) return;

        const rawText = (h1.textContent || '').trim();
        if (!rawText) return;

        h1.dataset.hudInit = '1';
        h1.setAttribute('aria-label', rawText);
        h1.classList.add('hud-blueprint-ready');

        // Split text into words and characters without altering layout or spacing
        const fragment = document.createDocumentFragment();
        const chars = [];
        const words = rawText.split(/(\s+)/);

        let charIndex = 0;
        for (const part of words) {
            if (/^\s+$/.test(part)) {
                fragment.appendChild(document.createTextNode(part));
                continue;
            }
            const wordSpan = document.createElement('span');
            wordSpan.className = 'hud-word';
            wordSpan.setAttribute('aria-hidden', 'true');

            for (const ch of part) {
                const charSpan = document.createElement('span');
                charSpan.className = 'hud-char';
                charSpan.textContent = ch;
                charSpan.setAttribute('aria-hidden', 'true');
                wordSpan.appendChild(charSpan);

                // Pre-generate deterministic micro-pixel offsets per character
                const seed = ch.charCodeAt(0) * 31 + charIndex * 17;
                const pixels = [];
                for (let k = 0; k < 7; k++) {
                    const angle = ((seed + k * 53) % 360) * (Math.PI / 180);
                    const dist = 0.55 + ((seed + k * 29) % 45) / 100;
                    const size = 2 + ((seed + k * 13) % 2);
                    const colorSlot = k % 3; // 0: accent, 1: primary, 2: secondary
                    const phase = (seed + k * 19) % 100;
                    pixels.push({ angle, dist, size, colorSlot, phase });
                }

                chars.push({
                    el: charSpan,
                    ch,
                    hex: '0x' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'),
                    idx: charIndex,
                    intensity: 0,
                    lastCssP: -1,
                    x: 0,
                    y: 0,
                    w: 0,
                    h: 0,
                    cx: 0,
                    cy: 0,
                    pixels
                });
                charIndex++;
            }
            fragment.appendChild(wordSpan);
        }

        h1.textContent = '';
        h1.appendChild(fragment);

        const canvas = document.createElement('canvas');
        canvas.className = 'hud-blueprint-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        h1.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let dpr = Math.min(window.devicePixelRatio || 1, 2);
        let h1Rect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
        let colors = {
            accent: '93, 52, 175',
            primary: '93, 52, 175',
            secondary: '62, 137, 72'
        };

        function readThemeColors() {
            const cs = getComputedStyle(h1);
            const rootCs = getComputedStyle(document.documentElement);
            const isDark = document.body.getAttribute('data-theme') === 'dark';
            const primary = (cs.getPropertyValue('--primary-color-rgb') || rootCs.getPropertyValue('--primary-color-rgb')).trim() || '93, 52, 175';
            const secondary = (cs.getPropertyValue('--secondary-color-rgb') || rootCs.getPropertyValue('--secondary-color-rgb')).trim() || '62, 137, 72';
            const accentRaw = (cs.getPropertyValue('--accent-color-rgb') || rootCs.getPropertyValue('--accent-color-rgb')).trim();
            const accent = isDark ? (accentRaw || '255, 221, 0') : secondary;
            colors = { accent, primary, secondary };
        }

        function measureBounds() {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            const rect = h1.getBoundingClientRect();
            h1Rect = rect;

            const cw = Math.max(1, Math.ceil(rect.width + PAD * 2));
            const ch = Math.max(1, Math.ceil(rect.height + PAD * 2));
            canvas.width = Math.ceil(cw * dpr);
            canvas.height = Math.ceil(ch * dpr);
            canvas.style.width = cw + 'px';
            canvas.style.height = ch + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            for (let i = 0; i < chars.length; i++) {
                const c = chars[i];
                const cr = c.el.getBoundingClientRect();
                c.x = cr.left - rect.left + PAD;
                c.y = cr.top - rect.top + PAD;
                c.w = cr.width;
                c.h = cr.height;
                c.cx = c.x + c.w * 0.5;
                c.cy = c.y + c.h * 0.5;
            }
        }

        readThemeColors();
        measureBounds();

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(measureBounds);
        }

        let pointerX = -9999;
        let pointerY = -9999;
        let pointerActive = false;
        let rafId = null;
        let boundsStale = true;

        function distToBox(px, py, c) {
            const dx = Math.max(c.x - px, 0, px - (c.x + c.w));
            const dy = Math.max(c.y - py, 0, py - (c.y + c.h));
            return Math.hypot(dx, dy);
        }

        function drawCornerBrackets(x, y, w, h, arm, alpha, rgb) {
            const x0 = Math.round(x) + 0.5;
            const y0 = Math.round(y) + 0.5;
            const x1 = Math.round(x + w) - 0.5;
            const y1 = Math.round(y + h) - 0.5;

            ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            // Top-left
            ctx.moveTo(x0, y0 + arm);
            ctx.lineTo(x0, y0);
            ctx.lineTo(x0 + arm, y0);
            // Top-right
            ctx.moveTo(x1 - arm, y0);
            ctx.lineTo(x1, y0);
            ctx.lineTo(x1, y0 + arm);
            // Bottom-right
            ctx.moveTo(x1, y1 - arm);
            ctx.lineTo(x1, y1);
            ctx.lineTo(x1 - arm, y1);
            // Bottom-left
            ctx.moveTo(x0 + arm, y1);
            ctx.lineTo(x0, y1);
            ctx.lineTo(x0, y1 - arm);
            ctx.stroke();
        }

        function drawCrosshairs(bx, by, bw, bh, cx, cy, p, rgb) {
            const ext = 9 * p;
            const xMid = Math.round(cx) + 0.5;
            const yMid = Math.round(cy) + 0.5;

            ctx.save();
            ctx.strokeStyle = `rgba(${rgb}, ${(0.45 * p).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.setLineDash([2, 2]);
            ctx.beginPath();
            // Top & bottom center ticks
            ctx.moveTo(xMid, by - ext);
            ctx.lineTo(xMid, by + 3);
            ctx.moveTo(xMid, by + bh - 3);
            ctx.lineTo(xMid, by + bh + ext);
            // Left & right center ticks
            ctx.moveTo(bx - ext, yMid);
            ctx.lineTo(bx + 3, yMid);
            ctx.moveTo(bx + bw - 3, yMid);
            ctx.lineTo(bx + bw + ext, yMid);
            ctx.stroke();

            // Subtle inner reticle cross
            ctx.setLineDash([]);
            ctx.strokeStyle = `rgba(${rgb}, ${(0.28 * p).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(xMid - 4, yMid);
            ctx.lineTo(xMid + 4, yMid);
            ctx.moveTo(xMid, yMid - 4);
            ctx.lineTo(xMid, yMid + 4);
            ctx.stroke();
            ctx.restore();
        }

        function drawMicroPixels(c, p, now) {
            const tick = Math.floor(now / 85);
            for (let k = 0; k < c.pixels.length; k++) {
                const px = c.pixels[k];
                const flicker = ((tick + px.phase) % 7 === 0) ? 0.25 : 1;
                const alpha = p * 0.85 * flicker;
                if (alpha <= 0.04) continue;

                const rgb = px.colorSlot === 0
                    ? colors.accent
                    : (px.colorSlot === 1 ? colors.primary : colors.secondary);

                const jitter = Math.sin(now * 0.008 + px.phase) * 1.5 * p;
                const rx = c.cx + Math.cos(px.angle) * (c.w * px.dist + 5) + jitter;
                const ry = c.cy + Math.sin(px.angle) * (c.h * px.dist + 5) - jitter;

                ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
                ctx.fillRect(Math.round(rx), Math.round(ry), px.size, px.size);
            }
        }

        function drawHudReadout(c, bx, by, bw, bh, p, now) {
            const tick = Math.floor(now / 110);
            const flicker = ((tick + c.idx * 3) % 9 === 0) ? 0.45 : 0.92;
            const alpha = (p * flicker).toFixed(3);
            const glyph = GLYPHS[(tick + c.idx) % GLYPHS.length];

            ctx.save();
            ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
            ctx.textBaseline = 'bottom';
            ctx.fillStyle = `rgba(${colors.accent}, ${alpha})`;
            ctx.fillText(`${c.hex} ${glyph}`, Math.round(bx), Math.round(by - 4));

            ctx.textBaseline = 'top';
            ctx.fillStyle = `rgba(${colors.primary}, ${(p * 0.8).toFixed(3)})`;
            const coord = `${Math.round(c.cx - PAD)},${Math.round(c.cy - PAD)}`;
            ctx.fillText(coord, Math.round(bx), Math.round(by + bh + 4));
            ctx.restore();
        }

        function render(now) {
            if (boundsStale) {
                measureBounds();
                boundsStale = false;
            }

            ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);

            let anyActive = false;
            let bestChar = null;
            let bestIntensity = 0;

            for (let i = 0; i < chars.length; i++) {
                const c = chars[i];
                let target = 0;
                if (pointerActive) {
                    const d = distToBox(pointerX, pointerY, c);
                    if (d === 0) {
                        target = 1;
                    } else if (d < PROXIMITY_RADIUS) {
                        const norm = 1 - d / PROXIMITY_RADIUS;
                        target = norm * norm * 0.72;
                    }
                }

                const rate = target > c.intensity ? 0.3 : 0.16;
                c.intensity += (target - c.intensity) * rate;

                if (c.intensity < 0.008 && target === 0) {
                    c.intensity = 0;
                } else {
                    anyActive = true;
                }

                if (Math.abs(c.intensity - c.lastCssP) > 0.005 || (c.intensity === 0 && c.lastCssP !== 0)) {
                    c.el.style.setProperty('--hud-p', c.intensity.toFixed(3));
                    c.lastCssP = c.intensity;
                }

                if (c.intensity > bestIntensity) {
                    bestIntensity = c.intensity;
                    bestChar = c;
                }

                // Subtle blueprint border on secondary near-cursor characters
                if (c.intensity > 0.25 && c !== bestChar) {
                    const pad = 3 + (1 - c.intensity) * 4;
                    drawCornerBrackets(
                        c.x - pad,
                        c.y - pad,
                        c.w + pad * 2,
                        c.h + pad * 2,
                        5,
                        (c.intensity * 0.45).toFixed(3),
                        colors.primary
                    );
                }
            }

            // Full localized technical inspection box on the primary character
            if (bestChar && bestIntensity > 0.12) {
                const p = bestIntensity;
                const snapPad = 4 + (1 - p) * 7;
                const bx = bestChar.x - snapPad;
                const by = bestChar.y - snapPad;
                const bw = bestChar.w + snapPad * 2;
                const bh = bestChar.h + snapPad * 2;

                // Subtle translucent blueprint fill
                ctx.fillStyle = `rgba(${colors.accent}, ${(p * 0.07).toFixed(3)})`;
                ctx.fillRect(Math.round(bx), Math.round(by), Math.round(bw), Math.round(bh));

                // Corner brackets
                drawCornerBrackets(bx, by, bw, bh, 7, (p * 0.95).toFixed(3), colors.accent);

                // Crosshairs
                drawCrosshairs(bx, by, bw, bh, bestChar.cx, bestChar.cy, p, colors.accent);

                // Micro-pixel blocks
                drawMicroPixels(bestChar, p, now);

                // Flickering monospace glyphs & coordinates
                if (p > 0.35) {
                    drawHudReadout(bestChar, bx, by, bw, bh, p, now);
                }
            }

            if (anyActive || pointerActive) {
                rafId = requestAnimationFrame(render);
            } else {
                rafId = null;
            }
        }

        function startLoop() {
            if (rafId === null) {
                rafId = requestAnimationFrame(render);
            }
        }

        function onPointerMove(e) {
            if (e.pointerType === 'touch') return;
            const rect = h1.getBoundingClientRect();
            const margin = PROXIMITY_RADIUS + 12;
            const inside =
                e.clientX >= rect.left - margin &&
                e.clientX <= rect.right + margin &&
                e.clientY >= rect.top - margin &&
                e.clientY <= rect.bottom + margin;

            if (inside) {
                if (!pointerActive) {
                    readThemeColors();
                    boundsStale = true;
                }
                pointerX = e.clientX - rect.left + PAD;
                pointerY = e.clientY - rect.top + PAD;
                pointerActive = true;
                startLoop();
            } else if (pointerActive) {
                pointerActive = false;
                startLoop();
            }
        }

        function onPointerLeave() {
            if (pointerActive) {
                pointerActive = false;
                startLoop();
            }
        }

        window.addEventListener('pointermove', onPointerMove, { passive: true });
        document.addEventListener('pointerleave', onPointerLeave, { passive: true });
        window.addEventListener('blur', onPointerLeave, { passive: true });
        window.addEventListener('resize', () => { boundsStale = true; }, { passive: true });
        window.addEventListener('scroll', () => { boundsStale = true; }, { passive: true });

        // Observe theme attribute changes to keep canvas colors in sync
        const themeObserver = new MutationObserver(readThemeColors);
        themeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initHudBlueprint);
    } else {
        initHudBlueprint();
    }
})();
