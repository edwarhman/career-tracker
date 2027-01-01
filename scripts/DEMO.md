# Grabación de Video Demo a 60 fps (Omarchy / Hyprland)

El script [record-demo.mjs](./record-demo.mjs) automatiza todo el recorrido de la aplicación usando animaciones nativas por `requestAnimationFrame` (60 Hz) y detecta automáticamente el navegador Chromium/Chrome/Brave instalado en tu PC.

## 1. Preparación única (en tu laptop)

Instala solo el controlador ligero de Playwright (no descarga otro navegador porque reutiliza el Chromium/Chrome del sistema):

```bash
npm i -g playwright-core
```

*(Si usas `wf-recorder` en Hyprland con aceleración Intel VA-API y aún no lo tienes: `sudo pacman -S wf-recorder slurp`.)*

## 2. Grabar a 60 fps reales con GPU (Intel VA-API)

### Opción A — Grabar una región/ventana con `wf-recorder` (60 fps por hardware)

1. Lanza la demo apuntando directo a tu servidor Tailscale (o a `http://127.0.0.1:5174` si corres `npm run dev` local):

```bash
node scripts/record-demo.mjs --url=https://vps.tailff5b32.ts.net:8448 --countdown=5
```

2. Durante los 5 segundos de cuenta regresiva, inicia la grabación de la ventana (o usa el atajo de grabación de Omarchy / OBS):

```bash
wf-recorder -g "$(slurp)" -r 60 -c h264_vaapi -d /dev/dri/renderD128 -f demo-career-tracker-60fps.mp4
```

Cuando termine la demo (~50 s), detén `wf-recorder` con `Ctrl+C`.

### Opción B — Si prefieres grabarlo manualmente con el Kardex demo anonimizado

Puedes exportar el PDF anonimizado sin datos personales:

```bash
node scripts/record-demo.mjs --export-pdf=./kardex-demo-ucv.pdf
```

## 3. Opciones útiles del script

- `--width=1440 --height=810` — cambiar resolución (por defecto `1280x720`, ideal para pantallas 1600×900).
- `--no-captions` — ocultar los subtítulos flotantes inferiores.
- `--countdown=5` — segundos de espera antes de empezar (por defecto `3` en modo visible).
- `--browser-path=/usr/bin/chromium` — forzar un navegador específico.
- `--headless --record-webm --out=./recordings/demo` — correr en segundo plano sin ventana.
