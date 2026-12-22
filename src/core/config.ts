/**
 * Constantes de configuración de la mascota.
 * Valores ajustables sin tocar la lógica del motor.
 */

import type { PetConfig } from './types.js';

export const PET_CONFIG: PetConfig = {
  /** Velocidad de caminar en píxeles por segundo. */
  walkSpeed: 120,

  /** Tamaño del sprite (cuadrado) en píxeles. */
  spriteSize: 64,

  /** Margen desde los bordes del viewport para no salir de pantalla. */
  edgeMargin: 16,

  /** Duración aleatoria del estado IDLE: entre 2 y 5 segundos. */
  idleDurationRange: [2, 5] as [number, number],

  /** Duración aleatoria del estado WALK: entre 3 y 7 segundos. */
  walkDurationRange: [3, 7] as [number, number],

  /** Clamp máximo de deltaTime (100 ms) para evitar saltos grandes al volver de background. */
  maxDeltaTime: 0.1,
} as const;

/** Genera un número aleatorio en [min, max]. */
export function randomInRange(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

/** Genera un vector de dirección aleatorio normalizado. */
export function randomDirection(): { x: number; y: number } {
  const angle = Math.random() * Math.PI * 2;
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

/** Clampa un valor entre min y max. */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Normaliza un vector (devuelve {0,0} si la magnitud es 0). */
export function normalize(v: { x: number; y: number }): { x: number; y: number } {
  const mag = Math.hypot(v.x, v.y);
  if (mag === 0) return { x: 0, y: 0 };
  return { x: v.x / mag, y: v.y / mag };
}