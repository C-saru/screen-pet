/**
 * Motor principal: bucle requestAnimationFrame con delta-time y física 2D.
 * 100 % agnóstico al DOM — recibe todo a través de EnvironmentAdapter.
 */

import type { EnvironmentAdapter, PetState, PetConfig, Bounds, Vector2D, EngineEvent } from './types.js';
import { PET_CONFIG } from './config.js';
import { createInitialState, updateFSM, isPointerOnCharacter } from './fsm.js';

export interface EngineCallbacks {
  onStateChange?: (state: PetState) => void;
  onEvent?: (event: EngineEvent) => void;
}

export class Engine {
  private adapter: EnvironmentAdapter;
  private config: PetConfig;
  private callbacks: EngineCallbacks;

  private state: PetState;
  private viewportBounds: Bounds;
  private pointerPos: Vector2D = { x: 0, y: 0 };
  private isPointerDown = false;
  private isPointerOnChar = false;

  private frameId: number | null = null;
  private lastTimestamp = 0;
  private running = false;

  private unsubscribeResize: (() => void) | null = null;
  private unsubscribePointerDown: (() => void) | null = null;
  private unsubscribePointerMove: (() => void) | null = null;
  private unsubscribePointerUp: (() => void) | null = null;

  constructor(adapter: EnvironmentAdapter, config: PetConfig = PET_CONFIG, callbacks: EngineCallbacks = {}) {
    this.adapter = adapter;
    this.config = config;
    this.callbacks = callbacks;

    this.viewportBounds = adapter.getViewportBounds();
    this.state = createInitialState(config, this.viewportBounds);
  }

  /** Inicia el bucle principal. */
  start(): void {
    if (this.running) return;
    this.running = true;

    // Suscribirse a eventos del adaptador
    this.unsubscribeResize = this.adapter.onResize((bounds) => this.handleResize(bounds));
    this.unsubscribePointerDown = this.adapter.onPointerDown(
      (onChar, pos) => this.handlePointerDown(onChar, pos)
    );
    this.unsubscribePointerMove = this.adapter.onPointerMove((pos) => this.handlePointerMove(pos));
    this.unsubscribePointerUp = this.adapter.onPointerUp(() => this.handlePointerUp());

    // Primer frame
    this.lastTimestamp = this.adapter.now();
    this.frameId = this.adapter.requestFrame((ts) => this.tick(ts));
  }

  /** Detiene el bucle y limpia suscripciones. */
  stop(): void {
    if (!this.running) return;
    this.running = false;

    if (this.frameId !== null) {
      this.adapter.cancelFrame(this.frameId);
      this.frameId = null;
    }

    this.unsubscribeResize?.();
    this.unsubscribePointerDown?.();
    this.unsubscribePointerMove?.();
    this.unsubscribePointerUp?.();

    this.unsubscribeResize = null;
    this.unsubscribePointerDown = null;
    this.unsubscribePointerMove = null;
    this.unsubscribePointerUp = null;
  }

  /** Devuelve el estado actual (solo lectura). */
  getState(): Readonly<PetState> {
    return this.state;
  }

  /** Devuelve los límites actuales del viewport. */
  getViewportBounds(): Bounds {
    return this.viewportBounds;
  }

  /** Bucle principal: calcula deltaTime, actualiza FSM y física. */
  private tick(timestamp: number): void {
    if (!this.running) return;

    // Delta time en segundos con clamp
    const deltaMs = timestamp - this.lastTimestamp;
    const deltaTime = Math.min(deltaMs / 1000, this.config.maxDeltaTime);
    this.lastTimestamp = timestamp;

    // Actualizar FSM
    const prevStateType = this.state.type;
    this.state = updateFSM(
      this.state,
      deltaTime,
      this.config,
      this.viewportBounds,
      this.pointerPos,
      this.isPointerDown,
      this.isPointerOnChar
    );

    // Física de movimiento según estado
    this.updatePhysics(deltaTime);

    // Emitir evento de cambio de estado
    if (this.state.type !== prevStateType) {
      this.callbacks.onEvent?.({
        type: 'STATE_CHANGE',
        from: prevStateType,
        to: this.state.type,
      });
    }

    // Notificar cambio de estado
    this.callbacks.onStateChange?.(this.state);

    // Siguiente frame
    this.frameId = this.adapter.requestFrame((ts) => this.tick(ts));
  }

  /** Aplica física según el estado actual. */
  private updatePhysics(deltaTime: number): void {
    switch (this.state.type) {
      case 'WALK': {
        if (this.state.velocity.x !== 0 || this.state.velocity.y !== 0) {
          this.state = {
            ...this.state,
            position: {
              x: this.state.position.x + this.state.velocity.x * deltaTime,
              y: this.state.position.y + this.state.velocity.y * deltaTime,
            },
          };
        }
        break;
      }

      case 'DRAG': {
        // En DRAG, la posición sigue exactamente al puntero (centrado)
        this.state = {
          ...this.state,
          position: { ...this.pointerPos },
          velocity: { x: 0, y: 0 },
        };
        break;
      }

      case 'IDLE':
      default:
        // Sin movimiento en IDLE
        break;
    }
  }

  /** Maneja resize del viewport. */
  private handleResize(bounds: Bounds): void {
    this.viewportBounds = bounds;
    this.callbacks.onEvent?.({ type: 'BOUNDS_CHANGE', bounds });

    // Clampear posición actual dentro de los nuevos límites
    const half = this.config.spriteSize / 2;
    const margin = this.config.edgeMargin;
    const clampedX = clamp(
      this.state.position.x,
      bounds.left + half + margin,
      bounds.right - half - margin
    );
    const clampedY = clamp(
      this.state.position.y,
      bounds.top + half + margin,
      bounds.bottom - half - margin
    );

    if (clampedX !== this.state.position.x || clampedY !== this.state.position.y) {
      this.state = { ...this.state, position: { x: clampedX, y: clampedY } };
      this.callbacks.onStateChange?.(this.state);
    }
  }

  /** Maneja pointer down. */
  private handlePointerDown(onCharacter: boolean, pos: Vector2D): void {
    this.isPointerDown = true;
    this.isPointerOnChar = onCharacter;
    this.pointerPos = pos;
  }

  /** Maneja pointer move. */
  private handlePointerMove(pos: Vector2D): void {
    this.pointerPos = pos;
    // Actualizar hit-test en tiempo real para transiciones suaves
    this.isPointerOnChar = isPointerOnCharacter(pos, this.state.position, this.config.spriteSize);
  }

  /** Maneja pointer up. */
  private handlePointerUp(): void {
    this.isPointerDown = false;
    this.isPointerOnChar = false;
  }
}

/** Helper clamp (re-exportado para conveniencia). */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}