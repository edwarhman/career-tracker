import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * Deterministically reconstructs plain-text lines from a PDF by grouping
 * text items on each page by Y coordinate (top-to-bottom) and X coordinate (left-to-right).
 */
export async function extractTextFromPdfBuffer(arrayBuffer, onProgress) {
  onProgress?.({
    stage: 'loading',
    message: 'Abriendo documento PDF...',
    percent: 15,
  });

  const data = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
  const loadingTask = pdfjsLib.getDocument({
    data,
    useWorkerFetch: false,
    isEvalSupported: false,
    verbosity: pdfjsLib.VerbosityLevel.ERRORS,
  });

  const pdf = await loadingTask.promise;
  const pageTexts = [];

  onProgress?.({
    stage: 'loaded',
    message: `Documento cargado (${pdf.numPages} ${pdf.numPages === 1 ? 'página' : 'páginas'})...`,
    percent: 25,
    totalPages: pdf.numPages,
  });

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const percent = 25 + Math.round((pageNumber / pdf.numPages) * 55);
    onProgress?.({
      stage: 'extracting',
      message: `Extrayendo texto de la página ${pageNumber} de ${pdf.numPages}...`,
      percent,
      page: pageNumber,
      totalPages: pdf.numPages,
    });

    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();

    const rows = new Map();
    for (const item of content.items) {
      if (!item.str || !item.str.trim()) continue;
      const x = item.transform[4];
      const y = Math.round(item.transform[5] / 2) * 2;
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push({ x, str: item.str.trim() });
    }

    const sortedYs = Array.from(rows.keys()).sort((a, b) => b - a);
    const lines = sortedYs.map((y) =>
      rows
        .get(y)
        .sort((a, b) => a.x - b.x)
        .map((entry) => entry.str)
        .join(' ')
    );

    pageTexts.push(lines.join('\n'));
  }

  return pageTexts.join('\n');
}

export async function extractTextFromPdfFile(file, onProgress) {
  onProgress?.({
    stage: 'reading',
    message: `Leyendo archivo "${file.name}"...`,
    percent: 10,
  });
  const arrayBuffer = await file.arrayBuffer();
  return extractTextFromPdfBuffer(arrayBuffer, onProgress);
}
