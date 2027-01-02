#!/usr/bin/env node
/**
 * Ruta Pensum — Automated 60fps-ready Interactive Demo Script
 *
 * Designed to run smoothly on a local desktop with GPU acceleration (e.g. Hyprland/Wayland
 * with wf-recorder / gpu-screen-recorder / OBS) or headless with Playwright video capture.
 *
 * Usage:
 *   node scripts/record-demo.mjs --url=https://vps.tailff5b32.ts.net:8448
 *   node scripts/record-demo.mjs --url=http://127.0.0.1:5174 --countdown=4 --width=1280 --height=720
 *   node scripts/record-demo.mjs --headless --record-webm --out=./recordings/demo
 *   node scripts/record-demo.mjs --export-pdf=./kardex-demo-ucv.pdf
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { execSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

// ---------------------------------------------------------------------------
// CLI Argument Parsing
// ---------------------------------------------------------------------------
const rawArgs = process.argv.slice(2);
const flags = new Map();
for (const arg of rawArgs) {
  if (arg.startsWith('--')) {
    const eqIdx = arg.indexOf('=');
    if (eqIdx === -1) {
      flags.set(arg.slice(2), true);
    } else {
      flags.set(arg.slice(2, eqIdx), arg.slice(eqIdx + 1));
    }
  }
}

if (flags.has('help') || flags.has('h')) {
  console.log(`
Ruta Pensum — Demo Script

Opciones:
  --url=<URL>           URL de la app (default: http://127.0.0.1:5174)
  --width=<px>          Ancho del viewport (default: 1280)
  --height=<px>         Alto del viewport (default: 720)
  --countdown=<seg>     Cuenta regresiva antes de iniciar en modo visible (default: 3)
  --speed=<factor>      Velocidad del recorrido manteniendo 60 fps nativos (ej: 0.7 o 0.65; default: 1)
  --no-captions         Oculta los subtítulos flotantes inferiores
  --fullscreen          Abre la ventana en pantalla completa real (sin barra del navegador)
  --headless            Ejecuta sin ventana visible
  --record-webm         Graba video usando Playwright recordVideo
  --out=<dir>           Directorio de salida cuando se usa --record-webm
  --browser-path=<bin>  Ruta manual a Chromium/Chrome/Brave
  --pdf=<archivo>       Usa un PDF propio en vez del Kardex demo anonimizado
  --export-pdf=<ruta>   Solo genera el Kardex demo anonimizado en esa ruta y sale
`);
  process.exit(0);
}

const APP_URL = String(flags.get('url') || 'http://127.0.0.1:5174');
const WIDTH = Number(flags.get('width') || 1280);
const HEIGHT = Number(flags.get('height') || 720);
const HEADLESS = Boolean(flags.get('headless'));
const FULLSCREEN = Boolean(flags.get('fullscreen'));
const RECORD_WEBM = Boolean(flags.get('record-webm'));
const SHOW_CAPTIONS = !flags.has('no-captions');
const COUNTDOWN = flags.has('countdown') ? Number(flags.get('countdown')) : HEADLESS ? 0 : 3;
const SPEED = Math.max(0.25, Math.min(2, Number(flags.get('speed') || 1)));
const scaleMs = (ms) => Math.round(ms / SPEED);
const wait = (page, ms) => page.waitForTimeout(scaleMs(ms));
const CUSTOM_BROWSER_PATH = flags.get('browser-path') ? String(flags.get('browser-path')) : null;
const CUSTOM_PDF_PATH = flags.get('pdf') ? path.resolve(String(flags.get('pdf'))) : null;
const EXPORT_PDF_PATH = flags.get('export-pdf') ? path.resolve(String(flags.get('export-pdf'))) : null;
const OUT_DIR = flags.get('out') ? path.resolve(String(flags.get('out'))) : path.resolve('./recordings/demo-local');

// ---------------------------------------------------------------------------
// Anonymized UCV Kardex PDF Builder (zero PII, 100% deterministic)
// ---------------------------------------------------------------------------
function buildMinimalPdf(lines) {
  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const streamLines = ['BT', '/F1 8.5 Tf'];
  let y = 760;
  for (const line of lines) {
    streamLines.push(`1 0 0 1 36 ${y} Tm (${esc(line)}) Tj`);
    y -= 13;
  }
  streamLines.push('ET');
  const stream = streamLines.join('\n') + '\n';

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}endstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

const DEMO_KARDEX_LINES = [
  'UNIVERSIDAD CENTRAL DE VENEZUELA                       PAGINA: 1',
  'FACULTAD DE INGENIERIA                            FECHA: 15/12/2026',
  'CONTROL DE ESTUDIOS - PREGRADO (www.ing.ucv.ve)',
  '*** COPIA DEL EXPEDIENTE ***',
  'ESTUDIANTE: ESTUDIANTE DEMO UCV                  CARNET: 00000000',
  'CARRERA : ELECTRICA (POTENCIA)          CONDICION ACADEMICA: REGULAR',
  '--------------------------------------------------------------------------------',
  'PERIODO 2021-1 #1-2021',
  '080000012 INTRODUCCION A LA INGENIERIA 1 2 16 FINAL',
  '080000183 LENGUA Y COMUNICACION 1 2 17 FINAL',
  '080000251 CALCULO I 1 5 15 FINAL',
  '080000331 FISICA GENERAL I 1 5 14 FINAL',
  '080000441 QUIMICA GENERAL I 1 4 16 FINAL',
  '080000551 GEOMETRIA DESCRIPTIVA I 1 5 15 FINAL',
  'PERIODO 2021-3 #2-2021',
  '080000252 CALCULO II 1 5 16 FINAL',
  '080000332 FISICA GENERAL II 1 5 15 FINAL',
  '080000250 ALGEBRA LINEAL 1 4 17 FINAL',
  '080000790 PROGRAMACION 1 4 18 FINAL',
  '080000101 INGLES I 1 3 19 FINAL',
  'PERIODO 2022-1 #1-2022',
  '080000253 CALCULO III 1 5 15 FINAL',
  '080000333 TOPICOS DE FISICA GENERAL 1 4 16 FINAL',
  '080000334 LABORATORIO DE FISICA 1 2 18 FINAL',
  '080000254 CALCULO VECTORIAL 1 2 16 FINAL',
  '080000148 HISTORIA DE LA CIENCIA 1 3 18 FINAL',
  'PERIODO 2022-3 #2-2022',
  '080202107 REDES ELECTRICAS I 1 5 17 FINAL',
  '080202515 VARIABLE COMPLEJA Y CALC. OPER. 1 4 15 FINAL',
  '080202514 CALCULO NUMERICO 1 4 16 FINAL',
  '080000185 REDACCION DE INFORMES 1 3 17 FINAL',
  'PERIODO 2023-1 #1-2023',
  '080202108 REDES ELECTRICAS II 1 4 16 FINAL',
  '080202112 LABORATORIO DE ING. ELECTRICA I 1 2 18 FINAL',
  '080202216 ELECTRONICA I 1 5 15 FINAL',
  '080202507 ANALISIS DE SISTEMAS LINEALES 1 4 16 FINAL',
  '080202233 LOGICA DIGITAL 1 3 19 FINAL',
  '080202124 TEORIA ELECTROMAGNETICA 1 4 15 FINAL',
  'PERIODO 2023-3 #2-2023',
  '080202109 REDES ELECTRICAS III 1 4 16 FINAL',
  '080202113 LABORATORIO DE ING. ELECTRICA II 1 1 19 FINAL',
  '080202217 ELECTRONICA II 1 5 15 FINAL',
  '080202222 SISTEMAS DE CONTROL I 1 4 17 FINAL',
  '080202315 MAQUINAS ELECTRICAS I 1 6 16 FINAL',
  '080202345 SISTEMAS DE POTENCIA I 1 3 18 FINAL',
  '080202399 ENERGIAS RENOVABLES 1 4 19 FINAL',
  '--------------------------------------------------------------------------------',
  'A S I G N A T U R A S E N C U R S O',
  '080202316 MAQUINAS ELECTRICAS II 1 5',
  '080202346 SISTEMAS DE POTENCIA II 1 4',
  '--------------------------------------------------------------------------------',
];

if (EXPORT_PDF_PATH) {
  fs.mkdirSync(path.dirname(EXPORT_PDF_PATH), { recursive: true });
  fs.writeFileSync(EXPORT_PDF_PATH, buildMinimalPdf(DEMO_KARDEX_LINES));
  console.log(`Kardex demo anonimizado guardado en: ${EXPORT_PDF_PATH}`);
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Resolve Playwright & System Chromium (no forced 300MB download on Arch/Omarchy)
// ---------------------------------------------------------------------------
function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_PATH,
    'playwright',
    'playwright-core',
  ].filter(Boolean);

  try {
    const globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
    candidates.push(path.join(globalRoot, 'playwright'));
    candidates.push(path.join(globalRoot, 'playwright-core'));
  } catch {
    // ignore
  }

  for (const mod of candidates) {
    try {
      return require(mod);
    } catch {
      // try next
    }
  }

  console.error(`
No se encontró "playwright" ni "playwright-core".
En tu PC puedes instalar solo el controlador ligero (usa tu Chromium/Chrome del sistema):
  npm i -g playwright-core
O ejecutar con npx:
  npm i --no-save playwright-core
`);
  process.exit(1);
}

function findSystemChromium() {
  if (CUSTOM_BROWSER_PATH) return CUSTOM_BROWSER_PATH;
  const candidates = [
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/google-chrome',
    '/usr/bin/brave',
    '/usr/bin/brave-browser',
  ];
  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return undefined; // fall back to Playwright's bundled browser
}

// ---------------------------------------------------------------------------
// In-browser 60fps rAF Motion & Overlay Controller
// ---------------------------------------------------------------------------
async function injectSmoothController(page, { showCaptions, disableHeavyBlur }) {
  await page.evaluate(
    ({ showCaptions: captionsEnabled, disableHeavyBlur: lightBlur }) => {
      if (document.getElementById('demo-cursor')) return;

      const style = document.createElement('style');
      style.id = 'demo-overlay-style';
      style.textContent = `
        * { cursor: none !important; }
        ${
          lightBlur
            ? `.subject-card.glass, .header.glass, .modal-card.glass { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }`
            : ''
        }
        #demo-cursor {
          position: fixed;
          top: 0;
          left: 0;
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: rgba(56, 189, 248, 0.32);
          border: 2.5px solid #38bdf8;
          box-shadow: 0 0 14px rgba(56, 189, 248, 0.65);
          pointer-events: none;
          z-index: 99999;
          will-change: transform;
          transform: translate3d(640px, 360px, 0) translate(-50%, -50%);
          transition: width 0.12s ease, height 0.12s ease, background 0.12s ease, border-color 0.12s ease;
        }
        #demo-cursor.clicking {
          width: 16px;
          height: 16px;
          background: rgba(16, 185, 129, 0.7);
          border-color: #10b981;
        }
        .demo-ripple {
          position: fixed;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          border: 2.5px solid #38bdf8;
          pointer-events: none;
          z-index: 99998;
          transform: translate(-50%, -50%) scale(1);
          opacity: 0.9;
          animation: demo-ripple-anim 0.5s ease-out forwards;
        }
        @keyframes demo-ripple-anim {
          to {
            transform: translate(-50%, -50%) scale(3.5);
            opacity: 0;
          }
        }
        #demo-caption {
          position: fixed;
          bottom: 22px;
          left: 50%;
          transform: translateX(-50%) translateY(14px);
          padding: 10px 22px;
          border-radius: 9999px;
          background: rgba(15, 23, 42, 0.9);
          border: 1px solid rgba(56, 189, 248, 0.45);
          color: #f8fafc;
          font-family: 'Inter', system-ui, -apple-system, sans-serif;
          font-size: 14.5px;
          font-weight: 600;
          letter-spacing: 0.01em;
          box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
          pointer-events: none;
          z-index: 99990;
          opacity: 0;
          transition: opacity 0.25s ease, transform 0.25s ease;
          white-space: nowrap;
        }
        #demo-caption.visible {
          opacity: 1;
          transform: translateX(-50%) translateY(0);
        }
        #demo-countdown {
          position: fixed;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(2, 6, 23, 0.65);
          color: #38bdf8;
          font-family: 'Inter', system-ui, sans-serif;
          font-size: 96px;
          font-weight: 800;
          z-index: 100000;
          pointer-events: none;
        }
      `;
      document.head.appendChild(style);

      const cursor = document.createElement('div');
      cursor.id = 'demo-cursor';
      document.body.appendChild(cursor);

      const caption = document.createElement('div');
      caption.id = 'demo-caption';
      if (!captionsEnabled) caption.style.display = 'none';
      document.body.appendChild(caption);

      let curX = window.innerWidth / 2;
      let curY = window.innerHeight / 2;

      const easeInOutCubic = (t) =>
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      const placeCursor = (x, y) => {
        curX = x;
        curY = y;
        cursor.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      };
      placeCursor(curX, curY);

      // True 60Hz browser-side cursor glide
      window.__demoGlideTo = (targetX, targetY, durationMs = 420) =>
        new Promise((resolve) => {
          const startX = curX;
          const startY = curY;
          const t0 = performance.now();
          const tick = (now) => {
            const p = Math.min(1, (now - t0) / Math.max(1, durationMs));
            const e = easeInOutCubic(p);
            placeCursor(startX + (targetX - startX) * e, startY + (targetY - startY) * e);
            if (p < 1) {
              requestAnimationFrame(tick);
            } else {
              resolve();
            }
          };
          requestAnimationFrame(tick);
        });

      // True 60Hz browser-side smooth scroll
      window.__demoScrollBy = (deltaY, durationMs = 700) =>
        new Promise((resolve) => {
          const el = document.querySelector('.board-container');
          if (!el) return resolve();
          const prevBehavior = el.style.scrollBehavior;
          el.style.scrollBehavior = 'auto';
          const startTop = el.scrollTop;
          const targetTop = Math.max(0, startTop + deltaY);
          const t0 = performance.now();
          const tick = (now) => {
            const p = Math.min(1, (now - t0) / Math.max(1, durationMs));
            el.scrollTop = startTop + (targetTop - startTop) * easeInOutCubic(p);
            if (p < 1) {
              requestAnimationFrame(tick);
            } else {
              el.style.scrollBehavior = prevBehavior;
              resolve();
            }
          };
          requestAnimationFrame(tick);
        });

      window.__demoScrollToTop = (durationMs = 600) => {
        const el = document.querySelector('.board-container');
        if (!el) return Promise.resolve();
        return window.__demoScrollBy(-el.scrollTop, durationMs);
      };

      window.__demoScrollToElement = (selector, durationMs = 750) => {
        const el = document.querySelector('.board-container');
        const target = document.querySelector(selector);
        if (!el || !target) return Promise.resolve();
        const elRect = el.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        // Align the top of the target group near the top of the board viewport (with 16px margin),
        // clamped to maxScroll so all child semesters (8, 9, 10) stay completely on screen.
        const desiredTop = Math.min(
          maxScroll,
          Math.max(0, el.scrollTop + (targetRect.top - elRect.top) - 16)
        );
        return window.__demoScrollBy(desiredTop - el.scrollTop, durationMs);
      };

      window.__demoPulse = (x, y) => {
        cursor.classList.add('clicking');
        const r = document.createElement('div');
        r.className = 'demo-ripple';
        r.style.left = `${x}px`;
        r.style.top = `${y}px`;
        document.body.appendChild(r);
        setTimeout(() => cursor.classList.remove('clicking'), 150);
        setTimeout(() => r.remove(), 520);
      };

      window.__demoCaption = (text) => {
        if (!captionsEnabled) return;
        if (!text) {
          caption.classList.remove('visible');
          return;
        }
        caption.textContent = text;
        caption.classList.add('visible');
      };

      window.__demoCountdown = async (seconds) => {
        if (seconds <= 0) return;
        const overlay = document.createElement('div');
        overlay.id = 'demo-countdown';
        document.body.appendChild(overlay);
        for (let s = seconds; s >= 1; s--) {
          overlay.textContent = String(s);
          await new Promise((r) => setTimeout(r, 900));
        }
        overlay.remove();
      };
    },
    { showCaptions, disableHeavyBlur }
  );
}

async function moveToLocator(page, locator, { offsetX = 0, offsetY = 0, duration = 420 } = {}) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error('Element boundingBox not found');
  const x = box.x + box.width / 2 + offsetX;
  const y = box.y + box.height / 2 + offsetY;
  await page.evaluate(([tx, ty, d]) => window.__demoGlideTo(tx, ty, d), [x, y, scaleMs(duration)]);
  await page.mouse.move(x, y);
  return { x, y };
}

async function demoClick(page, locator, opts = {}) {
  const { x, y } = await moveToLocator(page, locator, opts);
  await page.evaluate(([px, py]) => window.__demoPulse(px, py), [x, y]);
  await page.mouse.click(x, y);
  await wait(page, opts.afterWait ?? 380);
}

async function setCaption(page, text) {
  await page.evaluate((t) => window.__demoCaption?.(t), text);
}

async function smoothScrollBy(page, deltaY, duration = 700) {
  await page.evaluate(([dy, d]) => window.__demoScrollBy(dy, d), [deltaY, scaleMs(duration)]);
  await wait(page, 140);
}

async function smoothScrollToTop(page, duration = 650) {
  await page.evaluate((d) => window.__demoScrollToTop(d), scaleMs(duration));
  await wait(page, 140);
}

async function smoothScrollToElement(page, selector, duration = 750) {
  await page.evaluate(([sel, d]) => window.__demoScrollToElement(sel, d), [selector, scaleMs(duration)]);
  await wait(page, 160);
}

// ---------------------------------------------------------------------------
// Main Demo Sequence (~50 seconds at 1x native speed, 60fps ready)
// ---------------------------------------------------------------------------
async function run() {
  const { chromium } = loadPlaywright();
  const executablePath = findSystemChromium();

  const demoPdfPath = CUSTOM_PDF_PATH || path.join(os.tmpdir(), 'career-tracker-kardex-demo.pdf');
  if (!CUSTOM_PDF_PATH) {
    fs.writeFileSync(demoPdfPath, buildMinimalPdf(DEMO_KARDEX_LINES));
  }

  if (RECORD_WEBM) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  const launchArgs = [
    `--window-size=${WIDTH},${HEIGHT}`,
    '--enable-gpu-rasterization',
    '--enable-zero-copy',
  ];
  if (!HEADLESS) {
    if (FULLSCREEN) {
      launchArgs.push('--start-fullscreen');
    } else {
      launchArgs.push(`--app=${APP_URL}`);
    }
    if (process.env.WAYLAND_DISPLAY) {
      launchArgs.push('--ozone-platform=wayland');
    }
  }

  console.log(`Iniciando demo en ${APP_URL} (${WIDTH}x${HEIGHT}, speed=${SPEED}x, ${HEADLESS ? 'headless' : 'ventana GPU'})...`);
  if (executablePath) {
    console.log(`Navegador detectado: ${executablePath}`);
  }

  const browser = await chromium.launch({
    headless: HEADLESS,
    executablePath,
    args: launchArgs,
  });

  const context = await browser.newContext({
    viewport: FULLSCREEN && !HEADLESS ? null : { width: WIDTH, height: HEIGHT },
    ...(RECORD_WEBM ? { recordVideo: { dir: OUT_DIR, size: { width: WIDTH, height: HEIGHT } } } : {}),
  });

  const page = await context.newPage();

  if (FULLSCREEN && !HEADLESS) {
    const cdp = await context.newCDPSession(page);
    const { windowId } = await cdp.send('Browser.getWindowForTarget');
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'fullscreen' } });
  }

  try {
    await page.goto(APP_URL, { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('app_theme', 'dark');
    });
    await page.reload({ waitUntil: 'networkidle' });

    await injectSmoothController(page, {
      showCaptions: SHOW_CAPTIONS,
      disableHeavyBlur: HEADLESS, // Keep full glass blur when running on real GPU!
    });

    if (COUNTDOWN > 0) {
      await page.evaluate((s) => window.__demoCountdown(s), COUNTDOWN);
    }

    const demoStart = Date.now();
    const markScene = (label) => {
      const sec = ((Date.now() - demoStart) / 1000).toFixed(2);
      console.log(`[+${sec}s] ${label}`);
    };

    // 1) Hero Overview
    markScene('1. Hero Overview');
    await setCaption(page, 'Ruta Pensum — Ingeniería Eléctrica UCV');
    await wait(page, 1800);

    // 2) Cascade unlocks + prerequisite lock protection
    markScene('2. Aprobación y desbloqueo en cascada');
    await setCaption(page, 'Aprobación interactiva: desbloqueo en cascada y suma de U.C.');
    await demoClick(page, page.getByTestId('subject-card-0251'), { afterWait: 500 });
    await demoClick(page, page.getByTestId('subject-card-0331'), { afterWait: 500 });
    await demoClick(page, page.getByTestId('subject-card-0252'), { afterWait: 650 });

    markScene('2b. Protección de requisitos');
    await setCaption(page, 'Protección inteligente: impide desmarcar requisitos de materias aprobadas');
    await demoClick(page, page.getByTestId('subject-card-0251'), { afterWait: 450 });
    const lockIcon = page.getByTestId('subject-card-0251').getByTestId('locked-approved-alert');
    await moveToLocator(page, lockIcon, { duration: 320 });
    await wait(page, 1400);

    // 3) Prerequisite links hover
    markScene('3. Enlaces de prelación');
    await setCaption(page, 'Enlaces de prelación: requisitos aprobados, pendientes y materias desbloqueadas');
    await moveToLocator(page, page.getByTestId('subject-card-0252'), { duration: 420 });
    await wait(page, 1500);
    await moveToLocator(page, page.getByTestId('subject-card-0253'), { duration: 420 });
    await wait(page, 1600);

    // 4) Custom Elective Modal
    markScene('4. Electiva personalizada');
    await setCaption(page, 'Electivas personalizadas: registra cualquier materia fuera del catálogo');
    const elh1Select = page.getByTestId('subject-card-ELH1').locator('select');
    await moveToLocator(page, elh1Select, { duration: 420 });
    await wait(page, 250);
    await elh1Select.selectOption('__custom__');
    await page.waitForSelector('[data-testid="custom-elective-modal"]');
    await wait(page, 400);

    const nameInput = page.getByTestId('custom-elective-name-input');
    await demoClick(page, nameInput, { duration: 320, afterWait: 150 });
    await nameInput.type('Historia de la Ciencia', { delay: scaleMs(32) });

    const codeInput = page.getByTestId('custom-elective-code-input');
    await demoClick(page, codeInput, { duration: 280, afterWait: 120 });
    await codeInput.type('0148', { delay: scaleMs(40) });

    const ucInput = page.getByTestId('custom-elective-uc-input');
    await demoClick(page, ucInput, { duration: 260, afterWait: 120 });
    await ucInput.fill('3');
    await wait(page, 250);

    await demoClick(page, page.getByTestId('custom-elective-submit'), { duration: 320, afterWait: 450 });
    await demoClick(page, page.getByTestId('subject-card-ELH1'), { offsetY: -36, duration: 380, afterWait: 900 });

    // 5) Deterministic Kardex PDF Import
    markScene('5. Subir Kardex PDF');
    await setCaption(page, 'Subir Kardex PDF: análisis 100% local y determinístico en el navegador');
    await demoClick(page, page.getByTestId('transcript-upload-btn'), { duration: 420, afterWait: 550 });
    await moveToLocator(page, page.getByTestId('transcript-dropzone'), { duration: 380 });
    await wait(page, 450);

    await page.getByTestId('transcript-file-input').setInputFiles(demoPdfPath);
    await page.waitForSelector('[data-testid="transcript-banner"]', { timeout: 30000 });
    await wait(page, 1600);

    // 6) Explore populated board & prerequisite graph
    markScene('6. Kardex cargado y tablero poblado');
    const statsText = (await page.locator('.stats-card .stat-value').textContent())?.trim();
    await setCaption(page, `Kardex cargado: 33 materias aprobadas, electivas personalizadas y ${statsText || '126 U.C.'}`);
    await smoothScrollBy(page, 460, 750);
    await moveToLocator(page, page.getByTestId('subject-card-2107'), { duration: 420 });
    await wait(page, 1700);

    await smoothScrollBy(page, 540, 750);
    await moveToLocator(page, page.getByTestId('subject-card-2315'), { duration: 420 });
    await wait(page, 1700);

    // 7) Specialty switch (show semesters 8, 9, 10 completely, then cycle all specialties without scrolling)
    markScene('7. Especialidades UCV (semestres 8, 9, 10)');
    await setCaption(page, 'Especialidades UCV: Potencia, Electrónica y Control, Comunicaciones e Industrial');
    await smoothScrollToElement(page, '.specialty-group', 800);
    const specSelect = page.locator('#specialty-select');
    const specPos = await moveToLocator(page, specSelect, { duration: 420 });
    await wait(page, 900);

    for (const sp of ['Electrónica y Control', 'Comunicaciones', 'Industrial']) {
      await page.evaluate(([px, py]) => window.__demoPulse(px, py), [specPos.x, specPos.y]);
      await specSelect.selectOption(sp);
      await wait(page, 1500);
    }

    await page.evaluate(([px, py]) => window.__demoPulse(px, py), [specPos.x, specPos.y]);
    await specSelect.selectOption('Potencia');
    await wait(page, 750);
    await smoothScrollToTop(page, 700);

    // 8) Light Theme
    markScene('8. Tema claro');
    await setCaption(page, 'Tema claro de alto contraste con diseño limpio');
    await demoClick(page, page.getByTestId('theme-light-btn'), { duration: 380, afterWait: 700 });
    await moveToLocator(page, page.getByTestId('subject-card-0252'), { duration: 420 });
    await wait(page, 1400);
    await smoothScrollBy(page, 460, 700);
    await moveToLocator(page, page.getByTestId('subject-card-2107'), { duration: 420 });
    await wait(page, 1400);
    await smoothScrollToTop(page, 650);

    // 9) Horizontal Layout + Closing
    markScene('9. Vista horizontal');
    await setCaption(page, 'Layout alternativo horizontal con navegación por semestres');
    await demoClick(page, page.getByTestId('layout-horizontal-btn'), { duration: 380, afterWait: 750 });
    await demoClick(page, page.getByTestId('slider-right'), { duration: 380, afterWait: 650 });
    await demoClick(page, page.getByTestId('slider-right'), { duration: 300, afterWait: 950 });

    markScene('10. Cierre');
    await setCaption(page, 'Listo para planificar tu carrera — Ruta Pensum UCV');
    await demoClick(page, page.getByTestId('layout-vertical-btn'), { duration: 380, afterWait: 550 });
    await demoClick(page, page.getByTestId('theme-dark-btn'), { duration: 340, afterWait: 700 });
    await page.evaluate(([tx, ty, d]) => window.__demoGlideTo(tx, ty, d), [WIDTH - 80, HEIGHT - 80, scaleMs(450)]);
    await wait(page, 1800);

    markScene('Fin');
    console.log('Demo completado con éxito.');
  } finally {
    const video = page.video();
    await context.close();
    await browser.close();

    if (video) {
      const rawPath = await video.path();
      const targetWebm = path.join(OUT_DIR, 'demo-completa.webm');
      fs.renameSync(rawPath, targetWebm);
      console.log(`Video guardado en: ${targetWebm}`);
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
