import { render, screen, fireEvent } from '@testing-library/react';
import { expect, test, describe, vi } from 'vitest';
import Header from './Header';

describe('Header Component', () => {
  const mockSpecialties = ['Option 1', 'Option 2', 'Option 3'];

  test('renders title and total credits correctly', () => {
    render(
      <Header 
        specialtiesList={mockSpecialties}
        selectedSpecialty="Option 1"
        onSpecialtyChange={() => {}}
        totalCredits={120}
        onExport={() => {}}
        onImport={() => {}}
      />
    );
    
    expect(screen.getByText(/Career Tracker/i)).toBeInTheDocument();
    
    const statsContainer = screen.getByTestId('stats-card');
    expect(statsContainer).toHaveTextContent('120 U.C.');
  });

  test('renders all specialties in the select dropdown', () => {
    render(
      <Header 
        specialtiesList={mockSpecialties}
        selectedSpecialty="Option 2"
        onSpecialtyChange={() => {}}
        totalCredits={0}
        onExport={() => {}}
        onImport={() => {}}
      />
    );
    
    // Check if the current value is correctly selected
    const select = screen.getByLabelText(/Especialidad/i);
    expect(select.value).toBe('Option 2');

    // Check if all options are rendered
    mockSpecialties.forEach(sp => {
      expect(screen.getByRole('option', { name: sp })).toBeInTheDocument();
    });
  });

  test('calls onSpecialtyChange when a new option is selected', () => {
    const handleChange = vi.fn();
    render(
      <Header 
        specialtiesList={mockSpecialties}
        selectedSpecialty="Option 1"
        onSpecialtyChange={handleChange}
        totalCredits={0}
        onExport={() => {}}
        onImport={() => {}}
      />
    );
    
    const select = screen.getByLabelText(/Especialidad/i);
    fireEvent.change(select, { target: { value: 'Option 3' } });
    
    expect(handleChange).toHaveBeenCalledWith('Option 3');
    expect(handleChange).toHaveBeenCalledTimes(1);
  });

  test('calls onLayoutChange when switching between horizontal and vertical layouts', () => {
    const handleLayoutChange = vi.fn();
    render(
      <Header
        specialtiesList={mockSpecialties}
        selectedSpecialty="Option 1"
        onSpecialtyChange={() => {}}
        totalCredits={0}
        onExport={() => {}}
        onImport={() => {}}
        layout="horizontal"
        onLayoutChange={handleLayoutChange}
      />
    );

    const horizontalBtn = screen.getByTestId('layout-horizontal-btn');
    const verticalBtn = screen.getByTestId('layout-vertical-btn');

    expect(horizontalBtn).toHaveAttribute('aria-pressed', 'true');
    expect(verticalBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(verticalBtn);
    expect(handleLayoutChange).toHaveBeenCalledWith('vertical');

    fireEvent.click(horizontalBtn);
    expect(handleLayoutChange).toHaveBeenCalledWith('horizontal');
  });

  test('renders transcript PDF upload button and handles file selection', () => {
    const handleTranscriptImport = vi.fn();
    render(
      <Header
        specialtiesList={mockSpecialties}
        selectedSpecialty="Option 1"
        onSpecialtyChange={() => {}}
        totalCredits={0}
        onExport={() => {}}
        onImport={() => {}}
        onImportTranscript={handleTranscriptImport}
      />
    );

    expect(screen.getByText(/Subir Expediente/i)).toBeInTheDocument();
    const input = screen.getByTestId('transcript-file-input');
    const pdfFile = new File(['dummy pdf'], 'expediente.pdf', { type: 'application/pdf' });

    fireEvent.change(input, { target: { files: [pdfFile] } });
    expect(handleTranscriptImport).toHaveBeenCalledTimes(1);
  });

  test('keeps "Subir Expediente" button label unchanged while importing', () => {
    render(
      <Header
        specialtiesList={mockSpecialties}
        selectedSpecialty="Option 1"
        onSpecialtyChange={() => {}}
        totalCredits={0}
        onExport={() => {}}
        onImport={() => {}}
        isImportingTranscript={true}
      />
    );

    expect(screen.getByText(/Subir Expediente/i)).toBeInTheDocument();
    expect(screen.queryByText(/Analizando/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('transcript-file-input')).toBeDisabled();
  });
});
