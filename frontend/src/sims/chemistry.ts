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
import { FigureCanvas, withAlpha } from './figureCanvas';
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
// HELPERS DE VIDRIERÍA Y FLUIDOS REALISTAS (NO CAJAS PLANAS)
// ==============================================================================

/** Vaso de precipitados con pico vertedor, graduación y esquinas redondeadas */
function drawRealisticBeaker(
  fc: FigureCanvas,
  cx: number,
  botY: number,
  w: number,
  h: number,
  opts: { spout?: boolean; ticks?: number; label?: string } = {}
) {
  const { spout = true, ticks = 4, label } = opts;
  const left = cx - w / 2;
  const right = cx + w / 2;
  const topY = botY - h;
  const rCorner = Math.min(fc.u * 1.2, w * 0.12);

  // Paredes y esquinas redondeadas del vaso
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

  // Ticks de graduación en ml
  if (ticks > 0) {
    for (let i = 1; i <= ticks; i++) {
      const ty = botY - (h / (ticks + 1)) * i;
      const tickLen = i % 2 === 0 ? fc.u * 0.8 : fc.u * 0.5;
      fc.line(left + 2, ty, left + 2 + tickLen, ty, 'pencil', 1.0);
      if (i % 2 === 0) {
        fc.text(`${i * 50}`, left + tickLen + fc.u * 0.4, ty + fc.u * 0.3, 0.65, 'pencil');
      }
    }
  }

  // Reflejo suave de luz en el borde del vidrio
  fc.lightPath([[right - 4, topY + 10], [right - 4, botY - 12]], '#FFFFFF', 1.8, 0.35);

  if (label) {
    fc.text(label, right + 6, topY + fc.u * 1.4, 0.75, 'ink');
  }
}

/** Probeta graduada estilizada con pie hexagonal y cuello esbelto */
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

  // Base hexagonal estable
  const baseW = w * 1.5;
  fc.polygon([
    [cx - baseW / 2, botY + fc.u * 0.6],
    [cx - w / 2, botY],
    [cx + w / 2, botY],
    [cx + baseW / 2, botY + fc.u * 0.6],
  ], 'ink', 1.8, 'pencil');
  fc.hatch(cx - baseW / 2 - 4, botY + fc.u * 0.6, cx + baseW / 2 + 4, botY + fc.u * 0.6, 1);

  // Graduaciones a lo largo del tubo
  for (let i = 1; i <= 8; i++) {
    const ty = botY - (h / 9) * i;
    const len = i % 2 === 0 ? fc.u * 0.7 : fc.u * 0.4;
    fc.line(left + 2, ty, left + 2 + len, ty, 'pencil', 0.9);
  }
  fc.lightPath([[right - 3, topY + 12], [right - 3, botY - 4]], '#FFFFFF', 1.5, 0.3);
}

/** Matraz Erlenmeyer cónico con cuello cilíndrico */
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

  // Boca del matraz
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

/** Dibuja un líquido fluido realista con ondas dinámicas, menisco cóncavo, gradiente y burbujas */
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
  } = {}
) {
  if (liquidH <= 1) return;
  const {
    time = 0,
    waveAmp = 3.2,
    meniscus = true,
    bubbles = false,
    bubbleCount = 8,
    temp = 20,
    opacity = 0.6,
  } = opts;

  const left = cx - w / 2 + 2;
  const right = cx + w / 2 - 2;
  const topY = botY - liquidH;
  const rCorner = Math.min(fc.u * 1.0, w * 0.1);

  // Cálculo de la superficie ondulada con menisco cóncavo
  const surfacePts: [number, number][] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const px = left + frac * (right - left);
    const wave = Math.sin(time * 3.4 + frac * Math.PI * 3) * waveAmp;
    const meniscusLift = meniscus ? (Math.pow(2 * (frac - 0.5), 4) * (fc.u * 0.35)) : 0;
    const py = topY + wave - meniscusLift;
    surfacePts.push([px, py]);
  }

  const bodyPts: [number, number][] = [
    ...surfacePts,
    [right, botY - rCorner],
    [right - rCorner, botY - 1],
    [left + rCorner, botY - 1],
    [left, botY - rCorner],
  ];

  fc.polygon(bodyPts, 'pencil', 0.8, 'hi');

  const l = fc.lctx;
  l.save();
  const grad = l.createLinearGradient(cx, topY, cx, botY);
  grad.addColorStop(0, withAlpha(color, opacity * 0.4));
  grad.addColorStop(0.5, withAlpha(color, opacity * 0.65));
  grad.addColorStop(1, withAlpha(color, opacity * 0.9));
  l.fillStyle = grad;
  l.beginPath();
  l.moveTo(bodyPts[0][0], bodyPts[0][1]);
  for (let i = 1; i < bodyPts.length; i++) l.lineTo(bodyPts[i][0], bodyPts[i][1]);
  l.closePath();
  l.fill();

  l.strokeStyle = withAlpha('#FFFFFF', 0.7);
  l.lineWidth = 2.0;
  l.beginPath();
  l.moveTo(surfacePts[0][0], surfacePts[0][1]);
  for (let i = 1; i < surfacePts.length; i++) l.lineTo(surfacePts[i][0], surfacePts[i][1]);
  l.stroke();
  l.restore();

  if (bubbles) {
    for (let i = 0; i < bubbleCount; i++) {
      const bFrac = ((time * 0.4 + i * (1 / bubbleCount)) % 1);
      const bx = left + (0.15 + (i * 0.73) % 0.7) * (right - left) + Math.sin(time * 4 + i) * (fc.u * 0.2);
      const by = botY - bFrac * liquidH * 0.92;
      const bRad = fc.u * (0.12 + (i % 3) * 0.08);
      fc.circle(bx, by, bRad * 2, 'ink', 0.8);
      fc.glow(bx, by, bRad * 1.8, '#FFFFFF', 0.5);
    }
  }

  if (temp > 65) {
    const steamAlpha = Math.min(0.8, (temp - 65) / 35);
    for (let i = 0; i < 4; i++) {
      const sFrac = ((time * 0.5 + i * 0.25) % 1);
      const sx = cx + (i - 1.5) * (w * 0.2) + Math.sin(time * 3 + i) * (fc.u * 0.4);
      const sy = topY - sFrac * (fc.u * 3.5);
      fc.glow(sx, sy, fc.u * (0.8 + sFrac * 1.2), '#E2E8F0', steamAlpha * (1 - sFrac) * 0.45);
    }
  }
}

/** Dibuja un cubo de hielo 3D translúcido con facetas, reflejos y derretimiento */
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
  l.fillStyle = withAlpha('#BAE6FD', 0.45 * (1 - melt * 0.3));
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

/** Dibuja un montículo orgánico de cristales de precipitado en el fondo */
function drawPrecipitatePile(
  fc: FigureCanvas,
  cx: number,
  botY: number,
  w: number,
  mass: number
) {
  if (mass <= 0) return;
  const hMax = Math.min(fc.u * 2.2, (mass / 35) * (fc.u * 2.2));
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
    const px = cx - halfW * 0.8 + (i / crystals) * (halfW * 1.6);
    const py = botY - Math.sin((i / crystals) * Math.PI) * hMax * 0.9 + (i % 3) * 2;
    fc.circle(px, py, fc.u * 0.2, 'pencil', 0.8);
    fc.glow(px, py, fc.u * 0.35, '#FFFFFF', 0.7);
  }
}

/** Dibuja un mechero Bunsen con llama realista oscilante */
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

/** Cuerpo sumergido o flotante realista (corcho, metal o material neutro) */
function drawCorkOrObject(
  fc: FigureCanvas,
  cx: number,
  cy: number,
  size: number,
  name: string
) {
  const isCork = /corcho|cork/i.test(name);
  const isMetal = /hierro|metal|tuerca|tornillo|acero|moneda/i.test(name);

  const baseColor = isCork ? '#D97706' : isMetal ? '#64748B' : '#E2E8F0';
  const lightColor = isCork ? '#FDE68A' : isMetal ? '#CBD5E1' : '#FFFFFF';
  const shadowColor = isCork ? '#92400E' : isMetal ? '#334155' : '#94A3B8';

  const w = size * 1.3;
  const h = size * 0.75;

  // Sombra suave proyectada bajo el cuerpo
  fc.glow(cx, cy + h * 0.4, size * 0.7, shadowColor, 0.4);

  // Cuerpo cilíndrico / bloque 3D
  fc.polygon([
    [cx - w * 0.45, cy - h * 0.3],
    [cx + w * 0.45, cy - h * 0.3],
    [cx + w * 0.42, cy + h * 0.4],
    [cx - w * 0.42, cy + h * 0.4],
  ], 'ink', 1.8, 'ink');
  fc.glow(cx, cy, size * 0.8, baseColor, 0.65);

  // Tapa superior elíptica
  fc.polygon([
    [cx - w * 0.45, cy - h * 0.3],
    [cx, cy - h * 0.55],
    [cx + w * 0.45, cy - h * 0.3],
    [cx, cy - h * 0.1],
  ], 'pencil', 1.2, 'hi');
  fc.glow(cx, cy - h * 0.3, size * 0.6, lightColor, 0.5);

  // Textura punteada de corcho
  if (isCork) {
    fc.circle(cx - w * 0.2, cy + 1, 1.2, 'pencil', 0.8);
    fc.circle(cx + w * 0.18, cy + 3, 1.2, 'pencil', 0.8);
    fc.circle(cx - w * 0.05, cy - 1, 1.0, 'pencil', 0.8);
  }

  // Nombre del objeto
  fc.text(name, cx, cy + fc.u * 0.35, 0.72, 'ink', 'center');
}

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
    const cx = w * 0.42;
    const colW = w * 0.32;
    const topY = h * 0.12;
    const botY = h * 0.88;
    const colH = botY - topY;

    // Probeta graduada realista con pie hexagonal
    drawGraduatedCylinder(fc, cx, botY, colW, colH);

    // 1. Capas ordenadas físicamente de menor a mayor densidad (superficie a fondo)
    const sortedLayers = [...this.layers].sort((a, b) => a.density - b.density);
    const nLayers = Math.max(1, sortedLayers.length);
    const layerH = colH / nLayers;
    const objSize = Math.max(fc.u * 1.8, Math.min(fc.u * 2.8, Math.sqrt(v) * (fc.u * 0.35)));

    // 2. Dibujo de capas de fluidos de abajo hacia arriba para correcto solapamiento
    for (let i = nLayers - 1; i >= 0; i--) {
      const l = sortedLayers[i];
      const curLiquidH = (nLayers - i) * layerH;

      drawFluidLiquid(fc, cx, botY, colW - 2, curLiquidH, l.color, {
        time: this.t,
        waveAmp: 1.8 + i * 0.4,
        meniscus: true,
        bubbles: i === 1,
        bubbleCount: 5,
        opacity: 0.65,
      });

      // Etiqueta lateral con flecha centrada en la capa i
      const labelY = topY + i * layerH + layerH * 0.5;
      fc.text(`${l.name} (ρ = ${f(l.density)} g/cm³)`, cx + colW / 2 + 12, labelY + fc.u * 0.3, 0.75, 'ink');
      fc.arrow(cx + colW / 2 + 10, labelY, cx + colW / 2 - 4, labelY, 'pencil', 0.9);
    }

    // 3. FÍSICA DE FLOTABILIDAD (Principio de Arquímedes exacto)
    let targetY: number;

    if (rhoObj < sortedLayers[0].density) {
      // Caso 1: El objeto es MENOS denso que el líquido superior (ej. corcho 0.75 en aceite 0.92)
      // Flota en la superficie libre superior (topY) con fracción sumergida proporcional
      const fracSubmerged = Math.max(0.2, Math.min(0.88, rhoObj / sortedLayers[0].density));
      targetY = topY + (fracSubmerged - 0.5) * (objSize * 0.8);
    } else if (rhoObj >= sortedLayers[nLayers - 1].density) {
      // Caso 3: El objeto es MÁS denso que todos los líquidos de la torre
      // Se hunde hasta el fondo de la probeta
      targetY = botY - objSize * 0.5 - 2;
    } else {
      // Caso 2: Se hunde en las capas livianas y flota en la interfase con la capa más densa
      targetY = topY + layerH;
      for (let i = 0; i < nLayers - 1; i++) {
        const topL = sortedLayers[i];
        const botL = sortedLayers[i + 1];
        if (rhoObj >= topL.density && rhoObj < botL.density) {
          // La interfase entre la capa i y la capa i+1 está en: topY + (i + 1) * layerH
          const interfaceY = topY + (i + 1) * layerH;
          const densitySpan = botL.density - topL.density;
          const frac = densitySpan > 0 ? (rhoObj - topL.density) / densitySpan : 0.5;
          targetY = interfaceY + (frac - 0.5) * (objSize * 0.6);
          break;
        }
      }
    }

    // Objeto sumergido / flotante que se mece hidrostáticamente
    const bobY = targetY + Math.sin(this.t * 3.5) * (fc.u * 0.16);

    // Dibujo realista del cuerpo (con textura de corcho o material)
    drawCorkOrObject(fc, cx, bobY, objSize, this.objName);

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
    const sorted = [...this.layers].sort((a, b) => a.density - b.density);
    if (rho < sorted[0].density) {
      return `ρ = ${f(rho, 2)} g/cm³ < ${f(sorted[0].density, 2)} g/cm³: el ${this.objName} flota en la superficie del ${sorted[0].name}.`;
    }
    if (rho >= sorted[sorted.length - 1].density) {
      return `ρ = ${f(rho, 2)} g/cm³ ≥ ${f(sorted[sorted.length - 1].density, 2)} g/cm³: el ${this.objName} es más denso que todos los líquidos y se hunde al fondo.`;
    }
    for (let i = 0; i < sorted.length - 1; i++) {
      if (rho >= sorted[i].density && rho < sorted[i + 1].density) {
        return `ρ = ${f(rho, 2)} g/cm³: se hunde en ${sorted[i].name} pero flota sobre ${sorted[i + 1].name} (en la interfase).`;
      }
    }
    return `Densidad objeto: ρ = ${f(rho, 2)} g/cm³.`;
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
    for (let i = 0; i < 28; i++) {
      this.particles.push({
        x: 0.15 + (i % 5) * 0.16,
        y: 0.2 + Math.floor(i / 5) * 0.14,
        vx: (Math.random() - 0.5) * 0.7,
        vy: (Math.random() - 0.5) * 0.7,
      });
    }
  }

  onControl(id: string, val?: number | boolean) {
    if (val !== undefined && typeof val === 'number') this.values[id] = val;
  }

  update(dt: number) {
    this.t += dt;
    const temp = this.values.temp as number;
    const speedScale = temp <= 0 ? 0.05 : temp >= 100 ? 2.2 : 0.6 + (temp / 100) * 0.8;

    for (const p of this.particles) {
      if (temp <= 0) {
        p.vx = (Math.random() - 0.5) * 0.08;
        p.vy = (Math.random() - 0.5) * 0.08;
      } else {
        p.x += p.vx * dt * speedScale;
        p.y += p.vy * dt * speedScale;
        if (p.x < 0.1 || p.x > 0.9) p.vx *= -1;
        if (p.y < 0.1 || p.y > 0.9) p.vy *= -1;
      }
    }
  }

  draw(fc: FigureCanvas) {
    const temp = this.values.temp as number;
    const state = temp <= 0 ? 'SÓLIDO (Hielo)' : temp >= 100 ? 'GAS (Vapor)' : 'LÍQUIDO (Agua)';
    const w = fc.w;
    const h = fc.h;

    // -------------------------------------------------------------
    // LADO IZQUIERDO: VISTA MACROSCÓPICA (VASO REAL + MECHERO + HIELO/AGUA)
    // -------------------------------------------------------------
    const leftCx = w * 0.32;
    const beakerW = w * 0.34;
    const beakerH = h * 0.48;
    const botY = h * 0.78;

    // Vaso de laboratorio graduado
    drawRealisticBeaker(fc, leftCx, botY, beakerW, beakerH, { spout: true, ticks: 3, label: 'H₂O' });

    // Mechero Bunsen debajo si la temperatura supera los 15 °C
    if (temp > 15) {
      const burnerIntensity = Math.min(1.0, (temp - 15) / 90);
      drawBurner(fc, leftCx, botY + 2, burnerIntensity, this.t);
    }

    // Termómetro digital sumergido en el vaso
    const thermoX = leftCx + beakerW * 0.32;
    fc.line(thermoX, botY - beakerH * 1.15, thermoX, botY - fc.u * 0.6, 'ink', 2.0);
    fc.circle(thermoX, botY - fc.u * 0.6, fc.u * 0.6, 'pencil', 1.0, 'solid');
    fc.text(`${f(temp)}°C`, thermoX, botY - beakerH * 1.25, 0.75, 'pencil', 'center');

    if (temp <= 0) {
      // ESTADO SÓLIDO: 3 cubos de hielo 3D traslúcidos con facetas y escarcha
      const cubeSize = fc.u * 2.3;
      drawIceCube(fc, leftCx - beakerW * 0.2, botY - fc.u * 1.4, cubeSize, 0.12, 0);
      drawIceCube(fc, leftCx + beakerW * 0.18, botY - fc.u * 1.5, cubeSize * 0.95, -0.22, 0);
      drawIceCube(fc, leftCx, botY - fc.u * 2.8, cubeSize * 0.88, 0.35, 0);

      // Brillo frío ambiental
      fc.glow(leftCx, botY - fc.u * 1.8, beakerW * 0.45, '#38BDF8', 0.4);
      fc.text('Cubos de hielo cristalino', leftCx, botY + fc.u * 1.8, 0.75, 'pencil', 'center');
    } else {
      // ESTADO LÍQUIDO / TRANSICIÓN: el hielo se derrite y el agua fluye
      const melt = Math.min(1.0, temp / 65);
      const waterH = beakerH * (0.35 + (1 - melt) * 0.12 + Math.min(0.12, (temp / 100) * 0.1));

      // Líquido con olas vivas, menisco cóncavo y burbujas
      drawFluidLiquid(fc, leftCx, botY, beakerW - 4, waterH, temp > 80 ? '#0284C7' : '#38BDF8', {
        time: this.t,
        waveAmp: temp >= 100 ? 5.0 : 2.5,
        meniscus: true,
        bubbles: temp > 40,
        bubbleCount: temp >= 100 ? 18 : 6,
        temp,
        opacity: 0.65,
      });

      // Cubitos de hielo flotando y derritiéndose según Archimedes mientras T < 65 °C
      if (melt < 1.0) {
        const remainingSize = fc.u * 2.1 * (1 - melt * 0.8);
        const floatY = botY - waterH + Math.sin(this.t * 3.4) * (fc.u * 0.15) + (fc.u * 0.2);
        drawIceCube(fc, leftCx - beakerW * 0.15, floatY, remainingSize, Math.sin(this.t * 2) * 0.15, melt);
        drawIceCube(fc, leftCx + beakerW * 0.16, floatY + 4, remainingSize * 0.85, -0.2, melt);
      }

      // Si está en ebullición (>100 °C), columnas de vapor ascendiendo
      if (temp >= 100) {
        for (let s = 0; s < 5; s++) {
          const steamPhase = ((this.t * 0.7 + s * 0.2) % 1);
          const sx = leftCx + (s - 2) * (beakerW * 0.18) + Math.sin(this.t * 4 + s) * (fc.u * 0.5);
          const sy = botY - waterH - steamPhase * (h * 0.35);
          fc.glow(sx, sy, fc.u * (1.2 + steamPhase * 1.8), '#E2E8F0', (1 - steamPhase) * 0.7);
        }
      }
    }

    // -------------------------------------------------------------
    // LADO DERECHO: MICROSCOPIO MOLECULAR (LUPA ×10⁷)
    // -------------------------------------------------------------
    const zoomCx = w * 0.75;
    const zoomCy = h * 0.48;
    const zoomR = Math.min(w * 0.2, h * 0.28);

    // Marco de lupa circular
    fc.circle(zoomCx, zoomCy, zoomR * 2, 'ink', 2.0);
    fc.circle(zoomCx, zoomCy, zoomR * 2 + 8, 'pencil', 1.0);
    // Mango de la lupa
    fc.line(zoomCx + zoomR * 0.7, zoomCy + zoomR * 0.7, zoomCx + zoomR * 1.3, zoomCy + zoomR * 1.3, 'ink', 3.5);

    fc.text('Lupa Molecular (×10⁷)', zoomCx, zoomCy - zoomR - fc.u * 0.6, 0.8, 'pencil', 'center');

    // Fondo y reflejo del cristal de la lupa
    fc.glow(zoomCx, zoomCy, zoomR * 0.85, temp <= 0 ? '#38BDF8' : temp >= 100 ? '#F97316' : '#3B82F6', 0.25);

    // Partículas moleculares
    const pr = fc.u * (temp <= 0 ? 0.38 : temp >= 100 ? 0.28 : 0.35);
    for (const p of this.particles) {
      const px = zoomCx - zoomR * 0.7 + p.x * (zoomR * 1.4);
      const py = zoomCy - zoomR * 0.7 + p.y * (zoomR * 1.4);
      // Evitar que salgan del círculo de la lupa
      if (Math.hypot(px - zoomCx, py - zoomCy) < zoomR * 0.9) {
        fc.circle(px, py, pr * 2, 'ink', 1.2, 'solid');
        fc.glow(px, py, pr * 1.4, temp <= 0 ? '#BAE6FD' : '#FDE047', 0.6);
      }
    }

    // Cabecera superior
    fc.text(`${state}  ·  T = ${f(temp)} °C`, w * 0.5, h * 0.08, 0.95, 'ink', 'center');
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
    const waterRise = progress * (h * 0.18);
    const isLit = progress < 0.98;

    // Plato de vidrio hondo con agua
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
      opacity: 0.5,
    });

    // Vaso / campana invertida de vidrio con domo redondeado
    const jarW = w * 0.38;
    const jarTop = h * 0.22;
    fc.line(cx - jarW / 2, botY - 2, cx - jarW / 2, jarTop + jarW * 0.25, 'ink', 1.8);
    fc.line(cx + jarW / 2, botY - 2, cx + jarW / 2, jarTop + jarW * 0.25, 'ink', 1.8);
    fc.arc(cx, jarTop + jarW * 0.25, jarW / 2, Math.PI, 2 * Math.PI, 'ink', 1.8);

    // Graduaciones en la pared del vaso invertido
    for (let i = 1; i <= 4; i++) {
      const ty = botY - (h * 0.38 / 5) * i;
      fc.line(cx + jarW / 2 - fc.u * 0.6, ty, cx + jarW / 2 - 2, ty, 'pencil', 0.9);
    }
    fc.lightPath([[cx + jarW * 0.45, botY - 8], [cx + jarW * 0.45, jarTop + jarW * 0.3]], '#FFFFFF', 1.6, 0.35);

    // Columna de agua que asciende dentro del vaso por vacío parcial y contracción de gases
    if (waterRise > 2) {
      drawFluidLiquid(fc, cx, botY, jarW - 4, waterRise, '#38BDF8', {
        time: this.t,
        waveAmp: 1.5,
        meniscus: true,
        bubbles: isLit,
        bubbleCount: 5,
        opacity: 0.65,
      });
    }

    // Vela con cuerpo de cera y mecha
    const candleW = fc.u * 1.5;
    const candleH = h * 0.26;
    fc.rect(cx - candleW / 2, botY - candleH, candleW, candleH, 'ink', 1.4);
    // Gotitas de cera fundida
    fc.circle(cx - candleW * 0.35, botY - candleH * 0.6, fc.u * 0.2, 'pencil', 0.8);
    fc.line(cx, botY - candleH, cx, botY - candleH - fc.u * 0.45, 'ink', 1.6);

    // Llama viva o apagada
    if (isLit) {
      const flicker = Math.sin(this.t * 18) * (fc.u * 0.12);
      const flameH = fc.u * (1.2 * (1 - progress * 0.5));
      const flameY = botY - candleH - fc.u * 0.6 + flicker;
      fc.path([[cx - candleW * 0.25, botY - candleH - fc.u * 0.4], [cx + flicker, flameY - flameH], [cx + candleW * 0.25, botY - candleH - fc.u * 0.4]], 'pencil', 1.0);
      fc.glow(cx, flameY, fc.u * 2.2, '#F59E0B', 0.85);
      fc.glow(cx, botY - candleH - fc.u * 0.3, fc.u * 0.8, '#38BDF8', 0.9);
    } else {
      // Humo tenue ondulante ascendiendo
      for (let s = 0; s < 3; s++) {
        const sPhase = ((this.t * 0.6 + s * 0.3) % 1);
        const sx = cx + Math.sin(this.t * 3 + s) * (fc.u * 0.5);
        const sy = botY - candleH - fc.u * 0.8 - sPhase * (fc.u * 2.5);
        fc.glow(sx, sy, fc.u * (0.6 + sPhase * 0.8), '#94A3B8', (1 - sPhase) * 0.5);
      }
      fc.text('~ llama extinguida ~', cx, botY - candleH - fc.u * 1.2, 0.75, 'pencil', 'center');
    }

    // Telemetría
    fc.text(`O₂ en vaso: ${f(o2Remaining, 1)}%`, w * 0.06, h * 0.12, 0.85, 'ink');
    fc.text(`Agua ascendida: +${f(progress * 21, 1)}%`, w * 0.06, h * 0.18, 0.85, 'pencil');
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
  t = 0;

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

  update(dt: number) {
    this.t += dt;
  }

  draw(fc: FigureCanvas) {
    const added = this.values.added as number;
    const temp = this.values.temp as number;
    const maxSol = 35 + (temp / 100) * 15;
    const precipitate = Math.max(0, added - maxSol);
    const isSat = added >= maxSol;

    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.45;
    const bw = w * 0.44;
    const bh = h * 0.58;
    const botY = h * 0.85;

    // Vaso de precipitados con pico y graduación
    drawRealisticBeaker(fc, cx, botY, bw, bh, { spout: true, ticks: 4, label: '100 ml H₂O' });

    // Agua con olas fluidas vivas, menisco y gradiente
    const waterH = bh * 0.62;
    drawFluidLiquid(fc, cx, botY, bw - 4, waterH, temp > 50 ? '#0284C7' : '#38BDF8', {
      time: this.t,
      waveAmp: 2.2,
      meniscus: true,
      bubbles: temp > 65,
      bubbleCount: 6,
      temp,
      opacity: 0.6,
    });

    // Partículas de soluto disueltas en movimiento browniano
    const dissolvedCount = Math.min(22, Math.floor((Math.min(added, maxSol) / maxSol) * 22));
    for (let i = 0; i < dissolvedCount; i++) {
      const px = cx - bw * 0.32 + ((i * 19) % Math.floor(bw * 0.64)) + Math.sin(this.t * 2 + i) * (fc.u * 0.18);
      const py = botY - waterH * 0.15 - ((i * 13) % Math.floor(waterH * 0.7)) + Math.cos(this.t * 2.5 + i) * (fc.u * 0.18);
      fc.circle(px, py, fc.u * 0.22, 'ink', 0.9, 'solid');
    }

    // Montículo orgánico de cristales de precipitado acumulados en el fondo
    if (precipitate > 0) {
      drawPrecipitatePile(fc, cx, botY, bw * 0.7, precipitate);
      fc.text(`Precipitado no disuelto: ${f(precipitate, 1)} g`, cx, botY + fc.u * 1.5, 0.78, 'pencil', 'center');
    }

    fc.text(isSat ? 'SOLUCIÓN SATURADA (Límite alcanzado)' : 'SOLUCIÓN INSATURADA (Capacidad libre)', cx, h * 0.14, 0.88, 'ink', 'center');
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
    const botY = h * 0.78;

    const bicarb = this.values.bicarb as number;
    const rxProgress = Math.min(1, this.t / 4);
    const balloonRadius = fc.u * (0.8 + rxProgress * (bicarb / 10) * 1.3);

    // Plataforma de la Balanza Digital debajo
    fc.rect(cx - w * 0.35, botY + 6, w * 0.7, h * 0.12, 'ink', 1.6);
    fc.hatch(cx - w * 0.36, botY + h * 0.12 + 6, cx + w * 0.36, botY + h * 0.12 + 6, 1);
    fc.text(`Balanza digital: 160.00 g (Masa conservada)`, cx, botY + h * 0.08, 0.85, 'pencil', 'center');

    // Matraz Erlenmeyer cónico realista
    const bW = w * 0.36;
    const bH = h * 0.46;
    drawErlenmeyerFlask(fc, cx, botY, bW, bH);

    // Líquido (vinagre) en la base cónica con ondas
    const liquidH = bH * 0.4;
    drawFluidLiquid(fc, cx, botY, bW * 0.82, liquidH, '#FDE047', {
      time: this.t,
      waveAmp: rxProgress > 0 && rxProgress < 0.95 ? 4.0 : 1.5,
      meniscus: true,
      bubbles: rxProgress > 0 && rxProgress < 0.95,
      bubbleCount: 16,
      opacity: 0.55,
    });

    // Capa de espuma efervescente sobre el líquido
    if (rxProgress > 0 && rxProgress < 0.95) {
      const foamTopY = botY - liquidH;
      for (let i = 0; i < 12; i++) {
        const fx = cx - bW * 0.28 + (i / 11) * (bW * 0.56) + Math.sin(this.t * 5 + i) * 3;
        const fy = foamTopY + Math.sin(this.t * 4 + i) * 2;
        fc.circle(fx, fy, fc.u * (0.25 + (i % 3) * 0.1), 'ink', 0.8);
        fc.glow(fx, fy, fc.u * 0.4, '#FFFFFF', 0.8);
      }
    }

    // Globo inflado sobre la boquilla del matraz
    const neckTop = botY - bH;
    const balloonCenterY = neckTop - balloonRadius * 0.95;

    // Cuello de goma del globo sujeto a la boca
    fc.path([[cx - fc.u * 0.5, neckTop + 4], [cx - balloonRadius * 0.35, balloonCenterY + balloonRadius * 0.8], [cx + balloonRadius * 0.35, balloonCenterY + balloonRadius * 0.8], [cx + fc.u * 0.5, neckTop + 4]], 'pencil', 1.2);

    // Cuerpo esférico 3D del globo
    fc.circle(cx, balloonCenterY, balloonRadius * 2, 'ink', 1.6, 'solid');
    fc.glow(cx, balloonCenterY, balloonRadius * 1.35, '#EC4899', 0.75);
    // Reflejo de luz en el látex del globo
    fc.glow(cx - balloonRadius * 0.35, balloonCenterY - balloonRadius * 0.35, balloonRadius * 0.5, '#FFFFFF', 0.85);

    fc.text('CO₂ gas', cx, balloonCenterY + fc.u * 0.3, 0.75, 'ink', 'center');
    fc.text(`Volumen gas: ${f(rxProgress * (bicarb * 0.24), 2)} L`, w * 0.06, h * 0.12, 0.85, 'ink');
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
  t = 0;

  constructor(initPh: number) {
    this.values = { ph: initPh };
    this.controls = [
      { id: 'ph', kind: 'slider', label: 'pH muestra', min: 0, max: 14, step: 0.5, unit: '' },
    ];
  }

  onControl(id: string, val?: number | boolean) {
    if (val !== undefined && typeof val === 'number') this.values[id] = val;
  }

  update(dt: number) {
    this.t += dt;
  }

  draw(fc: FigureCanvas) {
    const ph = this.values.ph as number;
    const w = fc.w;
    const h = fc.h;
    const cx = w * 0.45;
    const botY = h * 0.82;

    // Color según viraje de col morada
    const color =
      ph < 3 ? '#EF4444' : ph < 6 ? '#EC4899' : ph < 8 ? '#8B5CF6' : ph < 11 ? '#10B981' : '#F59E0B';
    const desc = ph < 7 ? 'ÁCIDO' : ph === 7 ? 'NEUTRO' : 'BASE / ALCALINO';

    // Vaso de precipitados
    const tW = w * 0.38;
    const tH = h * 0.48;
    drawRealisticBeaker(fc, cx, botY, tW, tH, { spout: true, ticks: 3, label: 'Muestra' });

    // Líquido fluido con viraje de color y ondas vivas
    const liquidH = tH * 0.65;
    drawFluidLiquid(fc, cx, botY, tW - 4, liquidH, color, {
      time: this.t,
      waveAmp: 2.2,
      meniscus: true,
      bubbles: true,
      bubbleCount: 5,
      opacity: 0.7,
    });

    // Gotero dosificador de indicador natural arriba
    const dropperX = cx;
    const dropperY = botY - tH - fc.u * 1.8;
    // Pipeta de vidrio y bulbo de goma
    fc.line(dropperX - fc.u * 0.25, dropperY - fc.u * 2, dropperX - fc.u * 0.1, dropperY, 'ink', 1.6);
    fc.line(dropperX + fc.u * 0.25, dropperY - fc.u * 2, dropperX + fc.u * 0.1, dropperY, 'ink', 1.6);
    fc.circle(dropperX, dropperY - fc.u * 2.5, fc.u * 1.1, 'pencil', 1.2, 'solid');
    fc.glow(dropperX, dropperY - fc.u * 2.5, fc.u * 1.3, '#8B5CF6', 0.6);

    // Gota de indicador cayendo cíclicamente
    const dropPhase = ((this.t * 1.1) % 1);
    const dropStartY = dropperY + 2;
    const dropEndY = botY - liquidH;
    const currentDropY = dropStartY + dropPhase * (dropEndY - dropStartY);

    if (dropPhase < 0.92) {
      // Gota en vuelo (forma de lágrima)
      fc.circle(dropperX, currentDropY, fc.u * 0.32, 'ink', 1.0, 'solid');
      fc.glow(dropperX, currentDropY, fc.u * 0.6, '#8B5CF6', 0.85);
    } else {
      // Onda circular concéntrica al chocar con la superficie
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

    // Barra de escala de pH horizontal
    const barX = w * 0.08;
    const barY = h * 0.15;
    const barW = w * 0.84;
    const barH = fc.u * 0.9;
    fc.rect(barX, barY, barW, barH, 'ink', 1.2);

    // Gradiente continuo de la escala de pH en lctx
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
    fc.text(`pH = ${f(ph, 1)} (${desc})`, cx, barY - fc.u * 1.2, 0.9, 'pencil', 'center');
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

      const sortedCheck = [...layers].sort((a, b) => a.density - b.density);
      let resText = `El ${name} flota en la superficie del ${sortedCheck[0].name}`;
      if (rho >= sortedCheck[sortedCheck.length - 1].density) {
        resText = `El ${name} se hunde hasta el fondo de la probeta`;
      } else {
        for (let i = 0; i < sortedCheck.length - 1; i++) {
          if (rho >= sortedCheck[i].density && rho < sortedCheck[i + 1].density) {
            resText = `El ${name} se posa entre ${sortedCheck[i].name} y ${sortedCheck[i + 1].name}`;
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
