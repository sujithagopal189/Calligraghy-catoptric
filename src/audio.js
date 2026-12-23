(function (global) {
  'use strict';

  const Catoptric = (global.Catoptric = global.Catoptric || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastTickAt = 0;
      this.lastSizzleAt = 0;
    }

    unlock() {
      if (this.muted) return;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

  }

  Catoptric.Audio = new SoundEngine();
})(window);
