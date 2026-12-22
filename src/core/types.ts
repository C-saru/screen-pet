/**
 * Tipos centrales 100 % agnósticos al DOM y a APIs de extensión.
 * Ningún archivo en src/core/ debe importar window, document, ni CSS.
 */

/** Vector 2D simple para posición, velocidad y dirección. */
export interface Vector2D {
  x: number;
  y: number;
}

/** Rectángulo delimitador (viewport o sprite). */
export interface Bounds {
  width: number;
  height: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Estados posibles de la mascota. */
export type PetStateType = 'IDLE' | 'WALK' | 'DRAG';

/** Configuración del estado actual de la mascota. */
export interface PetState {
  type: PetStateType;
  /** Tiempo restante en el estado actual (segundos). */
  timeRemaining: number;
  /** Dirección actual de movimiento (normalizada). */
  direction: Vector2D;
  /** Punto objetivo actual (para WALK). */
  target?: Vector2D;
  /** Posición actual del sprite (centro). */
  position: Vector2D;
  /** Velocidad actual en px/s. */
  velocity: Vector2D;
  /** Escala horizontal (-1 = izquierda, 1 = derecha). */
  scaleX: number;
}

/** Interfaz que el núcleo usa para leer el entorno.
 *  La implementación concreta (web-adapter.ts) vive en adapters/. */
export interface EnvironmentAdapter {
  /** Dimensiones actuales del viewport (área visible). */
  getViewportBounds(): Bounds;
  /** Posición actual del puntero/ratón en coordenadas de viewport. */
  getPointerPosition(): Vector2D;
  /** Tiempo actual en milisegundos (monotónico si está disponible). */
  now(): number;
  /** Suscribe a cambios de tamaño del viewport. */
  onResize(callback: (bounds: Bounds) => void): () => void;
  /** Suscribe a eventos de puntero sobre el personaje. */
  onPointerDown(callback: (onCharacter: boolean, pos: Vector2D) => void): () => void;
  onPointerMove(callback: (pos: Vector2D) => void): () => void;
  onPointerUp(callback: () => void): () => void;
  /** Callback de cada frame (requestAnimationFrame). */
  requestFrame(callback: (timestamp: number) => void): number;
  cancelFrame(id: number): void;
}

/** Configuración inmutable de la mascota (velocidad, tamaños, tiempos). */
export interface PetConfig {
  /** Velocidad de caminar en px/s. */
  walkSpeed: number;
  /** Tamaño del sprite (cuadrado) en px. */
  spriteSize: number;
  /** Margen de seguridad desde los bordes del viewport. */
  edgeMargin: number;
  /** Rango de duración del estado IDLE [min, max] en segundos. */
  idleDurationRange: [number, number];
  /** Rango de duración del estado WALK [min, max] en segundos. */
  walkDurationRange: [number, number];
  /** Clamp máximo de deltaTime para evitar saltos al cambiar de pestaña (segundos). */
  maxDeltaTime: number;
}

/** Eventos que el motor puede emitir (para logging, debugging, futuras extensiones). */
export type EngineEvent =
  | { type: 'STATE_CHANGE'; from: PetStateType; to: PetStateType }
  | { type: 'BOUNDS_CHANGE'; bounds: Bounds }
  | { type: 'ERROR'; message: string };