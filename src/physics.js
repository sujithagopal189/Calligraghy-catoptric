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
  function traceSunbeams(state) {
    const { emitters, rigs, receivers, obstacles, inkSpills, bounds, thermalT } = state;

    // Reset per-frame hit counters
    for (let i = 0; i < receivers.length; i++) {
      receivers[i].hitsThisFrame = 0;
      receivers[i].bouncedHits = 0;
    }
    for (let i = 0; i < rigs.length; i++) {
      rigs[i].hitsThisFrame = 0;
    }

    const segments = [];
    const inkImpacts = [];
    const mirrorImpacts = [];

    for (let eIdx = 0; eIdx < emitters.length; eIdx++) {
      const em = emitters[eIdx];
      const rayCount = em.rayCount || 5;
      const halfSpan = em.halfSpan || 22;
      const dirX = Math.cos(em.angle);
      const dirY = Math.sin(em.angle);
      const perpX = -dirY;
      const perpY = dirX;

      for (let rIdx = 0; rIdx < rayCount; rIdx++) {
        const frac = rayCount === 1 ? 0 : (rIdx / (rayCount - 1)) * 2 - 1;
        const offset = frac * halfSpan;
        let ox = em.x + perpX * offset;
        let oy = em.y + perpY * offset;
        let dx = dirX;
        let dy = dirY;
        let bounces = 0;

        for (let step = 0; step < MAX_BOUNCES; step++) {
          let bestT = intersectBounds(ox, oy, dx, dy, bounds);
          let hitType = 'bounds';
          let hitObj = null;
          let hitInfo = null;

          // 1. Static ink-stone obstacles
          for (let i = 0; i < obstacles.length; i++) {
            const obs = obstacles[i];
            const t = obs.shape === 'circle'
              ? intersectCircle(ox, oy, dx, dy, obs.x, obs.y, obs.radius)
              : intersectRect(ox, oy, dx, dy, obs);
            if (t !== null && t < bestT) {
              bestT = t;
              hitType = 'obstacle';
              hitObj = obs;
            }
          }

          // 2. Moving blotting ink spills (sprite collision!)
          for (let i = 0; i < inkSpills.length; i++) {
            const spill = inkSpills[i];
            if (!spill.active) continue;
            const t = intersectCircle(ox, oy, dx, dy, spill.x, spill.y, spill.radius * 0.92);
            if (t !== null && t < bestT) {
              bestT = t;
              hitType = 'ink';
              hitObj = spill;
            }
          }

          // 3. Solar receivers
          for (let i = 0; i < receivers.length; i++) {
            const rec = receivers[i];
            const t = intersectCircle(ox, oy, dx, dy, rec.x, rec.y, rec.coreRadius);
            if (t !== null && t < bestT) {
              bestT = t;
              hitType = 'receiver';
              hitObj = rec;
            }
          }

          // 4. Catoptric parabolic rigs
          for (let i = 0; i < rigs.length; i++) {
            const rig = rigs[i];
            const info = intersectParabola(ox, oy, dx, dy, rig, thermalT);
            if (info && info.t < bestT) {
              bestT = info.t;
              hitType = 'rig';
              hitObj = rig;
              hitInfo = info;
            }
          }

          const ex = ox + dx * bestT;
          const ey = oy + dy * bestT;

          segments.push({
            x1: ox,
            y1: oy,
            x2: ex,
            y2: ey,
            bounces,
            rayIndex: rIdx,
            rayCount
          });

          if (hitType === 'receiver' && hitObj) {
            hitObj.hitsThisFrame += 1;
            if (bounces > 0) hitObj.bouncedHits += 1;
            break;
          } else if (hitType === 'ink' && hitObj) {
            inkImpacts.push({ x: ex, y: ey, spill: hitObj });
            break;
          } else if (hitType === 'rig' && hitObj && hitInfo) {
            hitObj.hitsThisFrame += 1;
            mirrorImpacts.push({ x: ex, y: ey, rig: hitObj });
            if (!hitInfo.isFront) {
              // Hit non-reflective housing back
              break;
            }
            const dot = dx * hitInfo.nx + dy * hitInfo.ny;
            const rdx = dx - 2 * dot * hitInfo.nx;
            const rdy = dy - 2 * dot * hitInfo.ny;
            const rlen = Math.hypot(rdx, rdy) || 1;
            ox = ex + hitInfo.nx * 0.5;
            oy = ey + hitInfo.ny * 0.5;
            dx = rdx / rlen;
            dy = rdy / rlen;
            bounces += 1;
          } else {
            break;
          }
        }
      }
    }

    return { segments, inkImpacts, mirrorImpacts };
  }

  /**
   * Update moving blotting ink spill sprites and check sprite collisions
   * against studio bounds, obstacles, and rig housings.
   */
  function updateInkSpills(state, dt) {
    const { inkSpills, bounds, obstacles, rigs } = state;

    // Reset blotted state on rigs before sprite overlap check
    for (let i = 0; i < rigs.length; i++) {
      rigs[i].blotted = false;
    }

    for (let i = 0; i < inkSpills.length; i++) {
      const s = inkSpills[i];
      if (!s.active) continue;

      s.wobblePhase = (s.wobblePhase || 0) + dt * (s.wobbleSpeed || 2.8);
      s.age = (s.age || 0) + dt;

      // Movement modes: 'patrol' (oscillates along vector), 'orbit' (elliptical), 'bounce' (free-body collision)
      if (s.mode === 'patrol') {
        s.phase = (s.phase || 0) + dt * s.speed;
        const t = 0.5 - 0.5 * Math.cos(s.phase);
        const prevX = s.x;
        const prevY = s.y;
        s.x = s.ax + (s.bx - s.ax) * t;
        s.y = s.ay + (s.by - s.ay) * t;
        s.vx = (s.x - prevX) / Math.max(dt, 1e-4);
        s.vy = (s.y - prevY) / Math.max(dt, 1e-4);
      } else if (s.mode === 'orbit') {
        s.phase = (s.phase || 0) + dt * s.speed;
        const prevX = s.x;
        const prevY = s.y;
        s.x = s.cx + Math.cos(s.phase) * s.rx;
        s.y = s.cy + Math.sin(s.phase) * s.ry;
        s.vx = (s.x - prevX) / Math.max(dt, 1e-4);
        s.vy = (s.y - prevY) / Math.max(dt, 1e-4);
      } else {
        // Free-moving bouncing ink spill with sprite-bounds and obstacle collisions
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        if (s.x - s.radius < bounds.left + 8) {
          s.x = bounds.left + 8 + s.radius;
          s.vx = Math.abs(s.vx);
        } else if (s.x + s.radius > bounds.right - 8) {
          s.x = bounds.right - 8 - s.radius;
          s.vx = -Math.abs(s.vx);
        }

        if (s.y - s.radius < bounds.top + 8) {
          s.y = bounds.top + 8 + s.radius;
          s.vy = Math.abs(s.vy);
        } else if (s.y + s.radius > bounds.bottom - 8) {
          s.y = bounds.bottom - 8 - s.radius;
          s.vy = -Math.abs(s.vy);
        }

        // Collide with static ink-stone rects/circles
        for (let j = 0; j < obstacles.length; j++) {
          const obs = obstacles[j];
          if (obs.shape === 'circle') {
            const dx = s.x - obs.x;
            const dy = s.y - obs.y;
            const dist = Math.hypot(dx, dy);
            const minD = s.radius + obs.radius;
            if (dist < minD && dist > EPS) {
              const nx = dx / dist;
              const ny = dy / dist;
              s.x = obs.x + nx * minD;
              s.y = obs.y + ny * minD;
              const dot = s.vx * nx + s.vy * ny;
              if (dot < 0) {
                s.vx -= 2 * dot * nx;
                s.vy -= 2 * dot * ny;
              }
            }
          } else {
            const closestX = Math.max(obs.x, Math.min(s.x, obs.x + obs.w));
            const closestY = Math.max(obs.y, Math.min(s.y, obs.y + obs.h));
            const dx = s.x - closestX;
            const dy = s.y - closestY;
            const dist = Math.hypot(dx, dy);
            if (dist < s.radius && dist > EPS) {
              const nx = dx / dist;
              const ny = dy / dist;
              s.x = closestX + nx * s.radius;
              s.y = closestY + ny * s.radius;
              const dot = s.vx * nx + s.vy * ny;
              if (dot < 0) {
                s.vx -= 2 * dot * nx;
                s.vy -= 2 * dot * ny;
              }
            }
          }
        }
      }

      // Check sprite collision against rigs (blotting a rig if spill directly overlaps center)
      for (let r = 0; r < rigs.length; r++) {
        const rig = rigs[r];
        const dist = Math.hypot(s.x - rig.x, s.y - rig.y);
        if (dist < s.radius + 18) {
          rig.blotted = true;
        }
      }
    }

    // Spill-vs-spill elastic separation for free-bouncing spills
    for (let i = 0; i < inkSpills.length; i++) {
      const a = inkSpills[i];
      if (!a.active || a.mode !== 'bounce') continue;
      for (let j = i + 1; j < inkSpills.length; j++) {
        const b = inkSpills[j];
        if (!b.active || b.mode !== 'bounce') continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minD = a.radius + b.radius;
        if (dist < minD && dist > EPS) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minD - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
          const dvx = a.vx - b.vx;
          const dvy = a.vy - b.vy;
          const rel = dvx * nx + dvy * ny;
          if (rel > 0) {
            a.vx -= rel * nx;
            a.vy -= rel * ny;
            b.vx += rel * nx;
            b.vy += rel * ny;
          }
        }
      }
    }
  }

  Catoptric.Physics = {
    getEffectiveFocalLength,
    getRigFocalPoint,
    traceSunbeams,
    updateInkSpills
  };
})(window);
