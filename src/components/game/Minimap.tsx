import React from 'react';
import type { PlayerState, Track } from '../../../shared/types';
import { COLORS } from '../../../shared/constants';

interface MinimapProps {
  track: Track;
  players: PlayerState[];
  currentPlayerId: string;
}

export const Minimap: React.FC<MinimapProps> = ({ track, players, currentPlayerId }) => {
  const size = 180;
  const padding = 10;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of track.outerPolygon) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }

  const trackWidth = maxX - minX;
  const trackHeight = maxY - minY;
  const scale = Math.min((size - padding * 2) / trackWidth, (size - padding * 2) / trackHeight);

  const offsetX = (size - trackWidth * scale) / 2 - minX * scale;
  const offsetY = (size - trackHeight * scale) / 2 - minY * scale;

  const transformPoint = (x: number, y: number) => ({
    x: x * scale + offsetX,
    y: y * scale + offsetY,
  });

  const renderPolygon = (polygon: Array<{ x: number; y: number }>, fill: string, stroke: string) => {
    const points = polygon.map((p) => transformPoint(p.x, p.y));
    const pathData = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z';
    return <path d={pathData} fill={fill} stroke={stroke} strokeWidth="1" />;
  };

  return (
    <div className="absolute bottom-6 right-6 pointer-events-none">
      <div
        className="rounded-lg p-3"
        style={{
          background: 'rgba(18,18,26,0.85)',
          backdropFilter: 'blur(10px)',
          border: `1px solid ${COLORS.PRIMARY}40`,
          boxShadow: `0 0 20px ${COLORS.PRIMARY}20`,
        }}
      >
        <svg width={size} height={size}>
          <rect x="0" y="0" width={size} height={size} fill={COLORS.BACKGROUND} rx="8" />

          {renderPolygon(track.outerPolygon, COLORS.TRACK, COLORS.TRACK_EDGE)}
          {renderPolygon(track.innerPolygon, COLORS.GRASS, COLORS.TRACK_EDGE)}

          {track.checkpoints.map((cp, i) => {
            const pos = transformPoint(cp.x, cp.y);
            return (
              <circle
                key={i}
                cx={pos.x}
                cy={pos.y}
                r={cp.radius * scale}
                fill="none"
                stroke={COLORS.SUCCESS}
                strokeWidth="1"
                strokeDasharray="3,3"
                opacity="0.5"
              />
            );
          })}

          {players.map((player) => {
            const pos = transformPoint(player.x, player.y);
            const isCurrent = player.id === currentPlayerId;
            const size = isCurrent ? 6 : 4;

            return (
              <g key={player.id}>
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={size}
                  fill={player.color}
                  style={{
                    filter: `drop-shadow(0 0 ${isCurrent ? 6 : 3}px ${player.color})`,
                  }}
                />
                {isCurrent && (
                  <line
                    x1={pos.x}
                    y1={pos.y}
                    x2={pos.x + Math.cos(player.angle) * 10}
                    y2={pos.y + Math.sin(player.angle) * 10}
                    stroke="#fff"
                    strokeWidth="2"
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
