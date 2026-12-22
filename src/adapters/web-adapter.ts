/**
 * Implementación de EnvironmentAdapter para el navegador (sandbox local).
 * Único punto que toca window, document, APIs del navegador.
 */

import type { EnvironmentAdapter, Bounds, Vector2D } from '../core/types.js';

/** Convierte ClientRect a Bounds. */
function rectToBounds(rect: DOMRect): Bounds {
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height,
  };
}

export class WebAdapter implements EnvironmentAdapter {
  private resizeCallbacks: Set<(bounds: Bounds) => void> = new Set();
  private pointerDownCallbacks: Set<(onCharacter: boolean, pos: Vector2D) => void> = new Set();
  private pointerMoveCallbacks: Set<(pos: Vector2D) => void> = new Set();
  private pointerUpCallbacks: Set<() => void> = new Set();

  private characterHitTest: ((pos: Vector2D) => boolean) | null = null;
  private lastPointerPos: Vector2D = { x: 0, y: 0 };

  constructor() {
    // Listeners globales
    window.addEventListener('resize', this.handleResize.bind(this), { passive: true });
    window.addEventListener('pointermove', this.handlePointerMove.bind(this), { passive: true });
    window.addEventListener('pointerdown', this.handlePointerDown.bind(this), { passive: true });
    window.addEventListener('pointerup', this.handlePointerUp.bind(this), { passive: true });

    // Inicializar posición del puntero al centro
    this.lastPointerPos = {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    };
  }

  /** Registra la función de hit-test del personaje (inyectada desde overlay). */
  setCharacterHitTest(fn: (pos: Vector2D) => boolean): void {
    this.characterHitTest = fn;
  }

  // ---- EnvironmentAdapter implementation ----

  getViewportBounds(): Bounds {
    return {
      left: 0,
      top: 0,
      right: window.innerWidth,
      bottom: window.innerHeight,
      width: window.innerWidth,
      height: window.innerHeight,
    };
  }

  getPointerPosition(): Vector2D {
    return { ...this.lastPointerPos };
  }

  now(): number {
    return performance.now();
  }

  onResize(callback: (bounds: Bounds) => void): () => void {
    this.resizeCallbacks.add(callback);
    return () => this.resizeCallbacks.delete(callback);
  }

  onPointerDown(callback: (onCharacter: boolean, pos: Vector2D) => void): () => void {
    this.pointerDownCallbacks.add(callback);
    return () => this.pointerDownCallbacks.delete(callback);
  }

  onPointerMove(callback: (pos: Vector2D) => void): () => void {
    this.pointerMoveCallbacks.add(callback);
    return () => this.pointerMoveCallbacks.delete(callback);
  }

  onPointerUp(callback: () => void): () => void {
    this.pointerUpCallbacks.add(callback);
    return () => this.pointerUpCallbacks.delete(callback);
  }

  requestFrame(callback: (timestamp: number) => void): number {
    return requestAnimationFrame(callback);
  }

  cancelFrame(id: number): void {
    cancelAnimationFrame(id);
  }

  // ---- Event handlers internos ----

  private handleResize(): void {
    const bounds = this.getViewportBounds();
    this.resizeCallbacks.forEach((cb) => cb(bounds));
  }

  private handlePointerMove(event: PointerEvent): void {
    this.lastPointerPos = { x: event.clientX, y: event.clientY };
    this.pointerMoveCallbacks.forEach((cb) => cb(this.lastPointerPos));
  }

  private handlePointerDown(event: PointerEvent): void {
    // Determinar si el click fue sobre el personaje
    const onCharacter = this.characterHitTest?.(this.lastPointerPos) ?? false;
    this.pointerDownCallbacks.forEach((cb) => cb(onCharacter, this.lastPointerPos));
  }

  private handlePointerUp(): void {
    this.pointerUpCallbacks.forEach((cb) => cb());
  }

  /** Limpia todos los listeners (para testing o destrucción). */
  destroy(): void {
    window.removeEventListener('resize', this.handleResize.bind(this));
    window.removeEventListener('pointermove', this.handlePointerMove.bind(this));
    window.removeEventListener('pointerdown', this.handlePointerDown.bind(this));
    window.removeEventListener('pointerup', this.handlePointerUp.bind(this));

    this.resizeCallbacks.clear();
    this.pointerDownCallbacks.clear();
    this.pointerMoveCallbacks.clear();
    this.pointerUpCallbacks.clear();
    this.characterHitTest = null;
  }
}