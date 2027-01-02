import fs from 'fs';
import path from 'path';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import App from './App';
import { expect, test, describe, beforeEach, vi } from 'vitest';
import { extractTextFromPdfFile } from './utils/pdfExtractor';

vi.mock('./utils/pdfExtractor', () => ({
  extractTextFromPdfFile: vi.fn(),
}));

describe('App Dashboard Component', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  test('renders header and initial state correctly', () => {
    render(<App />);
    expect(screen.getByText(/Ruta Pensum/i)).toBeInTheDocument();
    expect(screen.getByTestId('brand-logo')).toHaveAttribute('src', '/logo-icon.png');
    expect(screen.getByTestId('brand-wordmark')).toHaveAttribute('src', '/logo-wordmark.png');
    
    // El texto '0 U.C.' del header
    const statsContainer = document.querySelector('.stats-card');
    expect(statsContainer).toHaveTextContent('0 U.C.');
    
    // Basic common semesters must be visible
    expect(screen.getByText('Semestre 1')).toBeInTheDocument();
    expect(screen.getByText('Semestre 10')).toBeInTheDocument();
  });

  test('approving a subject increases total credits', () => {
    render(<App />);
    
    // Click on 'Física General I' which grants 5 U.C.
    const fisica1 = screen.getByText('Física General I').closest('.subject-card');
    fireEvent.click(fisica1);
    
    // Credits should now be 5 U.C.
    const statsContainer = document.querySelector('.stats-card');
    expect(statsContainer).toHaveTextContent('5 U.C.');
    
    // Its badge should read "Aprobada"
    expect(fisica1).toHaveTextContent(/Aprobada/i);
  });

  test('cascading logic: prerequisites unlock subjects', () => {
    render(<App />);
    
    // Cálculo II (0252) requires Cálculo I (0251)
    const calculo2 = screen.getByText('Cálculo II').closest('.subject-card');
    // Initially not available
    expect(calculo2).toHaveTextContent(/No Disponible/i);
    
    // Approve Cálculo I
    const calculo1 = screen.getByText('Cálculo I').closest('.subject-card');
    fireEvent.click(calculo1);
    
    // Now Cálculo II should be Available
    expect(calculo2).toHaveTextContent(/Disponible/i);
  });

  test('specialty dropdown changes available subjects in upper semesters', () => {
    render(<App />);
    
    // Default specialty is 'Potencia', so 'Sistemas de Potencia II' should be listed.
    expect(screen.getByText('Sistemas de Potencia II')).toBeInTheDocument();
    
    // 'Diseño de Equipo Electrónico' should NOT be present initially
    expect(screen.queryByText('Diseño de Equipo Electrónico')).not.toBeInTheDocument();
    
    // Change Specialty via Label
    const select = screen.getByLabelText(/Especialidad/i);
    fireEvent.change(select, { target: { value: 'Electrónica y Control' } });
    
    // Now 'Diseño de Equipo Electrónico' is visible
    expect(screen.getByText('Diseño de Equipo Electrónico')).toBeInTheDocument();
    // And the power systems one is gone
    expect(screen.queryByText('Sistemas de Potencia II')).not.toBeInTheDocument();
  });

  test('uses vertical layout by default, switches to horizontal, and persists preference', () => {
    render(<App />);

    const boardWrapper = screen.getByTestId('board-wrapper');
    expect(boardWrapper).toHaveClass('layout-vertical');
    expect(screen.queryByTestId('slider-left')).not.toBeInTheDocument();
    expect(screen.queryByTestId('slider-right')).not.toBeInTheDocument();

    // Switch to horizontal layout
    fireEvent.click(screen.getByTestId('layout-horizontal-btn'));
    expect(boardWrapper).toHaveClass('layout-horizontal');
    expect(screen.getByTestId('slider-left')).toBeInTheDocument();
    expect(screen.getByTestId('slider-right')).toBeInTheDocument();
    expect(localStorage.getItem('board_layout')).toBe('horizontal');

    // Switch back to vertical layout
    fireEvent.click(screen.getByTestId('layout-vertical-btn'));
    expect(boardWrapper).toHaveClass('layout-vertical');
    expect(screen.queryByTestId('slider-left')).not.toBeInTheDocument();
    expect(localStorage.getItem('board_layout')).toBe('vertical');
  });

  test('restores horizontal layout from localStorage on load', () => {
    localStorage.setItem('board_layout', 'horizontal');
    render(<App />);

    expect(screen.getByTestId('board-wrapper')).toHaveClass('layout-horizontal');
    expect(screen.getByTestId('slider-left')).toBeInTheDocument();
  });

  test('enforces horizontal layout on narrow screens regardless of saved desktop preference', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === '(max-width: 768px)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    try {
      localStorage.setItem('board_layout', 'vertical');
      render(<App />);
      expect(screen.getByTestId('board-wrapper')).toHaveClass('layout-horizontal');
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  test('uploads a transcript PDF and deterministically fills specialty, subjects, electives, and credits', async () => {
    extractTextFromPdfFile.mockResolvedValueOnce(`
      CARRERA : ELECTRICA (ELECTRONICA) CONDICION ACADEMICA: REGULAR
      PERIODO 2020-1 #1-2020
      080000251 CALCULO I 1 5 15 FINAL
      080000331 FISICA GENERAL I 1 5 12 FINAL
      080000101 INGLES I 1 3 18 FINAL
      080000183 LENGUA Y COMUNICACION 1 2 05 FINAL
      A S I G N A T U R A S E N C U R S O
      080000252 CALCULO II 1 5
    `);

    render(<App />);

    // Open modal first
    fireEvent.click(screen.getByTestId('transcript-upload-btn'));
    expect(screen.getByTestId('transcript-modal')).toBeInTheDocument();

    const input = screen.getByTestId('transcript-file-input');
    const pdfFile = new File(['pdf'], '25795480.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [pdfFile] } });

    await waitFor(() => {
      expect(screen.queryByTestId('transcript-modal')).not.toBeInTheDocument();
      expect(screen.getByTestId('transcript-banner')).toHaveTextContent(/Kardex analizado/i);
    });

    // Specialty switched to Electrónica y Control
    expect(screen.getByLabelText(/Especialidad/i).value).toBe('Electrónica y Control');

    // Total credits: Cálculo I (5) + Física General I (5) + Inglés I (3) = 13 U.C.
    expect(screen.getByTestId('stats-card')).toHaveTextContent('13 U.C.');

    // Approved cards and elective title populated
    expect(screen.getByTestId('subject-card-0251')).toHaveTextContent(/Aprobada/i);
    expect(screen.getByTestId('subject-card-0331')).toHaveTextContent(/Aprobada/i);
    expect(screen.getByTestId('subject-card-ELH1')).toHaveTextContent(/Inglés I/i);
    expect(screen.getByTestId('subject-card-ELH1')).toHaveTextContent(/Aprobada/i);

    // Failed and in-progress courses are not approved
    expect(screen.getByTestId('subject-card-0183')).not.toHaveTextContent(/Aprobada/i);
    expect(screen.getByTestId('subject-card-0252')).toHaveTextContent(/Disponible/i);
  });

  test('shows descriptive loading progress inside the modal while parsing PDF and closes on completion', async () => {
    let resolveExtraction;
    extractTextFromPdfFile.mockImplementationOnce((_file, onProgress) => {
      onProgress?.({
        stage: 'extracting',
        message: 'Extrayendo texto de la página 2 de 4...',
        percent: 53,
      });
      return new Promise((resolve) => {
        resolveExtraction = resolve;
      });
    });

    render(<App />);

    // Open modal and drop PDF onto dropzone
    fireEvent.click(screen.getByTestId('transcript-upload-btn'));
    const dropzone = screen.getByTestId('transcript-dropzone');
    const pdfFile = new File(['pdf'], 'kardex.pdf', { type: 'application/pdf' });
    fireEvent.drop(dropzone, { dataTransfer: { files: [pdfFile] } });

    // Modal stays open displaying progress inside it
    const modal = screen.getByTestId('transcript-modal');
    const progressPanel = await screen.findByTestId('transcript-progress');
    expect(modal).toContainElement(progressPanel);
    expect(progressPanel).toHaveTextContent('Extrayendo texto de la página 2 de 4...');
    expect(progressPanel).toHaveTextContent('53%');

    // Button keeps its original label (not "Analizando...")
    expect(screen.getByTestId('transcript-upload-btn')).toHaveTextContent('Subir Kardex');
    expect(screen.getByTestId('transcript-upload-btn')).not.toHaveTextContent(/Analizando/i);

    resolveExtraction(`
      CARRERA : ELECTRICA (POTENCIA)
      PERIODO 2020-1 #1-2020
      080000251 CALCULO I 1 5 15 FINAL
    `);

    await waitFor(() => {
      expect(screen.queryByTestId('transcript-modal')).not.toBeInTheDocument();
      expect(screen.queryByTestId('transcript-progress')).not.toBeInTheDocument();
      expect(screen.getByTestId('transcript-banner')).toHaveTextContent(/Kardex analizado/i);
    });
  });

  test('switches between system, light, and dark themes, follows OS preference live, and persists choice', () => {
    let mediaListeners = [];
    let prefersLight = false;
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === '(prefers-color-scheme: light)' ? prefersLight : !prefersLight,
      media: query,
      addEventListener: (_evt, cb) => mediaListeners.push(cb),
      removeEventListener: (_evt, cb) => {
        mediaListeners = mediaListeners.filter((l) => l !== cb);
      },
    }));

    try {
      render(<App />);

      // Default mode is "system", resolving to dark when OS prefers dark
      expect(screen.getByTestId('theme-system-btn')).toHaveAttribute('aria-pressed', 'true');
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      expect(localStorage.getItem('app_theme')).toBe('system');

      // OS changes to light mode -> app follows automatically while on "system"
      prefersLight = true;
      act(() => {
        mediaListeners.forEach((cb) => cb({ matches: true }));
      });
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');

      // Explicit dark mode ignores OS light preference
      fireEvent.click(screen.getByTestId('theme-dark-btn'));
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      expect(localStorage.getItem('app_theme')).toBe('dark');
      expect(screen.getByTestId('theme-dark-btn')).toHaveAttribute('aria-pressed', 'true');

      // Explicit light mode
      fireEvent.click(screen.getByTestId('theme-light-btn'));
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(screen.getByTestId('brand-logo')).toHaveAttribute('src', '/logo-icon-light.png');
      expect(screen.getByTestId('brand-wordmark')).toHaveAttribute('src', '/logo-wordmark-light.png');
      expect(localStorage.getItem('app_theme')).toBe('light');
      expect(screen.getByTestId('theme-light-btn')).toHaveAttribute('aria-pressed', 'true');

      // Back to system -> immediately reflects current OS preference (light)
      fireEvent.click(screen.getByTestId('theme-system-btn'));
      expect(localStorage.getItem('app_theme')).toBe('system');
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  test('restores light theme from localStorage on load', () => {
    localStorage.setItem('app_theme', 'light');
    render(<App />);

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(screen.getByTestId('theme-light-btn')).toHaveAttribute('aria-pressed', 'true');
  });

  test('toggles prerequisite links overlay and highlights connected subjects on hover', () => {
    render(<App />);

    // Links enabled by default
    expect(screen.getByTestId('prereq-links-svg')).toBeInTheDocument();
    const legend = screen.getByTestId('links-legend');
    expect(legend).toBeInTheDocument();
    expect(legend).not.toHaveClass('is-hidden');

    // Approve Cálculo I (0251) so Cálculo II (0252) has a met prerequisite
    const calculo1 = screen.getByTestId('subject-card-0251');
    const calculo2 = screen.getByTestId('subject-card-0252');
    const calculo3 = screen.getByTestId('subject-card-0253');
    const lengua = screen.getByTestId('subject-card-0183');

    fireEvent.click(calculo1);

    // Hover Cálculo II -> highlights source, met prerequisite (0251), dependent (0253), and dims unrelated (0183)
    fireEvent.mouseEnter(calculo2);
    expect(calculo2).toHaveClass('link-source');
    expect(calculo1).toHaveClass('link-prereq-met');
    expect(calculo3).toHaveClass('link-dependent');
    expect(lengua).toHaveClass('link-dimmed');

    fireEvent.mouseLeave(calculo2);
    expect(calculo2).not.toHaveClass('link-source');
    expect(lengua).not.toHaveClass('link-dimmed');

    // Toggle links OFF -> SVG unmounts, legend remains mounted (reserving space) but hidden
    fireEvent.click(screen.getByTestId('links-toggle-btn'));
    expect(screen.queryByTestId('prereq-links-svg')).not.toBeInTheDocument();
    expect(legend).toBeInTheDocument();
    expect(legend).toHaveClass('is-hidden');
    expect(legend).toHaveAttribute('aria-hidden', 'true');
    expect(localStorage.getItem('show_prereq_links')).toBe('false');
  });

  test('dims unrelated available (blue) cards the same way as approved (green) cards on link hover', () => {
    const cssText = fs.readFileSync(path.resolve(__dirname, 'index.css'), 'utf8');
    const styleEl = document.createElement('style');
    styleEl.textContent = cssText;
    document.head.appendChild(styleEl);

    try {
      render(<App />);

      // Approve 0012 (Introducción a la Ingeniería) and 0251 (Cálculo I)
      const introIng = screen.getByTestId('subject-card-0012');
      const calculo1 = screen.getByTestId('subject-card-0251');
      const calculo2 = screen.getByTestId('subject-card-0252');
      // 0441 (Química General I) has no prerequisites, so it is "available" (blue) and unrelated to Cálculo II
      const quimica1 = screen.getByTestId('subject-card-0441');

      fireEvent.click(introIng);
      fireEvent.click(calculo1);

      expect(introIng).toHaveClass('approved');
      expect(quimica1).toHaveClass('available');

      for (const theme of ['dark', 'light']) {
        document.documentElement.setAttribute('data-theme', theme);

        fireEvent.mouseEnter(calculo2);

        expect(introIng).toHaveClass('link-dimmed');
        expect(quimica1).toHaveClass('link-dimmed');

        const approvedStyle = window.getComputedStyle(introIng);
        const availableStyle = window.getComputedStyle(quimica1);

        // Both unrelated approved (green) and available (blue) cards must dim equally
        expect(availableStyle.opacity).toBe('0.34');
        expect(availableStyle.opacity).toBe(approvedStyle.opacity);
        // The pulse animation on .available must be disabled while dimmed so it cannot override opacity
        expect(availableStyle.animationName).toBe('none');

        fireEvent.mouseLeave(calculo2);
      }
    } finally {
      styleEl.remove();
    }
  });

  test('evaluates Electrónica de Potencia I (2219) prerequisites accurately per specialty', () => {
    // 1) Industrial: requires 2217 (Electrónica II) + 2315 (Máquinas Eléctricas I), 0 U.C.
    localStorage.setItem('selected_specialty', 'Industrial');
    localStorage.setItem('approved_subjects', JSON.stringify(['2217']));
    const { unmount } = render(<App />);

    const cardIndustrial = screen.getByTestId('subject-card-2219');
    expect(cardIndustrial).toHaveTextContent(/No Disponible/i);
    expect(cardIndustrial).toHaveTextContent(/Aprobar Máquinas Eléctricas I/i);
    expect(cardIndustrial).not.toHaveTextContent(/Conversión Electromecánica/i);
    unmount();

    // 2) Electrónica y Control (elective): requires 2217 + 2133, 0 U.C. (must NOT require 150 U.C.)
    localStorage.setItem('selected_specialty', 'Electrónica y Control');
    localStorage.setItem('approved_subjects', JSON.stringify(['2217', '2133']));
    localStorage.setItem('chosen_electives', JSON.stringify({}));
    const { unmount: unmountElec } = render(<App />);

    const elecSlot = screen.getByTestId('subject-card-ELE_E1');
    // Dropdown must be selectable even before reaching 150 U.C.
    const elecSelect = elecSlot.querySelector('select');
    expect(elecSelect).not.toBeDisabled();
    fireEvent.change(elecSelect, { target: { value: '2219' } });

    expect(elecSlot).toHaveTextContent(/Electrónica de Potencia I/i);
    expect(elecSlot).toHaveTextContent(/Disponible/i);
    expect(elecSlot).not.toHaveTextContent(/150 U\.C\./i);
    unmountElec();

    // 3) Potencia (elective): requires 2217 + 150 U.C.
    localStorage.setItem('selected_specialty', 'Potencia');
    localStorage.setItem('approved_subjects', JSON.stringify(['2217']));
    localStorage.setItem('chosen_electives', JSON.stringify({ ELE_P1: '2219' }));
    render(<App />);

    const potSlot = screen.getByTestId('subject-card-ELE_P1');
    expect(potSlot).toHaveTextContent(/Electrónica de Potencia I/i);
    expect(potSlot).toHaveTextContent(/No Disponible/i);
    expect(potSlot).toHaveTextContent(/Tener 150 U\.C\./i);
    expect(potSlot).not.toHaveTextContent(/Máquinas Eléctricas I/i);
  });

  test('blocks unchecking an approved prerequisite while its approved dependent remains checked', () => {
    render(<App />);

    const calculo1 = screen.getByTestId('subject-card-0251');
    const calculo2 = screen.getByTestId('subject-card-0252');
    const stats = screen.getByTestId('stats-card');

    // Approve Cálculo I (5 U.C.) then Cálculo II (5 U.C.)
    fireEvent.click(calculo1);
    fireEvent.click(calculo2);
    expect(calculo1).toHaveTextContent(/Aprobada/i);
    expect(calculo2).toHaveTextContent(/Aprobada/i);
    expect(stats).toHaveTextContent('10 U.C.');

    // Attempting to uncheck Cálculo I must be blocked while Cálculo II is approved
    fireEvent.click(calculo1);
    expect(calculo1).toHaveTextContent(/Aprobada/i);
    expect(calculo1).toHaveClass('locked-approved');
    expect(calculo1).toHaveTextContent(/Cálculo II/i);
    expect(stats).toHaveTextContent('10 U.C.');

    // Unchecking Cálculo II first releases the lock on Cálculo I
    fireEvent.click(calculo2);
    expect(calculo2).toHaveTextContent(/Disponible/i);
    expect(stats).toHaveTextContent('5 U.C.');
    expect(calculo1).not.toHaveClass('locked-approved');

    // Now Cálculo I can be unchecked
    fireEvent.click(calculo1);
    expect(calculo1).toHaveTextContent(/Disponible/i);
    expect(stats).toHaveTextContent('0 U.C.');
  });

  test('allows creating and approving custom electives manually via the dropdown modal', () => {
    render(<App />);

    // 1) Humanistic slot ELH1
    const elh1 = screen.getByTestId('subject-card-ELH1');
    const elhSelect = elh1.querySelector('select');
    fireEvent.change(elhSelect, { target: { value: '__custom__' } });

    expect(screen.getByTestId('custom-elective-modal')).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('custom-elective-name-input'), {
      target: { value: 'Historia de la Ciencia' },
    });
    fireEvent.change(screen.getByTestId('custom-elective-code-input'), {
      target: { value: '0148' },
    });
    fireEvent.change(screen.getByTestId('custom-elective-uc-input'), {
      target: { value: '2' },
    });
    fireEvent.click(screen.getByTestId('custom-elective-submit'));

    expect(screen.queryByTestId('custom-elective-modal')).not.toBeInTheDocument();
    expect(elh1).toHaveTextContent('Historia de la Ciencia');
    expect(elh1).toHaveTextContent('2 u.c');

    // Approve custom humanistic elective and verify exact U.C.
    fireEvent.click(elh1);
    expect(elh1).toHaveTextContent(/Aprobada/i);
    expect(screen.getByTestId('stats-card')).toHaveTextContent('2 U.C.');

    // 2) Technical slot ELE_P1 should become immediately available with a custom elective (not blocked by 150 U.C.)
    const eleP1 = screen.getByTestId('subject-card-ELE_P1');
    expect(eleP1).toHaveTextContent(/No Disponible/i);
    fireEvent.change(eleP1.querySelector('select'), { target: { value: '__custom__' } });
    fireEvent.change(screen.getByTestId('custom-elective-name-input'), {
      target: { value: 'Energías Renovables' },
    });
    fireEvent.change(screen.getByTestId('custom-elective-uc-input'), {
      target: { value: '5' },
    });
    fireEvent.click(screen.getByTestId('custom-elective-submit'));

    expect(eleP1).toHaveTextContent('Energías Renovables');
    expect(eleP1).toHaveTextContent('5 u.c');
    expect(eleP1).toHaveTextContent(/Disponible/i);

    fireEvent.click(eleP1);
    expect(eleP1).toHaveTextContent(/Aprobada/i);
    expect(screen.getByTestId('stats-card')).toHaveTextContent('7 U.C.');

    // Verify persistence in localStorage
    const savedCustom = JSON.parse(localStorage.getItem('custom_electives'));
    expect(savedCustom['0148']).toMatchObject({
      name: 'Historia de la Ciencia',
      uc: 2,
      type: 'humanistic',
    });
  });

  test('uploads a Kardex PDF with unknown electives and renders their real names and U.C.', async () => {
    extractTextFromPdfFile.mockResolvedValueOnce(`
      CARRERA : ELECTRICA (POTENCIA) CONDICION ACADEMICA: REGULAR
      PERIODO 2024-1 #1-2024
      080000251 CALCULO I 1 5 15 FINAL
      080000148 HISTORIA DE LA CIENCIA 1 2 18 FINAL
      080202399 ENERGIAS RENOVABLES 1 5 16 FINAL
    `);

    render(<App />);

    fireEvent.click(screen.getByTestId('transcript-upload-btn'));
    const input = screen.getByTestId('transcript-file-input');
    const pdfFile = new File(['pdf'], 'kardex-custom.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [pdfFile] } });

    await waitFor(() => {
      expect(screen.queryByTestId('transcript-modal')).not.toBeInTheDocument();
      expect(screen.getByTestId('transcript-banner')).toHaveTextContent(/2 electivas personalizadas/i);
    });

    const elh1 = screen.getByTestId('subject-card-ELH1');
    expect(elh1).toHaveTextContent('Historia de la Ciencia');
    expect(elh1).toHaveTextContent('2 u.c');
    expect(elh1).toHaveTextContent(/Aprobada/i);

    const eleP1 = screen.getByTestId('subject-card-ELE_P1');
    expect(eleP1).toHaveTextContent('Energias Renovables');
    expect(eleP1).toHaveTextContent('5 u.c');
    expect(eleP1).toHaveTextContent(/Aprobada/i);

    // 5 + 2 + 5 = 12 U.C.
    expect(screen.getByTestId('stats-card')).toHaveTextContent('12 U.C.');
  });

  test('resets board scrollLeft and scrollTop when switching from horizontal to vertical layout', () => {
    render(<App />);

    const boardContainer = document.querySelector('.board-container');
    const scrollToSpy = vi.fn(({ left = 0, top = 0 } = {}) => {
      boardContainer.scrollLeft = left;
      boardContainer.scrollTop = top;
    });
    boardContainer.scrollTo = scrollToSpy;

    // Switch to horizontal layout and simulate scrolling far to the right
    fireEvent.click(screen.getByTestId('layout-horizontal-btn'));
    boardContainer.scrollLeft = 1150;
    boardContainer.scrollTop = 120;

    // Switch back to vertical layout
    fireEvent.click(screen.getByTestId('layout-vertical-btn'));

    expect(boardContainer.scrollLeft).toBe(0);
    expect(boardContainer.scrollTop).toBe(0);
    expect(scrollToSpy).toHaveBeenLastCalledWith({ left: 0, top: 0, behavior: 'instant' });
  });

  test('on mobile: defaults to links OFF (single-tap approval), and in links mode tap previews links while long press approves', () => {
    vi.useFakeTimers();
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === '(max-width: 768px)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    try {
      render(<App />);

      const calculo1 = screen.getByTestId('subject-card-0251');
      const calculo2 = screen.getByTestId('subject-card-0252');
      const lengua = screen.getByTestId('subject-card-0183');

      // By default on mobile, links mode is OFF -> single tap approves directly
      expect(screen.queryByTestId('prereq-links-svg')).not.toBeInTheDocument();
      fireEvent.click(lengua);
      expect(lengua).toHaveTextContent(/Aprobada/i);
      expect(screen.getByTestId('stats-card')).toHaveTextContent('2 U.C.');

      // Enable links mode -> single tap highlights links without approving
      fireEvent.click(screen.getByTestId('links-toggle-btn'));
      expect(screen.getByTestId('prereq-links-svg')).toBeInTheDocument();

      fireEvent.pointerDown(calculo1, { button: 0, clientX: 50, clientY: 50 });
      vi.advanceTimersByTime(100);
      fireEvent.pointerUp(calculo1, { button: 0, clientX: 50, clientY: 50 });

      expect(calculo1).toHaveClass('link-source');
      expect(calculo2).toHaveClass('link-dependent');
      expect(lengua).toHaveClass('link-dimmed');
      expect(calculo1).toHaveTextContent(/Disponible/i);
      expect(screen.getByTestId('stats-card')).toHaveTextContent('2 U.C.');

      // Second tap on the same card clears the highlighted links
      fireEvent.pointerDown(calculo1, { button: 0, clientX: 50, clientY: 50 });
      vi.advanceTimersByTime(80);
      fireEvent.pointerUp(calculo1, { button: 0, clientX: 50, clientY: 50 });
      expect(calculo1).not.toHaveClass('link-source');

      // Long press on Cálculo I approves it (+5 U.C. -> 7 U.C.)
      fireEvent.pointerDown(calculo1, { button: 0, clientX: 50, clientY: 50 });
      act(() => {
        vi.advanceTimersByTime(450);
      });
      fireEvent.pointerUp(calculo1, { button: 0, clientX: 50, clientY: 50 });

      expect(calculo1).toHaveTextContent(/Aprobada/i);
      expect(screen.getByTestId('stats-card')).toHaveTextContent('7 U.C.');
    } finally {
      window.matchMedia = originalMatchMedia;
      vi.useRealTimers();
    }
  });
});
