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

  function createLevel2() {
    return {
      id: 2,
      code: 'II',
      title: 'Studio II: High-Pressure Finale',
      subtitle: 'Route around cycling ink spills & align with Expansion/Contraction.',
      thermalPeriod: 11.5, // brisk thermal cycle
      containmentDuration: 0, // spills are active immediately!
      saturationRateIdle: 0.0095, // ~105s baseline before scroll saturates
      saturationRateBlocked: 0.016, // extra ink bleed when beams strike spills
      bounds: { ...PLAYFIELD_BOUNDS },
      emitters: [
        {
          id: 'em-1',
          x: 104,
          y: 175,
          angle: 0,
          rayCount: 5,
          halfSpan: 19,
          label: 'North Aperture'
        },
        {
          id: 'em-2',
          x: 1085,
          y: 635,
          angle: -Math.PI / 2,
          rayCount: 5,
          halfSpan: 19,
          label: 'South Aperture'
        }
      ],
      rigs: [
        {
          id: 'rig-1',
          name: 'Brush I',
          x: 390,
          y: 175,
          angle: 2.30, // starts between Rec 1 (2.61) and Rig 2 (2.02)
          aperture: 62,
          baseFocal: 920,
          thermalSwing: 0.40,
          minAngle: 1.4,
          maxAngle: 2.95,
          hitsThisFrame: 0,
          blotted: false
        },
        {
          id: 'rig-2',
          name: 'Brush II',
          x: 560,
          y: 410,
          angle: -0.95, // solved ~ -1.39
          aperture: 62,
          baseFocal: 820,
          thermalSwing: 0.40,
          minAngle: -2.4,
          maxAngle: 0.4,
          hitsThisFrame: 0,
          blotted: false
        },
        {
          id: 'rig-3',
          name: 'Brush III',
          x: 1085,
          y: 450,
          angle: 1.92, // solved ~ 2.356 (UP -> LEFT to Rig 4)
          aperture: 62,
          baseFocal: 950,
          thermalSwing: 0.40,
          minAngle: 1.45,
          maxAngle: 3.05,
          hitsThisFrame: 0,
          blotted: false
        },
        {
          id: 'rig-4',
          name: 'Brush IV',
          x: 750,
          y: 450,
          angle: 0.45, // solved ~ 0.96 (LEFT -> DOWN-RIGHT to Dusk Seal)
          aperture: 62,
          baseFocal: 820,
          thermalSwing: 0.40,
          minAngle: -0.2,
          maxAngle: 1.65,
          hitsThisFrame: 0,
          blotted: false
        }
      ],
      receivers: [
        {
          id: 'rec-1',
          name: 'Dawn Seal',
          x: 245,
          y: 435,
          coreRadius: 16,
          requiredRays: 4,
          charge: 0,
          chargeSpeed: 0.36,
          decaySpeed: 0.08,
          locked: false,
          hitsThisFrame: 0,
          bouncedHits: 0
        },
        {
          id: 'rec-2',
          name: 'Zenith Seal',
          x: 990,
          y: 215,
          coreRadius: 17,
          requiredRays: 4,
          charge: 0,
          chargeSpeed: 0.38,
          decaySpeed: 0.07,
          locked: false,
          hitsThisFrame: 0,
          bouncedHits: 0
        },
        {
          id: 'rec-3',
          name: 'Dusk Seal',
          x: 820,
          y: 618,
          coreRadius: 17,
          requiredRays: 4,
          charge: 0,
          chargeSpeed: 0.36,
          decaySpeed: 0.08,
          locked: false,
          hitsThisFrame: 0,
          bouncedHits: 0
        }
      ],
      obstacles: [
        // Static ink-stone blocking direct Em1 -> Rec2
        {
          shape: 'rect',
          x: 790,
          y: 105,
          w: 28,
          h: 165,
          label: 'Inkstone'
        },
        // Static circular inkwell near center-left dividing Dawn & Dusk lanes
        {
          shape: 'circle',
          x: 385,
          y: 465,
          radius: 26,
          label: 'Inkwell'
        }
      ],
      inkSpills: [
        // Patrols across Dawn Seal / Rig 1 -> Rig 2 diagonal corridor
        {
          id: 'spill-1',
          active: true,
          mode: 'patrol',
          ax: 265,
          ay: 310,
          bx: 545,
          by: 240,
          x: 265,
          y: 310,
          vx: 0,
          vy: 0,
          radius: 28,
          speed: 1.55,
          phase: 0.2,
          wobblePhase: 0,
          wobbleSpeed: 3.3
        },
        // Orbits across the Rig 2 -> Zenith Seal lane
        {
          id: 'spill-2',
          active: true,
          mode: 'orbit',
          cx: 815,
          cy: 295,
          rx: 52,
          ry: 68,
          x: 815,
          y: 295,
          vx: 0,
          vy: 0,
          radius: 28,
          speed: 1.45,
          phase: 0,
          wobblePhase: 1.1,
          wobbleSpeed: 2.9
        },
        // Bounces dynamically inside the southern courtyard (Em2/Rig4 -> Dusk Seal)
        {
          id: 'spill-3',
          active: true,
          mode: 'bounce',
          x: 915,
          y: 530,
          vx: -78,
          vy: -62,
          radius: 27,
          wobblePhase: 2.2,
          wobbleSpeed: 3.5
        }
      ]
    };
  }

  Catoptric.Levels = {
    count: 2,
    create(levelNum) {
      return levelNum === 2 ? createLevel2() : createLevel1();
    }
  };
})(window);
