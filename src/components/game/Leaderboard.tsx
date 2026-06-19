import React from 'react';
import type { PlayerState } from '../../../shared/types';
import { COLORS } from '../../../shared/constants';
import { formatTime } from '../../../shared/math/utils';

interface LeaderboardProps {
  players: PlayerState[];
  currentPlayerId: string;
}

export const Leaderboard: React.FC<LeaderboardProps> = ({ players, currentPlayerId }) => {
  const sortedPlayers = [...players].sort((a, b) => {
    if (a.finished && !b.finished) return -1;
    if (!a.finished && b.finished) return 1;
    if (a.finished && b.finished) return a.raceTime - b.raceTime;
    if (a.lap !== b.lap) return b.lap - a.lap;
    return b.checkpoint - a.checkpoint;
  });

  const getPingColor = (ping: number): string => {
    if (ping < 50) return COLORS.SUCCESS;
    if (ping < 100) return COLORS.WARNING;
    return COLORS.DANGER;
  };

  return (
    <div className="absolute top-6 right-6 pointer-events-none">
      <div
        className="rounded-lg p-4 min-w-64"
        style={{
          background: 'rgba(18,18,26,0.85)',
          backdropFilter: 'blur(10px)',
          border: `1px solid ${COLORS.PRIMARY}40`,
          boxShadow: `0 0 30px ${COLORS.PRIMARY}20`,
        }}
      >
        <div
          className="text-lg font-bold mb-3 pb-2 border-b"
          style={{
            color: COLORS.PRIMARY,
            fontFamily: "'Orbitron', monospace",
            borderColor: `${COLORS.PRIMARY}30`,
            textShadow: `0 0 10px ${COLORS.PRIMARY}80`,
          }}
        >
          实时排名
        </div>

        <div className="space-y-2">
          {sortedPlayers.map((player, index) => (
            <div
              key={player.id}
              className="flex items-center gap-3 p-2 rounded"
              style={{
                background: player.id === currentPlayerId ? `${COLORS.PRIMARY}15` : 'transparent',
                border: player.id === currentPlayerId ? `1px solid ${COLORS.PRIMARY}40` : '1px solid transparent',
              }}
            >
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                style={{
                  background: index === 0 ? 'linear-gradient(135deg, #ffd700, #ff8c00)' :
                             index === 1 ? 'linear-gradient(135deg, #c0c0c0, #808080)' :
                             index === 2 ? 'linear-gradient(135deg, #cd7f32, #8b4513)' :
                             COLORS.SURFACE_LIGHT,
                  color: index < 3 ? '#000' : '#888',
                  fontFamily: "'Orbitron', monospace",
                }}
              >
                {index + 1}
              </div>

              <div className="w-4 h-4 rounded-full" style={{
                background: player.color,
                boxShadow: `0 0 10px ${player.color}`,
              }} />

              <div className="flex-1 min-w-0">
                <div
                  className="text-sm font-medium truncate"
                  style={{
                    color: player.id === currentPlayerId ? COLORS.PRIMARY : '#fff',
                    fontFamily: "'JetBrains Mono', monospace",
                  }}
                >
                  {player.name}
                  {player.finished && (
                    <span className="ml-2 text-xs" style={{ color: COLORS.SUCCESS }}>
                      ✓ 完赛
                    </span>
                  )}
                </div>
                <div className="text-xs text-gray-500">
                  LAP {player.lap} · CP {player.checkpoint + 1}
                </div>
              </div>

              <div className="text-right">
                <div
                  className="text-xs"
                  style={{ color: getPingColor(player.ping), fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {player.ping}ms
                </div>
                {player.raceTime > 0 && (
                  <div className="text-xs text-gray-500">
                    {formatTime(player.raceTime)}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
