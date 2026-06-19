import type { PlayerState, Track } from '../../shared/types';
import { distance } from '../../shared/math/utils';

export function checkCheckpoint(
  player: PlayerState,
  track: Track,
): { passed: boolean; checkpointIndex: number } {
  const nextCheckpointIndex = (player.checkpoint + 1) % track.checkpoints.length;
  const nextCheckpoint = track.checkpoints[nextCheckpointIndex];

  const dist = distance(
    player.x,
    player.y,
    nextCheckpoint.x,
    nextCheckpoint.y,
  );

  if (dist < nextCheckpoint.radius) {
    return { passed: true, checkpointIndex: nextCheckpointIndex };
  }

  return { passed: false, checkpointIndex: player.checkpoint };
}

export function checkLapComplete(
  player: PlayerState,
  track: Track,
  previousCheckpoint: number,
): { lapComplete: boolean; newLap: number } {
  if (
    previousCheckpoint === track.checkpoints.length - 1 &&
    player.checkpoint === 0
  ) {
    return { lapComplete: true, newLap: player.lap + 1 };
  }
  return { lapComplete: false, newLap: player.lap };
}

export function checkRaceComplete(
  players: PlayerState[],
  track: Track,
): boolean {
  const finishedPlayers = players.filter((p) => p.finished);
  const racingPlayers = players.filter((p) => !p.finished);

  if (racingPlayers.length === 0) return true;

  return finishedPlayers.length > 0 && racingPlayers.length === 0;
}

export function calculateRaceResults(
  players: PlayerState[],
): Array<{
  position: number;
  playerId: string;
  playerName: string;
  totalTime: number;
  bestLap: number;
  maxSpeed: number;
  avgSpeed: number;
  collisionCount: number;
}> {
  const sorted = [...players].sort((a, b) => {
    if (a.finished && !b.finished) return -1;
    if (!a.finished && b.finished) return 1;
    if (a.finished && b.finished) return a.raceTime - b.raceTime;
    if (a.lap !== b.lap) return b.lap - a.lap;
    return b.checkpoint - a.checkpoint;
  });

  return sorted.map((player, index) => {
    const raceTimeSeconds = player.raceTime > 0 ? player.raceTime / 1000 : 1;
    const avgSpeed = player.totalDistance / raceTimeSeconds;

    return {
      position: index + 1,
      playerId: player.id,
      playerName: player.name,
      totalTime: player.raceTime,
      bestLap: player.bestLapTime,
      maxSpeed: player.maxSpeed,
      avgSpeed,
      collisionCount: player.collisionCount,
    };
  });
}
