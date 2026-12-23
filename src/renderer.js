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

  }

  Catoptric.Renderer = StudioRenderer;
})(window);
