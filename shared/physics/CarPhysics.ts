import type { CarState, InputState, Track } from '../types';
import { CAR_CONSTANTS } from '../constants';
import { pointToSegmentDistance, normalizeAngle } from '../math/utils';

export function updateCarPhysics(
  car: CarState,
  input: InputState,
  dt: number,
  track: Track,
): CarState {
  if (input.accel) {
    car.velocity = Math.min(
      car.velocity + CAR_CONSTANTS.ACCELERATION * dt,
      CAR_CONSTANTS.MAX_SPEED,
    );
  }
  if (input.brake) {
    car.velocity = Math.max(
      car.velocity - CAR_CONSTANTS.BRAKE_FORCE * dt,
      -CAR_CONSTANTS.MAX_SPEED * 0.3,
    );
  }

  car.velocity *= 1 - CAR_CONSTANTS.FRICTION * dt;
  car.velocity *= 1 - CAR_CONSTANTS.DRAG * Math.abs(car.velocity) * dt;

  const absSpeed = Math.abs(car.velocity);
  const speedRatio = absSpeed / CAR_CONSTANTS.MAX_SPEED;

  const lowSpeedSteer = 1.0;
  const highSpeedSteer = 0.35;
  const steerSpeedFactor = lowSpeedSteer + (highSpeedSteer - lowSpeedSteer) * speedRatio;

  let targetAngularVel = 0;
  if (input.left) targetAngularVel -= CAR_CONSTANTS.MAX_STEER * steerSpeedFactor;
  if (input.right) targetAngularVel += CAR_CONSTANTS.MAX_STEER * steerSpeedFactor;

  if (input.drift && absSpeed > CAR_CONSTANTS.MAX_SPEED * 0.3) {
    car.driftAngle = Math.min(car.driftAngle + dt * 2.5, 1);
    targetAngularVel *= 1.6;
  } else {
    car.driftAngle = Math.max(0, car.driftAngle - dt * 3);
  }

  const steerResponsiveness = 6.0;
  car.angularVelocity += (targetAngularVel - car.angularVelocity) * Math.min(steerResponsiveness * dt, 1);

  if (!input.left && !input.right) {
    car.angularVelocity *= Math.max(0, 1 - CAR_CONSTANTS.STEER_RETURN * dt);
  }

  car.angularVelocity = Math.max(
    -CAR_CONSTANTS.MAX_STEER,
    Math.min(CAR_CONSTANTS.MAX_STEER, car.angularVelocity),
  );

  car.angle += car.angularVelocity * dt;

  const driftOffset = car.driftAngle * CAR_CONSTANTS.DRIFT_FACTOR;
  const moveAngle = car.angle + car.angularVelocity * driftOffset;

  const moveX = Math.cos(moveAngle) * car.velocity * dt;
  const moveY = Math.sin(moveAngle) * car.velocity * dt;

  car.x += moveX;
  car.y += moveY;

  handleTrackCollision(car, track);

  return car;
}

function findClosestWall(
  carX: number,
  carY: number,
  track: Track,
): { minDist: number; normal: { x: number; y: number }; closestX: number; closestY: number } {
  let minDist = Infinity;
  let normal = { x: 0, y: 0 };
  let closestX = 0;
  let closestY = 0;

  const allEdges = [...track.outerPolygon, ...track.innerPolygon];

  for (let i = 0; i < allEdges.length; i++) {
    const p1 = allEdges[i];
    const p2 = allEdges[(i + 1) % allEdges.length];

    const result = pointToSegmentDistance(carX, carY, p1.x, p1.y, p2.x, p2.y);

    if (result.distance < minDist) {
      minDist = result.distance;
      closestX = result.closestX;
      closestY = result.closestY;

      const dx = carX - result.closestX;
      const dy = carY - result.closestY;
      const len = Math.hypot(dx, dy) || 1;
      normal = { x: dx / len, y: dy / len };
    }
  }

  return { minDist, normal, closestX, closestY };
}

export function handleTrackCollision(car: CarState, track: Track): void {
  const collisionRadius = CAR_CONSTANTS.COLLISION_RADIUS;
  const safetyMargin = 2;

  const { minDist, normal } = findClosestWall(car.x, car.y, track);

  if (minDist >= collisionRadius) return;

  const pushDistance = collisionRadius - minDist + safetyMargin;
  car.x += normal.x * pushDistance;
  car.y += normal.y * pushDistance;

  const velX = Math.cos(car.angle) * car.velocity;
  const velY = Math.sin(car.angle) * car.velocity;

  const velDotNormal = velX * normal.x + velY * normal.y;

  if (velDotNormal < 0) {
    const restitution = 0.25;

    const velNormalX = velDotNormal * normal.x;
    const velNormalY = velDotNormal * normal.y;

    const velTangentX = velX - velNormalX;
    const velTangentY = velY - velNormalY;

    const frictionCoeff = 0.7;
    const newVelX = velTangentX * frictionCoeff - velNormalX * restitution;
    const newVelY = velTangentY * frictionCoeff - velNormalY * restitution;

    car.velocity = Math.hypot(newVelX, newVelY) * Math.sign(car.velocity || 1);
    car.angle = normalizeAngle(Math.atan2(newVelY, newVelX));
    car.angularVelocity *= 0.3;
  }

  for (let verify = 0; verify < 3; verify++) {
    const recheck = findClosestWall(car.x, car.y, track);
    if (recheck.minDist >= collisionRadius) break;
    const extraPush = collisionRadius - recheck.minDist + safetyMargin;
    car.x += recheck.normal.x * extraPush;
    car.y += recheck.normal.y * extraPush;
  }
}

export function handleCarCollisions(
  car: CarState,
  otherCars: CarState[],
): void {
  for (const other of otherCars) {
    if (other.id === car.id) continue;

    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const dist = Math.hypot(dx, dy);
    const minDist = CAR_CONSTANTS.COLLISION_RADIUS * 2;

    if (dist < minDist && dist > 0) {
      const nx = dx / dist;
      const ny = dy / dist;

      const overlap = minDist - dist;
      const pushX = nx * overlap * 0.5;
      const pushY = ny * overlap * 0.5;

      car.x -= pushX;
      car.y -= pushY;
      other.x += pushX;
      other.y += pushY;

      const relVelX =
        Math.cos(other.angle) * other.velocity -
        Math.cos(car.angle) * car.velocity;
      const relVelY =
        Math.sin(other.angle) * other.velocity -
        Math.sin(car.angle) * car.velocity;

      const velAlongNormal = relVelX * nx + relVelY * ny;

      if (velAlongNormal > 0) continue;

      const restitution = 0.3;
      const impulse = -(1 + restitution) * velAlongNormal / 2;

      const carVel = car.velocity;
      const otherVel = other.velocity;

      car.velocity = carVel - impulse * 0.5;
      other.velocity = otherVel + impulse * 0.5;
    }
  }
}

export function isPointInsidePolygon(
  x: number,
  y: number,
  polygon: Array<{ x: number; y: number }>,
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    if (
      yi > y !== yj > y &&
      x < (xj - xi) * (y - yi) / (yj - yi) + xi
    ) {
      inside = !inside;
    }
  }
  return inside;
}

export function isPointOnTrack(
  x: number,
  y: number,
  track: Track,
): boolean {
  return (
    isPointInsidePolygon(x, y, track.outerPolygon) &&
    !isPointInsidePolygon(x, y, track.innerPolygon)
  );
}
