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
  function intersectCircle(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const t1 = (-b - s) * 0.5;
    const t2 = (-b + s) * 0.5;
    if (t1 > 0.5) return t1;
    if (t2 > 0.5) return t2;
    return null;
  }

  /**
   * Intersect a ray with an axis-aligned rectangle (x, y, w, h).
   */
  function intersectRect(ox, oy, dx, dy, rect) {
    const invX = Math.abs(dx) > EPS ? 1 / dx : 1e12;
    const invY = Math.abs(dy) > EPS ? 1 / dy : 1e12;

    const t1 = (rect.x - ox) * invX;
    const t2 = (rect.x + rect.w - ox) * invX;
    const t3 = (rect.y - oy) * invY;
    const t4 = (rect.y + rect.h - oy) * invY;

    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));

    if (tmax < 0.5 || tmin > tmax) return null;
    const t = tmin > 0.5 ? tmin : tmax;
    return t > 0.5 ? t : null;
  }

  /**
   * Intersect a ray with the playfield boundary box.
   */
  function intersectBounds(ox, oy, dx, dy, bounds) {
    let minT = Infinity;
    if (dx > EPS) minT = Math.min(minT, (bounds.right - ox) / dx);
    else if (dx < -EPS) minT = Math.min(minT, (bounds.left - ox) / dx);

    if (dy > EPS) minT = Math.min(minT, (bounds.bottom - oy) / dy);
    else if (dy < -EPS) minT = Math.min(minT, (bounds.top - oy) / dy);

    return minT > 0.5 && isFinite(minT) ? minT : 2000;
  }

  /**
   * Compute world-space focal point of a rig for UI caustic hint.
   */
  function getRigFocalPoint(rig, thermalT) {
    const f = getEffectiveFocalLength(rig, thermalT);
    const H = rig.aperture;
    const a = 1 / (4 * f);
    const c = a * H * H * 0.5;
    const dist = f - c;
    return {
      x: rig.x + Math.cos(rig.angle) * dist,
      y: rig.y + Math.sin(rig.angle) * dist,
      focalLength: f
    };
  }

  /**
   * Trace all emitter sunbeams across the studio, returning beam segments,
   * hit sparks, ink-block collisions, and receiver ray hit counts.
   */

  Catoptric.Physics = {
    getEffectiveFocalLength,
    getRigFocalPoint
  };
})(window);
