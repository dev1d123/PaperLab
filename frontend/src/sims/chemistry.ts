/**
 * Simulaciones de QUÍMICA dibujadas sobre la hoja (CNEB Ciclos VI y VII).
 * 8 Tipos de experimentos canónicos:
 * 1. density_tower: Torre de densidades y flotabilidad (1.° Sec)
 * 2. kinetic_states: Teoría cinético-molecular y cambios de estado (1.° Sec)
 * 3. candle_combustion: Combustión y consumo de O2 con vaso invertido (1.° Sec)
 * 4. solubility_saturation: Solubilidad, precipitado y temperatura (1.° Sec)
 * 5. gas_reaction: Reacción con desprendimiento de gas y masa constante (2.° Sec)
 * 6. mixture_separation: Cromatografía en papel y separación de pigmentos (2.° Sec)
 * 7. lewis_to_3d_molecule: De estructura de Lewis 2D a molécula 3D (3.° Sec)
 * 8. ph_scale_indicator: Escala de pH e indicadores colorimétricos (4.° Sec)
 */

import type { SolutionPlan, SolutionLine } from '../ar/mathEngine';
import { plainTextTokens } from '../ar/mathEngine';
import type { FigureCanvas } from './figureCanvas';
import { fmtNum as f, num, type FigureRuntime, type FigureSpec, type Readout, type SimControl } from './types';

const line = (title: string, text: string, answer = false): SolutionLine => ({
  title,
  tokens: plainTextTokens(text),
  answer,
});

const spec = (title: string, aspect: number, create: () => FigureRuntime, minWidthChars = 12): FigureSpec => ({
  title,
  aspect,
  minWidthChars,
  create,
});

// ==============================================================================
// 1. Torre de Densidades (density_tower)
// ==============================================================================
interface LayerData {
  name: string;
  density: number;
  color: string;
}

class DensityTowerSim implements FigureRuntime {
  animated = true;
  controls: SimControl[];
  values: Record<string, number | boolean>;
  t = 0;
  private layers: LayerData[];
  private objName: string;

  constructor(layers: LayerData[], objName: string, initMass: number, initVol: number) {
    this.layers = layers;
    this.objName = objName;
    this.values = { mass: initMass, vol: initVol };
    this.controls = [
      { id: 'mass', kind: 'slider', label: 'Masa objeto (g)', min: 5, max: 150, step: 1, unit: 'g' },
      { id: 'vol', kind: 'slider', label: 'Volumen (cm³)', min: 10, max: 100, step: 2, unit: 'cm³' },
    ];
  }

  onControl(id: string, val?: number | boolean) {
    if (val !== undefined && typeof val === 'number') this.values[id] = val;
  }

  update(dt: number) {
    this.t += dt;
  }

  draw(fc: FigureCanvas) {
    const m = this.values.mass as number;
    const v = this.values.vol as number;
    const rhoObj = m / Math.max(0.1, v);

    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.45;
    const colW = w * 0.38;
    const topY = h * 0.12;
    const botY = h * 0.88;
    const colH = botY - topY;

    // Tubo/Probeta
    fc.line(cx - colW / 2, topY, cx - colW / 2, botY, 'ink', 1.8);
    fc.line(cx + colW / 2, topY, cx + colW / 2, botY, 'ink', 1.8);
    fc.line(cx - colW / 2, botY, cx + colW / 2, botY, 'ink', 2.2);
    fc.hatch(cx - colW / 2 - 10, botY, cx + colW / 2 + 10, botY, 1);

    const nLayers = Math.max(1, this.layers.length);
    const layerH = colH / nLayers;

    let targetY = topY;
    let settled = false;

    for (let i = 0; i < nLayers; i++) {
      const ly = topY + i * layerH;
      const l = this.layers[i];
      fc.rect(cx - colW / 2 + 2, ly, colW - 4, layerH, 'pencil', 0.8, 'hi');
      fc.line(cx - colW / 2, ly + layerH, cx + colW / 2, ly + layerH, 'ink', 0.8, true);
      fc.text(`${l.name} (${f(l.density)} g/cm³)`, cx + colW / 2 + 8, ly + layerH * 0.55, 0.75, 'ink');

      if (!settled) {
        if (rhoObj < l.density) {
          targetY = ly + layerH * 0.4;
          settled = true;
        } else if (i === nLayers - 1) {
          targetY = botY - fc.u * 1.2;
          settled = true;
        }
      }
    }

    // Objeto sumergido
    const bobY = targetY + Math.sin(this.t * 3) * (fc.u * 0.12);
    const objR = Math.max(fc.u * 0.8, Math.min(fc.u * 1.5, Math.sqrt(v) * (fc.u * 0.18)));
    fc.circle(cx, bobY, objR * 2, 'ink', 1.5, 'solid');
    fc.glow(cx, bobY, objR * 1.6, '#38BDF8', 0.5);
    fc.text(this.objName, cx, bobY + fc.u * 0.25, 0.7, 'pencil', 'center');

    // Telemetría
    fc.text(`Densidad objeto: ρ = ${f(rhoObj, 2)} g/cm³`, w * 0.05, topY - fc.u * 0.2, 0.85, 'ink');
  }

  readouts(): Readout[] {
    const m = this.values.mass as number;
    const v = this.values.vol as number;
    const rho = m / Math.max(0.1, v);
    return [
      { label: 'Masa', value: `${f(m)} g` },
      { label: 'Volumen', value: `${f(v)} cm³` },
      { label: 'Densidad objeto', value: `${f(rho, 2)} g/cm³` },
    ];
  }

  caption(): string {
    const m = this.values.mass as number;
    const v = this.values.vol as number;
    const rho = m / Math.max(0.1, v);
    return `Objeto ρ = ${f(rho, 2)} g/cm³ flota sobre los líquidos más densos y se hunde bajo los menos densos.`;
  }
}

// ==============================================================================
// 2. Teoría Cinético-Molecular (kinetic_states)
// ==============================================================================
class KineticStatesSim implements FigureRuntime {
  animated = true;
  controls: SimControl[];
  values: Record<string, number | boolean>;
  t = 0;
  private particles: Array<{ x: number; y: number; vx: number; vy: number }> = [];

  constructor(initTemp: number) {
    this.values = { temp: initTemp };
    this.controls = [
      { id: 'temp', kind: 'slider', label: 'Temperatura (°C)', min: -30, max: 130, step: 5, unit: '°C' },
    ];
    for (let i = 0; i < 32; i++) {
      this.particles.push({
        x: 0.1 + (i % 6) * 0.14,
        y: 0.3 + Math.floor(i / 6) * 0.12,
        vx: (Math.random() - 0.5) * 0.6,
        vy: (Math.random() - 0.5) * 0.6,
      });
    }
  }

  onControl(id: string, val?: number | boolean) {
    if (val !== undefined && typeof val === 'number') this.values[id] = val;
  }

  update(dt: number) {
    this.t += dt;
    const temp = this.values.temp as number;
    const speedScale = temp <= 0 ? 0.05 : temp >= 100 ? 1.8 : 0.6 + (temp / 100) * 0.6;

    for (const p of this.particles) {
      if (temp <= 0) {
        // Sólido: vibración en su celda fija
        p.vx = (Math.random() - 0.5) * 0.08;
        p.vy = (Math.random() - 0.5) * 0.08;
      } else {
        p.x += p.vx * dt * speedScale;
        p.y += p.vy * dt * speedScale;
        if (p.x < 0.05 || p.x > 0.95) p.vx *= -1;
        if (p.y < 0.15 || p.y > 0.9) p.vy *= -1;
      }
    }
  }

  draw(fc: FigureCanvas) {
    const temp = this.values.temp as number;
    const state = temp <= 0 ? 'SÓLIDO (Hielo)' : temp >= 100 ? 'GAS (Vapor)' : 'LÍQUIDO (Agua)';
    const color = temp <= 0 ? '#38BDF8' : temp >= 100 ? '#F97316' : '#3B82F6';

    const w = fc.w;
    const h = fc.h;
    const bx = w * 0.1;
    const by = h * 0.18;
    const bw = w * 0.8;
    const bh = h * 0.72;

    // Recipiente
    fc.rect(bx, by, bw, bh, 'ink', 1.8);
    fc.hatch(bx - 10, by + bh, bx + bw + 10, by + bh, 1);

    // Partículas
    const pr = fc.u * (temp <= 0 ? 0.5 : temp >= 100 ? 0.35 : 0.45);
    for (const p of this.particles) {
      const px = bx + p.x * bw;
      const py = by + p.y * bh;
      fc.circle(px, py, pr * 2, 'ink', 1.2, 'solid');
      fc.glow(px, py, pr * 1.5, color, 0.4);
    }

    // Cabecera de estado
    fc.text(`${state}  ·  T = ${f(temp)} °C`, w * 0.5, by - fc.u * 0.3, 0.9, 'pencil', 'center');
  }

  readouts(): Readout[] {
    const temp = this.values.temp as number;
    const state = temp <= 0 ? 'Sólido' : temp >= 100 ? 'Gas' : 'Líquido';
    return [
      { label: 'Temperatura', value: `${f(temp)} °C` },
      { label: 'Estado', value: state },
      { label: 'Energía Cinética', value: temp <= 0 ? 'Baja (Vibratoria)' : temp >= 100 ? 'Muy Alta (Choques)' : 'Media (Fluidez)' },
    ];
  }

  caption(): string {
    const temp = this.values.temp as number;
    if (temp <= 0) return 'Bajo 0 °C: las partículas forman una red cristalina sólida con baja energía.';
    if (temp >= 100) return 'Sobre 100 °C: las partículas vencen las fuerzas intermoleculares y escapan en gas.';
    return 'Entre 0 y 100 °C: estado líquido, las partículas fluyen manteniendo volumen constante.';
  }
}

// ==============================================================================
// 3. Combustión de Vela y Consumo de O2 (candle_combustion)
// ==============================================================================
class CandleCombustionSim implements FigureRuntime {
  animated = true;
  controls: SimControl[];
  values: Record<string, number | boolean>;
  t = 0;
  private maxT: number;

  constructor(burnTime: number) {
    this.maxT = Math.max(3, burnTime);
    this.values = { play: true, jarVol: 250 };
    this.controls = [
      { id: 'play', kind: 'toggle', label: 'Reproducir / Pausa', icon: 'play' },
      { id: 'reset', kind: 'button', label: 'Encender de nuevo', icon: 'reset' },
    ];
  }

  onControl(id: string) {
    if (id === 'reset') this.t = 0;
    else if (id === 'play') this.values.play = !this.values.play;
  }

  update(dt: number) {
    if (this.values.play && this.t < this.maxT + 2) this.t += dt;
  }

  draw(fc: FigureCanvas) {
    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.5;
    const botY = h * 0.85;

    const progress = Math.min(1, this.t / this.maxT);
    const o2Remaining = Math.max(0, 21 * (1 - progress));
    const waterRise = progress * (h * 0.16);
    const isLit = progress < 0.98;

    // Plato con agua
    fc.line(cx - w * 0.35, botY, cx + w * 0.35, botY, 'ink', 2.0);
    fc.rect(cx - w * 0.32, botY - h * 0.05, w * 0.64, h * 0.05, 'pencil', 0.8, 'hi');

    // Vaso invertido
    const jarW = w * 0.42;
    const jarTop = h * 0.22;
    fc.line(cx - jarW / 2, botY, cx - jarW / 2, jarTop, 'ink', 1.8);
    fc.line(cx + jarW / 2, botY, cx + jarW / 2, jarTop, 'ink', 1.8);
    fc.arc(cx, jarTop, jarW / 2, Math.PI, 2 * Math.PI, 'ink', 1.8);

    // Agua que asciende dentro del vaso
    if (waterRise > 2) {
      fc.rect(cx - jarW / 2 + 2, botY - waterRise, jarW - 4, waterRise, 'pencil', 0.8, 'hi');
      fc.glow(cx, botY - waterRise / 2, jarW * 0.35, '#38BDF8', 0.4);
    }

    // Vela
    const candleW = fc.u * 1.4;
    const candleH = h * 0.28;
    fc.rect(cx - candleW / 2, botY - candleH, candleW, candleH, 'ink', 1.4);
    fc.line(cx, botY - candleH, cx, botY - candleH - fc.u * 0.4, 'ink', 1.5);

    // Llama viva o apagada
    if (isLit) {
      const flicker = Math.sin(this.t * 18) * (fc.u * 0.12);
      const flameY = botY - candleH - fc.u * 0.6 + flicker;
      fc.circle(cx, flameY, fc.u * 0.9, 'pencil', 1.0, 'solid');
      fc.glow(cx, flameY, fc.u * 2.2, '#F59E0B', 0.85);
    } else {
      // Humo tenue
      fc.text('~ humo ~', cx, botY - candleH - fc.u * 0.9, 0.7, 'pencil', 'center');
    }

    // Telemetría
    fc.text(`O₂ disponible: ${f(o2Remaining, 1)}%`, w * 0.08, h * 0.12, 0.85, 'ink');
    fc.text(`Agua ascendida: +${f(progress * 20, 1)}% vol`, w * 0.08, h * 0.18, 0.85, 'pencil');
  }

  readouts(): Readout[] {
    const progress = Math.min(1, this.t / this.maxT);
    return [
      { label: 'Tiempo combustión', value: `${f(this.t, 1)} s` },
      { label: 'Oxígeno (O₂)', value: `${f(Math.max(0, 21 * (1 - progress)), 1)}%` },
      { label: 'Estado Llama', value: progress < 0.98 ? 'Encendida' : 'Extinguida (Sin comburente)' },
    ];
  }

  caption(): string {
    const progress = Math.min(1, this.t / this.maxT);
    if (progress < 0.98) return 'La combustión consume el O₂ del vaso. Al agotarse, la llama se apaga.';
    return 'Llama apagada: el agua subió ocupando el volumen del oxígeno consumido y contracción térmica.';
  }
}

// ==============================================================================
// 4. Solubilidad y Saturación (solubility_saturation)
// ==============================================================================
class SolubilitySaturationSim implements FigureRuntime {
  animated = true;
  controls: SimControl[];
  values: Record<string, number | boolean>;

  constructor(soluteName: string, initAdded: number, initTemp: number) {
    this.values = { added: initAdded, temp: initTemp };
    this.controls = [
      { id: 'added', kind: 'slider', label: `Masa ${soluteName} (g)`, min: 10, max: 80, step: 2, unit: 'g' },
      { id: 'temp', kind: 'slider', label: 'Temperatura agua (°C)', min: 10, max: 90, step: 5, unit: '°C' },
    ];
  }

  onControl(id: string, val?: number | boolean) {
    if (val !== undefined && typeof val === 'number') this.values[id] = val;
  }

  update() {}

  draw(fc: FigureCanvas) {
    const added = this.values.added as number;
    const temp = this.values.temp as number;
    // Solubilidad del NaCl aprox: 35.7 + 0.03 * T
    const maxSol = 35 + (temp / 100) * 15;
    const precipitate = Math.max(0, added - maxSol);
    const isSat = added >= maxSol;

    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.45;
    const bw = w * 0.46;
    const topY = h * 0.2;
    const botY = h * 0.85;

    // Vaso de precipitados
    fc.line(cx - bw / 2, topY, cx - bw / 2, botY, 'ink', 1.8);
    fc.line(cx + bw / 2, topY, cx + bw / 2, botY, 'ink', 1.8);
    fc.line(cx - bw / 2, botY, cx + bw / 2, botY, 'ink', 2.2);

    // Agua
    const waterTop = topY + (botY - topY) * 0.3;
    fc.rect(cx - bw / 2 + 2, waterTop, bw - 4, botY - waterTop, 'pencil', 0.8, 'hi');
    fc.glow(cx, (waterTop + botY) / 2, bw * 0.4, temp > 50 ? '#F59E0B' : '#38BDF8', 0.35);

    // Partículas disueltas
    const dissolvedCount = Math.min(24, Math.floor((Math.min(added, maxSol) / maxSol) * 24));
    for (let i = 0; i < dissolvedCount; i++) {
      const px = cx - bw * 0.35 + (i % 6) * (bw * 0.14);
      const py = waterTop + fc.u * 0.8 + Math.floor(i / 6) * (fc.u * 1.1);
      fc.circle(px, py, fc.u * 0.25, 'ink', 1.0, 'solid');
    }

    // Precipitado en el fondo
    if (precipitate > 0) {
      const precH = Math.min(fc.u * 2, (precipitate / 40) * (fc.u * 2));
      fc.rect(cx - bw * 0.35, botY - precH, bw * 0.7, precH, 'ink', 1.2, 'ink');
      fc.text(`Precipitado: ${f(precipitate, 1)} g`, cx, botY - precH - fc.u * 0.3, 0.75, 'pencil', 'center');
    }

    fc.text(isSat ? 'SOLUCIÓN SATURADA' : 'SOLUCIÓN INSATURADA', cx, topY - fc.u * 0.3, 0.85, 'ink', 'center');
  }

  readouts(): Readout[] {
    const added = this.values.added as number;
    const temp = this.values.temp as number;
    const maxSol = 35 + (temp / 100) * 15;
    const prec = Math.max(0, added - maxSol);
    return [
      { label: 'Soluto añadido', value: `${f(added)} g` },
      { label: 'Capacidad máxima', value: `${f(maxSol, 1)} g` },
      { label: 'Precipitado fondo', value: prec > 0 ? `${f(prec, 1)} g` : '0 g (Todo disuelto)' },
    ];
  }

  caption(): string {
    const added = this.values.added as number;
    const temp = this.values.temp as number;
    const maxSol = 35 + (temp / 100) * 15;
    if (added > maxSol) return `Sobresaturada: ${f(added - maxSol, 1)} g quedan en el fondo. Sube la temperatura para disolverlos.`;
    return 'Insaturada: el agua tiene capacidad libre para disolver más soluto.';
  }
}

// ==============================================================================
// 5. Reacción con Desprendimiento de Gas (gas_reaction)
// ==============================================================================
class GasReactionSim implements FigureRuntime {
  animated = true;
  controls: SimControl[];
  values: Record<string, number | boolean>;
  t = 0;

  constructor(_initMass: number, _co2Vol: number) {
    this.values = { play: true, bicarb: 10 };
    this.controls = [
      { id: 'bicarb', kind: 'slider', label: 'Bicarbonato (g)', min: 5, max: 25, step: 1, unit: 'g' },
      { id: 'reset', kind: 'button', label: 'Reiniciar reacción', icon: 'reset' },
    ];
  }

  onControl(id: string, val?: number | boolean) {
    if (id === 'reset') this.t = 0;
    else if (val !== undefined && typeof val === 'number') {
      this.values[id] = val;
      this.t = 0;
    }
  }

  update(dt: number) {
    if (this.t < 6) this.t += dt;
  }

  draw(fc: FigureCanvas) {
    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.45;
    const botY = h * 0.82;

    const bicarb = this.values.bicarb as number;
    const rxProgress = Math.min(1, this.t / 4);
    const balloonRadius = fc.u * (0.8 + rxProgress * (bicarb / 10) * 1.2);

    // Balanza digital debajo
    fc.rect(cx - w * 0.35, botY + 4, w * 0.7, h * 0.1, 'ink', 1.5);
    fc.text(`Balanza: 160.0 g (Constante)`, cx, botY + h * 0.07, 0.8, 'pencil', 'center');

    // Botella
    const bW = w * 0.28;
    const bH = h * 0.38;
    fc.rect(cx - bW / 2, botY - bH, bW, bH, 'ink', 1.8);
    fc.line(cx - fc.u * 0.7, botY - bH - fc.u * 1.2, cx - fc.u * 0.7, botY - bH, 'ink', 1.8);
    fc.line(cx + fc.u * 0.7, botY - bH - fc.u * 1.2, cx + fc.u * 0.7, botY - bH, 'ink', 1.8);

    // Vinagre con burbujas de efervescencia
    fc.rect(cx - bW / 2 + 2, botY - bH * 0.5, bW - 4, bH * 0.5, 'pencil', 0.8, 'hi');
    if (rxProgress > 0 && rxProgress < 0.95) {
      for (let i = 0; i < 14; i++) {
        const bx = cx - bW * 0.35 + Math.random() * (bW * 0.7);
        const by = botY - Math.random() * (bH * 0.45);
        fc.circle(bx, by, fc.u * 0.2, 'pencil', 0.8);
      }
    }

    // Globo inflado sobre la boquilla
    const neckTop = botY - bH - fc.u * 1.2;
    fc.circle(cx, neckTop - balloonRadius * 0.9, balloonRadius * 2, 'ink', 1.5, 'solid');
    fc.glow(cx, neckTop - balloonRadius * 0.9, balloonRadius * 1.3, '#EC4899', 0.7);
    fc.text('CO₂', cx, neckTop - balloonRadius * 0.9 + fc.u * 0.25, 0.7, 'ink', 'center');
  }

  readouts(): Readout[] {
    const rx = Math.min(1, this.t / 4);
    const co2 = rx * (this.values.bicarb as number) * 0.24;
    return [
      { label: 'Masa Total Sistema', value: '160.0 g (No varía)' },
      { label: 'CO₂ producido', value: `${f(co2, 2)} L` },
      { label: 'Ley de Lavoisier', value: 'Masa conservada al 100%' },
    ];
  }

  caption(): string {
    return 'El gas CO₂ liberado por la reacción infla el globo, manteniendo la masa total constante.';
  }
}

// ==============================================================================
// 6. Cromatografía en Papel (mixture_separation)
// ==============================================================================
class MixtureSeparationSim implements FigureRuntime {
  animated = true;
  controls: SimControl[];
  values: Record<string, number | boolean>;
  t = 0;

  constructor() {
    this.values = { play: true };
    this.controls = [
      { id: 'play', kind: 'toggle', label: 'Pausar / Avanzar', icon: 'play' },
      { id: 'reset', kind: 'button', label: 'Reiniciar tira', icon: 'reset' },
    ];
  }

  onControl(id: string) {
    if (id === 'reset') this.t = 0;
    else if (id === 'play') this.values.play = !this.values.play;
  }

  update(dt: number) {
    if (this.values.play && this.t < 8) this.t += dt;
  }

  draw(fc: FigureCanvas) {
    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.45;
    const botY = h * 0.85;
    const topY = h * 0.15;
    const stripW = w * 0.24;

    const progress = Math.min(1, this.t / 6);
    const solventY = botY - progress * (botY - topY - fc.u);

    // Vaso con alcohol
    fc.rect(cx - w * 0.25, botY - h * 0.1, w * 0.5, h * 0.1, 'ink', 1.5, 'hi');

    // Tira de papel filtro
    fc.rect(cx - stripW / 2, topY, stripW, botY - topY, 'ink', 1.6);

    // Frente de solvente
    fc.line(cx - stripW / 2, solventY, cx + stripW / 2, solventY, 'pencil', 1.0, true);
    fc.text('Frente solvente', cx + stripW / 2 + 8, solventY + fc.u * 0.2, 0.7, 'pencil');

    // Punto original de tinta
    const originY = botY - fc.u * 1.5;
    fc.circle(cx, originY, fc.u * 0.4, 'ink', 1.0, 'solid');

    // Bandas separadas (Rf: amarillo 0.8, magenta 0.5, cian 0.25)
    if (progress > 0.05) {
      const yYellow = originY - progress * (originY - topY) * 0.82;
      const yMagenta = originY - progress * (originY - topY) * 0.52;
      const yCyan = originY - progress * (originY - topY) * 0.28;

      fc.glow(cx, yYellow, stripW * 0.35, '#EAB308', 0.9);
      fc.text('Amarillo (Rf=0.82)', cx + stripW / 2 + 8, yYellow + fc.u * 0.2, 0.7, 'ink');

      fc.glow(cx, yMagenta, stripW * 0.35, '#EC4899', 0.9);
      fc.text('Magenta (Rf=0.52)', cx + stripW / 2 + 8, yMagenta + fc.u * 0.2, 0.7, 'ink');

      fc.glow(cx, yCyan, stripW * 0.35, '#06B6D4', 0.9);
      fc.text('Cian (Rf=0.28)', cx + stripW / 2 + 8, yCyan + fc.u * 0.2, 0.7, 'ink');
    }
  }

  readouts(): Readout[] {
    return [
      { label: 'Tiempo capilaridad', value: `${f(this.t, 1)} s` },
      { label: 'Pigmentos separados', value: '3 (Amarillo, Magenta, Cian)' },
      { label: 'Mezcla analizada', value: 'Tinta negra (Homogénea)' },
    ];
  }

  caption(): string {
    return 'Por capilaridad y solubilidad, el solvente separa la tinta negra en sus colorantes puros.';
  }
}

// ==============================================================================
// 7. Lewis a Molécula 3D (lewis_to_3d_molecule)
// ==============================================================================
class LewisTo3DSim implements FigureRuntime {
  animated = true;
  controls: SimControl[];
  values: Record<string, number | boolean>;
  t = 0;
  private formula: string;
  private geom: string;
  private angle: number;

  constructor(formula: string, geom: string, angle: number) {
    this.formula = formula;
    this.geom = geom;
    this.angle = angle;
    this.values = { rotate: true };
    this.controls = [
      { id: 'rotate', kind: 'toggle', label: 'Rotación 3D', icon: 'reset' },
    ];
  }

  onControl(id: string) {
    if (id === 'rotate') this.values.rotate = !this.values.rotate;
  }

  update(dt: number) {
    if (this.values.rotate) this.t += dt * 1.5;
  }

  draw(fc: FigureCanvas) {
    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.5;
    const cy = h * 0.5;

    const angleRot = this.t;
    const cosA = Math.cos(angleRot);
    const sinA = Math.sin(angleRot);

    // Átomo central (ej. Oxígeno o Carbono)
    const centralR = fc.u * 1.4;
    fc.circle(cx, cy, centralR * 2, 'ink', 1.8, 'solid');
    fc.glow(cx, cy, centralR * 1.5, '#EF4444', 0.8);
    fc.text(this.formula.startsWith('C') ? 'C' : 'O', cx, cy + fc.u * 0.35, 1.1, 'ink', 'center');

    // Dos átomos enlazados girando en 3D
    const dist = fc.u * 4.2;
    const rad = (this.angle * Math.PI) / 360;

    const pos = [
      { x: -dist * Math.sin(rad) * cosA, y: dist * Math.cos(rad), z: -dist * Math.sin(rad) * sinA },
      { x: dist * Math.sin(rad) * cosA, y: dist * Math.cos(rad), z: dist * Math.sin(rad) * sinA },
    ];

    for (const p of pos) {
      const ax = cx + p.x;
      const ay = cy + p.y;
      // Varilla de enlace
      fc.line(cx, cy, ax, ay, 'ink', 2.5);
      // Átomo periférico (Hidrógeno blanco/celeste)
      const hR = fc.u * 0.9 * (1 + p.z * 0.005);
      fc.circle(ax, ay, hR * 2, 'pencil', 1.4, 'solid');
      fc.glow(ax, ay, hR * 1.4, '#E0F2FE', 0.7);
      fc.text('H', ax, ay + fc.u * 0.25, 0.8, 'ink', 'center');
    }

    fc.text(`Geometría 3D: ${this.geom} (${f(this.angle)}°)`, cx, h * 0.12, 0.9, 'pencil', 'center');
  }

  readouts(): Readout[] {
    return [
      { label: 'Fórmula', value: this.formula },
      { label: 'Geometría RPECV', value: this.geom },
      { label: 'Ángulo de Enlace', value: `${f(this.angle)}°` },
    ];
  }

  caption(): string {
    return `De la fórmula plana a la molécula espacial: ${this.geom} con ángulo de ${f(this.angle)}°.`;
  }
}

// ==============================================================================
// 8. Escala de pH e Indicador (ph_scale_indicator)
// ==============================================================================
class PhScaleIndicatorSim implements FigureRuntime {
  animated = true;
  controls: SimControl[];
  values: Record<string, number | boolean>;

  constructor(initPh: number) {
    this.values = { ph: initPh };
    this.controls = [
      { id: 'ph', kind: 'slider', label: 'pH muestra', min: 0, max: 14, step: 0.5, unit: '' },
    ];
  }

  onControl(id: string, val?: number | boolean) {
    if (val !== undefined && typeof val === 'number') this.values[id] = val;
  }

  update() {}

  draw(fc: FigureCanvas) {
    const ph = this.values.ph as number;
    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.45;
    const botY = h * 0.8;

    // Color según pH con col morada (ácido=rojo/fucsia, neutro=morado, base=verde/amarillo)
    const color =
      ph < 3 ? '#EF4444' : ph < 6 ? '#EC4899' : ph < 8 ? '#8B5CF6' : ph < 11 ? '#10B981' : '#F59E0B';
    const desc = ph < 7 ? 'ÁCIDO' : ph === 7 ? 'NEUTRO' : 'BASE / ALCALINO';

    // Tubo de ensayo con líquido
    const tW = w * 0.26;
    const tH = h * 0.45;
    fc.line(cx - tW / 2, botY - tH, cx - tW / 2, botY, 'ink', 1.8);
    fc.line(cx + tW / 2, botY - tH, cx + tW / 2, botY, 'ink', 1.8);
    fc.arc(cx, botY, tW / 2, 0, Math.PI, 'ink', 1.8);

    fc.rect(cx - tW / 2 + 2, botY - tH * 0.65, tW - 4, tH * 0.65, 'pencil', 0.8, 'hi');
    fc.glow(cx, botY - tH * 0.35, tW * 0.4, color, 0.85);

    // Barra de escala de pH horizontal
    const barX = w * 0.1;
    const barY = h * 0.16;
    const barW = w * 0.8;
    const barH = fc.u * 0.9;
    fc.rect(barX, barY, barW, barH, 'ink', 1.2);

    const pinX = barX + (ph / 14) * barW;
    fc.arrow(pinX, barY - fc.u * 0.8, pinX, barY, 'pencil', 1.5);
    fc.text(`pH = ${f(ph, 1)} (${desc})`, cx, botY - tH - fc.u * 0.5, 0.9, 'pencil', 'center');
  }

  readouts(): Readout[] {
    const ph = this.values.ph as number;
    const hConc = Math.pow(10, -ph);
    return [
      { label: 'Valor pH', value: `${f(ph, 1)}` },
      { label: 'Naturaleza', value: ph < 7 ? 'Ácida' : ph === 7 ? 'Neutra' : 'Básica' },
      { label: '[H+] Molar', value: `${hConc.toExponential(2)} M` },
    ];
  }

  caption(): string {
    const ph = this.values.ph as number;
    if (ph < 7) return `pH ${f(ph, 1)}: alta concentración de iones H⁺ (Ácido). Viraje a tonos rojos.`;
    if (ph > 7) return `pH ${f(ph, 1)}: alta concentración de iones OH⁻ (Base). Viraje a verde/amarillo.`;
    return 'pH 7.0: neutralidad pura, equilibrio de iones H⁺ y OH⁻.';
  }
}

// ==============================================================================
// Generador del Plan de Solución para Química
// ==============================================================================
export function chemistryPlan(exerciseType: string, d: Record<string, unknown>): SolutionPlan | null {
  const base: Omit<SolutionPlan, 'lines' | 'summary' | 'figure'> = {
    kind: 'simulation',
    graph: null,
    graphPrimary: false,
  };

  switch (exerciseType) {
    case 'density_tower': {
      const rawLayers = (d.layers as Array<{ name?: string; density_g_cm3?: number; color_hex?: string }>) || [
        { name: 'Aceite', density_g_cm3: 0.92, color_hex: '#EAB308' },
        { name: 'Agua', density_g_cm3: 1.0, color_hex: '#38BDF8' },
        { name: 'Miel', density_g_cm3: 1.42, color_hex: '#F97316' },
      ];
      const layers: LayerData[] = rawLayers.map((l) => ({
        name: l.name || 'Líquido',
        density: Math.max(0.01, num(l.density_g_cm3, 1.0)),
        color: l.color_hex || '#38BDF8',
      }));
      const m = Math.max(0.1, num(d.object_mass_g, 25));
      const v = Math.max(0.1, num(d.object_volume_cm3, 20));
      const rho = m / v;
      const name = (d.object_name as string) || 'Objeto';

      return {
        ...base,
        summary: 'Torre de Densidades y Principio de Arquímedes',
        lines: [
          line('Densidad cuerpo', `ρ = m / V = ${f(m)} g / ${f(v)} cm³ = ${f(rho, 2)} g/cm³`),
          line('Principio', 'Líquidos más densos al fondo; flotabilidad según Arquímedes'),
          line('Resultado', `El ${name} flota en la interfase de su densidad`, true),
        ],
        figure: spec('Torre de densidades', 1.25, () => new DensityTowerSim(layers, name, m, v), 14),
      };
    }

    case 'kinetic_states': {
      const temp = num(d.initial_temperature_c, 25);
      return {
        ...base,
        summary: 'Teoría Cinético-Molecular de la Materia',
        lines: [
          line('Energía cinética', 'Ec = (3/2) · kB · T (Proporcional a la temperatura)'),
          line('Sólido / Líquido / Gas', temp <= 0 ? 'Hielo (Red rígida)' : temp >= 100 ? 'Vapor (Expansión libre)' : 'Agua (Fluidez libre)'),
          line('Temperatura', `${f(temp)} °C`, true),
        ],
        figure: spec('Teoría Cinética', 1.2, () => new KineticStatesSim(temp), 14),
      };
    }

    case 'candle_combustion': {
      const burnTime = Math.max(2, num(d.combustion_time_s, 8));
      return {
        ...base,
        summary: 'Combustión y Consumo de Oxígeno en Vaso',
        lines: [
          line('Reacción', 'Parafina + O₂  ➔  CO₂ + H₂O + Energía'),
          line('Oxígeno consumido', '21% del aire interior agota el comburente'),
          line('Fenómeno', 'La llama se extingue y el agua asciende en el vaso', true),
        ],
        figure: spec('Combustión con vela', 1.1, () => new CandleCombustionSim(burnTime), 12),
      };
    }

    case 'solubility_saturation': {
      const sName = (d.solute_name as string) || 'Sal (NaCl)';
      const added = Math.max(0, num(d.solute_added_g, 38));
      const temp = Math.max(0, num(d.water_temperature_c, 20));
      return {
        ...base,
        summary: 'Solubilidad, Saturación y Precipitado',
        lines: [
          line('Soluto / Solvente', `${sName} en 100 ml de H₂O`),
          line('Solubilidad máx', `S(T) = 35 + 0.15·T = ${f(35 + 0.15 * temp, 1)} g`),
          line('Estado solución', added > 35 + 0.15 * temp ? 'Sobresaturada con precipitado' : 'Insaturada homogénea', true),
        ],
        figure: spec('Solubilidad y precipitado', 1.2, () => new SolubilitySaturationSim(sName, added, temp), 13),
      };
    }

    case 'gas_reaction': {
      const m = Math.max(1, num(d.initial_total_mass_g, 160));
      const co2 = Math.max(0.1, num(d.co2_produced_liters, 1.2));
      return {
        ...base,
        summary: 'Reacción Química y Conservación de Masa',
        lines: [
          line('Reacción', 'CH₃COOH + NaHCO₃  ➔  CH₃COONa + H₂O + CO₂ (g)'),
          line('Ley de Lavoisier', `Masa cerrada = ${f(m)} g constante`),
          line('Gas desprendido', `${f(co2, 2)} L de CO₂ inflan el globo`, true),
        ],
        figure: spec('Reacción con gas', 1.2, () => new GasReactionSim(m, co2), 12),
      };
    }

    case 'mixture_separation': {
      return {
        ...base,
        summary: 'Cromatografía y Separación de Mezclas',
        lines: [
          line('Principio', 'Fase estacionaria (papel) y fase móvil (solvente)'),
          line('Factor de retención', 'Rf = distancia pigmento / distancia solvente'),
          line('Resultado', 'Tinta separada en Amarillo, Magenta y Cian', true),
        ],
        figure: spec('Cromatografía en papel', 1.1, () => new MixtureSeparationSim(), 12),
      };
    }

    case 'lewis_to_3d_molecule': {
      const fmla = (d.formula as string) || 'H2O';
      const geom = (d.geometry_name as string) || 'Angular';
      const ang = Math.max(10, num(d.bond_angle_degrees, 104.5));
      return {
        ...base,
        summary: 'Geometría Molecular 3D (RPECV)',
        lines: [
          line('Fórmula', fmla),
          line('Geometría espacial', `${geom} (Ángulo: ${f(ang)}°)`),
          line('Estructura', 'Modelo tridimensional espacial flotante', true),
        ],
        figure: spec('Molécula 3D', 1.1, () => new LewisTo3DSim(fmla, geom, ang), 12),
      };
    }

    case 'ph_scale_indicator': {
      const samples = (d.samples as Array<{ ph_value?: number }>) || [];
      const ph = samples.length > 0 ? num(samples[0].ph_value, 2.5) : 2.5;
      return {
        ...base,
        summary: 'Escala de pH e Indicador de Color',
        lines: [
          line('Definición', 'pH = –log₁₀[H⁺]'),
          line('Escala', '0 (ácido fuerte) ➔ 7 (neutro) ➔ 14 (base fuerte)'),
          line('Indicador', `Muestra analizada con pH = ${f(ph, 1)}`, true),
        ],
        figure: spec('Escala de pH', 1.2, () => new PhScaleIndicatorSim(ph), 12),
      };
    }
  }

  return null;
}
