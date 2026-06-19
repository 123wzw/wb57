import type { CarState, InputState, Track } from '../../shared/types';
import { CAR_CONSTANTS } from '../../shared/constants';
import { updateCarPhysics } from '../../shared/physics/CarPhysics';

export class AntiCheatModule {
  private readonly MAX_POSITION_ERROR = 30;
  private readonly MAX_SPEED_MULTIPLIER = 1.2;
  private readonly MAX_VIOLATIONS = 5;

  validatePlayerInput(
    playerId: string,
    clientState: CarState,
    input: InputState,
    serverState: CarState,
    dt: number,
    track: Track,
  ): { valid: boolean; reason?: string; correctedState?: CarState } {
    const maxAllowedSpeed = CAR_CONSTANTS.MAX_SPEED * this.MAX_SPEED_MULTIPLIER;
    if (Math.abs(clientState.velocity) > maxAllowedSpeed) {
      return {
        valid: false,
        reason: 'Speed hack detected',
        correctedState: {
          ...serverState,
          velocity: Math.sign(clientState.velocity) * maxAllowedSpeed,
        },
      };
    }

    const posDelta = Math.hypot(
      clientState.x - serverState.x,
      clientState.y - serverState.y,
    );
    const maxPossibleDistance = maxAllowedSpeed * dt * 2;

    if (posDelta > maxPossibleDistance) {
      return {
        valid: false,
        reason: 'Teleport detected',
        correctedState: { ...serverState },
      };
    }

    const simulatedState = updateCarPhysics({ ...serverState }, input, dt, track);
    const simError = Math.hypot(
      simulatedState.x - clientState.x,
      simulatedState.y - clientState.y,
    );

    if (simError > this.MAX_POSITION_ERROR) {
      return {
        valid: false,
        reason: 'Physics mismatch',
        correctedState: simulatedState,
      };
    }

    return { valid: true };
  }

  onViolation(playerId: string, reason: string, roomPlayers: Map<string, any>): boolean {
    const player = roomPlayers.get(playerId);
    if (!player) return false;

    player.violations = (player.violations || 0) + 1;

    console.warn(
      `[AntiCheat] Violation for ${playerId} (${player.name}): ${reason} (count: ${player.violations})`,
    );

    if (player.violations >= this.MAX_VIOLATIONS) {
      return true;
    }
    return false;
  }
}

export const antiCheat = new AntiCheatModule();
