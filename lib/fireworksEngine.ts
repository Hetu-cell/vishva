export type CrackerKind =
  | "chrysanthemum"
  | "willow"
  | "heart"
  | "doubleRing"
  | "crackle";

interface TrailPoint {
  x: number;
  y: number;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  hue: number;
  kind: CrackerKind;
  scale: number;
  trail: TrailPoint[];
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hue: number;
  sat: number;
  light: number;
  alpha: number;
  decay: number;
  drag: number;
  gravity: number;
  size: number;
  twinkle: boolean;
  trail: TrailPoint[];
  maxTrail: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  hue: number;
  alpha: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

export interface FireworksCallbacks {
  onLaunch?: () => void;
  onExplode?: (intensity: number, withCrackle: boolean) => void;
}

const CELEBRATION_HUES = [322, 340, 42, 282, 195, 18];

export class FireworksEngine {
  private rockets: Rocket[] = [];
  private sparks: Spark[] = [];
  private shockwaves: Shockwave[] = [];
  private meteors: ShootingStar[] = [];
  private width = 1280;
  private height = 720;
  private fountainTimer = 0;
  private finaleRemaining = 0;
  private autoShow = false;
  private showCooldown = 0;
  private meteorTimer = 2.4;
  private portraitSafeZone = true;
  private callbacks: FireworksCallbacks;

  constructor(callbacks: FireworksCallbacks = {}) {
    this.callbacks = callbacks;
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
  }

  public setPortraitSafeZone(enabled: boolean): void {
    this.portraitSafeZone = enabled;
  }

  public setAutoShow(enabled: boolean): void {
    this.autoShow = enabled;
  }

  public isAutoShow(): boolean {
    return this.autoShow;
  }

  /** Triggers a grand multi-wave celebratory cracker finale and bottom sparkler fountains. */
  public triggerGrandFinale(durationSeconds = 6.5): void {
    this.finaleRemaining = Math.max(this.finaleRemaining, durationSeconds);
    this.fountainTimer = Math.max(this.fountainTimer, durationSeconds);

    const sideSpots = [0.14, 0.86, 0.22, 0.78, 0.1, 0.9];
    const kinds: CrackerKind[] = ["heart", "chrysanthemum", "willow", "doubleRing", "crackle"];

    sideSpots.forEach((xFrac, idx) => {
      window.setTimeout(() => {
        const targetX = this.width * xFrac;
        const targetY = this.height * (0.16 + (idx % 3) * 0.11);
        this.launchRocketTo(
          targetX,
          targetY,
          kinds[idx % kinds.length],
          CELEBRATION_HUES[idx % CELEBRATION_HUES.length],
          1.15
        );
      }, idx * 240);
    });
  }

  /** Launches a single rocket from the bottom edge toward (targetX, targetY). */
  public launchRocketTo(
    targetX: number,
    targetY: number,
    kind?: CrackerKind,
    hue?: number,
    scale = 1
  ): void {
    const startX = targetX + (Math.random() - 0.5) * Math.min(180, this.width * 0.16);
    const startY = this.height + 10;
    const clampedTargetY = Math.max(55, Math.min(this.height * 0.72, targetY));
    const travelFrames = 36 + Math.random() * 14;
    const gravity = 0.11;
    const vy = (clampedTargetY - startY - 0.5 * gravity * travelFrames * travelFrames) / travelFrames;
    const vx = (targetX - startX) / travelFrames;

    const kinds: CrackerKind[] = ["chrysanthemum", "willow", "heart", "doubleRing", "crackle"];
    this.rockets.push({
      x: startX,
      y: startY,
      vx,
      vy,
      targetY: clampedTargetY,
      hue: hue ?? CELEBRATION_HUES[Math.floor(Math.random() * CELEBRATION_HUES.length)],
      kind: kind ?? kinds[Math.floor(Math.random() * kinds.length)],
      scale,
      trail: [],
    });
    this.callbacks.onLaunch?.();
  }

  /** Emits an immediate burst at (x, y) — ideal for direct canvas clicks. */
  public burstAt(x: number, y: number, kind?: CrackerKind): void {
    const kinds: CrackerKind[] = ["heart", "chrysanthemum", "doubleRing", "willow", "crackle"];
    const picked = kind ?? kinds[Math.floor(Math.random() * kinds.length)];
    const hue = CELEBRATION_HUES[Math.floor(Math.random() * CELEBRATION_HUES.length)];
    this.explode(x, y, hue, picked, 1.15);
  }

  /** Emits soft glowing stardust sparkles along the cursor trajectory. */
  public emitCursorTrail(x: number, y: number): void {
    if (this.sparks.length > 1800) return;
    for (let i = 0; i < 2; i++) {
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 0.9,
        vy: (Math.random() - 0.5) * 0.9 + 0.25,
        hue: Math.random() > 0.45 ? 320 : 42,
        sat: 95,
        light: 78,
        alpha: 0.72,
        decay: 0.032,
        drag: 0.96,
        gravity: 0.015,
        size: 1.5 + Math.random() * 1.3,
        twinkle: true,
        trail: [],
        maxTrail: 3,
      });
    }
  }

  private pickSideTarget(): { x: number; y: number } {
    if (!this.portraitSafeZone || this.width < 520) {
      return {
        x: this.width * (0.12 + Math.random() * 0.76),
        y: this.height * (0.12 + Math.random() * 0.34),
      };
    }

    // Frame the center portrait cleanly on left, right, or upper-corner skies
    const lane = Math.random();
    if (lane < 0.42) {
      return {
        x: this.width * (0.07 + Math.random() * 0.2),
        y: this.height * (0.14 + Math.random() * 0.4),
      };
    }
    if (lane < 0.84) {
      return {
        x: this.width * (0.73 + Math.random() * 0.2),
        y: this.height * (0.14 + Math.random() * 0.4),
      };
    }
    return {
      x: this.width * (0.2 + Math.random() * 0.6),
      y: this.height * (0.08 + Math.random() * 0.11),
    };
  }

  private explode(
    x: number,
    y: number,
    hue: number,
    kind: CrackerKind,
    scale: number
  ): void {
    const withCrackle = kind === "crackle" || kind === "willow";
    this.callbacks.onExplode?.(scale, withCrackle);

    this.shockwaves.push({
      x,
      y,
      radius: 4,
      maxRadius: (kind === "willow" ? 130 : 95) * scale,
      hue,
      alpha: 0.65,
    });

    if (kind === "heart") {
      const count = 95;
      for (let i = 0; i < count; i++) {
        const t = (i / count) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy =
          -(
            13 * Math.cos(t) -
            5 * Math.cos(2 * t) -
            2 * Math.cos(3 * t) -
            Math.cos(4 * t)
          );
        const speed = 0.24 * scale * (0.9 + Math.random() * 0.22);
        this.sparks.push({
          x,
          y,
          vx: hx * speed,
          vy: hy * speed,
          hue: i % 4 === 0 ? 44 : 332,
          sat: 96,
          light: 72,
          alpha: 1,
          decay: 0.013 + Math.random() * 0.006,
          drag: 0.96,
          gravity: 0.035,
          size: 2.3,
          twinkle: true,
          trail: [],
          maxTrail: 7,
        });
      }
      return;
    }

    if (kind === "doubleRing") {
      const outer = 90;
      for (let i = 0; i < outer; i++) {
        const angle = (i / outer) * Math.PI * 2;
        const speed = (4.8 + Math.random() * 0.8) * scale;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          hue,
          sat: 95,
          light: 70,
          alpha: 1,
          decay: 0.015,
          drag: 0.958,
          gravity: 0.045,
          size: 2.2,
          twinkle: false,
          trail: [],
          maxTrail: 8,
        });
      }
      const inner = 48;
      for (let i = 0; i < inner; i++) {
        const angle = (i / inner) * Math.PI * 2;
        const speed = (2.6 + Math.random() * 0.5) * scale;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          hue: (hue + 55) % 360,
          sat: 100,
          light: 78,
          alpha: 1,
          decay: 0.018,
          drag: 0.955,
          gravity: 0.04,
          size: 2.0,
          twinkle: true,
          trail: [],
          maxTrail: 6,
        });
      }
      return;
    }

    if (kind === "willow") {
      const count = 115;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (1.8 + Math.random() * 4.4) * scale;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          hue: i % 5 === 0 ? 335 : 42,
          sat: 95,
          light: 74,
          alpha: 1,
          decay: 0.0085 + Math.random() * 0.004,
          drag: 0.968,
          gravity: 0.068,
          size: 2.1,
          twinkle: true,
          trail: [],
          maxTrail: 10,
        });
      }
      return;
    }

    // Chrysanthemum / Crackle burst
    const count = kind === "crackle" ? 130 : 105;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (1.5 + Math.random() * 5.2) * scale;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        hue: (hue + (Math.random() - 0.5) * 34 + 360) % 360,
        sat: 94,
        light: 72,
        alpha: 1,
        decay: kind === "crackle" ? 0.016 + Math.random() * 0.012 : 0.013 + Math.random() * 0.007,
        drag: 0.955,
        gravity: 0.052,
        size: kind === "crackle" ? 2.4 : 2.1,
        twinkle: kind === "crackle" || i % 3 === 0,
        trail: [],
        maxTrail: kind === "crackle" ? 5 : 8,
      });
    }
  }

  private emitFountainSparks(): void {
    const corners = [this.width * 0.06, this.width * 0.94];
    corners.forEach((cx) => {
      for (let i = 0; i < 3; i++) {
        this.sparks.push({
          x: cx + (Math.random() - 0.5) * 8,
          y: this.height - 6,
          vx: (Math.random() - 0.5) * 1.7 + (cx < this.width * 0.5 ? 0.45 : -0.45),
          vy: -(4.2 + Math.random() * 3.8),
          hue: Math.random() > 0.35 ? 40 : 326,
          sat: 96,
          light: 76,
          alpha: 0.95,
          decay: 0.022 + Math.random() * 0.01,
          drag: 0.985,
          gravity: 0.13,
          size: 1.9,
          twinkle: true,
          trail: [],
          maxTrail: 5,
        });
      }
    });
  }

  public updateAndDraw(ctx: CanvasRenderingContext2D, dtSeconds: number): void {
    const dt = Math.min(0.05, Math.max(0.005, dtSeconds));
    const step = dt * 60;

    // Scheduled finale & auto-show launches
    if (this.finaleRemaining > 0) {
      this.finaleRemaining -= dt;
      this.showCooldown -= dt;
      if (this.showCooldown <= 0) {
        const spot = this.pickSideTarget();
        this.launchRocketTo(spot.x, spot.y);
        this.showCooldown = 0.45 + Math.random() * 0.4;
      }
    } else if (this.autoShow) {
      this.showCooldown -= dt;
      if (this.showCooldown <= 0) {
        const spot = this.pickSideTarget();
        this.launchRocketTo(spot.x, spot.y);
        this.showCooldown = 0.72 + Math.random() * 0.65;
      }
    }

    if (this.fountainTimer > 0) {
      this.fountainTimer -= dt;
      this.emitFountainSparks();
    }

    // Occasional ambient shooting star
    this.meteorTimer -= dt;
    if (this.meteorTimer <= 0) {
      this.meteorTimer = 3.2 + Math.random() * 4.5;
      const fromLeft = Math.random() > 0.5;
      this.meteors.push({
        x: fromLeft ? this.width * 0.1 : this.width * 0.9,
        y: this.height * (0.06 + Math.random() * 0.2),
        vx: (fromLeft ? 1 : -1) * (10 + Math.random() * 5),
        vy: 3.2 + Math.random() * 2.5,
        life: 0,
        maxLife: 0.65,
      });
    }

    ctx.clearRect(0, 0, this.width, this.height);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // Update & draw shooting stars
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.life += dt;
      if (m.life >= m.maxLife) {
        this.meteors.splice(i, 1);
        continue;
      }
      const prevX = m.x;
      const prevY = m.y;
      m.x += m.vx * step;
      m.y += m.vy * step;
      const fade = Math.sin((m.life / m.maxLife) * Math.PI);
      const grad = ctx.createLinearGradient(prevX - m.vx * 3, prevY - m.vy * 3, m.x, m.y);
      grad.addColorStop(0, "rgba(255, 225, 255, 0)");
      grad.addColorStop(1, `rgba(255, 240, 255, ${0.85 * fade})`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(prevX - m.vx * 3, prevY - m.vy * 3);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
    }

    // Update & draw shockwave rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += (sw.maxRadius - sw.radius) * 0.14 * step;
      sw.alpha -= 0.028 * step;
      if (sw.alpha <= 0.02) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const glow = ctx.createRadialGradient(sw.x, sw.y, 0, sw.x, sw.y, sw.radius);
      glow.addColorStop(0, `hsla(${sw.hue}, 95%, 75%, ${sw.alpha * 0.32})`);
      glow.addColorStop(0.65, `hsla(${sw.hue}, 95%, 65%, ${sw.alpha * 0.08})`);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Update & draw rising rockets
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 9) r.trail.shift();

      r.x += r.vx * step;
      r.y += r.vy * step;
      r.vy += 0.11 * step;

      // Tail ember sparks
      if (Math.random() > 0.35) {
        this.sparks.push({
          x: r.x,
          y: r.y,
          vx: (Math.random() - 0.5) * 0.7,
          vy: 0.7 + Math.random() * 0.8,
          hue: 40,
          sat: 95,
          light: 78,
          alpha: 0.75,
          decay: 0.048,
          drag: 0.95,
          gravity: 0.03,
          size: 1.5,
          twinkle: false,
          trail: [],
          maxTrail: 2,
        });
      }

      if (r.trail.length > 1) {
        ctx.strokeStyle = `hsla(${r.hue}, 95%, 75%, 0.85)`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(r.trail[0].x, r.trail[0].y);
        for (let j = 1; j < r.trail.length; j++) {
          ctx.lineTo(r.trail[j].x, r.trail[j].y);
        }
        ctx.lineTo(r.x, r.y);
        ctx.stroke();
      }

      ctx.fillStyle = "#fff7eb";
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2);
      ctx.fill();

      if (r.vy >= -0.4 || r.y <= r.targetY) {
        this.explode(r.x, r.y, r.hue, r.kind, r.scale);
        this.rockets.splice(i, 1);
      }
    }

    // Update & draw explosion sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > s.maxTrail) s.trail.shift();

      s.vx *= Math.pow(s.drag, step);
      s.vy *= Math.pow(s.drag, step);
      s.vy += s.gravity * step;
      s.x += s.vx * step;
      s.y += s.vy * step;
      s.alpha -= s.decay * step;

      if (s.alpha <= 0.02) {
        this.sparks.splice(i, 1);
        continue;
      }

      const flicker = s.twinkle && Math.random() < 0.28 ? 0.38 : 1;
      const a = s.alpha * flicker;

      if (s.trail.length > 1) {
        ctx.strokeStyle = `hsla(${s.hue}, ${s.sat}%, ${s.light}%, ${a * 0.72})`;
        ctx.lineWidth = s.size * 0.85;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(s.trail[0].x, s.trail[0].y);
        for (let j = 1; j < s.trail.length; j++) {
          ctx.lineTo(s.trail[j].x, s.trail[j].y);
        }
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }

      ctx.fillStyle = `hsla(${s.hue}, ${s.sat}%, ${Math.min(95, s.light + 16)}%, ${a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
