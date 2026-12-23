(function (global) {
  'use strict';

  const Catoptric = (global.Catoptric = global.Catoptric || {});

  const PLAYFIELD_BOUNDS = {
    left: 68,
    top: 94,
    right: 1212,
    bottom: 668
  };

  function createLevel1() {
    return {
      id: 1,
      code: 'I',
      title: 'Studio I: Controlled Tutorial Scroll',
      subtitle: 'Master parabolic alignment before blotting ink spills begin cycling.',
      thermalPeriod: 14.0, // seconds per full Expansion <-> Contraction cycle
      containmentDuration: 55.0, // grace period before ink spills begin cycling
      saturationRateIdle: 0.022, // per second once ink spills activate
      saturationRateBlocked: 0.018, // extra saturation when beam hits ink spill
      bounds: { ...PLAYFIELD_BOUNDS },
      emitters: [
        {
          id: 'em-1',
          x: 102,
          y: 190,
          angle: 0,
          rayCount: 5,
          halfSpan: 19,
          label: 'Solar Aperture'
        }
      ],
      rigs: [
        {
          id: 'rig-1',
          name: 'Brush I',
          x: 400,
          y: 190,
          angle: 2.38, // starts slightly off-angle between Rec 1 and Rig 2
          aperture: 56,
          baseFocal: 780,
          thermalSwing: 0.38,
          minAngle: 1.45,
          maxAngle: 2.95,
          hitsThisFrame: 0,
          blotted: false
        },
        {
          id: 'rig-2',
          name: 'Brush II',
          x: 640,
          y: 450,
          angle: -0.92, // tilted away so player must aim toward Rec 2
          aperture: 58,
          baseFocal: 760,
          thermalSwing: 0.38,
          minAngle: -2.2,
          maxAngle: 0.45,
          hitsThisFrame: 0,
          blotted: false
        }
      ],
      receivers: [
        {
          id: 'rec-1',
          name: 'Dawn Seal',
          x: 300,
          y: 480,
          coreRadius: 17,
          requiredRays: 4,
          charge: 0,
          chargeSpeed: 0.36, // ~2.8s at 4/5, faster at 5/5
          decaySpeed: 0.08,
          locked: false,
          hitsThisFrame: 0,
          bouncedHits: 0
        },
        {
          id: 'rec-2',
          name: 'Noon Seal',
          x: 1010,
          y: 450,
          coreRadius: 17,
          requiredRays: 4,
          charge: 0,
          chargeSpeed: 0.34,
          decaySpeed: 0.08,
          locked: false,
          hitsThisFrame: 0,
          bouncedHits: 0
        }
      ],
      obstacles: [
        // Static ink-stone divider separating emitter lane from Rec 2
        {
          shape: 'rect',
          x: 745,
          y: 112,
          w: 28,
          h: 225,
          label: 'Inkstone'
        }
      ],
      inkSpills: [
        // Dormant until containment timer expires in Level 1
        {
          id: 'spill-1',
          active: false,
          mode: 'patrol',
          ax: 480,
          ay: 315,
          bx: 575,
          by: 345,
          x: 480,
          y: 315,
          vx: 0,
          vy: 0,
          radius: 30,
          speed: 1.45,
          phase: 0,
          wobblePhase: 0,
          wobbleSpeed: 3.1
        },
        {
          id: 'spill-2',
          active: false,
          mode: 'patrol',
          ax: 825,
          ay: 365,
          bx: 825,
          by: 540,
          x: 825,
          y: 365,
          vx: 0,
          vy: 0,
          radius: 32,
          speed: 1.65,
          phase: 1.2,
          wobblePhase: 1.5,
          wobbleSpeed: 2.7
        }
      ]
    };
  }


  Catoptric.Levels = {
    count: 1,
    create() {
      return createLevel1();
    }
  };
})(window);
