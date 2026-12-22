/**
 * Máquina de Estados Finitos (FSM) para la mascota.
 * Estados: IDLE | WALK | DRAG
 * Transiciones válidas:
 *   IDLE  -> WALK  (tiempo agotado)
 *   IDLE  -> DRAG  (pointerdown sobre personaje)
 *   WALK  -> IDLE  (tiempo agotado o colisión con borde)
 *   WALK  -> DRAG  (pointerdown sobre personaje)
 *   DRAG  -> IDLE  (pointerup)
 */

import type { PetState, PetStateType, PetConfig, Vector2D, Bounds } from './types.js';
import { randomInRange, clamp, normalize, randomDirection } from './config.js';

/** Crea el estado inicial de la mascota. */
export function createInitialState(config: PetConfig, bounds: Bounds): PetState {
  const startX = clamp(bounds.left + config.spriteSize / 2 + config.edgeMargin, bounds.left, bounds.right);
  const startY = clamp(bounds.top + config.spriteSize / 2 + config.edgeMargin, bounds.top, bounds.bottom);

  return {
    type: 'IDLE',
    timeRemaining: randomInRange(...config.idleDurationRange),
    direction: { x: 0, y: 0 },
    position: { x: startX, y: startY },
    velocity: { x: 0, y: 0 },
    scaleX: 1,
  };
}

/** Calcula un nuevo punto objetivo aleatorio dentro de los límites válidos. */
function pickRandomTarget(bounds: Bounds, config: PetConfig, currentPos: Vector2D): Vector2D {
  const minX = bounds.left + config.spriteSize / 2 + config.edgeMargin;
  const maxX = bounds.right - config.spriteSize / 2 - config.edgeMargin;
  const minY = bounds.top + config.spriteSize / 2 + config.edgeMargin;
  const maxY = bounds.bottom - config.spriteSize / 2 - config.edgeMargin;

  // Asegurar que el rango sea válido
  const safeMinX = Math.min(minX, maxX);
  const safeMaxX = Math.max(minX, maxX);
  const safeMinY = Math.min(minY, maxY);
  const safeMaxY = Math.max(minY, maxY);

  return {
    x: randomInRange(safeMinX, safeMaxX),
    y: randomInRange(safeMinY, safeMaxY),
  };
}

/** Actualiza la FSM: devuelve el nuevo estado (inmutabilidad). */
export function updateFSM(
  state: PetState,
  deltaTime: number,
  config: PetConfig,
  bounds: Bounds,
  pointerPos: Vector2D,
  isPointerDown: boolean,
  isPointerOnCharacter: boolean
): PetState {
  let newState = { ...state };
  newState.timeRemaining -= deltaTime;

  // Helper para transicionar de estado
  const transition = (type: PetStateType, extra: Partial<PetState> = {}): PetState => ({
    ...newState,
    type,
    timeRemaining: type === 'IDLE'
      ? randomInRange(...config.idleDurationRange)
      : type === 'WALK'
        ? randomInRange(...config.walkDurationRange)
        : 0, // DRAG no usa timer
    ...extra,
  });

  switch (state.type) {
    case 'IDLE': {
      if (isPointerDown && isPointerOnCharacter) {
        return transition('DRAG', { velocity: { x: 0, y: 0 } });
      }
      if (newState.timeRemaining <= 0) {
        const target = pickRandomTarget(bounds, config, state.position);
        const dir = normalize({ x: target.x - state.position.x, y: target.y - state.position.y });
        return transition('WALK', {
          target,
          direction: dir,
          velocity: { x: dir.x * config.walkSpeed, y: dir.y * config.walkSpeed },
          scaleX: dir.x < 0 ? -1 : 1,
        });
      }
      break;
    }

    case 'WALK': {
      if (isPointerDown && isPointerOnCharacter) {
        return transition('DRAG', { velocity: { x: 0, y: 0 }, target: undefined });
      }
      if (newState.timeRemaining <= 0) {
        return transition('IDLE', { velocity: { x: 0, y: 0 }, direction: { x: 0, y: 0 }, target: undefined });
      }

      // Verificar colisión con bordes y rebotar/cambiar dirección
      const spriteHalf = config.spriteSize / 2;
      const margin = config.edgeMargin;
      const leftBound = bounds.left + spriteHalf + margin;
      const rightBound = bounds.right - spriteHalf - margin;
      const topBound = bounds.top + spriteHalf + margin;
      const bottomBound = bounds.bottom - spriteHalf - margin;

      let bounced = false;
      let newDirX = newState.direction.x;
      let newDirY = newState.direction.y;
      let newPosX = newState.position.x;
      let newPosY = newState.position.y;

      // Colisión horizontal
      if (newPosX <= leftBound && newDirX < 0) {
        newDirX = Math.abs(newDirX);
        newPosX = leftBound;
        bounced = true;
      } else if (newPosX >= rightBound && newDirX > 0) {
        newDirX = -Math.abs(newDirX);
        newPosX = rightBound;
        bounced = true;
      }

      // Colisión vertical
      if (newPosY <= topBound && newDirY < 0) {
        newDirY = Math.abs(newDirY);
        newPosY = topBound;
        bounced = true;
      } else if (newPosY >= bottomBound && newDirY > 0) {
        newDirY = -Math.abs(newDirY);
        newPosY = bottomBound;
        bounced = true;
      }

      if (bounced) {
        const newDir = normalize({ x: newDirX, y: newDirY });
        // Si el rebote anuló el movimiento, elegir nueva dirección aleatoria
        if (newDir.x === 0 && newDir.y === 0) {
          const randDir = randomDirection();
          newDir.x = randDir.x;
          newDir.y = randDir.y;
        }
        const newTarget = pickRandomTarget(bounds, config, { x: newPosX, y: newPosY });
        return {
          ...newState,
          position: { x: newPosX, y: newPosY },
          direction: newDir,
          velocity: { x: newDir.x * config.walkSpeed, y: newDir.y * config.walkSpeed },
          scaleX: newDir.x < 0 ? -1 : 1,
          target: newTarget,
        };
      }
      break;
    }

    case 'DRAG': {
      if (!isPointerDown) {
        return transition('IDLE', { velocity: { x: 0, y: 0 }, direction: { x: 0, y: 0 } });
      }
      // En DRAG, la posición la maneja el engine directamente siguiendo al puntero
      // Aquí solo mantenemos el estado
      break;
    }
  }

  return newState;
}

/** Verifica si el puntero está sobre el personaje (hit-test simple AABB). */
export function isPointerOnCharacter(
  pointer: Vector2D,
  characterPos: Vector2D,
  spriteSize: number
): boolean {
  const half = spriteSize / 2;
  return (
    pointer.x >= characterPos.x - half &&
    pointer.x <= characterPos.x + half &&
    pointer.y >= characterPos.y - half &&
    pointer.y <= characterPos.y + half
  );
}