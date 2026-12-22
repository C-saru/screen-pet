/**
 * Overlay visual: contenedor fixed + Shadow DOM + renderizado del personaje.
 * Aísla completamente estilos y evita click-through en el área transparente.
 */

import type { PetState } from '../core/types.js';
import { PET_CONFIG } from '../core/config.js';

/** SVG inline del personaje (placeholder simple con ojos y dirección). */
const PET_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <!-- Cuerpo redondeado -->
  <ellipse cx="32" cy="40" rx="24" ry="18" fill="#4a90d9" />
  <!-- Ojo izquierdo -->
  <ellipse cx="22" cy="34" rx="5" ry="7" fill="white" />
  <ellipse cx="22" cy="35" rx="2.5" ry="3.5" fill="#1a1a2e" />
  <!-- Ojo derecho -->
  <ellipse cx="42" cy="34" rx="5" ry="7" fill="white" />
  <ellipse cx="42" cy="35" rx="2.5" ry="3.5" fill="#1a1a2e" />
  <!-- Mejillas -->
  <ellipse cx="14" cy="44" rx="6" ry="3" fill="#ffb3d9" opacity="0.6" />
  <ellipse cx="50" cy="44" rx="6" ry="3" fill="#ffb3d9" opacity="0.6" />
  <!-- Detalle superior (orejas/peluche) -->
  <path d="M16 28 Q20 18 24 28 Q28 16 32 24 Q36 16 40 28 Q44 18 48 28" fill="none" stroke="#3a7bc8" stroke-width="2" stroke-linecap="round" />
</svg>
`;

/** SVG para estado WALK (piernas en movimiento). */
const PET_SVG_WALK_1 = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <ellipse cx="32" cy="40" rx="24" ry="18" fill="#4a90d9" />
  <ellipse cx="22" cy="34" rx="5" ry="7" fill="white" />
  <ellipse cx="22" cy="35" rx="2.5" ry="3.5" fill="#1a1a2e" />
  <ellipse cx="42" cy="34" rx="5" ry="7" fill="white" />
  <ellipse cx="42" cy="35" rx="2.5" ry="3.5" fill="#1a1a2e" />
  <ellipse cx="14" cy="44" rx="6" ry="3" fill="#ffb3d9" opacity="0.6" />
  <ellipse cx="50" cy="44" rx="6" ry="3" fill="#ffb3d9" opacity="0.6" />
  <path d="M16 28 Q20 18 24 28 Q28 16 32 24 Q36 16 40 28 Q44 18 48 28" fill="none" stroke="#3a7bc8" stroke-width="2" stroke-linecap="round" />
  <!-- Pierna izq adelante, der atrás -->
  <ellipse cx="22" cy="54" rx="6" ry="10" fill="#3a7bc8" />
  <ellipse cx="42" cy="50" rx="6" ry="8" fill="#3a7bc8" />
</svg>
`;

const PET_SVG_WALK_2 = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <ellipse cx="32" cy="40" rx="24" ry="18" fill="#4a90d9" />
  <ellipse cx="22" cy="34" rx="5" ry="7" fill="white" />
  <ellipse cx="22" cy="35" rx="2.5" ry="3.5" fill="#1a1a2e" />
  <ellipse cx="42" cy="34" rx="5" ry="7" fill="white" />
  <ellipse cx="42" cy="35" rx="2.5" ry="3.5" fill="#1a1a2e" />
  <ellipse cx="14" cy="44" rx="6" ry="3" fill="#ffb3d9" opacity="0.6" />
  <ellipse cx="50" cy="44" rx="6" ry="3" fill="#ffb3d9" opacity="0.6" />
  <path d="M16 28 Q20 18 24 28 Q28 16 32 24 Q36 16 40 28 Q44 18 48 28" fill="none" stroke="#3a7bc8" stroke-width="2" stroke-linecap="round" />
  <!-- Pierna der adelante, izq atrás -->
  <ellipse cx="22" cy="50" rx="6" ry="8" fill="#3a7bc8" />
  <ellipse cx="42" cy="54" rx="6" ry="10" fill="#3a7bc8" />
</svg>
`;

/** SVG para estado DRAG (expresión sorprendida). */
const PET_SVG_DRAG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <ellipse cx="32" cy="40" rx="24" ry="18" fill="#d9a44a" />
  <ellipse cx="22" cy="34" rx="6" ry="8" fill="white" />
  <ellipse cx="22" cy="36" rx="3" ry="4" fill="#1a1a2e" />
  <ellipse cx="42" cy="34" rx="6" ry="8" fill="white" />
  <ellipse cx="42" cy="36" rx="3" ry="4" fill="#1a1a2e" />
  <ellipse cx="14" cy="44" rx="6" ry="3" fill="#ffb3d9" opacity="0.6" />
  <ellipse cx="50" cy="44" rx="6" ry="3" fill="#ffb3d9" opacity="0.6" />
  <!-- Boca en O -->
  <ellipse cx="32" cy="48" rx="4" ry="5" fill="#1a1a2e" />
  <path d="M16 28 Q20 18 24 28 Q28 16 32 24 Q36 16 40 28 Q44 18 48 28" fill="none" stroke="#b8860b" stroke-width="2" stroke-linecap="round" />
</svg>
`;

type PetSVGState = 'IDLE' | 'WALK_1' | 'WALK_2' | 'DRAG';

const SVG_MAP: Record<PetSVGState, string> = {
  IDLE: PET_SVG,
  WALK_1: PET_SVG_WALK_1,
  WALK_2: PET_SVG_WALK_2,
  DRAG: PET_SVG_DRAG,
};

export class Overlay {
  private root: HTMLElement;
  private shadow: ShadowRoot;
  private characterEl: HTMLElement;
  private walkFrame = 0;
  private lastWalkTime = 0;
  private currentState: PetState['type'] = 'IDLE';

  constructor() {
    // Contenedor raíz fixed full-screen
    this.root = document.createElement('div');
    this.root.style.cssText = `
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 2147483647;
      contain: layout style;
    `;

    // Shadow DOM abierto para aislamiento de estilos
    this.shadow = this.root.attachShadow({ mode: 'open' });

    // Estilos internos del Shadow DOM
    const style = document.createElement('style');
    style.textContent = `
      :host {
        display: block;
        width: 100%;
        height: 100%;
      }
      #character {
        position: absolute;
        left: 0;
        top: 0;
        transform-origin: center center;
        will-change: transform;
        pointer-events: auto; /* Solo el personaje captura clicks */
        user-select: none;
        -webkit-user-drag: none;
        transition: filter 0.1s ease;
      }
      #character:hover {
        filter: drop-shadow(0 4px 8px rgba(0,0,0,0.2));
      }
      #character:active {
        filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3)) scale(0.95);
      }
      /* Animación sutil de respiración en IDLE */
      @keyframes breathe {
        0%, 100% { transform: translate(-50%, -50%) scale(1); }
        50% { transform: translate(-50%, -50%) scale(1.02); }
      }
      #character.idle {
        animation: breathe 3s ease-in-out infinite;
      }
      #character.walk {
        animation: none;
      }
      #character.drag {
        animation: none;
        filter: drop-shadow(0 6px 12px rgba(0,0,0,0.25));
      }
    `;
    this.shadow.appendChild(style);

    // Elemento del personaje
    this.characterEl = document.createElement('div');
    this.characterEl.id = 'character';
    this.characterEl.style.cssText = `
      width: ${PET_CONFIG.spriteSize}px;
      height: ${PET_CONFIG.spriteSize}px;
      transform: translate(-50%, -50%) scaleX(1);
    `;
    this.characterEl.innerHTML = PET_SVG;
    this.shadow.appendChild(this.characterEl);

    // Inyectar en body
    document.body.appendChild(this.root);
  }

  /** Actualiza la posición y estado visual del personaje. */
  update(state: PetState): void {
    const { position, scaleX, type } = state;

    // Posición usando translate3d para aceleración GPU
    this.characterEl.style.transform = `translate3d(${position.x}px, ${position.y}px, 0) scaleX(${scaleX})`;

    // Actualizar clase de estado para CSS
    this.characterEl.classList.remove('idle', 'walk', 'drag');
    this.characterEl.classList.add(type.toLowerCase());

    // Cambiar SVG según estado
    if (type !== this.currentState) {
      this.currentState = type;
      this.walkFrame = 0;
      this.lastWalkTime = 0;
      this.setSVGForState(this.mapStateToSVG(type));
    } else if (type === 'WALK') {
      // Alternar frames de caminata cada ~200ms
      const now = performance.now();
      if (now - this.lastWalkTime > 200) {
        this.walkFrame = 1 - this.walkFrame;
        this.lastWalkTime = now;
        this.setSVGForState(this.mapStateToSVG(type));
      }
    }
  }

  private mapStateToSVG(type: PetState['type']): PetSVGState {
    switch (type) {
      case 'IDLE': return 'IDLE';
      case 'WALK': return this.walkFrame === 0 ? 'WALK_1' : 'WALK_2';
      case 'DRAG': return 'DRAG';
    }
  }

  private setSVGForState(state: PetSVGState): void {
    this.characterEl.innerHTML = SVG_MAP[state];
  }

  /** Obtiene el elemento del personaje (para hit-testing externo si se necesita). */
  getCharacterElement(): HTMLElement {
    return this.characterEl;
  }

  /** Obtiene el contenedor raíz. */
  getRootElement(): HTMLElement {
    return this.root;
  }

  /** Limpia y elimina el overlay del DOM. */
  destroy(): void {
    this.root.remove();
  }
}