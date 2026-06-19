import type { Track } from '../types';

function createCircuitTrack(): Track {
  const centerX = 1000;
  const centerY = 1000;
  const outerRadius = 600;
  const innerRadius = 350;
  const width = outerRadius - innerRadius;
  const segments = 48;

  const waypoints: Array<{ x: number; y: number }> = [];
  const outerPolygon: Array<{ x: number; y: number }> = [];
  const innerPolygon: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const wobble = Math.sin(angle * 3) * 30;
    const r = (outerRadius + innerRadius) / 2 + wobble;
    waypoints.push({
      x: centerX + Math.cos(angle) * r,
      y: centerY + Math.sin(angle) * r,
    });
  }

  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const wobble = Math.sin(angle * 3) * 30;
    outerPolygon.push({
      x: centerX + Math.cos(angle) * (outerRadius + wobble),
      y: centerY + Math.sin(angle) * (outerRadius + wobble),
    });
  }

  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const wobble = Math.sin(angle * 3) * 30;
    innerPolygon.push({
      x: centerX + Math.cos(angle) * (innerRadius + wobble),
      y: centerY + Math.sin(angle) * (innerRadius + wobble),
    });
  }

  innerPolygon.reverse();

  const checkpoints: Array<{ x: number; y: number; radius: number }> = [];
  const numCheckpoints = 8;
  for (let i = 0; i < numCheckpoints; i++) {
    const angle = (i / numCheckpoints) * Math.PI * 2 - Math.PI / 2;
    const r = (outerRadius + innerRadius) / 2;
    checkpoints.push({
      x: centerX + Math.cos(angle) * r,
      y: centerY + Math.sin(angle) * r,
      radius: width * 0.6,
    });
  }

  const startAngle = -Math.PI / 2;
  const startR = (outerRadius + innerRadius) / 2;
  const startPositions: Array<{ x: number; y: number; angle: number }> = [];
  for (let i = 0; i < 8; i++) {
    const offsetX = Math.cos(startAngle + Math.PI / 2) * (i % 2 === 0 ? -30 : 30);
    const offsetY = Math.sin(startAngle + Math.PI / 2) * (i % 2 === 0 ? -30 : 30);
    const backOffset = Math.floor(i / 2) * 50;
    startPositions.push({
      x: centerX + Math.cos(startAngle) * startR + offsetX + Math.cos(startAngle) * backOffset,
      y: centerY + Math.sin(startAngle) * startR + offsetY + Math.sin(startAngle) * backOffset,
      angle: startAngle,
    });
  }

  return {
    id: 'circuit-01',
    name: '霓虹环形赛道',
    waypoints,
    width,
    innerPolygon,
    outerPolygon,
    checkpoints,
    startPosition: startPositions[0],
    startPositions,
    laps: 3,
  };
}

export const TRACKS: Track[] = [createCircuitTrack()];

export function getTrackById(id: string): Track | undefined {
  return TRACKS.find((t) => t.id === id);
}

export function getTracksList(): Array<{ id: string; name: string }> {
  return TRACKS.map((t) => ({ id: t.id, name: t.name }));
}
