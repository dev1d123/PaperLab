/**
 * Simulaciones de QUÍMICA dibujadas sobre la hoja (CNEB Ciclos VI y VII).
 * Todas las simulaciones recalculan su evolución física/química en tiempo real
 * a partir de los parámetros reales extraídos del cuaderno y los controles interactivos.
 *
 * 8 Tipos de experimentos canónicos:
 * 1. density_tower: Torre de densidades y flotabilidad (Arquímedes + arrastre viscoso)
 * 2. kinetic_states: Teoría cinético-molecular y cambios de estado
 * 3. candle_combustion: Combustión y consumo de O2 con vaso invertido
 * 4. solubility_saturation: Solubilidad, precipitado y temperatura
 * 5. gas_reaction: Reacción ácido-bicarbonato (estequiometría + conservación de masa)
 * 6. mixture_separation: Cromatografía en papel y separación por Rf
 * 7. lewis_to_3d_molecule: De estructura de Lewis 2D a molécula 3D (RPECV)
 * 8. ph_scale_indicator: Escala de pH e indicadores colorimétricos
 */

import type { SolutionPlan, SolutionLine } from '../ar/mathEngine';
import { plainTextTokens } from '../ar/mathEngine';
import { FigureCanvas, withAlpha } from './figureCanvas';
import { clamp, fmtNum as f, num, type FigureRuntime, type FigureSpec, type Readout, type SimControl } from './types';

const DEG = Math.PI / 180;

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

const PLAY: SimControl = { id: 'play', kind: 'toggle', label: 'Reproducir / Pausa', icon: 'play' };
const RESET: SimControl = { id: 'reset', kind: 'button', label: 'Reiniciar', icon: 'reset' };

/** Base con sub-pasos físicos de 1/120 s (igual que el motor de física). */
abstract class ChemSim implements FigureRuntime {
  animated = true;
  t = 0;
  values: Record<string, number | boolean>;
  abstract controls: SimControl[];

  constructor(initialValues: Record<string, number | boolean>) {
    this.values = { play: true, ...initialValues };
  }

  onControl(id: string, value?: number | boolean) {
    if (id === 'reset') {
      this.reset();
    } else if (id === 'play') {
      this.values.play = !this.values.play;
    } else if (value !== undefined) {
      this.values[id] = value;
      this.onParamChange(id, value);
    }
  }

  /** Hook opcional al cambiar un slider (por defecto no resetea salvo que la sim lo requiera). */
  protected onParamChange(_id: string, _value: number | boolean) {}

  reset() {
    this.t = 0;
  }

  update(dt: number) {
    if (!this.values.play) return;
    let rest = Math.min(dt, 0.25);
    while (rest > 1e-6) {
      const h = Math.min(rest, 1 / 120);
      this.step(h);
      rest -= h;
    }
  }

  protected n(id: string): number {
    return this.values[id] as number;
  }

  abstract step(dt: number): void;
  abstract draw(fc: FigureCanvas): void;
  abstract readouts(): Readout[];
  abstract caption(): string;
}

// ==============================================================================
// HELPERS DE VIDRIERÍA Y FLUIDOS REALISTAS
// ==============================================================================

/** Vaso de precipitados con pico vertedor, graduación y esquinas redondeadas. */
function drawRealisticBeaker(
  fc: FigureCanvas,
  cx: number,
  botY: number,
  w: number,
  h: number,
  opts: { spout?: boolean; ticks?: number; maxMl?: number; label?: string } = {}
) {
  const { spout = true, ticks = 4, maxMl = 250, label } = opts;
  const left = cx - w / 2;
  const right = cx + w / 2;
  const topY = botY - h;
  const rCorner = Math.min(fc.u * 1.2, w * 0.12);

  const pts: [number, number][] = [
    [left - (spout ? fc.u * 0.7 : 0), topY - (spout ? fc.u * 0.35 : 0)],
    [left, topY],
    [left, botY - rCorner],
    [left + rCorner, botY],
    [right - rCorner, botY],
    [right, botY - rCorner],
    [right, topY],
    [right + fc.u * 0.35, topY - fc.u * 0.25],
  ];
  fc.path(pts, 'ink', 1.8, false);
  fc.hatch(left - 4, botY, right + 4, botY, 1);

  if (ticks > 0) {
    for (let i = 1; i <= ticks; i++) {
      const ty = botY - (h / (ticks + 1)) * i;
      const tickLen = i % 2 === 0 ? fc.u * 0.8 : fc.u * 0.5;
      fc.line(left + 2, ty, left + 2 + tickLen, ty, 'pencil', 1.0);
      if (i % 2 === 0) {
        const mlVal = Math.round((maxMl / (ticks + 1)) * i);
        fc.text(`${mlVal}`, left + tickLen + fc.u * 0.35, ty + fc.u * 0.28, 0.62, 'pencil');
      }
    }
  }

  fc.lightPath([[right - 4, topY + 10], [right - 4, botY - 12]], '#FFFFFF', 1.8, 0.35);

  if (label) {
    fc.text(label, right + 8, topY + fc.u * 1.3, 0.75, 'ink');
  }
}

/** Probeta graduada estilizada con pie hexagonal y cuello esbelto. */
function drawGraduatedCylinder(
  fc: FigureCanvas,
  cx: number,
  botY: number,
  w: number,
  h: number
) {
  const left = cx - w / 2;
  const right = cx + w / 2;
  const topY = botY - h;

  fc.line(left, topY, left, botY, 'ink', 1.8);
  fc.line(right, topY, right, botY, 'ink', 1.8);
  fc.path([[left - fc.u * 0.6, topY - fc.u * 0.3], [left, topY]], 'ink', 1.8);
  fc.path([[right, topY], [right + fc.u * 0.3, topY - fc.u * 0.2]], 'ink', 1.8);

  const baseW = w * 1.5;
  fc.polygon([
    [cx - baseW / 2, botY + fc.u * 0.6],
    [cx - w / 2, botY],
    [cx + w / 2, botY],
    [cx + baseW / 2, botY + fc.u * 0.6],
  ], 'ink', 1.8, 'pencil');
  fc.hatch(cx - baseW / 2 - 4, botY + fc.u * 0.6, cx + baseW / 2 + 4, botY + fc.u * 0.6, 1);

  for (let i = 1; i <= 8; i++) {
    const ty = botY - (h / 9) * i;
    const len = i % 2 === 0 ? fc.u * 0.7 : fc.u * 0.4;
    fc.line(left + 2, ty, left + 2 + len, ty, 'pencil', 0.9);
  }
  fc.lightPath([[right - 3, topY + 12], [right - 3, botY - 4]], '#FFFFFF', 1.5, 0.3);
}

/** Matraz Erlenmeyer cónico con cuello cilíndrico. */
function drawErlenmeyerFlask(
  fc: FigureCanvas,
  cx: number,
  botY: number,
  wBase: number,
  h: number
) {
  const neckW = wBase * 0.32;
  const neckH = h * 0.35;
  const topY = botY - h;
  const neckBotY = topY + neckH;
  const rCorner = fc.u * 1.2;

  fc.line(cx - neckW / 2 - fc.u * 0.3, topY, cx + neckW / 2 + fc.u * 0.3, topY, 'ink', 2.0);
  fc.line(cx - neckW / 2, topY, cx - neckW / 2, neckBotY, 'ink', 1.8);
  fc.line(cx + neckW / 2, topY, cx + neckW / 2, neckBotY, 'ink', 1.8);

  const pts: [number, number][] = [
    [cx - neckW / 2, neckBotY],
    [cx - wBase / 2, botY - rCorner],
    [cx - wBase / 2 + rCorner, botY],
    [cx + wBase / 2 - rCorner, botY],
    [cx + wBase / 2, botY - rCorner],
    [cx + neckW / 2, neckBotY],
  ];
  fc.path(pts, 'ink', 1.8, false);
  fc.hatch(cx - wBase / 2 - 4, botY, cx + wBase / 2 + 4, botY, 1);

  for (let i = 1; i <= 3; i++) {
    const frac = i / 4;
    const ty = botY - (h - neckH) * frac;
    const curW = neckW + (wBase - neckW) * (1 - frac);
    fc.line(cx - curW * 0.45, ty, cx - curW * 0.3, ty, 'pencil', 1.0);
  }
  fc.lightPath([[cx + wBase * 0.44, botY - rCorner], [cx + neckW * 0.44, neckBotY]], '#FFFFFF', 1.8, 0.35);
}

/** Calcula los puntos de una superficie líquida ondulante con menisco cóncavo. */
function computeSurfacePts(
  left: number,
  right: number,
  surfaceY: number,
  meniscusLiftMax: number,
  time: number,
  waveAmp: number,
  meniscus: boolean,
  steps = 18
): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const px = left + frac * (right - left);
    const wave = Math.sin(time * 3.4 + frac * Math.PI * 3) * waveAmp;
    const meniscusLift = meniscus ? Math.pow(2 * (frac - 0.5), 4) * meniscusLiftMax : 0;
    pts.push([px, surfaceY + wave - meniscusLift]);
  }
  return pts;
}

/**
 * Dibuja una banda o columna de líquido fluido con ondas, menisco cóncavo, gradiente y burbujas.
 * Si se pasa `bottomSurfacePts`, el fondo se ajusta exactamente a la superficie de la capa inferior
 * para que las capas inmiscibles no se superpongan ni mezclen sus colores.
 */
function drawFluidLiquid(
  fc: FigureCanvas,
  cx: number,
  botY: number,
  w: number,
  liquidH: number,
  color: string,
  opts: {
    time?: number;
    waveAmp?: number;
    meniscus?: boolean;
    bubbles?: boolean;
    bubbleCount?: number;
    temp?: number;
    opacity?: number;
    bottomSurfacePts?: [number, number][];
  } = {}
) {
  if (liquidH <= 1) return;
  const {
    time = 0,
    waveAmp = 3.0,
    meniscus = true,
    bubbles = false,
    bubbleCount = 8,
    temp = 20,
    opacity = 0.72,
    bottomSurfacePts,
  } = opts;

  const left = cx - w / 2 + 2;
  const right = cx + w / 2 - 2;
  const topY = botY - liquidH;
  const rCorner = Math.min(fc.u * 1.0, w * 0.1);

  const surfacePts = computeSurfacePts(left, right, topY, fc.u * 0.35, time, waveAmp, meniscus);

  const bottomEdge: [number, number][] = bottomSurfacePts
    ? [...bottomSurfacePts].reverse()
    : [
        [right, botY - rCorner],
        [right - rCorner, botY - 1],
        [left + rCorner, botY - 1],
        [left, botY - rCorner],
      ];

  const bodyPts: [number, number][] = [...surfacePts, ...bottomEdge];
  const actualBotY = bottomSurfacePts ? bottomSurfacePts[Math.floor(bottomSurfacePts.length / 2)][1] : botY;

  const l = fc.lctx;
  l.save();
  const grad = l.createLinearGradient(cx, topY, cx, actualBotY);
  grad.addColorStop(0, withAlpha(color, Math.min(0.95, opacity * 0.75)));
  grad.addColorStop(0.5, withAlpha(color, Math.min(0.95, opacity * 0.9)));
  grad.addColorStop(1, withAlpha(color, Math.min(0.98, opacity * 1.05)));
  l.fillStyle = grad;
  l.beginPath();
  l.moveTo(bodyPts[0][0], bodyPts[0][1]);
  for (let i = 1; i < bodyPts.length; i++) l.lineTo(bodyPts[i][0], bodyPts[i][1]);
  l.closePath();
  l.fill();

  l.strokeStyle = withAlpha('#FFFFFF', 0.75);
  l.lineWidth = 2.0;
  l.beginPath();
  l.moveTo(surfacePts[0][0], surfacePts[0][1]);
  for (let i = 1; i < surfacePts.length; i++) l.lineTo(surfacePts[i][0], surfacePts[i][1]);
  l.stroke();
  l.restore();

  if (bubbles) {
    const spanH = Math.max(8, actualBotY - topY);
    for (let i = 0; i < bubbleCount; i++) {
      const bFrac = (time * 0.4 + i / bubbleCount) % 1;
      const bx = left + (0.15 + ((i * 0.73) % 0.7)) * (right - left) + Math.sin(time * 4 + i) * (fc.u * 0.2);
      const by = actualBotY - bFrac * spanH * 0.9;
      const bRad = fc.u * (0.12 + (i % 3) * 0.08);
      fc.circle(bx, by, bRad * 2, 'ink', 0.8);
      fc.glow(bx, by, bRad * 1.8, '#FFFFFF', 0.5);
    }
  }

  if (temp > 65) {
    const steamAlpha = Math.min(0.8, (temp - 65) / 35);
    for (let i = 0; i < 4; i++) {
      const sFrac = (time * 0.5 + i * 0.25) % 1;
      const sx = cx + (i - 1.5) * (w * 0.2) + Math.sin(time * 3 + i) * (fc.u * 0.4);
      const sy = topY - sFrac * (fc.u * 3.5);
      fc.glow(sx, sy, fc.u * (0.8 + sFrac * 1.2), '#E2E8F0', steamAlpha * (1 - sFrac) * 0.45);
    }
  }
}

/** Dibuja un cubo de hielo 3D translúcido con facetas, reflejos y derretimiento. */
function drawIceCube(
  fc: FigureCanvas,
  cx: number,
  cy: number,
  size: number,
  rotAngle = 0,
  melt = 0
) {
  const s = size * Math.max(0.15, 1 - melt * 0.85);
  if (s < 2) return;

  const cos = Math.cos(rotAngle);
  const sin = Math.sin(rotAngle);
  const rot = (x: number, y: number): [number, number] => [
    cx + x * cos - y * sin,
    cy + x * sin + y * cos,
  ];

  const hs = s * 0.5;
  const isoY = s * 0.3;

  const pCenter = rot(0, 0);
  const pTop = rot(0, -hs - isoY);
  const pTopR = rot(hs, -isoY);
  const pTopL = rot(-hs, -isoY);
  const pBot = rot(0, hs + isoY);
  const pBotR = rot(hs, isoY);
  const pBotL = rot(-hs, isoY);

  fc.polygon([pCenter, pTopR, pTop, pTopL], 'pencil', 1.0, 'hi');
  fc.polygon([pCenter, pTopL, pBotL, pBot], 'pencil', 1.0, 'hi');
  fc.polygon([pCenter, pBot, pBotR, pTopR], 'pencil', 1.0);

  const l = fc.lctx;
  l.save();
  l.fillStyle = withAlpha('#BAE6FD', 0.48 * (1 - melt * 0.3));
  l.beginPath();
  l.moveTo(pTop[0], pTop[1]);
  l.lineTo(pTopR[0], pTopR[1]);
  l.lineTo(pBotR[0], pBotR[1]);
  l.lineTo(pBot[0], pBot[1]);
  l.lineTo(pBotL[0], pBotL[1]);
  l.lineTo(pTopL[0], pTopL[1]);
  l.closePath();
  l.fill();

  l.strokeStyle = withAlpha('#FFFFFF', 0.85);
  l.lineWidth = 1.6;
  l.beginPath();
  l.moveTo(pCenter[0], pCenter[1]);
  l.lineTo(pTop[0], pTop[1]);
  l.moveTo(pCenter[0], pCenter[1]);
  l.lineTo(pBotL[0], pBotL[1]);
  l.moveTo(pCenter[0], pCenter[1]);
  l.lineTo(pBotR[0], pBotR[1]);
  l.stroke();
  l.restore();

  if (melt > 0.1 && melt < 0.9) {
    fc.circle(cx + hs * 0.8, cy + hs * 0.8, fc.u * 0.15, 'ink', 0.8);
  }
}

/** Dibuja un montículo orgánico de cristales de precipitado en el fondo. */
function drawPrecipitatePile(
  fc: FigureCanvas,
  cx: number,
  botY: number,
  w: number,
  mass: number
) {
  if (mass <= 0) return;
  const hMax = Math.min(fc.u * 2.4, (mass / 35) * (fc.u * 2.2));
  const halfW = w * 0.45;

  const pts: [number, number][] = [
    [cx - halfW, botY - 1],
    [cx - halfW * 0.6, botY - hMax * 0.7],
    [cx - halfW * 0.2, botY - hMax * 0.95],
    [cx + halfW * 0.15, botY - hMax],
    [cx + halfW * 0.55, botY - hMax * 0.65],
    [cx + halfW, botY - 1],
  ];
  fc.polygon(pts, 'ink', 1.2, 'ink');

  const crystals = Math.min(18, Math.floor(mass * 0.6));
  for (let i = 0; i < crystals; i++) {
    const px = cx - halfW * 0.8 + (i / Math.max(1, crystals)) * (halfW * 1.6);
    const py = botY - Math.sin((i / Math.max(1, crystals)) * Math.PI) * hMax * 0.9 + (i % 3) * 2;
    fc.circle(px, py, fc.u * 0.2, 'pencil', 0.8);
    fc.glow(px, py, fc.u * 0.35, '#FFFFFF', 0.7);
  }
}

/** Dibuja un mechero Bunsen con llama realista oscilante. */
function drawBurner(
  fc: FigureCanvas,
  cx: number,
  topY: number,
  intensity: number,
  time: number
) {
  if (intensity <= 0) return;
  const flameH = fc.u * (1.2 + intensity * 1.8);
  const flicker = Math.sin(time * 16) * (fc.u * 0.15) + Math.cos(time * 24) * (fc.u * 0.08);

  fc.line(cx - fc.u * 0.4, topY + fc.u * 1.5, cx + fc.u * 0.4, topY + fc.u * 1.5, 'ink', 2);
  fc.rect(cx - fc.u * 0.25, topY + fc.u * 0.4, fc.u * 0.5, fc.u * 1.1, 'ink', 1.5);

  const tipX = cx + flicker;
  const tipY = topY - flameH;
  const baseLeft: [number, number] = [cx - fc.u * 0.35, topY + fc.u * 0.3];
  const baseRight: [number, number] = [cx + fc.u * 0.35, topY + fc.u * 0.3];

  fc.path([baseLeft, [tipX, tipY], baseRight], 'pencil', 1.2);
  fc.glow(tipX, topY - flameH * 0.5, flameH * 1.4, '#F59E0B', 0.75);

  const innerTipY = topY - flameH * 0.45;
  fc.path([baseLeft, [cx + flicker * 0.5, innerTipY], baseRight], 'pencil', 1.0);
  fc.glow(cx, topY - flameH * 0.25, flameH * 0.6, '#38BDF8', 0.9);
}

/** Cuerpo sumergido o flotante realista (corcho, plástico, uva, metal, hielo). */
function drawFloatingObject(
  fc: FigureCanvas,
  cx: number,
  cy: number,
  size: number,
  name: string,
  tilt = 0
) {
  const isCork = /corcho|cork|madera/i.test(name);
  const isMetal = /hierro|metal|tuerca|tornillo|acero|moneda|plomo|cobre/i.test(name);
  const isFruit = /uva|huevo|papa/i.test(name);

  const baseColor = isCork ? '#D97706' : isMetal ? '#64748B' : isFruit ? '#8B5CF6' : '#0EA5E9';
  const lightColor = isCork ? '#FDE68A' : isMetal ? '#CBD5E1' : isFruit ? '#DDD6FE' : '#E0F2FE';
  const shadowColor = isCork ? '#92400E' : isMetal ? '#334155' : isFruit ? '#5B21B6' : '#0369A1';

  const w = size * 1.28;
  const h = size * 0.74;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const rot = (dx: number, dy: number): [number, number] => [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];

  fc.glow(cx, cy + h * 0.35, size * 0.7, shadowColor, 0.38);

  const body: [number, number][] = [
    rot(-w * 0.45, -h * 0.3),
    rot(w * 0.45, -h * 0.3),
    rot(w * 0.41, h * 0.4),
    rot(-w * 0.41, h * 0.4),
  ];
  fc.polygon(body, 'ink', 1.8, 'hi');
  fc.glow(cx, cy, size * 0.78, baseColor, 0.65);

  const topFace: [number, number][] = [
    rot(-w * 0.45, -h * 0.3),
    rot(0, -h * 0.55),
    rot(w * 0.45, -h * 0.3),
    rot(0, -h * 0.08),
  ];
  fc.polygon(topFace, 'pencil', 1.2, 'hi');
  fc.glow(cx, cy - h * 0.28, size * 0.55, lightColor, 0.5);

  if (isCork) {
    fc.circle(cx - w * 0.2, cy + 1, 1.2, 'pencil', 0.8);
    fc.circle(cx + w * 0.18, cy + 3, 1.2, 'pencil', 0.8);
    fc.circle(cx - w * 0.05, cy - 1, 1.0, 'pencil', 0.8);
  }

  fc.text(name, cx, cy + h * 0.3 + fc.u * 0.9, 0.68, 'ink', 'center');
}

// ==============================================================================
// 1. Torre de Densidades (density_tower) — Motor Hidrostático Real (Arquímedes)
// ==============================================================================
interface LayerData {
  name: string;
  density: number;
  color: string;
}

class DensityTowerSim extends ChemSim {
  controls: SimControl[];
  private layers: LayerData[];
  private objName: string;
  /** Posición vertical normalizada dentro de la probeta: 0 = borde superior, 1 = fondo. */
  private yNorm = 0.04;
  /** Velocidad vertical normalizada (alturas de probeta / s). */
  private vy = 0;

  constructor(layers: LayerData[], objName: string, initMass: number, initVol: number) {
    super({ mass: initMass, vol: initVol });
    this.layers = [...layers].sort((a, b) => a.density - b.density);
    this.objName = objName;
    const maxMass = Math.max(150, Math.ceil(initMass * 1.5));
    const maxVol = Math.max(100, Math.ceil(initVol * 1.5));
    this.controls = [
      PLAY,
      { id: 'reset', kind: 'button', label: 'Soltar objeto', icon: 'reset' },
      { id: 'mass', kind: 'slider', label: 'Masa objeto (g)', min: 5, max: maxMass, step: 1, unit: 'g' },
      { id: 'vol', kind: 'slider', label: 'Volumen (cm³)', min: 10, max: maxVol, step: 2, unit: 'cm³' },
    ];
  }

  reset() {
    super.reset();
    this.yNorm = 0.04;
    this.vy = 0;
  }

  private get rhoObj(): number {
    return this.n('mass') / Math.max(0.1, this.n('vol'));
  }

  /**
   * Muestrea la densidad del fluido y la viscosidad a una profundidad normalizada y ∈ [0, 1].
   * De 0 a 0.14 es aire por encima de la superficie libre (ρ = 0).
   */
  private fluidAt(y: number): { density: number; viscosity: number } {
    const liquidTop = 0.14;
    if (y < liquidTop) return { density: 0, viscosity: 0.4 };
    const nLayers = Math.max(1, this.layers.length);
    const layerSpan = (1 - liquidTop) / nLayers;
    const idx = clamp(Math.floor((y - liquidTop) / layerSpan), 0, nLayers - 1);
    const d = this.layers[idx].density;
    // Miel (ρ ~ 1.4) frena mucho más rápido que aceite/agua
    return { density: d, viscosity: 1.5 + Math.pow(d, 2) * 1.8 };
  }

  /**
   * Integra la segunda ley de Newton verticalmente:
   * a = g * (ρ_obj - ρ_fluido_sumergido) / max(0.35, ρ_obj) - drag * vy
   * El equilibrio (a = 0, vy = 0) ocurre exactamente donde la densidad media desplazada iguala a ρ_obj.
   */
  step(dt: number) {
    this.t += dt;
    const rho = this.rhoObj;
    const objHalfH = 0.05;
    const samples = 5;
    let sumRho = 0;
    let sumVisc = 0;

    for (let s = 0; s < samples; s++) {
      const sy = this.yNorm - objHalfH + (s / (samples - 1)) * (2 * objHalfH);
      const fAt = this.fluidAt(sy);
      sumRho += fAt.density;
      sumVisc += fAt.viscosity;
    }

    const rhoFluid = sumRho / samples;
    const visc = sumVisc / samples;

    const gEff = 1.65;
    const accel = (gEff * (rho - rhoFluid)) / Math.max(0.35, rho) - (2.2 + visc) * this.vy;

    this.vy += accel * dt;
    this.yNorm += this.vy * dt;

    // Límites físicos: piso de vidrio y boca de la probeta
    const yFloor = 1 - objHalfH - 0.01;
    const yCeil = 0.03;
    if (this.yNorm >= yFloor) {
      this.yNorm = yFloor;
      if (this.vy > 0) this.vy = -this.vy * 0.18;
    } else if (this.yNorm <= yCeil) {
      this.yNorm = yCeil;
      if (this.vy < 0) this.vy = 0;
    }
  }

  private describePosition(rho: number): string {
    const n = this.layers.length;
    if (rho < this.layers[0].density) {
      const pct = Math.round((rho / this.layers[0].density) * 100);
      return `Flota en la superficie del ${this.layers[0].name} (${pct}% sumergido)`;
    }
    if (rho >= this.layers[n - 1].density) {
      return `Se hunde hasta el fondo (bajo ${this.layers[n - 1].name})`;
    }
    for (let i = 0; i < n - 1; i++) {
      if (rho >= this.layers[i].density && rho < this.layers[i + 1].density) {
        return `Se hunde en ${this.layers[i].name} y flota sobre ${this.layers[i + 1].name}`;
      }
    }
    return `En equilibrio (ρ = ${f(rho, 2)} g/cm³)`;
  }

  draw(fc: FigureCanvas) {
    const rhoObj = this.rhoObj;
    const v = this.n('vol');

    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.38;
    const colW = w * 0.30;
    const topY = h * 0.16;
    const botY = h * 0.88;
    const colH = botY - topY;

    // Título superior limpio (fuera de la boca de la probeta)
    fc.text(`Densidad objeto: ρ = ${f(rhoObj, 2)} g/cm³`, w * 0.5, h * 0.06, 0.88, 'ink', 'center');

    // Probeta graduada con espacio libre arriba
    drawGraduatedCylinder(fc, cx, botY, colW, colH);

    const nLayers = Math.max(1, this.layers.length);
    const liquidTopY = topY + colH * 0.14;
    const liquidColH = botY - liquidTopY;
    const layerH = liquidColH / nLayers;
    const left = cx - (colW - 2) / 2 + 2;
    const right = cx + (colW - 2) / 2 - 2;

    // Precomputar las superficies de las interfaces para evitar mezcla de colores entre capas
    const interfaces: [number, number][][] = [];
    for (let i = 0; i < nLayers; i++) {
      const surfY = liquidTopY + i * layerH;
      const amp = 1.6 + i * 0.35;
      interfaces.push(computeSurfacePts(left, right, surfY, fc.u * 0.32, this.t, amp, true));
    }

    // Dibujar cada capa solo en su banda vertical exacta [layerTop, layerBot]
    for (let i = nLayers - 1; i >= 0; i--) {
      const l = this.layers[i];
      const layerTop = liquidTopY + i * layerH;
      const layerBot = liquidTopY + (i + 1) * layerH;
      const bottomPts = i < nLayers - 1 ? interfaces[i + 1] : undefined;

      drawFluidLiquid(fc, cx, layerBot, colW - 2, layerBot - layerTop, l.color, {
        time: this.t,
        waveAmp: 1.6 + i * 0.35,
        meniscus: true,
        bubbles: i === 1,
        bubbleCount: 4,
        opacity: 0.78,
        bottomSurfacePts: bottomPts,
      });

      // Etiqueta lateral centrada en su banda
      const labelY = (layerTop + layerBot) * 0.5;
      fc.text(`${l.name} (ρ = ${f(l.density)} g/cm³)`, cx + colW / 2 + 14, labelY + fc.u * 0.28, 0.74, 'ink');
      fc.arrow(cx + colW / 2 + 10, labelY, cx + colW / 2 - 4, labelY, 'pencil', 0.9);
    }

    // Objeto dinámico impulsado por las fuerzas de Arquímedes + arrastre
    const objSize = Math.max(fc.u * 1.7, Math.min(fc.u * 2.7, Math.sqrt(v) * (fc.u * 0.34)));
    const objY = topY + this.yNorm * colH;
    const tilt = clamp(this.vy * 0.12, -0.22, 0.22) + Math.sin(this.t * 2.8) * 0.04;

    drawFloatingObject(fc, cx, objY, objSize, this.objName, tilt);
  }

  readouts(): Readout[] {
    const m = this.n('mass');
    const v = this.n('vol');
    const rho = this.rhoObj;
    const topL = this.layers[0];
    const botL = this.layers[this.layers.length - 1];
    let capa = `Sobre ${topL.name}`;
    if (rho >= botL.density) capa = `Fondo (bajo ${botL.name})`;
    else {
      for (let i = 0; i < this.layers.length - 1; i++) {
        if (rho >= this.layers[i].density && rho < this.layers[i + 1].density) {
          capa = `Entre ${this.layers[i].name} y ${this.layers[i + 1].name}`;
          break;
        }
      }
    }
    return [
      { label: 'Masa', value: `${f(m)} g` },
      { label: 'Volumen', value: `${f(v)} cm³` },
      { label: 'Densidad objeto', value: `${f(rho, 2)} g/cm³` },
      { label: 'Ubicación', value: capa },
    ];
  }

  caption(): string {
    return this.describePosition(this.rhoObj);
  }
}

// ==============================================================================
// 2. Teoría Cinético-Molecular (kinetic_states)
// ==============================================================================
interface KineticParticle {
  ax: number; // ancla cristalina en [0, 1]
  ay: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

class KineticStatesSim extends ChemSim {
  controls: SimControl[] = [
    PLAY,
    RESET,
    { id: 'temp', kind: 'slider', label: 'Temperatura (°C)', min: -30, max: 130, step: 5, unit: '°C' },
  ];
  private substance: string;
  private initTemp: number;
  private particles: KineticParticle[] = [];

  constructor(substance: string, initTemp: number, particleCount: number) {
    super({ temp: initTemp });
    this.substance = substance;
    this.initTemp = initTemp;
    const count = clamp(Math.round(particleCount), 16, 42);
    const cols = Math.ceil(Math.sqrt(count));
    const rows = Math.ceil(count / cols);
    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const ax = 0.22 + (col / Math.max(1, cols - 1)) * 0.56 + (row % 2 === 0 ? 0.02 : -0.02);
      const ay = 0.35 + (row / Math.max(1, rows - 1)) * 0.50;
      const angle = (i * 2.39996) % (Math.PI * 2);
      this.particles.push({
        ax,
        ay,
        x: ax,
        y: ay,
        vx: Math.cos(angle) * 0.45,
        vy: Math.sin(angle) * 0.45,
      });
    }
  }

  reset() {
    super.reset();
    this.values.temp = this.initTemp;
    for (const p of this.particles) {
      p.x = p.ax;
      p.y = p.ay;
    }
  }

  step(dt: number) {
    this.t += dt;
    const temp = this.n('temp');
    // Energía cinética media proporcional a temperatura absoluta T(K)
    const kelvinRatio = Math.max(0.2, (temp + 273.15) / 298.15);

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (temp <= 0) {
        // Sólido: oscilación armónica alrededor del nodo de la red cristalina
        const amp = 0.008 + 0.014 * clamp((temp + 30) / 30, 0, 1);
        const freq = 10 + 14 * kelvinRatio;
        p.x = p.ax + Math.sin(this.t * freq + i * 1.7) * amp;
        p.y = p.ay + Math.cos(this.t * freq * 1.13 + i * 2.3) * amp;
      } else if (temp < 100) {
        // Líquido: flujo fluido confinado en la zona líquida inferior (y ∈ [0.35, 0.90])
        const speed = 0.35 + 0.75 * (temp / 100);
        p.x += p.vx * dt * speed;
        p.y += p.vy * dt * speed;
        if (p.x < 0.14) { p.x = 0.14; p.vx = Math.abs(p.vx); }
        if (p.x > 0.86) { p.x = 0.86; p.vx = -Math.abs(p.vx); }
        if (p.y < 0.34) { p.y = 0.34; p.vy = Math.abs(p.vy); }
        if (p.y > 0.88) { p.y = 0.88; p.vy = -Math.abs(p.vy); }
      } else {
        // Gas: expansión y colisiones elásticas por todo el volumen
        const speed = 1.25 + (temp - 100) * 0.025;
        p.x += p.vx * dt * speed;
        p.y += p.vy * dt * speed;
        if (p.x < 0.10) { p.x = 0.10; p.vx = Math.abs(p.vx); }
        if (p.x > 0.90) { p.x = 0.90; p.vx = -Math.abs(p.vx); }
        if (p.y < 0.10) { p.y = 0.10; p.vy = Math.abs(p.vy); }
        if (p.y > 0.90) { p.y = 0.90; p.vy = -Math.abs(p.vy); }
      }
    }
  }

  draw(fc: FigureCanvas) {
    const temp = this.n('temp');
    const state = temp <= 0 ? 'SÓLIDO (Hielo)' : temp >= 100 ? 'GAS (Vapor)' : 'LÍQUIDO (Agua)';
    const w = fc.w;
    const h = fc.h;

    const leftCx = w * 0.32;
    const beakerW = w * 0.34;
    const beakerH = h * 0.48;
    const botY = h * 0.78;

    drawRealisticBeaker(fc, leftCx, botY, beakerW, beakerH, { spout: true, ticks: 3, label: this.substance });

    if (temp > 15) {
      const burnerIntensity = Math.min(1.0, (temp - 15) / 90);
      drawBurner(fc, leftCx, botY + 2, burnerIntensity, this.t);
    }

    const thermoX = leftCx + beakerW * 0.32;
    fc.line(thermoX, botY - beakerH * 1.15, thermoX, botY - fc.u * 0.6, 'ink', 2.0);
    fc.circle(thermoX, botY - fc.u * 0.6, fc.u * 0.6, 'pencil', 1.0, 'solid');
    fc.text(`${f(temp)}°C`, thermoX, botY - beakerH * 1.25, 0.75, 'pencil', 'center');

    if (temp <= 0) {
      const cubeSize = fc.u * 2.3;
      drawIceCube(fc, leftCx - beakerW * 0.2, botY - fc.u * 1.4, cubeSize, 0.12, 0);
      drawIceCube(fc, leftCx + beakerW * 0.18, botY - fc.u * 1.5, cubeSize * 0.95, -0.22, 0);
      drawIceCube(fc, leftCx, botY - fc.u * 2.8, cubeSize * 0.88, 0.35, 0);
      fc.glow(leftCx, botY - fc.u * 1.8, beakerW * 0.45, '#38BDF8', 0.4);
      fc.text('Red sólida cristalina', leftCx, botY + fc.u * 1.8, 0.75, 'pencil', 'center');
    } else {
      const melt = Math.min(1.0, temp / 65);
      const waterH = beakerH * (0.35 + (1 - melt) * 0.12 + Math.min(0.12, (temp / 100) * 0.1));

      drawFluidLiquid(fc, leftCx, botY, beakerW - 4, waterH, temp > 80 ? '#0284C7' : '#38BDF8', {
        time: this.t,
        waveAmp: temp >= 100 ? 4.8 : 2.2,
        meniscus: true,
        bubbles: temp > 40,
        bubbleCount: temp >= 100 ? 18 : 6,
        temp,
        opacity: 0.7,
      });

      if (melt < 1.0) {
        const remainingSize = fc.u * 2.1 * (1 - melt * 0.8);
        const floatY = botY - waterH + Math.sin(this.t * 3.4) * (fc.u * 0.15) + fc.u * 0.2;
        drawIceCube(fc, leftCx - beakerW * 0.15, floatY, remainingSize, Math.sin(this.t * 2) * 0.15, melt);
        drawIceCube(fc, leftCx + beakerW * 0.16, floatY + 4, remainingSize * 0.85, -0.2, melt);
      }

      if (temp >= 100) {
        for (let s = 0; s < 5; s++) {
          const steamPhase = (this.t * 0.7 + s * 0.2) % 1;
          const sx = leftCx + (s - 2) * (beakerW * 0.18) + Math.sin(this.t * 4 + s) * (fc.u * 0.5);
          const sy = botY - waterH - steamPhase * (h * 0.35);
          fc.glow(sx, sy, fc.u * (1.2 + steamPhase * 1.8), '#E2E8F0', (1 - steamPhase) * 0.7);
        }
      }
    }

    // Lupa molecular (×10^7)
    const zoomCx = w * 0.75;
    const zoomCy = h * 0.48;
    const zoomR = Math.min(w * 0.2, h * 0.28);

    fc.circle(zoomCx, zoomCy, zoomR * 2, 'ink', 2.0);
    fc.circle(zoomCx, zoomCy, zoomR * 2 + 8, 'pencil', 1.0);
    fc.line(zoomCx + zoomR * 0.7, zoomCy + zoomR * 0.7, zoomCx + zoomR * 1.3, zoomCy + zoomR * 1.3, 'ink', 3.5);
    fc.text('Lupa Molecular (×10⁷)', zoomCx, zoomCy - zoomR - fc.u * 0.6, 0.8, 'pencil', 'center');

    fc.glow(zoomCx, zoomCy, zoomR * 0.85, temp <= 0 ? '#38BDF8' : temp >= 100 ? '#F97316' : '#3B82F6', 0.25);

    const pr = fc.u * (temp <= 0 ? 0.36 : temp >= 100 ? 0.28 : 0.33);
    for (const p of this.particles) {
      const px = zoomCx - zoomR * 0.72 + p.x * (zoomR * 1.44);
      const py = zoomCy - zoomR * 0.72 + p.y * (zoomR * 1.44);
      if (Math.hypot(px - zoomCx, py - zoomCy) < zoomR * 0.9) {
        fc.circle(px, py, pr * 2, 'ink', 1.2, 'solid');
        fc.glow(px, py, pr * 1.4, temp <= 0 ? '#BAE6FD' : '#FDE047', 0.6);
      }
    }

    fc.text(`${this.substance} · ${state} · T = ${f(temp)} °C`, w * 0.5, h * 0.08, 0.92, 'ink', 'center');
  }

  readouts(): Readout[] {
    const temp = this.n('temp');
    const state = temp <= 0 ? 'Sólido' : temp >= 100 ? 'Gas' : 'Líquido';
    return [
      { label: 'Sustancia', value: this.substance },
      { label: 'Temperatura', value: `${f(temp)} °C` },
      { label: 'Estado', value: state },
      { label: 'Energía Cinética', value: temp <= 0 ? 'Baja (Vibratoria)' : temp >= 100 ? 'Muy Alta (Choques)' : 'Media (Fluidez)' },
    ];
  }

  caption(): string {
    const temp = this.n('temp');
    if (temp <= 0) return 'Bajo 0 °C: las partículas vibran fijas en una red cristalina sólida.';
    if (temp >= 100) return 'Sobre 100 °C: las partículas vencen la cohesión y se expanden como gas.';
    return 'Entre 0 y 100 °C: estado líquido, las moléculas fluyen manteniendo volumen constante.';
  }
}

// ==============================================================================
// 3. Combustión de Vela y Consumo de O2 (candle_combustion)
// ==============================================================================
class CandleCombustionSim extends ChemSim {
  controls: SimControl[];
  private baseBurnTime: number;
  private baseJarVol: number;
  private baseO2: number;
  private candleH: number;

  constructor(burnTime: number, jarVolMl: number, o2Percent: number, candleHeightCm: number) {
    super({ jarVol: jarVolMl, o2Init: o2Percent });
    this.baseBurnTime = Math.max(3, burnTime);
    this.baseJarVol = Math.max(50, jarVolMl);
    this.baseO2 = clamp(o2Percent, 5, 40);
    this.candleH = clamp(candleHeightCm, 2, 12);
    this.controls = [
      PLAY,
      { id: 'reset', kind: 'button', label: 'Encender de nuevo', icon: 'reset' },
      { id: 'jarVol', kind: 'slider', label: 'Volumen vaso (ml)', min: 100, max: 500, step: 25, unit: 'ml' },
      { id: 'o2Init', kind: 'slider', label: 'O₂ inicial (%)', min: 10, max: 35, step: 1, unit: '%' },
    ];
  }

  protected onParamChange() {
    this.t = 0;
  }

  private get maxT(): number {
    return this.baseBurnTime * (this.n('jarVol') / this.baseJarVol) * (this.n('o2Init') / this.baseO2);
  }

  step(dt: number) {
    if (this.t < this.maxT + 2) this.t += dt;
  }

  draw(fc: FigureCanvas) {
    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.5;
    const botY = h * 0.85;

    const o2Init = this.n('o2Init');
    const jarVol = this.n('jarVol');
    const progress = Math.min(1, this.t / Math.max(1, this.maxT));
    const o2Remaining = Math.max(0, o2Init * (1 - progress));
    const waterRiseFrac = (o2Init / 100) * progress;
    const isLit = progress < 0.98;

    const dishW = w * 0.72;
    const dishH = h * 0.08;
    const dishPts: [number, number][] = [
      [cx - dishW / 2, botY - dishH],
      [cx - dishW * 0.42, botY],
      [cx + dishW * 0.42, botY],
      [cx + dishW / 2, botY - dishH],
    ];
    fc.path(dishPts, 'ink', 2.0);
    fc.hatch(cx - dishW * 0.45, botY, cx + dishW * 0.45, botY, 1);
    drawFluidLiquid(fc, cx, botY, dishW * 0.8, dishH * 0.75, '#38BDF8', {
      time: this.t,
      waveAmp: 1.2,
      meniscus: true,
      opacity: 0.55,
    });

    // Ancho/alto del vaso escalados visualmente con el volumen seleccionado
    const jarScale = clamp(Math.pow(jarVol / 250, 0.25), 0.82, 1.22);
    const jarW = w * 0.36 * jarScale;
    const jarH = h * 0.60 * jarScale;
    const jarTop = botY - jarH;
    fc.line(cx - jarW / 2, botY - 2, cx - jarW / 2, jarTop + jarW * 0.25, 'ink', 1.8);
    fc.line(cx + jarW / 2, botY - 2, cx + jarW / 2, jarTop + jarW * 0.25, 'ink', 1.8);
    fc.arc(cx, jarTop + jarW * 0.25, jarW / 2, Math.PI, 2 * Math.PI, 'ink', 1.8);

    for (let i = 1; i <= 4; i++) {
      const ty = botY - (jarH * 0.75 / 5) * i;
      fc.line(cx + jarW / 2 - fc.u * 0.6, ty, cx + jarW / 2 - 2, ty, 'pencil', 0.9);
    }
    fc.lightPath([[cx + jarW * 0.45, botY - 8], [cx + jarW * 0.45, jarTop + jarW * 0.3]], '#FFFFFF', 1.6, 0.35);

    const waterRisePx = waterRiseFrac * jarH * 0.85;
    if (waterRisePx > 2) {
      drawFluidLiquid(fc, cx, botY, jarW - 4, waterRisePx, '#38BDF8', {
        time: this.t,
        waveAmp: 1.5,
        meniscus: true,
        bubbles: isLit,
        bubbleCount: 5,
        opacity: 0.68,
      });
    }

    const candleW = fc.u * 1.5;
    const candlePxH = h * clamp(0.18 + this.candleH * 0.015, 0.20, 0.32);
    fc.rect(cx - candleW / 2, botY - candlePxH, candleW, candlePxH, 'ink', 1.4);
    fc.circle(cx - candleW * 0.35, botY - candlePxH * 0.6, fc.u * 0.2, 'pencil', 0.8);
    fc.line(cx, botY - candlePxH, cx, botY - candlePxH - fc.u * 0.45, 'ink', 1.6);

    if (isLit) {
      const flicker = Math.sin(this.t * 18) * (fc.u * 0.12);
      const flameH = fc.u * (1.2 * (1 - progress * 0.5));
      const flameY = botY - candlePxH - fc.u * 0.6 + flicker;
      fc.path([[cx - candleW * 0.25, botY - candlePxH - fc.u * 0.4], [cx + flicker, flameY - flameH], [cx + candleW * 0.25, botY - candlePxH - fc.u * 0.4]], 'pencil', 1.0);
      fc.glow(cx, flameY, fc.u * 2.2, '#F59E0B', 0.85);
      fc.glow(cx, botY - candlePxH - fc.u * 0.3, fc.u * 0.8, '#38BDF8', 0.9);
    } else {
      for (let s = 0; s < 3; s++) {
        const sPhase = (this.t * 0.6 + s * 0.3) % 1;
        const sx = cx + Math.sin(this.t * 3 + s) * (fc.u * 0.5);
        const sy = botY - candlePxH - fc.u * 0.8 - sPhase * (fc.u * 2.5);
        fc.glow(sx, sy, fc.u * (0.6 + sPhase * 0.8), '#94A3B8', (1 - sPhase) * 0.5);
      }
      fc.text('~ llama extinguida ~', cx, botY - candlePxH - fc.u * 1.2, 0.75, 'pencil', 'center');
    }

    fc.text(`Vaso: ${f(jarVol, 0)} ml · O₂: ${f(o2Remaining, 1)}%`, w * 0.05, h * 0.11, 0.82, 'ink');
    fc.text(`Agua ascendida: +${f(waterRiseFrac * 100, 1)}%`, w * 0.05, h * 0.17, 0.82, 'pencil');
  }

  readouts(): Readout[] {
    const o2Init = this.n('o2Init');
    const progress = Math.min(1, this.t / Math.max(1, this.maxT));
    return [
      { label: 'Tiempo combustión', value: `${f(Math.min(this.t, this.maxT), 1)} / ${f(this.maxT, 1)} s` },
      { label: 'Oxígeno (O₂)', value: `${f(Math.max(0, o2Init * (1 - progress)), 1)}%` },
      { label: 'Agua ascendida', value: `+${f(progress * o2Init, 1)}%` },
    ];
  }

  caption(): string {
    const progress = Math.min(1, this.t / Math.max(1, this.maxT));
    if (progress < 0.98) return 'La combustión consume el O₂ encerrado en el vaso. Al agotarse, la llama se apaga.';
    return `Llama extinguida: el agua subió ~${f(this.n('o2Init'), 0)}% al consumirse el O₂ y contraerse el gas.`;
  }
}

// ==============================================================================
// 4. Solubilidad y Saturación (solubility_saturation)
// ==============================================================================
class SolubilitySaturationSim extends ChemSim {
  controls: SimControl[];
  private soluteName: string;
  private refWaterMl: number;
  private refTempC: number;
  private refMaxSolG: number;

  constructor(soluteName: string, waterVolMl: number, initTemp: number, initAdded: number, maxSolRefG: number) {
    super({ added: initAdded, temp: initTemp, waterVol: waterVolMl });
    this.soluteName = soluteName;
    this.refWaterMl = Math.max(10, waterVolMl);
    this.refTempC = initTemp;
    this.refMaxSolG = Math.max(1, maxSolRefG);

    const maxSliderMass = Math.max(80, Math.ceil(Math.max(initAdded, maxSolRefG) * 1.8));
    this.controls = [
      PLAY,
      RESET,
      { id: 'added', kind: 'slider', label: `Masa ${soluteName} (g)`, min: 0, max: maxSliderMass, step: 2, unit: 'g' },
      { id: 'waterVol', kind: 'slider', label: 'Volumen H₂O (ml)', min: 25, max: 300, step: 25, unit: 'ml' },
      { id: 'temp', kind: 'slider', label: 'Temperatura (°C)', min: 5, max: 95, step: 5, unit: '°C' },
    ];
  }

  reset() {
    super.reset();
    this.values.waterVol = this.refWaterMl;
  }

  /** Solubilidad máxima calibrada al punto de referencia escaneado, escalada por volumen y temperatura. */
  private get maxSol(): number {
    const temp = this.n('temp');
    const vol = this.n('waterVol');
    const basePerMl = this.refMaxSolG / this.refWaterMl;
    const tempFactor = Math.max(0.25, 1 + 0.004 * (temp - this.refTempC));
    return basePerMl * vol * tempFactor;
  }

  step(dt: number) {
    this.t += dt;
  }

  draw(fc: FigureCanvas) {
    const added = this.n('added');
    const temp = this.n('temp');
    const vol = this.n('waterVol');
    const maxSol = this.maxSol;
    const precipitate = Math.max(0, added - maxSol);
    const isSat = added > maxSol;

    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.44;
    const bw = w * 0.44;
    const bh = h * 0.56;
    const botY = h * 0.84;

    drawRealisticBeaker(fc, cx, botY, bw, bh, {
      spout: true,
      ticks: 4,
      maxMl: Math.max(200, Math.ceil(vol * 1.4)),
      label: `${f(vol, 0)} ml H₂O`,
    });

    const waterH = bh * clamp(0.25 + (vol / 300) * 0.58, 0.25, 0.85);
    drawFluidLiquid(fc, cx, botY, bw - 4, waterH, temp > 50 ? '#0284C7' : '#38BDF8', {
      time: this.t,
      waveAmp: 2.2,
      meniscus: true,
      bubbles: temp > 65,
      bubbleCount: 6,
      temp,
      opacity: 0.65,
    });

    const dissolvedCount = Math.min(24, Math.floor((Math.min(added, maxSol) / Math.max(1, maxSol)) * 24));
    for (let i = 0; i < dissolvedCount; i++) {
      const px = cx - bw * 0.32 + ((i * 19) % Math.max(10, Math.floor(bw * 0.64))) + Math.sin(this.t * 2 + i) * (fc.u * 0.18);
      const py = botY - waterH * 0.15 - ((i * 13) % Math.max(10, Math.floor(waterH * 0.7))) + Math.cos(this.t * 2.5 + i) * (fc.u * 0.18);
      fc.circle(px, py, fc.u * 0.22, 'ink', 0.9, 'solid');
    }

    if (precipitate > 0) {
      drawPrecipitatePile(fc, cx, botY, bw * 0.7, precipitate);
      fc.text(`Precipitado: ${f(precipitate, 1)} g`, cx, botY + fc.u * 1.5, 0.78, 'pencil', 'center');
    }

    fc.text(
      isSat ? `SOBRESATURADA (${this.soluteName})` : `INSATURADA (${this.soluteName})`,
      w * 0.5,
      h * 0.10,
      0.88,
      'ink',
      'center'
    );
  }

  readouts(): Readout[] {
    const added = this.n('added');
    const maxSol = this.maxSol;
    const prec = Math.max(0, added - maxSol);
    return [
      { label: 'Soluto añadido', value: `${f(added)} g ${this.soluteName}` },
      { label: 'Capacidad máx.', value: `${f(maxSol, 1)} g` },
      { label: 'Precipitado fondo', value: prec > 0 ? `${f(prec, 1)} g` : '0 g (Todo disuelto)' },
    ];
  }

  caption(): string {
    const added = this.n('added');
    const maxSol = this.maxSol;
    if (added > maxSol) return `Sobresaturada: ${f(added - maxSol, 1)} g sin disolver. Sube T o volumen de agua.`;
    return `Insaturada: admite hasta ${f(maxSol - added, 1)} g más a ${f(this.n('temp'), 0)} °C.`;
  }
}

// ==============================================================================
// 5. Reacción con Desprendimiento de Gas (gas_reaction) — Estequiometría Real
// ==============================================================================
class GasReactionSim extends ChemSim {
  controls: SimControl[];
  private acidName: string;
  private tareMassG: number;

  constructor(acidName: string, initBicarbG: number, initAcidMl: number, initTotalMassG: number) {
    super({ bicarb: initBicarbG, acidVol: initAcidMl });
    this.acidName = acidName;
    // Masa del recipiente + globo para respetar la lectura total escaneada si coincide con los reactivos
    this.tareMassG = Math.max(20, initTotalMassG - initBicarbG - initAcidMl);
    this.controls = [
      PLAY,
      RESET,
      { id: 'bicarb', kind: 'slider', label: 'Bicarbonato (g)', min: 2, max: 30, step: 1, unit: 'g' },
      { id: 'acidVol', kind: 'slider', label: `${acidName} (ml)`, min: 20, max: 150, step: 10, unit: 'ml' },
    ];
  }

  protected onParamChange() {
    this.t = 0;
  }

  /** Estequiometría real: NaHCO3 (84.01 g/mol) + CH3COOH (vinagre ~0.83 M) -> CO2 (24.4 L/mol a 25°C). */
  private get maxCo2Liters(): number {
    const molBicarb = this.n('bicarb') / 84.01;
    const molAcid = (this.n('acidVol') / 1000) * 0.83;
    const limitingMol = Math.min(molBicarb, molAcid);
    return limitingMol * 24.4;
  }

  private get totalSystemMassG(): number {
    return this.tareMassG + this.n('bicarb') + this.n('acidVol');
  }

  step(dt: number) {
    if (this.t < 6) this.t += dt;
  }

  draw(fc: FigureCanvas) {
    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.45;
    const botY = h * 0.78;

    const rxProgress = Math.min(1, this.t / 4);
    const co2Now = rxProgress * this.maxCo2Liters;
    const totalMass = this.totalSystemMassG;
    // Radio proporcional a V^(1/3) del globo esférico
    const balloonRadius = fc.u * (0.65 + Math.pow(Math.max(0, co2Now), 1 / 3) * 1.45);

    fc.rect(cx - w * 0.36, botY + 6, w * 0.72, h * 0.12, 'ink', 1.6);
    fc.hatch(cx - w * 0.37, botY + h * 0.12 + 6, cx + w * 0.37, botY + h * 0.12 + 6, 1);
    fc.text(`Balanza digital: ${f(totalMass, 1)} g (Conservada)`, cx, botY + h * 0.08, 0.82, 'pencil', 'center');

    const bW = w * 0.36;
    const bH = h * 0.46;
    drawErlenmeyerFlask(fc, cx, botY, bW, bH);

    const liquidH = bH * clamp(0.22 + (this.n('acidVol') / 150) * 0.36, 0.22, 0.58);
    drawFluidLiquid(fc, cx, botY, bW * 0.82, liquidH, '#FDE047', {
      time: this.t,
      waveAmp: rxProgress > 0 && rxProgress < 0.95 ? 4.0 : 1.5,
      meniscus: true,
      bubbles: rxProgress > 0 && rxProgress < 0.95,
      bubbleCount: 16,
      opacity: 0.6,
    });

    if (rxProgress > 0 && rxProgress < 0.95) {
      const foamTopY = botY - liquidH;
      for (let i = 0; i < 12; i++) {
        const fx = cx - bW * 0.28 + (i / 11) * (bW * 0.56) + Math.sin(this.t * 5 + i) * 3;
        const fy = foamTopY + Math.sin(this.t * 4 + i) * 2;
        fc.circle(fx, fy, fc.u * (0.25 + (i % 3) * 0.1), 'ink', 0.8);
        fc.glow(fx, fy, fc.u * 0.4, '#FFFFFF', 0.8);
      }
    }

    const neckTop = botY - bH;
    const balloonCenterY = neckTop - balloonRadius * 0.95;

    fc.path(
      [
        [cx - fc.u * 0.5, neckTop + 4],
        [cx - balloonRadius * 0.35, balloonCenterY + balloonRadius * 0.8],
        [cx + balloonRadius * 0.35, balloonCenterY + balloonRadius * 0.8],
        [cx + fc.u * 0.5, neckTop + 4],
      ],
      'pencil',
      1.2
    );

    fc.circle(cx, balloonCenterY, balloonRadius * 2, 'ink', 1.6, 'solid');
    fc.glow(cx, balloonCenterY, balloonRadius * 1.35, '#EC4899', 0.75);
    fc.glow(cx - balloonRadius * 0.35, balloonCenterY - balloonRadius * 0.35, balloonRadius * 0.5, '#FFFFFF', 0.85);

    fc.text('CO₂', cx, balloonCenterY + fc.u * 0.3, 0.75, 'ink', 'center');
    fc.text(`CO₂ generado: ${f(co2Now, 2)} L`, w * 0.06, h * 0.10, 0.85, 'ink');
  }

  readouts(): Readout[] {
    const rx = Math.min(1, this.t / 4);
    const co2 = rx * this.maxCo2Liters;
    return [
      { label: 'Masa Total Sistema', value: `${f(this.totalSystemMassG, 1)} g (No varía)` },
      { label: 'CO₂ producido', value: `${f(co2, 2)} L` },
      { label: 'Reactivos', value: `${f(this.n('bicarb'), 0)}g + ${f(this.n('acidVol'), 0)}ml ${this.acidName}` },
    ];
  }

  caption(): string {
    return `El gas CO₂ infla el globo según el reactivo limitante; la masa total (${f(this.totalSystemMassG, 1)} g) se conserva.`;
  }
}

// ==============================================================================
// 6. Cromatografía en Papel (mixture_separation) — Bandas dinámicas del dibujo
// ==============================================================================
interface ChromaBand {
  color_name: string;
  color_hex: string;
  rf_value: number;
}

class MixtureSeparationSim extends ChemSim {
  controls: SimControl[] = [
    PLAY,
    RESET,
    { id: 'runPct', kind: 'slider', label: 'Avance solvente (%)', min: 5, max: 100, step: 5, unit: '%' },
  ];
  private sampleName: string;
  private solventName: string;
  private bands: ChromaBand[];

  constructor(sampleName: string, solventName: string, bands: ChromaBand[]) {
    super({ runPct: 100 });
    this.sampleName = sampleName;
    this.solventName = solventName;
    this.bands = bands;
  }

  reset() {
    super.reset();
    this.values.runPct = 100;
  }

  protected onParamChange(id: string, value: number | boolean) {
    if (id === 'runPct' && typeof value === 'number') {
      this.t = (value / 100) * 6;
      this.values.play = false;
    }
  }

  step(dt: number) {
    if (this.t < 6) {
      this.t = Math.min(6, this.t + dt);
      this.values.runPct = Math.round((this.t / 6) * 100);
    }
  }

  draw(fc: FigureCanvas) {
    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.36;
    const botY = h * 0.85;
    const topY = h * 0.14;
    const stripW = w * 0.22;

    const progress = Math.min(1, this.t / 6);
    const originY = botY - fc.u * 1.6;
    const maxRunDist = originY - topY - fc.u * 0.4;
    const solventY = originY - progress * maxRunDist;

    // Vaso con fase móvil
    fc.rect(cx - w * 0.22, botY - h * 0.1, w * 0.44, h * 0.1, 'ink', 1.5, 'hi');
    fc.text(this.solventName, cx - w * 0.22, botY + fc.u * 1.2, 0.72, 'pencil');

    // Tira de papel filtro
    fc.rect(cx - stripW / 2, topY, stripW, botY - topY, 'ink', 1.6);

    // Frente del solvente
    fc.line(cx - stripW / 2, solventY, cx + stripW / 2, solventY, 'pencil', 1.0, true);
    fc.text('Frente solvente', cx + stripW / 2 + 10, solventY + fc.u * 0.2, 0.72, 'pencil');

    // Línea base + siembra inicial
    fc.line(cx - stripW / 2, originY, cx + stripW / 2, originY, 'pencil', 0.8, true);
    fc.circle(cx, originY, fc.u * 0.35, 'ink', 1.0, 'solid');

    if (progress > 0.03) {
      for (const b of this.bands) {
        const yBand = originY - progress * maxRunDist * clamp(b.rf_value, 0.05, 0.98);
        fc.glow(cx, yBand, stripW * 0.36, b.color_hex, 0.9);
        fc.text(`${b.color_name} (Rf=${f(b.rf_value, 2)})`, cx + stripW / 2 + 10, yBand + fc.u * 0.22, 0.72, 'ink');
      }
    }
  }

  readouts(): Readout[] {
    return [
      { label: 'Muestra', value: this.sampleName },
      { label: 'Fase móvil', value: this.solventName },
      { label: 'Pigmentos', value: `${this.bands.length} (${this.bands.map((b) => b.color_name).join(', ')})` },
    ];
  }

  caption(): string {
    return `Separación de ${this.sampleName} en ${this.solventName}: mayor Rf indica mayor afinidad con el solvente.`;
  }
}

// ==============================================================================
// 7. Lewis a Molécula 3D (lewis_to_3d_molecule) — Proyección 3D real de átomos/enlaces
// ==============================================================================
interface Atom3DData {
  element: string;
  position: [number, number, number];
}

interface Bond3DData {
  from_atom: number;
  to_atom: number;
  bond_type: 'single' | 'double' | 'triple';
}

const CPK_COLOR: Record<string, string> = {
  H: '#E0F2FE',
  C: '#475569',
  N: '#3B82F6',
  O: '#EF4444',
  F: '#22C55E',
  Cl: '#10B981',
  S: '#EAB308',
  P: '#F97316',
};

function defaultAtomsForFormula(formula: string, angleDeg: number): { atoms: Atom3DData[]; bonds: Bond3DData[] } {
  const fUpper = formula.toUpperCase().replace(/\s+/g, '');
  if (fUpper.includes('CH4')) {
    return {
      atoms: [
        { element: 'C', position: [0, 0, 0] },
        { element: 'H', position: [0, 1.09, 0] },
        { element: 'H', position: [1.03, -0.36, 0] },
        { element: 'H', position: [-0.51, -0.36, 0.89] },
        { element: 'H', position: [-0.51, -0.36, -0.89] },
      ],
      bonds: [
        { from_atom: 0, to_atom: 1, bond_type: 'single' },
        { from_atom: 0, to_atom: 2, bond_type: 'single' },
        { from_atom: 0, to_atom: 3, bond_type: 'single' },
        { from_atom: 0, to_atom: 4, bond_type: 'single' },
      ],
    };
  }
  if (fUpper.includes('CO2')) {
    return {
      atoms: [
        { element: 'C', position: [0, 0, 0] },
        { element: 'O', position: [-1.16, 0, 0] },
        { element: 'O', position: [1.16, 0, 0] },
      ],
      bonds: [
        { from_atom: 0, to_atom: 1, bond_type: 'double' },
        { from_atom: 0, to_atom: 2, bond_type: 'double' },
      ],
    };
  }
  if (fUpper.includes('NH3')) {
    return {
      atoms: [
        { element: 'N', position: [0, 0.35, 0] },
        { element: 'H', position: [0.94, -0.15, 0] },
        { element: 'H', position: [-0.47, -0.15, 0.81] },
        { element: 'H', position: [-0.47, -0.15, -0.81] },
      ],
      bonds: [
        { from_atom: 0, to_atom: 1, bond_type: 'single' },
        { from_atom: 0, to_atom: 2, bond_type: 'single' },
        { from_atom: 0, to_atom: 3, bond_type: 'single' },
      ],
    };
  }
  // Genérico angular/lineal con 2 átomos terminales al ángulo indicado
  const rad = (angleDeg * DEG) / 2;
  const centerEl = fUpper.startsWith('C') ? 'C' : fUpper.startsWith('N') ? 'N' : 'O';
  return {
    atoms: [
      { element: centerEl, position: [0, 0, 0] },
      { element: 'H', position: [-Math.sin(rad), Math.cos(rad), 0] },
      { element: 'H', position: [Math.sin(rad), Math.cos(rad), 0] },
    ],
    bonds: [
      { from_atom: 0, to_atom: 1, bond_type: 'single' },
      { from_atom: 0, to_atom: 2, bond_type: 'single' },
    ],
  };
}

class LewisTo3DSim extends ChemSim {
  controls: SimControl[] = [
    { id: 'rotate', kind: 'toggle', label: 'Rotación 3D', icon: 'play' },
    RESET,
    { id: 'tilt', kind: 'slider', label: 'Inclinación (°)', min: -60, max: 60, step: 5, unit: '°' },
  ];
  private formula: string;
  private moleculeName: string;
  private geom: string;
  private angle: number;
  private atoms: Atom3DData[];
  private bonds: Bond3DData[];

  constructor(
    formula: string,
    moleculeName: string,
    geom: string,
    angle: number,
    atoms: Atom3DData[],
    bonds: Bond3DData[]
  ) {
    super({ rotate: true, tilt: 20 });
    this.formula = formula;
    this.moleculeName = moleculeName;
    this.geom = geom;
    this.angle = angle;
    this.atoms = atoms;
    this.bonds = bonds;
  }

  onControl(id: string, value?: number | boolean) {
    if (id === 'rotate') this.values.rotate = !this.values.rotate;
    else super.onControl(id, value);
  }

  step(dt: number) {
    if (this.values.rotate) this.t += dt * 1.3;
  }

  draw(fc: FigureCanvas) {
    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.5;
    const cy = h * 0.54;

    // Centrar coordenadas y escalar al lienzo
    let mx = 0, my = 0, mz = 0;
    for (const a of this.atoms) {
      mx += a.position[0];
      my += a.position[1];
      mz += a.position[2];
    }
    mx /= this.atoms.length;
    my /= this.atoms.length;
    mz /= this.atoms.length;

    let maxR = 0.5;
    for (const a of this.atoms) {
      maxR = Math.max(maxR, Math.hypot(a.position[0] - mx, a.position[1] - my, a.position[2] - mz));
    }
    const scale = (Math.min(w, h) * 0.30) / maxR;

    const yaw = this.t;
    const pitch = this.n('tilt') * DEG;
    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    const cpitch = Math.cos(pitch), spitch = Math.sin(pitch);

    const projected = this.atoms.map((a, idx) => {
      const dx = a.position[0] - mx;
      const dy = a.position[1] - my;
      const dz = a.position[2] - mz;
      // Rotación Y (yaw) y luego X (pitch)
      const x1 = dx * cyaw + dz * syaw;
      const z1 = -dx * syaw + dz * cyaw;
      const y2 = dy * cpitch - z1 * spitch;
      const z2 = dy * spitch + z1 * cpitch;
      const persp = 1 + z2 * 0.14;
      return {
        idx,
        element: a.element,
        sx: cx + x1 * scale * persp,
        sy: cy + y2 * scale * persp,
        z: z2,
        persp,
      };
    });

    // Dibujar enlaces ordenados por profundidad media
    const sortedBonds = [...this.bonds]
      .filter((b) => projected[b.from_atom] && projected[b.to_atom])
      .sort((a, b) => (projected[a.from_atom].z + projected[a.to_atom].z) - (projected[b.from_atom].z + projected[b.to_atom].z));

    for (const b of sortedBonds) {
      const p1 = projected[b.from_atom];
      const p2 = projected[b.to_atom];
      const dx = p2.sx - p1.sx;
      const dy = p2.sy - p1.sy;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const offsets = b.bond_type === 'triple' ? [-4, 0, 4] : b.bond_type === 'double' ? [-3, 3] : [0];
      for (const off of offsets) {
        fc.line(p1.sx + nx * off, p1.sy + ny * off, p2.sx + nx * off, p2.sy + ny * off, 'ink', 2.2);
      }
    }

    // Painter's algorithm: átomos lejanos primero, cercanos encima
    const sortedAtoms = [...projected].sort((a, b) => a.z - b.z);
    for (const a of sortedAtoms) {
      const baseR = a.element === 'H' ? fc.u * 0.85 : fc.u * 1.32;
      const r = baseR * clamp(a.persp, 0.72, 1.3);
      const color = CPK_COLOR[a.element] ?? '#A855F7';
      fc.circle(a.sx, a.sy, r * 2, 'ink', 1.6, 'solid');
      fc.glow(a.sx, a.sy, r * 1.45, color, 0.8);
      fc.text(a.element, a.sx, a.sy + fc.u * 0.3, a.element === 'H' ? 0.75 : 1.0, 'ink', 'center');
    }

    fc.text(`${this.moleculeName} (${this.formula}) · ${this.geom} (${f(this.angle)}°)`, cx, h * 0.10, 0.88, 'ink', 'center');
  }

  readouts(): Readout[] {
    return [
      { label: 'Fórmula', value: `${this.moleculeName} (${this.formula})` },
      { label: 'Geometría RPECV', value: this.geom },
      { label: 'Ángulo de Enlace', value: `${f(this.angle)}°` },
      { label: 'Átomos / Enlaces', value: `${this.atoms.length} átomos · ${this.bonds.length} enlaces` },
    ];
  }

  caption(): string {
    return `${this.moleculeName}: estructura espacial ${this.geom} con ángulo de ${f(this.angle)}°.`;
  }
}

// ==============================================================================
// 8. Escala de pH e Indicador (ph_scale_indicator)
// ==============================================================================
interface PhSampleData {
  substance_name: string;
  ph_value: number;
  classification: string;
}

class PhScaleIndicatorSim extends ChemSim {
  controls: SimControl[];
  private indicatorUsed: string;
  private samples: PhSampleData[];

  constructor(indicatorUsed: string, samples: PhSampleData[]) {
    const first = samples[0] ?? { substance_name: 'Muestra', ph_value: 2.5, classification: 'acid' };
    super({ ph: first.ph_value, sampleIdx: 0 });
    this.indicatorUsed = indicatorUsed;
    this.samples = samples.length > 0 ? samples : [first];
    this.controls = [
      PLAY,
      { id: 'ph', kind: 'slider', label: 'pH muestra', min: 0, max: 14, step: 0.5, unit: '' },
      ...(this.samples.length > 1
        ? [{ id: 'nextSample', kind: 'button' as const, label: 'Siguiente muestra', icon: 'next' as const }]
        : []),
    ];
  }

  onControl(id: string, value?: number | boolean) {
    if (id === 'nextSample' && this.samples.length > 1) {
      const next = (Math.round(this.n('sampleIdx')) + 1) % this.samples.length;
      this.values.sampleIdx = next;
      this.values.ph = this.samples[next].ph_value;
      return;
    }
    super.onControl(id, value);
  }

  step(dt: number) {
    this.t += dt;
  }

  draw(fc: FigureCanvas) {
    const ph = this.n('ph');
    const curSample = this.samples[Math.round(this.n('sampleIdx'))] ?? this.samples[0];
    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.45;
    const botY = h * 0.82;

    const color =
      ph < 3 ? '#EF4444' : ph < 6 ? '#EC4899' : ph < 8 ? '#8B5CF6' : ph < 11 ? '#10B981' : '#F59E0B';
    const desc = ph < 7 ? 'ÁCIDO' : ph === 7 ? 'NEUTRO' : 'BASE / ALCALINO';

    const tW = w * 0.38;
    const tH = h * 0.46;
    drawRealisticBeaker(fc, cx, botY, tW, tH, { spout: true, ticks: 3, maxMl: 100, label: curSample.substance_name });

    const liquidH = tH * 0.65;
    drawFluidLiquid(fc, cx, botY, tW - 4, liquidH, color, {
      time: this.t,
      waveAmp: 2.2,
      meniscus: true,
      bubbles: true,
      bubbleCount: 5,
      opacity: 0.72,
    });

    const dropperX = cx;
    const dropperY = botY - tH - fc.u * 1.4;
    fc.line(dropperX - fc.u * 0.25, dropperY - fc.u * 1.8, dropperX - fc.u * 0.1, dropperY, 'ink', 1.6);
    fc.line(dropperX + fc.u * 0.25, dropperY - fc.u * 1.8, dropperX + fc.u * 0.1, dropperY, 'ink', 1.6);
    fc.circle(dropperX, dropperY - fc.u * 2.3, fc.u * 1.0, 'pencil', 1.2, 'solid');
    fc.glow(dropperX, dropperY - fc.u * 2.3, fc.u * 1.2, '#8B5CF6', 0.6);

    const dropPhase = (this.t * 1.1) % 1;
    const dropStartY = dropperY + 2;
    const dropEndY = botY - liquidH;
    const currentDropY = dropStartY + dropPhase * (dropEndY - dropStartY);

    if (dropPhase < 0.92) {
      fc.circle(dropperX, currentDropY, fc.u * 0.32, 'ink', 1.0, 'solid');
      fc.glow(dropperX, currentDropY, fc.u * 0.6, '#8B5CF6', 0.85);
    } else {
      const rippleR = (dropPhase - 0.92) * (fc.u * 4.5);
      const l = fc.lctx;
      l.save();
      l.beginPath();
      l.ellipse(dropperX, dropEndY, rippleR, rippleR * 0.35, 0, 0, Math.PI * 2);
      l.strokeStyle = withAlpha('#FFFFFF', 0.75);
      l.lineWidth = 1.8;
      l.stroke();
      l.restore();
      fc.glow(dropperX, dropEndY, rippleR * 1.5, '#FFFFFF', 0.6);
    }

    const barX = w * 0.08;
    const barY = h * 0.15;
    const barW = w * 0.84;
    const barH = fc.u * 0.9;
    fc.rect(barX, barY, barW, barH, 'ink', 1.2);

    const l = fc.lctx;
    l.save();
    const gPh = l.createLinearGradient(barX, barY, barX + barW, barY);
    gPh.addColorStop(0, '#EF4444');
    gPh.addColorStop(0.25, '#EC4899');
    gPh.addColorStop(0.5, '#8B5CF6');
    gPh.addColorStop(0.75, '#10B981');
    gPh.addColorStop(1, '#F59E0B');
    l.fillStyle = gPh;
    l.fillRect(barX + 2, barY + 2, barW - 4, barH - 4);
    l.restore();

    const pinX = barX + (ph / 14) * barW;
    fc.arrow(pinX, barY - fc.u * 0.7, pinX, barY, 'ink', 1.8);
    fc.text(`pH = ${f(ph, 1)} (${desc})`, cx, barY - fc.u * 1.2, 0.88, 'pencil', 'center');
  }

  readouts(): Readout[] {
    const ph = this.n('ph');
    const curSample = this.samples[Math.round(this.n('sampleIdx'))] ?? this.samples[0];
    const hConc = Math.pow(10, -ph);
    return [
      { label: 'Muestra / Indicador', value: `${curSample.substance_name} (${this.indicatorUsed})` },
      { label: 'Valor pH', value: `${f(ph, 1)}` },
      { label: 'Naturaleza', value: ph < 7 ? 'Ácida' : ph === 7 ? 'Neutra' : 'Básica' },
      { label: '[H+] Molar', value: `${hConc.toExponential(2)} M` },
    ];
  }

  caption(): string {
    const ph = this.n('ph');
    if (ph < 7) return `pH ${f(ph, 1)}: predominan iones H⁺ (Ácido). Viraje con ${this.indicatorUsed} a rojo/rosa.`;
    if (ph > 7) return `pH ${f(ph, 1)}: predominan iones OH⁻ (Base). Viraje con ${this.indicatorUsed} a verde/amarillo.`;
    return `pH 7.0: neutralidad pura ([H⁺] = [OH⁻]) con ${this.indicatorUsed}.`;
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
      const m = Math.max(0.1, num(d.object_mass_g, 15));
      const v = Math.max(0.1, num(d.object_volume_cm3, 20));
      const rho = m / v;
      const name = (d.object_name as string) || 'Objeto';

      const sortedCheck = [...layers].sort((a, b) => a.density - b.density);
      let resText = `El ${name} flota en la superficie del ${sortedCheck[0].name}`;
      if (rho >= sortedCheck[sortedCheck.length - 1].density) {
        resText = `El ${name} se hunde hasta el fondo de la probeta`;
      } else {
        for (let i = 0; i < sortedCheck.length - 1; i++) {
          if (rho >= sortedCheck[i].density && rho < sortedCheck[i + 1].density) {
            resText = `El ${name} se hunde en ${sortedCheck[i].name} y flota sobre ${sortedCheck[i + 1].name}`;
            break;
          }
        }
      }

      return {
        ...base,
        summary: 'Torre de Densidades y Principio de Arquímedes',
        lines: [
          line('Densidad cuerpo', `ρ = m / V = ${f(m)} g / ${f(v)} cm³ = ${f(rho, 2)} g/cm³`),
          line('Principio', 'Líquidos más densos al fondo; flotabilidad según Arquímedes'),
          line('Resultado', resText, true),
        ],
        figure: spec('Torre de densidades', 1.25, () => new DensityTowerSim(layers, name, m, v), 14),
      };
    }

    case 'kinetic_states': {
      const substance = (d.substance as string) || 'H₂O';
      const temp = num(d.initial_temperature_c, 25);
      const count = num(d.particle_count, 28);
      return {
        ...base,
        summary: 'Teoría Cinético-Molecular de la Materia',
        lines: [
          line('Energía cinética', 'Ec = (3/2) · kB · T (Proporcional a la temperatura)'),
          line('Estado inicial', temp <= 0 ? `${substance} sólido (Red rígida)` : temp >= 100 ? `${substance} gas (Expansión)` : `${substance} líquido (Fluidez)`),
          line('Temperatura', `${f(temp)} °C`, true),
        ],
        figure: spec('Teoría Cinética', 1.2, () => new KineticStatesSim(substance, temp, count), 14),
      };
    }

    case 'candle_combustion': {
      const burnTime = Math.max(2, num(d.combustion_time_s, 8));
      const jarVol = Math.max(50, num(d.jar_volume_ml, 250));
      const o2Pct = clamp(num(d.initial_oxygen_percent, 21), 5, 40);
      const candleH = Math.max(2, num(d.candle_height_cm, 5));
      return {
        ...base,
        summary: 'Combustión y Consumo de Oxígeno en Vaso',
        lines: [
          line('Reacción', 'Parafina + O₂  ➔  CO₂ + H₂O + Energía'),
          line('Oxígeno inicial', `${f(o2Pct, 1)}% en vaso de ${f(jarVol, 0)} ml`),
          line('Fenómeno', 'La llama se extingue y el agua asciende en el vaso', true),
        ],
        figure: spec('Combustión con vela', 1.1, () => new CandleCombustionSim(burnTime, jarVol, o2Pct, candleH), 12),
      };
    }

    case 'solubility_saturation': {
      const sName = (d.solute_name as string) || 'NaCl';
      const waterVol = Math.max(10, num(d.water_volume_ml, 100));
      const added = Math.max(0, num(d.solute_added_g, 38));
      const temp = Math.max(0, num(d.water_temperature_c, 20));
      const maxSol = Math.max(1, num(d.max_solubility_g, (35 + 0.15 * temp) * (waterVol / 100)));
      return {
        ...base,
        summary: 'Solubilidad, Saturación y Precipitado',
        lines: [
          line('Soluto / Solvente', `${f(added, 1)} g de ${sName} en ${f(waterVol, 0)} ml de H₂O (${f(temp, 0)} °C)`),
          line('Límite solubilidad', `Máximo disuelto = ${f(maxSol, 1)} g`),
          line('Estado solución', added > maxSol ? `Sobresaturada (precipitado: ${f(added - maxSol, 1)} g)` : 'Insaturada homogénea', true),
        ],
        figure: spec('Solubilidad y precipitado', 1.2, () => new SolubilitySaturationSim(sName, waterVol, temp, added, maxSol), 13),
      };
    }

    case 'gas_reaction': {
      const acidName = (d.acid_name as string) || 'Vinagre';
      const bicarb = Math.max(1, num(d.bicarbonate_mass_g, 10));
      const acidVol = Math.max(10, num(d.acid_volume_ml, 50));
      const m = Math.max(1, num(d.initial_total_mass_g, 160));
      const co2 = Math.max(0.05, num(d.co2_produced_liters, Math.min(bicarb / 84.01, (acidVol / 1000) * 0.83) * 24.4));
      return {
        ...base,
        summary: 'Reacción Química y Conservación de Masa',
        lines: [
          line('Reacción', 'CH₃COOH + NaHCO₃  ➔  CH₃COONa + H₂O + CO₂ (g)'),
          line('Ley de Lavoisier', `Masa cerrada = ${f(m)} g constante`),
          line('Gas desprendido', `${f(co2, 2)} L de CO₂ inflan el globo`, true),
        ],
        figure: spec('Reacción con gas', 1.2, () => new GasReactionSim(acidName, bicarb, acidVol, m), 12),
      };
    }

    case 'mixture_separation': {
      const sampleName = (d.sample_name as string) || 'Tinta negra';
      const solventName = (d.solvent_name as string) || 'Alcohol';
      const rawBands = (d.bands as Array<{ color_name?: string; color_hex?: string; rf_value?: number }>) || [];
      const bands: ChromaBand[] =
        rawBands.length > 0
          ? rawBands.map((b) => ({
              color_name: b.color_name || 'Pigmento',
              color_hex: b.color_hex || '#06B6D4',
              rf_value: clamp(num(b.rf_value, 0.5), 0.05, 0.98),
            }))
          : [
              { color_name: 'Amarillo', color_hex: '#EAB308', rf_value: 0.82 },
              { color_name: 'Magenta', color_hex: '#EC4899', rf_value: 0.52 },
              { color_name: 'Cian', color_hex: '#06B6D4', rf_value: 0.28 },
            ];
      return {
        ...base,
        summary: 'Cromatografía y Separación de Mezclas',
        lines: [
          line('Muestra / Solvente', `${sampleName} en ${solventName}`),
          line('Factor de retención', 'Rf = distancia pigmento / distancia solvente'),
          line('Bandas separadas', bands.map((b) => `${b.color_name} (${f(b.rf_value, 2)})`).join(' · '), true),
        ],
        figure: spec('Cromatografía en papel', 1.1, () => new MixtureSeparationSim(sampleName, solventName, bands), 12),
      };
    }

    case 'lewis_to_3d_molecule': {
      const fmla = (d.formula as string) || 'H2O';
      const molName = (d.molecule_name as string) || fmla;
      const geom = (d.geometry_name as string) || 'Angular';
      const ang = Math.max(10, num(d.bond_angle_degrees, 104.5));

      const rawAtoms = (d.atoms as Array<{ element?: string; position?: number[] }>) || [];
      const rawBonds = (d.bonds as Array<{ from_atom?: number; to_atom?: number; bond_type?: string }>) || [];
      const fallback = defaultAtomsForFormula(fmla, ang);

      const atoms: Atom3DData[] =
        rawAtoms.length >= 2
          ? rawAtoms.map((a) => ({
              element: a.element || 'H',
              position: [
                num(a.position?.[0], 0),
                num(a.position?.[1], 0),
                num(a.position?.[2], 0),
              ],
            }))
          : fallback.atoms;

      const bonds: Bond3DData[] =
        rawBonds.length >= 1
          ? rawBonds.map((b) => ({
              from_atom: Math.round(num(b.from_atom, 0)),
              to_atom: Math.round(num(b.to_atom, 1)),
              bond_type: b.bond_type === 'double' || b.bond_type === 'triple' ? b.bond_type : 'single',
            }))
          : fallback.bonds;

      return {
        ...base,
        summary: 'Geometría Molecular 3D (RPECV)',
        lines: [
          line('Molécula', `${molName} (${fmla})`),
          line('Geometría espacial', `${geom} (Ángulo: ${f(ang)}°)`),
          line('Estructura 3D', `${atoms.length} átomos y ${bonds.length} enlaces proyectados`, true),
        ],
        figure: spec('Molécula 3D', 1.1, () => new LewisTo3DSim(fmla, molName, geom, ang, atoms, bonds), 12),
      };
    }

    case 'ph_scale_indicator': {
      const indicatorUsed = (d.indicator_used as string) || 'Col Morada';
      const rawSamples = (d.samples as Array<{ substance_name?: string; ph_value?: number; classification?: string }>) || [];
      const samples: PhSampleData[] =
        rawSamples.length > 0
          ? rawSamples.map((s) => ({
              substance_name: s.substance_name || 'Muestra',
              ph_value: clamp(num(s.ph_value, 7.0), 0, 14),
              classification: s.classification || 'neutral',
            }))
          : [{ substance_name: 'Muestra', ph_value: 2.5, classification: 'acid' }];
      return {
        ...base,
        summary: 'Escala de pH e Indicador de Color',
        lines: [
          line('Definición', 'pH = –log₁₀[H⁺]'),
          line('Indicador', indicatorUsed),
          line('Muestra principal', `${samples[0].substance_name}: pH = ${f(samples[0].ph_value, 1)}`, true),
        ],
        figure: spec('Escala de pH', 1.2, () => new PhScaleIndicatorSim(indicatorUsed, samples), 12),
      };
    }
  }

  return null;
}
