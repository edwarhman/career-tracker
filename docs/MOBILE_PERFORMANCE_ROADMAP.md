# Mejoras de Rendimiento Móvil — Hoja de Ruta

Registro de optimizaciones identificadas para dispositivos móviles, con su estado actual, causa raíz y solución propuesta para implementación futura.

---

## Implementadas

### 1. Desactivar `backdrop-filter` y aligerar `box-shadow` en tarjetas móviles
- **Estado:** ✅ Implementada
- **Archivo:** `src/index.css` (`@media (max-width: 768px)`)
- **Problema:** `.glass` aplicaba `backdrop-filter: blur(12px)` y sombras extensas sobre las ~55 `.subject-card` y `.elective-select` simultáneamente, forzando decenas de pasadas de desenfoque *offscreen* en la GPU móvil en cada frame de scroll.
- **Solución aplicada:** Se desactivó `backdrop-filter` y se simplificó `box-shadow` en `.subject-card.glass` y `.elective-select.glass` en pantallas `<= 768px` (tema oscuro y tema claro).

---

## Pendientes (Futuras Mejoras)

### 2. Evitar recálculo de `PrerequisiteLinks` durante el scroll vertical
- **Impacto:** Alto (scroll en layout vertical y dispositivos de gama media/baja)
- **Archivo:** `src/components/PrerequisiteLinks.jsx`, `src/index.css`
- **Problema:**
  - `scrollContainer.addEventListener('scroll', scheduleMeasure, true)` captura el scroll del contenedor principal `.board-container` en modo vertical.
  - En cada frame de scroll ejecuta `querySelectorAll('[data-subject-code]')` + `getBoundingClientRect()` sobre las ~55 tarjetas (forzando *reflow* síncrono) y vuelve a renderizar ~70 curvas SVG, aunque en layout vertical las tarjetas no cambian de posición relativa respecto a `.semesters-grid`.
  - Además, los filtros `filter: drop-shadow(...)` sobre trazos SVG de gran altura pueden forzar rasterización por software en navegadores móviles.
- **Propuesta:**
  - Adjuntar el listener de scroll **únicamente cuando `layout === 'horizontal'`**, ignorando eventos cuyo `event.target === scrollContainer` (solo interesan los contenedores internos `.semester-subjects`) y usando `{ capture: true, passive: true }`.
  - En `@media (max-width: 768px)`, remover `filter: drop-shadow(...)` en `.prereq-link.*`.

### 3. Desactivar animaciones infinitas y filtros continuos en móvil + CSS containment
- **Impacto:** Medio-Alto (batería, temperatura y fluidez de scroll)
- **Archivo:** `src/index.css`
- **Problema:**
  - `.available` corre `animation: pulse 4s infinite` de forma permanente en todas las materias disponibles (10–25 tarjetas animándose a la vez).
  - `.unavailable` aplica `filter: grayscale(0.5)` en 20–40 tarjetas bloqueadas, creando capas adicionales de compositor.
  - `.subject-card` usa `transition: all 0.3s ...` en lugar de propiedades acotadas.
- **Propuesta:**
  - En `@media (max-width: 768px)` (y bajo `@media (prefers-reduced-motion: reduce)`): desactivar `animation: none` en `.available` y reemplazar `filter: grayscale(0.5)` por colores/opacidad directos en `.unavailable`.
  - Sustituir `transition: all` en `.subject-card` por `transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease`.
  - Evaluar `contain: layout style` en `.semester-col` para aislar repintados por semestre.

### 4. Carga diferida (*lazy loading*) de `pdfjs-dist` al subir un Kardex
- **Impacto:** Medio-Alto (tiempo de arranque inicial y consumo de RAM/CPU al abrir la app)
- **Archivo:** `src/App.jsx`
- **Problema:**
  - `extractTextFromPdfFile` (que importa `pdfjs-dist`) se importa de forma estática al inicio de `src/App.jsx`, llevando el bundle inicial a ~696 KB (~211 KB gzip) incluso cuando el usuario no sube ningún PDF.
- **Propuesta:**
  - Reemplazar el `import` estático por un `import('./utils/pdfExtractor')` dinámico dentro de `importTranscript(file)`.
  - Esto divide `pdfjs-dist` en un chunk independiente que solo se descarga cuando el usuario realmente sube un Kardex.
  - *(Nota: ajustar el `vi.mock('./utils/pdfExtractor', ...)` en `src/App.test.jsx` si fuera necesario; Vitest soporta mockear imports dinámicos nativamente.)*

### 5. Evitar re-renders innecesarios al tocar tarjetas en pantallas táctiles
- **Impacto:** Medio (latencia de respuesta al tocar una materia)
- **Archivo:** `src/App.jsx`, `src/components/SubjectCard.jsx`
- **Problema:**
  - En dispositivos táctiles, cada *tap* dispara un `onMouseEnter` sintético que actualiza `hoveredSubject`, provocando un re-render completo de `App`, las ~55 `SubjectCard` y el overlay `PrerequisiteLinks`.
  - `SubjectCard` no está memorizada y recibe callbacks nuevos en cada render.
- **Propuesta:**
  - Detectar dispositivos sin hover real con `window.matchMedia('(hover: hover) and (pointer: fine)')` y omitir los handlers `onMouseEnter` / `onMouseLeave` en pantallas táctiles.
  - Envolver `SubjectCard` con `React.memo` y estabilizar callbacks con `useCallback` donde corresponda.
