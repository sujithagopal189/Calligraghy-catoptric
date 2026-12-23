(function (global) {
  'use strict';

  const Catoptric = (global.Catoptric = global.Catoptric || {});
  const { traceSunbeams, updateInkSpills } = Catoptric.Physics;
  const AudioEngine = Catoptric.Audio;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function wrapAngleDelta(delta) {
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    return delta;
  }

  class CatoptricGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.renderer = new Catoptric.Renderer(this.canvas);

      this.btnLevel1 = document.getElementById('btn-level-1');
      this.btnLevel2 = document.getElementById('btn-level-2');
      this.btnRestart = document.getElementById('btn-restart');
      this.btnHelp = document.getElementById('btn-help');
      this.btnMute = document.getElementById('btn-mute');

      this.keys = new Set();
      this.dragState = null;
      this.lastFrameTime = 0;

      this.state = {
        mode: 'TITLE', // 'TITLE' | 'PLAYING' | 'LEVEL_CLEAR' | 'WIN' | 'LOSE'
        showHelp: false,
        currentLevelNum: 1,
        level: null,
        emitters: [],
        rigs: [],
        receivers: [],
        obstacles: [],
        inkSpills: [],
        bounds: null,
        selectedRigIndex: 0,
        hoveredRigIndex: -1,
        time: 0,
        elapsed: 0,
        thermalT: 0,
        containmentRemaining: 0,
        inkSaturation: 0,
        activeBeamBlocked: false,
        traceResult: null,
        particles: []
      };

      this.loadLevel(1, 'TITLE');
      this.bindEvents();
      this.updateToolbarUI();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    loadLevel(levelNum, targetMode = 'PLAYING') {
      const lvl = Catoptric.Levels.create(levelNum);
      this.state.currentLevelNum = lvl.id;
      this.state.level = lvl;
      this.state.emitters = lvl.emitters;
      this.state.rigs = lvl.rigs;
      this.state.receivers = lvl.receivers;
      this.state.obstacles = lvl.obstacles;
      this.state.inkSpills = lvl.inkSpills;
      this.state.bounds = lvl.bounds;

      this.state.selectedRigIndex = 0;
      this.state.hoveredRigIndex = -1;
      this.state.time = 0;
      this.state.elapsed = 0;
      this.state.thermalT = 0;
      this.state.containmentRemaining = lvl.containmentDuration;
      this.state.inkSaturation = 0;
      this.state.activeBeamBlocked = false;
      this.state.particles = [];
      this.state.mode = targetMode;
      this.state.showHelp = false;
      this.dragState = null;

      this.state.traceResult = traceSunbeams(this.state);
      this.updateToolbarUI();
    }

    restartCurrent() {
      AudioEngine.unlock();
      this.loadLevel(this.state.currentLevelNum, 'PLAYING');
    }

    updateToolbarUI() {
      this.btnLevel1.classList.toggle('active', this.state.currentLevelNum === 1);
      this.btnLevel2.classList.toggle('active', this.state.currentLevelNum === 2);
      this.btnHelp.classList.toggle('active', this.state.showHelp);
      this.btnMute.textContent = AudioEngine.muted ? 'Sound: Off' : 'Sound: On';
    }

    toCanvasCoords(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * 1280,
        y: ((clientY - rect.top) / rect.height) * 720
      };
    }

    findRigAt(x, y) {
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let i = 0; i < this.state.rigs.length; i++) {
        const r = this.state.rigs[i];
        const d = Math.hypot(x - r.x, y - r.y);
        if (d <= r.aperture + 26 && d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      return bestIdx;
    }

    setRigAngle(rig, newAngle) {
      const clamped = clamp(newAngle, rig.minAngle, rig.maxAngle);
      if (Math.abs(clamped - rig.angle) > 0.004) {
        AudioEngine.playTiltTick((clamped - rig.minAngle) / Math.max(0.1, rig.maxAngle - rig.minAngle));
      }
      rig.angle = clamped;
    }

    spawnParticles(x, y, color, count, speed = 70, life = 0.5) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.85);
        this.state.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2.2 + Math.random() * 2.8,
          color,
          life,
          maxLife: life
        });
      }
    }

    handleModalButton(id) {
      AudioEngine.unlock();
      if (id === 'close-help') {
        this.state.showHelp = false;
        this.updateToolbarUI();
      } else if (id === 'start-l1' || id === 'replay-l1') {
        this.loadLevel(1, 'PLAYING');
      } else if (id === 'start-l2' || id === 'next-level') {
        this.loadLevel(2, 'PLAYING');
      } else if (id === 'restart-current') {
        this.restartCurrent();
      }
    }

    bindEvents() {
      this.btnLevel1.addEventListener('click', () => {
        AudioEngine.unlock();
        this.loadLevel(1, 'PLAYING');
      });
      this.btnLevel2.addEventListener('click', () => {
        AudioEngine.unlock();
        this.loadLevel(2, 'PLAYING');
      });
      this.btnRestart.addEventListener('click', () => this.restartCurrent());
      this.btnHelp.addEventListener('click', () => {
        AudioEngine.unlock();
        this.state.showHelp = !this.state.showHelp;
        this.updateToolbarUI();
      });
      this.btnMute.addEventListener('click', () => {
        AudioEngine.toggleMute();
        if (!AudioEngine.muted) AudioEngine.unlock();
        this.updateToolbarUI();
      });

      this.canvas.addEventListener('mousedown', (e) => {
        AudioEngine.unlock();
        const pt = this.toCanvasCoords(e.clientX, e.clientY);

        // Check modal buttons first if overlay visible
        if (this.state.mode !== 'PLAYING' || this.state.showHelp) {
          const hit = this.renderer.uiHitboxes.find(
            (b) => pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h
          );
          if (hit) {
            this.handleModalButton(hit.id);
          }
          return;
        }

        const rigIdx = this.findRigAt(pt.x, pt.y);
        if (rigIdx !== -1) {
          if (this.state.selectedRigIndex !== rigIdx) {
            this.state.selectedRigIndex = rigIdx;
            AudioEngine.playSelect();
          }
          const rig = this.state.rigs[rigIdx];
          const knobX = rig.x + Math.cos(rig.angle) * (rig.aperture + 12);
          const knobY = rig.y + Math.sin(rig.angle) * (rig.aperture + 12);
          const onKnob = Math.hypot(pt.x - knobX, pt.y - knobY) < 18;
          const distCenter = Math.hypot(pt.x - rig.x, pt.y - rig.y);

          this.dragState = {
            rigIndex: rigIdx,
            directKnob: onKnob,
            linearFallback: !onKnob && distCenter < 14,
            startX: pt.x,
            startPointerAngle: Math.atan2(pt.y - rig.y, pt.x - rig.x),
            startRigAngle: rig.angle
          };
        }
      });

      window.addEventListener('mousemove', (e) => {
        const pt = this.toCanvasCoords(e.clientX, e.clientY);
        if (this.dragState && this.state.mode === 'PLAYING' && !this.state.showHelp) {
          const rig = this.state.rigs[this.dragState.rigIndex];
          if (this.dragState.directKnob) {
            const targetAng = Math.atan2(pt.y - rig.y, pt.x - rig.x);
            const diff = wrapAngleDelta(targetAng - rig.angle);
            this.setRigAngle(rig, rig.angle + diff);
          } else if (this.dragState.linearFallback) {
            const dx = pt.x - this.dragState.startX;
            this.setRigAngle(rig, this.dragState.startRigAngle + dx * 0.01);
          } else {
            const curAng = Math.atan2(pt.y - rig.y, pt.x - rig.x);
            const delta = wrapAngleDelta(curAng - this.dragState.startPointerAngle);
            this.setRigAngle(rig, this.dragState.startRigAngle + delta);
          }
          return;
        }

        if (this.state.mode === 'PLAYING' && !this.state.showHelp) {
          this.state.hoveredRigIndex = this.findRigAt(pt.x, pt.y);
          this.canvas.style.cursor = this.state.hoveredRigIndex !== -1 ? 'grab' : 'crosshair';
        } else {
          const hit = this.renderer.uiHitboxes.some(
            (b) => pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h
          );
          this.canvas.style.cursor = hit ? 'pointer' : 'default';
        }
      });

      window.addEventListener('mouseup', () => {
        if (this.dragState) {
          this.dragState = null;
          this.canvas.style.cursor = this.state.hoveredRigIndex !== -1 ? 'grab' : 'crosshair';
        }
      });

      this.canvas.addEventListener(
        'wheel',
        (e) => {
          if (this.state.mode !== 'PLAYING' || this.state.showHelp) return;
          e.preventDefault();
          AudioEngine.unlock();
          const pt = this.toCanvasCoords(e.clientX, e.clientY);
          const hovered = this.findRigAt(pt.x, pt.y);
          const idx = hovered !== -1 ? hovered : this.state.selectedRigIndex;
          if (idx >= 0 && idx < this.state.rigs.length) {
            this.state.selectedRigIndex = idx;
            const rig = this.state.rigs[idx];
            const step = e.shiftKey ? 0.012 : 0.04;
            this.setRigAngle(rig, rig.angle + (e.deltaY > 0 ? step : -step));
          }
        },
        { passive: false }
      );

      window.addEventListener('keydown', (e) => {
        const key = e.key.toLowerCase();
        this.keys.add(key);

        if (key === 'r') {
          e.preventDefault();
          this.restartCurrent();
          return;
        }
        if (key === 'h') {
          e.preventDefault();
          AudioEngine.unlock();
          this.state.showHelp = !this.state.showHelp;
          this.updateToolbarUI();
          return;
        }
        if (key === 'm') {
          e.preventDefault();
          AudioEngine.toggleMute();
          this.updateToolbarUI();
          return;
        }

        if (key === ' ' || key === 'enter') {
          if (this.state.showHelp) {
            this.state.showHelp = false;
            this.updateToolbarUI();
            return;
          }
          if (this.state.mode === 'TITLE') {
            e.preventDefault();
            AudioEngine.unlock();
            this.loadLevel(1, 'PLAYING');
            return;
          }
          if (this.state.mode === 'LEVEL_CLEAR') {
            e.preventDefault();
            AudioEngine.unlock();
            this.loadLevel(2, 'PLAYING');
            return;
          }
          if (this.state.mode === 'LOSE') {
            e.preventDefault();
            this.restartCurrent();
            return;
          }
        }

        if (this.state.mode !== 'PLAYING' || this.state.showHelp) return;

        if (key === 'tab') {
          e.preventDefault();
          this.state.selectedRigIndex =
            (this.state.selectedRigIndex + 1) % this.state.rigs.length;
          AudioEngine.playSelect();
        } else if (key >= '1' && key <= '4') {
          const idx = Number(key) - 1;
          if (idx < this.state.rigs.length) {
            this.state.selectedRigIndex = idx;
            AudioEngine.playSelect();
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.key.toLowerCase());
      });
    }

  }
})(window);
