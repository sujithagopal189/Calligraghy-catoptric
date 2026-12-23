(function (global) {
  'use strict';

  const Catoptric = (global.Catoptric = global.Catoptric || {});

  const EPS = 1e-6;
  const MAX_BOUNCES = 10;

  /**
   * Compute dynamic focal length for a rig given ambient thermal value T in [-1, +1].
   * T < 0: Contraction (steeper curvature, shorter focal length)
   * T > 0: Expansion (flatter curvature, longer focal length)
   */
  function getEffectiveFocalLength(rig, thermalT) {
    const swing = rig.thermalSwing !== undefined ? rig.thermalSwing : 0.36;
    return Math.max(85, rig.baseFocal * (1 + swing * thermalT));
  }

  /**
   * Intersect a world-space ray (ox, oy, dx, dy) with a parabolic reflector rig.
   * Local parabola: x = a * y^2 - c, for y in [-H, H], where a = 1 / (4 * f).
   * Front reflective face points toward +x_local.
   */
  function intersectParabola(ox, oy, dx, dy, rig, thermalT) {
    const f = getEffectiveFocalLength(rig, thermalT);
    const H = rig.aperture;
    const a = 1 / (4 * f);
    const c = a * H * H * 0.5;

    const cosNeg = Math.cos(-rig.angle);
    const sinNeg = Math.sin(-rig.angle);

    const rx = ox - rig.x;
    const ry = oy - rig.y;
    const px = rx * cosNeg - ry * sinNeg;
    const py = rx * sinNeg + ry * cosNeg;

    const ldx = dx * cosNeg - dy * sinNeg;
    const ldy = dx * sinNeg + dy * cosNeg;

    const A = a * ldy * ldy;
    const B = 2 * a * py * ldy - ldx;
    const C = a * py * py - c - px;

    const roots = [];
    if (Math.abs(A) < 1e-9) {
      if (Math.abs(B) > 1e-9) {
        roots.push(-C / B);
      }
    } else {
      const disc = B * B - 4 * A * C;
      if (disc >= 0) {
        const s = Math.sqrt(disc);
        roots.push((-B - s) / (2 * A), (-B + s) / (2 * A));
      }
    }

    roots.sort((u, v) => u - v);

    const cosPos = Math.cos(rig.angle);
    const sinPos = Math.sin(rig.angle);

    for (let i = 0; i < roots.length; i++) {
      const t = roots[i];
      if (t <= 0.75) continue;
      const hy = py + t * ldy;
      if (Math.abs(hy) <= H) {
        // Local normal pointing toward concave interior (+x_local)
        let lnx = 1;
        let lny = -2 * a * hy;
        const nLen = Math.hypot(lnx, lny);
        lnx /= nLen;
        lny /= nLen;

        const isFront = ldx * lnx + ldy * lny < 0;

        // World normal
        const wnx = lnx * cosPos - lny * sinPos;
        const wny = lnx * sinPos + lny * cosPos;

        return {
          t,
          x: ox + t * dx,
          y: oy + t * dy,
          nx: wnx,
          ny: wny,
          isFront: isFront && !rig.blotted,
          localY: hy
        };
      }
    }
    return null;
  }

  /**
   * Intersect a ray with a circle (x, y, radius). Returns smallest t > 0.5 or null.
   */

  Catoptric.Physics = {
    getEffectiveFocalLength
  };
})(window);
