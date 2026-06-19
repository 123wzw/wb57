import React from 'react';
import { CAR_CONSTANTS, COLORS } from '../../../shared/constants';
import { formatTime } from '../../../shared/math/utils';

interface SpeedMeterProps {
  speed: number;
  lap: number;
  totalLaps: number;
  raceTime: number;
}

export const SpeedMeter: React.FC<SpeedMeterProps> = ({ speed, lap, totalLaps, raceTime }) => {
  const speedPercent = Math.min(Math.abs(speed) / CAR_CONSTANTS.MAX_SPEED, 1);
  const angle = -120 + speedPercent * 240;

  return (
    <div className="absolute bottom-6 left-6 pointer-events-none">
      <div className="relative w-40 h-40">
        <div
          className="absolute inset-0 rounded-full border-4 border-opacity-30"
          style={{
            borderColor: COLORS.PRIMARY,
            background: 'radial-gradient(circle, rgba(10,10,15,0.9) 0%, rgba(18,18,26,0.8) 70%, rgba(26,26,46,0.6) 100%)',
            boxShadow: `0 0 30px ${COLORS.PRIMARY}40, inset 0 0 20px rgba(0,0,0,0.5)`,
          }}
        >
          <svg className="absolute inset-0 w-full h-full" viewBox="-100 -100 200 200">
            {[...Array(25)].map((_, i) => {
              const tickAngle = -120 + i * 10;
              const rad = (tickAngle * Math.PI) / 180;
              const isMajor = i % 5 === 0;
              const innerR = isMajor ? 65 : 70;
              const outerR = 80;
              return (
                <line
                  key={i}
                  x1={Math.cos(rad) * innerR}
                  y1={Math.sin(rad) * innerR}
                  x2={Math.cos(rad) * outerR}
                  y2={Math.sin(rad) * outerR}
                  stroke={i <= speedPercent * 24 ? COLORS.PRIMARY : '#444'}
                  strokeWidth={isMajor ? 3 : 1.5}
                />
              );
            })}

            <line
              x1="0"
              y1="0"
              x2={Math.cos((angle * Math.PI) / 180) * 60}
              y2={Math.sin((angle * Math.PI) / 180) * 60}
              stroke={COLORS.DANGER}
              strokeWidth="3"
              strokeLinecap="round"
              style={{
                filter: `drop-shadow(0 0 8px ${COLORS.DANGER})`,
              }}
            />

            <circle cx="0" cy="0" r="8" fill={COLORS.SURFACE} stroke={COLORS.PRIMARY} strokeWidth="2" />
          </svg>
        </div>

        <div className="absolute inset-0 flex flex-col items-center justify-end pb-8">
          <div
            className="text-4xl font-bold"
            style={{
              color: COLORS.PRIMARY,
              fontFamily: "'Orbitron', monospace",
              textShadow: `0 0 15px ${COLORS.PRIMARY}`,
            }}
          >
            {Math.round(Math.abs(speed))}
          </div>
          <div className="text-xs text-gray-400" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
            KM/H
          </div>
        </div>

        <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 flex gap-4">
          <div
            className="px-3 py-1 rounded text-sm"
            style={{
              background: 'rgba(18,18,26,0.9)',
              border: `1px solid ${COLORS.SECONDARY}60`,
              color: COLORS.SECONDARY,
              fontFamily: "'Orbitron', monospace",
              boxShadow: `0 0 15px ${COLORS.SECONDARY}30`,
            }}
          >
            LAP {lap}/{totalLaps}
          </div>
          <div
            className="px-3 py-1 rounded text-sm"
            style={{
              background: 'rgba(18,18,26,0.9)',
              border: `1px solid ${COLORS.SUCCESS}60`,
              color: COLORS.SUCCESS,
              fontFamily: "'JetBrains Mono', monospace",
              boxShadow: `0 0 15px ${COLORS.SUCCESS}30`,
            }}
          >
            {formatTime(raceTime)}
          </div>
        </div>
      </div>
    </div>
  );
};
