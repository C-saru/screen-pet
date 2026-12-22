/**
 * Punto de entrada para el sandbox local.
 * Conecta: WebAdapter -> Engine -> Overlay
 */

import { WebAdapter } from './adapters/web-adapter.js';
import { Engine } from './core/engine.js';
import { Overlay } from './ui/overlay.js';
import { PET_CONFIG } from './core/config.js';

// Instanciar adaptador (único punto que toca window/document)
const adapter = new WebAdapter();

// Instanciar motor con callbacks
const engine = new Engine(adapter, PET_CONFIG, {
  onStateChange: (state) => {
    overlay.update(state);
  },
  onEvent: (event) => {
    if (event.type === 'STATE_CHANGE') {
      console.log(`[Pet] Estado: ${event.from} → ${event.to}`);
    } else if (event.type === 'BOUNDS_CHANGE') {
      console.log(`[Pet] Viewport redimensionado: ${event.bounds.width}x${event.bounds.height}`);
    } else if (event.type === 'ERROR') {
      console.error(`[Pet] Error: ${event.message}`);
    }
  },
});

// Instanciar overlay visual
const overlay = new Overlay();

// Conectar hit-test del personaje al adaptador
const characterEl = overlay.getCharacterElement();
adapter.setCharacterHitTest((pos) => {
  const rect = characterEl.getBoundingClientRect();
  return (
    pos.x >= rect.left &&
    pos.x <= rect.right &&
    pos.y >= rect.top &&
    pos.y <= rect.bottom
  );
});

// Iniciar bucle principal
engine.start();

// Manejo de limpieza al cerrar página
window.addEventListener('beforeunload', () => {
  engine.stop();
  adapter.destroy();
  overlay.destroy();
});

// Exponer para debugging en consola
(window as any).__PET__ = {
  engine,
  adapter,
  overlay,
  config: PET_CONFIG,
};

console.log('[Screen Pet] Sandbox iniciado. Usa window.__PET__ para debugging.');