import type { CarState, PlayerState, Track } from '../../shared/types';
import { CAR_CONSTANTS, COLORS } from '../../shared/constants';
import { normalizeAngle } from '../../shared/math/utils';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export class ParticleSystem {
  private particles: Particle[] = [];
  private maxParticles: number = 300;

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.vx *= 0.98;
      p.vy *= 0.98;

      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  emitDriftSparks(car: CarState, count: number = 3): void {
    if (this.particles.length >= this.maxParticles) return;

    const rearX = car.x - Math.cos(car.angle) * CAR_CONSTANTS.COLLISION_RADIUS;
    const rearY = car.y - Math.sin(car.angle) * CAR_CONSTANTS.COLLISION_RADIUS;

    for (let i = 0; i < count; i++) {
      const angle = car.angle + Math.PI + (Math.random() - 0.5) * 0.8;
      const speed = 30 + Math.random() * 50;

      this.particles.push({
        x: rearX + (Math.random() - 0.5) * 10,
        y: rearY + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.3 + Math.random() * 0.4,
        maxLife: 0.7,
        color: Math.random() > 0.5 ? '#ff6600' : '#ffff00',
        size: 2 + Math.random() * 3,
      });
    }
  }

  emitCollisionSparks(x: number, y: number, count: number = 10): void {
    if (this.particles.length >= this.maxParticles) return;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 100;

      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.2 + Math.random() * 0.3,
        maxLife: 0.5,
        color: '#ffffff',
        size: 1 + Math.random() * 2,
      });
    }
  }

  emitSkidMark(car: CarState): void {
    if (this.particles.length >= this.maxParticles) return;

    const rearX = car.x - Math.cos(car.angle) * CAR_CONSTANTS.COLLISION_RADIUS;
    const rearY = car.y - Math.sin(car.angle) * CAR_CONSTANTS.COLLISION_RADIUS;

    const perpAngle = car.angle + Math.PI / 2;
    const wheelOffset = 8;

    this.particles.push({
      x: rearX + Math.cos(perpAngle) * wheelOffset,
      y: rearY + Math.sin(perpAngle) * wheelOffset,
      vx: 0,
      vy: 0,
      life: 3,
      maxLife: 3,
      color: 'rgba(50, 50, 50, 0.6)',
      size: 6,
    });

    this.particles.push({
      x: rearX - Math.cos(perpAngle) * wheelOffset,
      y: rearY - Math.sin(perpAngle) * wheelOffset,
      vx: 0,
      vy: 0,
      life: 3,
      maxLife: 3,
      color: 'rgba(50, 50, 50, 0.6)',
      size: 6,
    });
  }

  getParticles(): Particle[] {
    return this.particles;
  }

  clear(): void {
    this.particles = [];
  }
}

export class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private width: number;
  private height: number;
  private offscreenCanvas: HTMLCanvasElement;
  private offscreenCtx: CanvasRenderingContext2D;
  private trackCache: ImageData | null = null;

  constructor(ctx: CanvasRenderingContext2D, width: number, height: number) {
    this.ctx = ctx;
    this.width = width;
    this.height = height;

    this.offscreenCanvas = document.createElement('canvas');
    this.offscreenCanvas.width = width;
    this.offscreenCanvas.height = height;
    this.offscreenCtx = this.offscreenCanvas.getContext('2d')!;
  }

  clear(): void {
    this.ctx.fillStyle = COLORS.BACKGROUND;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawBackground(cameraX: number, cameraY: number, scale: number): void {
    const gradient = this.ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      0,
      this.width / 2,
      this.height / 2,
      this.width * 0.8,
    );
    gradient.addColorStop(0, '#0f0f1a');
    gradient.addColorStop(1, '#050508');

    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.width, this.height);

    this.drawStars(cameraX * 0.1, cameraY * 0.1);
  }

  private drawStars(offsetX: number, offsetY: number): void {
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    for (let i = 0; i < 100; i++) {
      const x = (i * 137 + offsetX * 0.5) % this.width;
      const y = (i * 251 + offsetY * 0.5) % this.height;
      const size = (i % 3) * 0.5 + 0.5;
      this.ctx.beginPath();
      this.ctx.arc(x, y, size, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  preRenderTrack(track: Track): void {
    this.offscreenCtx.clearRect(0, 0, this.width, this.height);

    this.offscreenCtx.save();

    this.drawGrass(track);
    this.drawAsphalt(track);
    this.drawTrackMarkings(track);
    this.drawGuardrails(track);
    this.drawKerbs(track);
    this.drawCheckpoints(track);

    this.offscreenCtx.restore();

    this.trackCache = this.offscreenCtx.getImageData(0, 0, this.width, this.height);
  }

  private drawGrass(track: Track): void {
    this.offscreenCtx.fillStyle = '#1a472a';
    this.offscreenCtx.fillRect(0, 0, this.width, this.height);

    const grassCanvas = document.createElement('canvas');
    grassCanvas.width = 64;
    grassCanvas.height = 64;
    const grassCtx = grassCanvas.getContext('2d')!;

    const grassGradient = grassCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grassGradient.addColorStop(0, '#2d6a4f');
    grassGradient.addColorStop(0.5, '#1b4332');
    grassGradient.addColorStop(1, '#081c15');
    grassCtx.fillStyle = grassGradient;
    grassCtx.fillRect(0, 0, 64, 64);

    for (let i = 0; i < 200; i++) {
      const x = Math.random() * 64;
      const y = Math.random() * 64;
      const size = 1 + Math.random() * 2;
      grassCtx.fillStyle = Math.random() > 0.5 ? 'rgba(72, 187, 120, 0.3)' : 'rgba(27, 67, 50, 0.4)';
      grassCtx.fillRect(x, y, size, size + Math.random() * 3);
    }

    const pattern = this.offscreenCtx.createPattern(grassCanvas, 'repeat');
    if (pattern) {
      this.offscreenCtx.globalAlpha = 0.4;
      this.offscreenCtx.fillStyle = pattern;
      this.offscreenCtx.fillRect(0, 0, this.width, this.height);
      this.offscreenCtx.globalAlpha = 1;
    }

    for (let i = 0; i < 50; i++) {
      const x = Math.random() * this.width;
      const y = Math.random() * this.height;
      if (this.isPointOutsideTrack(x, y, track)) {
        const flowerColors = ['#ffd700', '#ff69b4', '#ffffff', '#ff6347'];
        this.offscreenCtx.fillStyle = flowerColors[Math.floor(Math.random() * flowerColors.length)];
        this.offscreenCtx.beginPath();
        this.offscreenCtx.arc(x, y, 2 + Math.random() * 2, 0, Math.PI * 2);
        this.offscreenCtx.fill();
      }
    }
  }

  private isPointOutsideTrack(x: number, y: number, track: Track): boolean {
    const raycast = (px: number, py: number, polygon: Array<{ x: number; y: number }>): boolean => {
      let inside = false;
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const xi = polygon[i].x, yi = polygon[i].y;
        const xj = polygon[j].x, yj = polygon[j].y;
        if (yi > py !== yj > py && px < (xj - xi) * (py - yi) / (yj - yi) + xi) {
          inside = !inside;
        }
      }
      return inside;
    };
    return !raycast(x, y, track.outerPolygon) || raycast(x, y, track.innerPolygon);
  }

  private drawAsphalt(track: Track): void {
    this.offscreenCtx.save();

    this.offscreenCtx.beginPath();
    for (let i = 0; i < track.outerPolygon.length; i++) {
      const p = track.outerPolygon[i];
      if (i === 0) this.offscreenCtx.moveTo(p.x, p.y);
      else this.offscreenCtx.lineTo(p.x, p.y);
    }
    this.offscreenCtx.closePath();
    for (let i = track.innerPolygon.length - 1; i >= 0; i--) {
      const p = track.innerPolygon[i];
      this.offscreenCtx.lineTo(p.x, p.y);
    }
    this.offscreenCtx.clip();

    const asphaltCanvas = document.createElement('canvas');
    asphaltCanvas.width = 128;
    asphaltCanvas.height = 128;
    const asphaltCtx = asphaltCanvas.getContext('2d')!;

    const asphaltGradient = asphaltCtx.createLinearGradient(0, 0, 128, 128);
    asphaltGradient.addColorStop(0, '#2d2d2d');
    asphaltGradient.addColorStop(0.5, '#1a1a1a');
    asphaltGradient.addColorStop(1, '#252525');
    asphaltCtx.fillStyle = asphaltGradient;
    asphaltCtx.fillRect(0, 0, 128, 128);

    for (let i = 0; i < 500; i++) {
      const x = Math.random() * 128;
      const y = Math.random() * 128;
      const gray = Math.floor(Math.random() * 40 + 30);
      asphaltCtx.fillStyle = `rgba(${gray}, ${gray}, ${gray}, ${Math.random() * 0.3 + 0.1})`;
      asphaltCtx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }

    for (let i = 0; i < 50; i++) {
      const x = Math.random() * 128;
      const y = Math.random() * 128;
      asphaltCtx.fillStyle = 'rgba(60, 60, 60, 0.2)';
      asphaltCtx.beginPath();
      asphaltCtx.arc(x, y, 2 + Math.random() * 3, 0, Math.PI * 2);
      asphaltCtx.fill();
    }

    const asphaltPattern = this.offscreenCtx.createPattern(asphaltCanvas, 'repeat');
    if (asphaltPattern) {
      this.offscreenCtx.fillStyle = asphaltPattern;
      this.offscreenCtx.fillRect(0, 0, this.width, this.height);
    }

    this.offscreenCtx.restore();
  }

  private drawTrackMarkings(track: Track): void {
    this.offscreenCtx.save();

    this.offscreenCtx.beginPath();
    for (let i = 0; i < track.outerPolygon.length; i++) {
      const p = track.outerPolygon[i];
      if (i === 0) this.offscreenCtx.moveTo(p.x, p.y);
      else this.offscreenCtx.lineTo(p.x, p.y);
    }
    this.offscreenCtx.closePath();
    for (let i = track.innerPolygon.length - 1; i >= 0; i--) {
      const p = track.innerPolygon[i];
      this.offscreenCtx.lineTo(p.x, p.y);
    }
    this.offscreenCtx.clip();

    this.offscreenCtx.strokeStyle = '#ffffff';
    this.offscreenCtx.lineWidth = 4;
    this.offscreenCtx.lineCap = 'round';
    this.offscreenCtx.lineJoin = 'round';

    this.offscreenCtx.beginPath();
    for (let i = 0; i < track.waypoints.length; i++) {
      const wp = track.waypoints[i];
      if (i === 0) this.offscreenCtx.moveTo(wp.x, wp.y);
      else this.offscreenCtx.lineTo(wp.x, wp.y);
    }
    this.offscreenCtx.closePath();
    this.offscreenCtx.stroke();

    this.offscreenCtx.strokeStyle = '#ffd700';
    this.offscreenCtx.lineWidth = 3;
    this.offscreenCtx.setLineDash([20, 20]);

    this.offscreenCtx.beginPath();
    for (let i = 0; i < track.waypoints.length; i++) {
      const wp = track.waypoints[i];
      if (i === 0) this.offscreenCtx.moveTo(wp.x, wp.y);
      else this.offscreenCtx.lineTo(wp.x, wp.y);
    }
    this.offscreenCtx.closePath();
    this.offscreenCtx.stroke();

    this.offscreenCtx.setLineDash([]);

    this.offscreenCtx.restore();
  }

  private drawGuardrails(track: Track): void {
    const drawGuardrail = (polygon: Array<{ x: number; y: number }>, isOuter: boolean) => {
      const offset = isOuter ? 15 : -15;

      for (let i = 0; i < polygon.length; i++) {
        const p1 = polygon[i];
        const p2 = polygon[(i + 1) % polygon.length];

        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy);
        const perpX = -dy / len;
        const perpY = dx / len;

        const x1 = p1.x + perpX * offset;
        const y1 = p1.y + perpY * offset;
        const x2 = p2.x + perpX * offset;
        const y2 = p2.y + perpY * offset;

        const segments = Math.max(1, Math.floor(len / 20));
        for (let j = 0; j < segments; j++) {
          const t1 = j / segments;
          const t2 = (j + 1) / segments;

          const segX1 = x1 + (x2 - x1) * t1;
          const segY1 = y1 + (y2 - y1) * t1;
          const segX2 = x1 + (x2 - x1) * t2;
          const segY2 = y1 + (y2 - y1) * t2;

          this.offscreenCtx.strokeStyle = j % 2 === 0 ? '#dc2626' : '#f3f4f6';
          this.offscreenCtx.lineWidth = 6;
          this.offscreenCtx.lineCap = 'butt';
          this.offscreenCtx.beginPath();
          this.offscreenCtx.moveTo(segX1, segY1);
          this.offscreenCtx.lineTo(segX2, segY2);
          this.offscreenCtx.stroke();

          this.offscreenCtx.strokeStyle = '#374151';
          this.offscreenCtx.lineWidth = 2;
          this.offscreenCtx.beginPath();
          this.offscreenCtx.moveTo(segX1, segY1);
          this.offscreenCtx.lineTo(segX2, segY2);
          this.offscreenCtx.stroke();
        }
      }
    };

    drawGuardrail(track.outerPolygon, true);
    drawGuardrail(track.innerPolygon, false);
  }

  private drawKerbs(track: Track): void {
    const drawKerb = (polygon: Array<{ x: number; y: number }>, isOuter: boolean) => {
      for (let i = 0; i < polygon.length; i++) {
        const p1 = polygon[i];
        const p2 = polygon[(i + 1) % polygon.length];

        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy);
        const segments = Math.max(1, Math.floor(len / 15));

        for (let j = 0; j < segments; j++) {
          const t1 = j / segments;
          const t2 = (j + 1) / segments;

          const x1 = p1.x + dx * t1;
          const y1 = p1.y + dy * t1;
          const x2 = p1.x + dx * t2;
          const y2 = p1.y + dy * t2;

          this.offscreenCtx.strokeStyle = j % 2 === 0 ? COLORS.KERB_RED : COLORS.KERB_WHITE;
          this.offscreenCtx.lineWidth = isOuter ? 8 : 6;
          this.offscreenCtx.lineCap = 'butt';
          this.offscreenCtx.beginPath();
          this.offscreenCtx.moveTo(x1, y1);
          this.offscreenCtx.lineTo(x2, y2);
          this.offscreenCtx.stroke();
        }
      }
    };

    drawKerb(track.outerPolygon, true);
    drawKerb(track.innerPolygon, false);
  }

  private drawCheckpoints(track: Track): void {
    this.offscreenCtx.strokeStyle = 'rgba(0, 255, 136, 0.3)';
    this.offscreenCtx.lineWidth = 3;
    this.offscreenCtx.setLineDash([10, 10]);

    for (const cp of track.checkpoints) {
      this.offscreenCtx.beginPath();
      this.offscreenCtx.arc(cp.x, cp.y, cp.radius, 0, Math.PI * 2);
      this.offscreenCtx.stroke();
    }

    this.offscreenCtx.setLineDash([]);
  }

  drawTrack(
    track: Track, cameraX: number, cameraY: number, scale: number): void {
    this.ctx.save();
    this.ctx.translate(this.width / 2 - cameraX * scale, this.height / 2 - cameraY * scale);
    this.ctx.scale(scale, scale);

    if (this.trackCache) {
      this.ctx.putImageData(this.trackCache, 0, 0);
    } else {
      this.ctx.fillStyle = COLORS.TRACK;
      this.ctx.beginPath();
      for (let i = 0; i < track.outerPolygon.length; i++) {
        const p = track.outerPolygon[i];
        if (i === 0) {
          this.ctx.moveTo(p.x, p.y);
        } else {
          this.ctx.lineTo(p.x, p.y);
        }
      }
      this.ctx.closePath();
      for (let i = track.innerPolygon.length - 1; i >= 0; i--) {
        const p = track.innerPolygon[i];
        this.ctx.lineTo(p.x, p.y);
      }
      this.ctx.fill();

      this.ctx.strokeStyle = COLORS.TRACK_EDGE;
      this.ctx.lineWidth = 3;
      this.ctx.stroke();
    }

    this.ctx.restore();
  }

  drawCar(car: CarState, isPlayer: boolean, cameraX: number, cameraY: number, scale: number): void {
    this.ctx.save();
    this.ctx.translate(this.width / 2 - cameraX * scale, this.height / 2 - cameraY * scale);
    this.ctx.scale(scale, scale);
    this.ctx.translate(car.x, car.y);
    this.ctx.rotate(car.angle);

    const color = (car as PlayerState).color || COLORS.PRIMARY;
    const r = CAR_CONSTANTS.COLLISION_RADIUS;

    this.ctx.shadowColor = color;
    this.ctx.shadowBlur = isPlayer ? 15 : 8;

    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.moveTo(r * 1.2, 0);
    this.ctx.lineTo(-r * 0.8, -r * 0.8);
    this.ctx.lineTo(-r * 0.5, 0);
    this.ctx.lineTo(-r * 0.8, r * 0.8);
    this.ctx.closePath();
    this.ctx.fill();

    this.ctx.shadowBlur = 0;

    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    this.ctx.beginPath();
    this.ctx.moveTo(r * 0.3, -r * 0.4);
    this.ctx.lineTo(r * 0.8, 0);
    this.ctx.lineTo(r * 0.3, r * 0.4);
    this.ctx.closePath();
    this.ctx.fill();

    if (car.driftAngle > 0.3) {
      this.ctx.fillStyle = COLORS.DANGER;
      this.ctx.shadowColor = COLORS.DANGER;
      this.ctx.shadowBlur = 10;
      this.ctx.beginPath();
      this.ctx.arc(-r * 0.7, -r * 0.5, 3, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.beginPath();
      this.ctx.arc(-r * 0.7, r * 0.5, 3, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.shadowBlur = 0;
    }

    if (isPlayer) {
      this.ctx.strokeStyle = '#ffffff';
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
      this.ctx.stroke();
    }

    this.ctx.restore();
  }

  drawParticles(particles: Particle[], cameraX: number, cameraY: number, scale: number): void {
    this.ctx.save();
    this.ctx.translate(this.width / 2 - cameraX * scale, this.height / 2 - cameraY * scale);
    this.ctx.scale(scale, scale);

    for (const p of particles) {
      const alpha = p.life / p.maxLife;
      this.ctx.globalAlpha = alpha;
      this.ctx.fillStyle = p.color;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      this.ctx.fill();
    }

    this.ctx.globalAlpha = 1;
    this.ctx.restore();
  }

  drawSpeedLines(speed: number, maxSpeed: number): void {
    const intensity = Math.min(speed / maxSpeed, 1);
    if (intensity < 0.5) return;

    this.ctx.save();
    this.ctx.strokeStyle = `rgba(255, 255, 255, ${(intensity - 0.5) * 0.6})`;
    this.ctx.lineWidth = 1;

    for (let i = 0; i < 20 * intensity; i++) {
      const x = Math.random() * this.width;
      const y = Math.random() * this.height;
      const length = 20 + Math.random() * 40 * intensity;
      const angle = Math.random() * Math.PI * 2;

      this.ctx.beginPath();
      this.ctx.moveTo(x, y);
      this.ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
      this.ctx.stroke();
    }

    this.ctx.restore();
  }

  drawVignette(): void {
    const gradient = this.ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      this.width * 0.2,
      this.width / 2,
      this.height / 2,
      this.width * 0.7,
    );
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0.6)');

    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawScanlines(): void {
    this.ctx.save();
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.03)';
    for (let y = 0; y < this.height; y += 4) {
      this.ctx.fillRect(0, y, this.width, 2);
    }
    this.ctx.restore();
  }

  setSize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.offscreenCanvas.width = width;
    this.offscreenCanvas.height = height;
    this.trackCache = null;
  }
}
