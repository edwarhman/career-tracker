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

  test('renders transcript PDF upload button and opens modal on click', () => {
    const handleOpenModal = vi.fn();
    render(
      <Header
        specialtiesList={mockSpecialties}
        selectedSpecialty="Option 1"
        onSpecialtyChange={() => {}}
        totalCredits={0}
        onExport={() => {}}
        onImport={() => {}}
        onOpenTranscriptModal={handleOpenModal}
      />
    );

    const button = screen.getByTestId('transcript-upload-btn');
    expect(button).toHaveTextContent(/Subir Kardex/i);

    fireEvent.click(button);
    expect(handleOpenModal).toHaveBeenCalledTimes(1);
  });

  test('keeps "Subir Kardex" button label unchanged and disabled while importing', () => {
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

    const button = screen.getByTestId('transcript-upload-btn');
    expect(button).toHaveTextContent(/Subir Kardex/i);
    expect(button).not.toHaveTextContent(/Analizando/i);
    expect(button).toBeDisabled();
  });

  test('renders 3-option theme selector (system, light, dark) and calls onThemeChange', () => {
    const handleThemeChange = vi.fn();
    render(
      <Header
        specialtiesList={mockSpecialties}
        selectedSpecialty="Option 1"
        onSpecialtyChange={() => {}}
        totalCredits={0}
        onExport={() => {}}
        onImport={() => {}}
        theme="system"
        onThemeChange={handleThemeChange}
      />
    );

    const systemBtn = screen.getByTestId('theme-system-btn');
    const lightBtn = screen.getByTestId('theme-light-btn');
    const darkBtn = screen.getByTestId('theme-dark-btn');

    expect(systemBtn).toHaveAttribute('aria-pressed', 'true');
    expect(lightBtn).toHaveAttribute('aria-pressed', 'false');
    expect(darkBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(lightBtn);
    expect(handleThemeChange).toHaveBeenCalledWith('light');

    fireEvent.click(darkBtn);
    expect(handleThemeChange).toHaveBeenCalledWith('dark');

    fireEvent.click(systemBtn);
    expect(handleThemeChange).toHaveBeenCalledWith('system');
  });

  test('renders prerequisite links toggle button and calls onToggleLinks on click', () => {
    const handleToggleLinks = vi.fn();
    render(
      <Header
        specialtiesList={mockSpecialties}
        selectedSpecialty="Option 1"
        onSpecialtyChange={() => {}}
        totalCredits={0}
        onExport={() => {}}
        onImport={() => {}}
        showLinks={true}
        onToggleLinks={handleToggleLinks}
      />
    );

    const linksBtn = screen.getByTestId('links-toggle-btn');
    expect(linksBtn).toHaveAttribute('aria-pressed', 'true');
    expect(linksBtn).toHaveClass('active');

    fireEvent.click(linksBtn);
    expect(handleToggleLinks).toHaveBeenCalledTimes(1);
  });
});
