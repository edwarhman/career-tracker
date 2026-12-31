import { render, screen, fireEvent } from '@testing-library/react';
import { describe, test, expect, vi } from 'vitest';
import TranscriptUploadModal from './TranscriptUploadModal';

describe('TranscriptUploadModal Component', () => {
  test('does not render when closed', () => {
    render(<TranscriptUploadModal isOpen={false} onClose={() => {}} onFileSelect={() => {}} />);
    expect(screen.queryByTestId('transcript-modal')).not.toBeInTheDocument();
  });

  test('renders dialog when open and closes on button, backdrop click, or Escape key', () => {
    const handleClose = vi.fn();
    render(<TranscriptUploadModal isOpen={true} onClose={handleClose} onFileSelect={() => {}} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Subir Kardex UCV/i)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('transcript-modal-close'));
    expect(handleClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('transcript-modal-backdrop'));
    expect(handleClose).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(handleClose).toHaveBeenCalledTimes(3);
  });

  test('accepts a PDF file selected via file explorer input', () => {
    const handleFileSelect = vi.fn();
    render(<TranscriptUploadModal isOpen={true} onClose={() => {}} onFileSelect={handleFileSelect} />);

    const pdfFile = new File(['dummy pdf'], '25795480.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByTestId('transcript-file-input'), {
      target: { files: [pdfFile] },
    });

    expect(handleFileSelect).toHaveBeenCalledWith(pdfFile);
    expect(handleFileSelect).toHaveBeenCalledTimes(1);
  });

  test('accepts a PDF file via drag and drop and toggles dragging state', () => {
    const handleFileSelect = vi.fn();
    render(<TranscriptUploadModal isOpen={true} onClose={() => {}} onFileSelect={handleFileSelect} />);

    const dropzone = screen.getByTestId('transcript-dropzone');
    const pdfFile = new File(['dummy pdf'], 'kardex.pdf', { type: 'application/pdf' });

    fireEvent.dragEnter(dropzone, { dataTransfer: { files: [pdfFile] } });
    expect(dropzone).toHaveClass('dragging');

    fireEvent.drop(dropzone, { dataTransfer: { files: [pdfFile] } });
    expect(dropzone).not.toHaveClass('dragging');
    expect(handleFileSelect).toHaveBeenCalledWith(pdfFile);
  });

  test('shows validation error and rejects non-PDF files', () => {
    const handleFileSelect = vi.fn();
    render(<TranscriptUploadModal isOpen={true} onClose={() => {}} onFileSelect={handleFileSelect} />);

    const dropzone = screen.getByTestId('transcript-dropzone');
    const txtFile = new File(['hello'], 'notas.txt', { type: 'text/plain' });

    fireEvent.drop(dropzone, { dataTransfer: { files: [txtFile] } });

    expect(handleFileSelect).not.toHaveBeenCalled();
    expect(screen.getByTestId('transcript-modal-error')).toHaveTextContent(/PDF/i);
  });

  test('renders descriptive loading progress inside the modal and prevents closing while processing', () => {
    const handleClose = vi.fn();
    render(
      <TranscriptUploadModal
        isOpen={true}
        onClose={handleClose}
        onFileSelect={() => {}}
        progress={{
          message: 'Extrayendo texto de la página 2 de 4...',
          detail: 'Procesando kardex.pdf',
          percent: 53,
        }}
      />
    );

    expect(screen.getByText(/Procesando Kardex UCV/i)).toBeInTheDocument();
    expect(screen.queryByTestId('transcript-dropzone')).not.toBeInTheDocument();

    const progressPanel = screen.getByTestId('transcript-progress');
    expect(progressPanel).toHaveTextContent('Extrayendo texto de la página 2 de 4...');
    expect(progressPanel).toHaveTextContent('Procesando kardex.pdf');
    expect(progressPanel).toHaveTextContent('53%');

    // Close controls are blocked while processing
    expect(screen.getByTestId('transcript-modal-close')).toBeDisabled();
    fireEvent.click(screen.getByTestId('transcript-modal-backdrop'));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(handleClose).not.toHaveBeenCalled();
  });

  test('displays external parsing error inside the modal', () => {
    render(
      <TranscriptUploadModal
        isOpen={true}
        onClose={() => {}}
        onFileSelect={() => {}}
        externalError="No se reconocieron materias de un kardex."
      />
    );

    expect(screen.getByTestId('transcript-modal-error')).toHaveTextContent(
      /No se reconocieron materias de un kardex/i
    );
  });
});
