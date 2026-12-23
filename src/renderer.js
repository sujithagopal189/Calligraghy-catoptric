(function (global) {
  'use strict';

  const Catoptric = (global.Catoptric = global.Catoptric || {});
  const { getEffectiveFocalLength, getRigFocalPoint } = Catoptric.Physics;

  class StudioRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 1280;
      this.height = 720;
      this.parchmentCache = null;
      this.uiHitboxes = [];
    }

    buildParchmentCache() {
      const off = document.createElement('canvas');
      off.width = this.width;
      off.height = this.height;
      const c = off.getContext('2d');

      // Base warm mulberry parchment gradient
      const bg = c.createRadialGradient(640, 360, 120, 640, 360, 740);
      bg.addColorStop(0, '#f5ecd9');
      bg.addColorStop(0.68, '#eadbc0');
      bg.addColorStop(1, '#d7c29e');
      c.fillStyle = bg;
      c.fillRect(0, 0, this.width, this.height);

      // Subtle paper fiber noise & calligraphic ink flecks
      let seed = 4219;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      c.strokeStyle = 'rgba(130, 102, 68, 0.05)';
      c.lineWidth = 1;
      for (let i = 0; i < 420; i++) {
        const x = rand() * this.width;
        const y = rand() * this.height;
        const len = 8 + rand() * 24;
        const ang = rand() * Math.PI * 2;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        c.stroke();
      }

      // Faint studio alignment ruling inside playfield
      c.strokeStyle = 'rgba(120, 92, 58, 0.08)';
      c.lineWidth = 1;
      for (let gx = 100; gx <= 1180; gx += 60) {
        c.beginPath();
        c.moveTo(gx, 94);
        c.lineTo(gx, 668);
        c.stroke();
      }
      for (let gy = 120; gy <= 660; gy += 60) {
        c.beginPath();
        c.moveTo(68, gy);
        c.lineTo(1212, gy);
        c.stroke();
      }

      // Outer ink border around playfield
      c.strokeStyle = 'rgba(44, 34, 24, 0.45)';
      c.lineWidth = 2;
      c.strokeRect(68, 94, 1144, 574);
      c.strokeStyle = 'rgba(184, 55, 40, 0.25)';
      c.lineWidth = 1;
      c.strokeRect(72, 98, 1136, 566);

      // Vermilion calligraphic studio seal in bottom-left of parchment
      c.save();
      c.translate(104, 634);
      c.strokeStyle = 'rgba(184, 55, 40, 0.55)';
      c.fillStyle = 'rgba(184, 55, 40, 0.09)';
      c.lineWidth = 2;
      c.fillRect(-18, -18, 36, 36);
      c.strokeRect(-18, -18, 36, 36);
      c.fillStyle = 'rgba(184, 55, 40, 0.65)';
      c.font = 'bold 16px Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('光印', 0, 1);
      c.restore();

      // Left and right wooden scroll rollers
      const drawRoller = (rx, w) => {
        const rg = c.createLinearGradient(rx, 0, rx + w, 0);
        rg.addColorStop(0, '#231710');
        rg.addColorStop(0.32, '#5c3c28');
        rg.addColorStop(0.55, '#734d34');
        rg.addColorStop(0.85, '#3b261a');
        rg.addColorStop(1, '#18100b');
        c.fillStyle = rg;
        c.fillRect(rx, 0, w, this.height);

        // Brass caps at top & bottom of roller
        const bgCap = c.createLinearGradient(rx, 0, rx + w, 0);
        bgCap.addColorStop(0, '#785a20');
        bgCap.addColorStop(0.5, '#e8c775');
        bgCap.addColorStop(1, '#684c19');
        c.fillStyle = bgCap;
        c.fillRect(rx - 2, 0, w + 4, 24);
        c.fillRect(rx - 2, this.height - 24, w + 4, 24);

        // Drop shadow onto parchment
        const sh = c.createLinearGradient(
          rx === 0 ? w : rx - 18,
          0,
          rx === 0 ? w + 18 : rx,
          0
        );
        if (rx === 0) {
          sh.addColorStop(0, 'rgba(20, 14, 10, 0.34)');
          sh.addColorStop(1, 'rgba(20, 14, 10, 0)');
          c.fillStyle = sh;
          c.fillRect(w, 0, 18, this.height);
        } else {
          sh.addColorStop(0, 'rgba(20, 14, 10, 0)');
          sh.addColorStop(1, 'rgba(20, 14, 10, 0.34)');
          c.fillStyle = sh;
          c.fillRect(rx - 18, 0, 18, this.height);
        }
      };

      drawRoller(0, 52);
      drawRoller(this.width - 52, 52);

      // Top HUD dark-wood/lacquer bar backing
      const topGrad = c.createLinearGradient(0, 0, 0, 88);
      topGrad.addColorStop(0, '#241b15');
      topGrad.addColorStop(1, '#31251c');
      c.fillStyle = topGrad;
      c.fillRect(52, 0, this.width - 104, 86);
      c.strokeStyle = 'rgba(197, 155, 67, 0.55)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(52, 86);
      c.lineTo(this.width - 52, 86);
      c.stroke();

      // Bottom subtle bar
      c.fillStyle = '#241b15';
      c.fillRect(52, 678, this.width - 104, 42);
      c.strokeStyle = 'rgba(197, 155, 67, 0.4)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(52, 678);
      c.lineTo(this.width - 52, 678);
      c.stroke();

      this.parchmentCache = off;
    }

    render(state) {
      if (!this.parchmentCache) {
        this.buildParchmentCache();
      }
      this.uiHitboxes = [];

      const ctx = this.ctx;
      ctx.save();
      ctx.drawImage(this.parchmentCache, 0, 0);

      // Ambient thermal phase atmosphere tint over playfield
      this.drawThermalAtmosphere(ctx, state);

      // Static ink-stone obstacles
      this.drawObstacles(ctx, state.obstacles);

      // Dormant spill warnings (Level 1 before containment breaks)
      this.drawDormantSpillHints(ctx, state);

      // Sunbeam Emitters
      this.drawEmitters(ctx, state.emitters, state.time);

      // Solar Receivers
      this.drawReceivers(ctx, state.receivers, state.time);

      // Traced Sunbeams
      if (state.traceResult) {
        this.drawSunbeams(ctx, state.traceResult);
      }

      // Ink-Stroke Catoptric Rigs (drawn over beam contact points cleanly)
      this.drawRigs(ctx, state);

      // Moving Blotting Ink Spills
      this.drawInkSpills(ctx, state.inkSpills, state.time);

      // Particles (sparks, sizzle, seal bursts)
      this.drawParticles(ctx, state.particles);

      // HUD Header & Footer
      this.drawHUD(ctx, state);

      // Modal overlays (Title, Help, Level Clear, Win, Lose)
      if (state.mode !== 'PLAYING' || state.showHelp) {
        this.drawOverlay(ctx, state);
      }

      ctx.restore();
    }

    drawThermalAtmosphere(ctx, state) {
      const T = state.thermalT;
      if (Math.abs(T) < 0.03) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(68, 94, 1144, 574);
      ctx.clip();

      if (T > 0) {
        // Expansion: warm amber glow
        ctx.fillStyle = `rgba(235, 138, 36, ${(T * 0.085).toFixed(3)})`;
      } else {
        // Contraction: cool slate-cyan draft
        ctx.fillStyle = `rgba(42, 116, 152, ${(Math.abs(T) * 0.095).toFixed(3)})`;
      }
      ctx.fillRect(68, 94, 1144, 574);
      ctx.restore();
    }

    drawObstacles(ctx, obstacles) {
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        ctx.save();
        if (obs.shape === 'circle') {
          const g = ctx.createRadialGradient(
            obs.x - 6,
            obs.y - 6,
            4,
            obs.x,
            obs.y,
            obs.radius
          );
          g.addColorStop(0, '#443e3a');
          g.addColorStop(0.6, '#231f1c');
          g.addColorStop(1, '#120f0d');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(197, 155, 67, 0.45)';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Inner ink pool sheen
          ctx.fillStyle = '#0e0c0f';
          ctx.beginPath();
          ctx.arc(obs.x, obs.y, obs.radius * 0.58, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Carved inkstone bar
          ctx.fillStyle = 'rgba(20, 16, 12, 0.25)';
          ctx.fillRect(obs.x + 4, obs.y + 4, obs.w, obs.h);

          const g = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.w, obs.y);
          g.addColorStop(0, '#3a342f');
          g.addColorStop(0.5, '#25211e');
          g.addColorStop(1, '#14110f');
          ctx.fillStyle = g;
          ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

          ctx.strokeStyle = '#6f5c3e';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(obs.x + 0.5, obs.y + 0.5, obs.w - 1, obs.h - 1);
        }
        ctx.restore();
      }
    }

    drawDormantSpillHints(ctx, state) {
      if (state.containmentRemaining <= 0) return;
      for (let i = 0; i < state.inkSpills.length; i++) {
        const s = state.inkSpills[i];
        if (s.active) continue;
        ctx.save();
        ctx.strokeStyle = 'rgba(30, 24, 22, 0.35)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = 'rgba(30, 24, 22, 0.55)';
        ctx.font = '600 10px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('INK VENT', s.x, s.y + 3);
        ctx.restore();
      }
    }

    drawEmitters(ctx, emitters, time) {
      for (let i = 0; i < emitters.length; i++) {
        const em = emitters[i];
        ctx.save();
        ctx.translate(em.x, em.y);
        ctx.rotate(em.angle);

        // Outer sun aperture aura
        const pulse = 0.85 + 0.15 * Math.sin(time * 3.5);
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
        aura.addColorStop(0, `rgba(255, 224, 120, ${0.75 * pulse})`);
        aura.addColorStop(1, 'rgba(255, 190, 60, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.fill();

        // Brass solar lantern housing
        ctx.fillStyle = '#2d2118';
        ctx.strokeStyle = '#d6ad52';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-18, -26, 26, 52, 6);
        ctx.fill();
        ctx.stroke();

        // Glowing slit
        ctx.fillStyle = '#fff5cf';
        ctx.fillRect(2, -21, 6, 42);

        ctx.restore();
      }
    }

    drawReceivers(ctx, receivers, time) {
      for (let i = 0; i < receivers.length; i++) {
        const rec = receivers[i];
        const ratio = Math.min(1, rec.charge);
        const activeFocus = rec.hitsThisFrame >= rec.requiredRays;

        ctx.save();
        ctx.translate(rec.x, rec.y);

        // Glow aura when focused or locked
        if (rec.locked || activeFocus) {
          const glowR = rec.locked ? 48 : 40 + 6 * Math.sin(time * 8);
          const g = ctx.createRadialGradient(0, 0, 6, 0, 0, glowR);
          g.addColorStop(
            0,
            rec.locked ? 'rgba(255, 200, 72, 0.7)' : 'rgba(255, 224, 110, 0.55)'
          );
          g.addColorStop(1, 'rgba(255, 180, 40, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, glowR, 0, Math.PI * 2);
          ctx.fill();
        }

        // Brass astrolabe base ring
        ctx.fillStyle = '#231c17';
        ctx.beginPath();
        ctx.arc(0, 0, rec.coreRadius + 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rec.locked ? '#f3cc65' : '#9c7c3e';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Progress charge arc
        if (ratio > 0) {
          ctx.beginPath();
          ctx.arc(
            0,
            0,
            rec.coreRadius + 6,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * ratio
          );
          ctx.strokeStyle = rec.locked ? '#d94c38' : '#ffd55a';
          ctx.lineWidth = 4.5;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        // Crystal solar core
        const coreGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, rec.coreRadius);
        if (rec.locked) {
          coreGrad.addColorStop(0, '#fff9de');
          coreGrad.addColorStop(0.55, '#f6b83c');
          coreGrad.addColorStop(1, '#b83728');
        } else if (activeFocus) {
          coreGrad.addColorStop(0, '#ffffff');
          coreGrad.addColorStop(0.6, '#ffd24c');
          coreGrad.addColorStop(1, '#b8761d');
        } else {
          coreGrad.addColorStop(0, '#72654c');
          coreGrad.addColorStop(1, '#312921');
        }
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(0, 0, rec.coreRadius, 0, Math.PI * 2);
        ctx.fill();

        // Ray pip counters (5 dots along outer ring)
        for (let p = 0; p < 5; p++) {
          const ang = -Math.PI / 2 + (p - 2) * 0.42;
          const px = Math.cos(ang) * (rec.coreRadius + 16);
          const py = Math.sin(ang) * (rec.coreRadius + 16);
          ctx.beginPath();
          ctx.arc(px, py, 3, 0, Math.PI * 2);
          if (rec.locked || p < rec.hitsThisFrame) {
            ctx.fillStyle = p < rec.requiredRays ? '#ffd34d' : '#fff5c0';
          } else {
            ctx.fillStyle = 'rgba(40, 32, 24, 0.55)';
          }
          ctx.fill();
        }

        // Receiver name label & percentage
        ctx.fillStyle = '#2b2016';
        ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        const statusText = rec.locked
          ? `${rec.name} ★ SEALED`
          : `${rec.name} (${Math.round(ratio * 100)}%)`;
        ctx.fillText(statusText, 0, rec.coreRadius + 30);

        ctx.restore();
      }
    }

    drawSunbeams(ctx, traceResult) {
      const { segments, inkImpacts, mirrorImpacts } = traceResult;
      ctx.save();
      ctx.lineCap = 'round';

      // Soft outer amber aura
      ctx.strokeStyle = 'rgba(255, 190, 56, 0.22)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();

      // Mid golden ray
      ctx.strokeStyle = 'rgba(255, 224, 110, 0.65)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();

      // Crisp white-gold inner core
      ctx.strokeStyle = 'rgba(255, 250, 225, 0.92)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();

      // Mirror hit glints
      for (let i = 0; i < mirrorImpacts.length; i++) {
        const m = mirrorImpacts[i];
        ctx.fillStyle = 'rgba(255, 245, 200, 0.8)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ink-blocked sizzle glints
      for (let i = 0; i < inkImpacts.length; i++) {
        const imp = inkImpacts[i];
        ctx.fillStyle = 'rgba(255, 130, 50, 0.75)';
        ctx.beginPath();
        ctx.arc(imp.x, imp.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawRigs(ctx, state) {
      const { rigs, selectedRigIndex, hoveredRigIndex, thermalT } = state;

      for (let i = 0; i < rigs.length; i++) {
        const rig = rigs[i];
        const isSelected = i === selectedRigIndex;
        const isHovered = i === hoveredRigIndex;
        const f = getEffectiveFocalLength(rig, thermalT);
        const H = rig.aperture;
        const a = 1 / (4 * f);
        const c = a * H * H * 0.5;

        ctx.save();

        // Selected rig's dynamic focal caustic indicator in world space
        if (isSelected) {
          const focal = getRigFocalPoint(rig, thermalT);
          ctx.save();
          ctx.strokeStyle =
            thermalT >= 0 ? 'rgba(214, 120, 30, 0.35)' : 'rgba(42, 118, 156, 0.38)';
          ctx.setLineDash([5, 5]);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(rig.x, rig.y);
          ctx.lineTo(focal.x, focal.y);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.beginPath();
          ctx.arc(focal.x, focal.y, 11, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.translate(rig.x, rig.y);

        // Gimbal ink-wash & brass turntable circle
        ctx.beginPath();
        ctx.arc(0, 0, H + 8, 0, Math.PI * 2);
        ctx.fillStyle = isSelected
          ? 'rgba(197, 155, 67, 0.14)'
          : isHovered
          ? 'rgba(197, 155, 67, 0.08)'
          : 'rgba(40, 30, 20, 0.04)';
        ctx.fill();
        ctx.strokeStyle = isSelected
          ? '#b83728'
          : isHovered
          ? '#c59b43'
          : 'rgba(72, 54, 34, 0.25)';
        ctx.lineWidth = isSelected ? 2.2 : 1.2;
        ctx.stroke();

        ctx.rotate(rig.angle);

        // Sample parabola curve points
        const steps = 24;
        const pts = [];
        for (let s = 0; s <= steps; s++) {
          const y = -H + (s / steps) * (2 * H);
          const x = a * y * y - c;
          pts.push({ x, y });
        }

        // Ink-brush shadow behind casing
        ctx.strokeStyle = 'rgba(20, 16, 12, 0.22)';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let s = 0; s < pts.length; s++) {
          if (s === 0) ctx.moveTo(pts[s].x - 5, pts[s].y + 3);
          else ctx.lineTo(pts[s].x - 5, pts[s].y + 3);
        }
        ctx.stroke();

        // Ebony ink-stroke rig backing
        ctx.strokeStyle = rig.blotted ? '#0c0b0d' : '#241d18';
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let s = 0; s < pts.length; s++) {
          if (s === 0) ctx.moveTo(pts[s].x - 3, pts[s].y);
          else ctx.lineTo(pts[s].x - 3, pts[s].y);
        }
        ctx.stroke();

        // Reflective parabolic gold/brass face
        ctx.strokeStyle = rig.blotted
          ? '#4b453e'
          : rig.hitsThisFrame > 0
          ? '#fff0a8'
          : '#deb658';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        for (let s = 0; s < pts.length; s++) {
          if (s === 0) ctx.moveTo(pts[s].x, pts[s].y);
          else ctx.lineTo(pts[s].x, pts[s].y);
        }
        ctx.stroke();

        // Center pivot jewel & tilt handle knob
        ctx.fillStyle = isSelected ? '#b83728' : '#7a5c28';
        ctx.beginPath();
        ctx.arc(-c - 4, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();

        // Forward aim handle knob for intuitive mouse dragging
        const handleX = H + 12;
        ctx.strokeStyle = isSelected ? 'rgba(184, 55, 40, 0.65)' : 'rgba(122, 92, 40, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(handleX, 0);
        ctx.stroke();

        ctx.fillStyle = isSelected ? '#b83728' : '#c59b43';
        ctx.beginPath();
        ctx.arc(handleX, 0, isSelected ? 6.5 : 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff5df';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.restore();

        // Rig label badge
        ctx.save();
        ctx.fillStyle = isSelected ? '#9e2619' : '#3a2d20';
        ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        const deg = Math.round(((rig.angle * 180) / Math.PI) % 360);
        const label = isSelected ? `${rig.name} [${deg}°]` : rig.name;
        ctx.fillText(label, rig.x, rig.y + H + 22);
        ctx.restore();
      }
    }

    drawInkSpills(ctx, spills, time) {
      for (let i = 0; i < spills.length; i++) {
        const s = spills[i];
        if (!s.active) continue;

        ctx.save();
        ctx.translate(s.x, s.y);

        // Organic wobbling sumi-ink puddle contour
        const lobes = 20;
        const pts = [];
        for (let k = 0; k < lobes; k++) {
          const ang = (k / lobes) * Math.PI * 2;
          const wob =
            1 +
            0.09 * Math.sin(ang * 3 + s.wobblePhase) +
            0.06 * Math.cos(ang * 5 - s.wobblePhase * 1.3);
          const r = s.radius * wob;
          pts.push({ x: Math.cos(ang) * r, y: Math.sin(ang) * r });
        }

        // Soft ink-bleed halo into parchment
        ctx.fillStyle = 'rgba(20, 18, 24, 0.22)';
        ctx.beginPath();
        for (let k = 0; k < lobes; k++) {
          const p = pts[k];
          const nx = pts[(k + 1) % lobes];
          const mx = (p.x + nx.x) * 0.54;
          const my = (p.y + nx.y) * 0.54;
          if (k === 0) ctx.moveTo(mx, my);
          else ctx.quadraticCurveTo(p.x * 1.12, p.y * 1.12, mx, my);
        }
        ctx.closePath();
        ctx.fill();

        // Main glossy sumi-ink body
        const g = ctx.createRadialGradient(-s.radius * 0.28, -s.radius * 0.28, 3, 0, 0, s.radius * 1.1);
        g.addColorStop(0, '#2a2833');
        g.addColorStop(0.5, '#121016');
        g.addColorStop(1, '#08070a');
        ctx.fillStyle = g;
        ctx.beginPath();
        for (let k = 0; k < lobes; k++) {
          const p = pts[k];
          const nx = pts[(k + 1) % lobes];
          const mx = (p.x + nx.x) * 0.5;
          const my = (p.y + nx.y) * 0.5;
          if (k === 0) ctx.moveTo(mx, my);
          else ctx.quadraticCurveTo(p.x, p.y, mx, my);
        }
        ctx.closePath();
        ctx.fill();

        // Wet specular gleam
        ctx.fillStyle = 'rgba(210, 220, 235, 0.22)';
        ctx.beginPath();
        ctx.ellipse(-s.radius * 0.3, -s.radius * 0.32, s.radius * 0.25, s.radius * 0.13, -0.5, 0, Math.PI * 2);
        ctx.fill();

        // Motion direction subtle ripple
        if (Math.hypot(s.vx, s.vy) > 4) {
          ctx.strokeStyle = 'rgba(40, 35, 42, 0.28)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, s.radius + 4 + Math.sin(time * 5 + i) * 2, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    drawParticles(ctx, particles) {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

  }

  Catoptric.Renderer = StudioRenderer;
})(window);
