import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import CustomElectiveModal from './CustomElectiveModal';

describe('CustomElectiveModal', () => {
  const humanisticSlot = { code: 'ELH1', name: 'Electiva Humanística I', uc: 3 };
  const technicalSlot = { code: 'ELE_P1', name: 'Electiva Técnica', uc: 4 };

  test('does not render when slot is null', () => {
    render(<CustomElectiveModal slot={null} onClose={vi.fn()} onSave={vi.fn()} />);
    expect(screen.queryByTestId('custom-elective-modal')).not.toBeInTheDocument();
  });

  test('validates required name and valid integer U.C. range', () => {
    const onSave = vi.fn();
    render(<CustomElectiveModal slot={humanisticSlot} onClose={vi.fn()} onSave={onSave} />);

    // Submit empty name
    fireEvent.click(screen.getByTestId('custom-elective-submit'));
    expect(screen.getByTestId('custom-elective-error')).toHaveTextContent(
      /Ingresa el nombre de la electiva/i
    );
    expect(onSave).not.toHaveBeenCalled();

    // Enter name but invalid U.C.
    fireEvent.change(screen.getByTestId('custom-elective-name-input'), {
      target: { value: 'Historia de la Ciencia' },
    });
    fireEvent.change(screen.getByTestId('custom-elective-uc-input'), {
      target: { value: '0' },
    });
    fireEvent.click(screen.getByTestId('custom-elective-submit'));
    expect(screen.getByTestId('custom-elective-error')).toHaveTextContent(
      /número entero entre 1 y 12/i
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  test('saves custom elective with explicit code and U.C.', () => {
    const onSave = vi.fn();
    render(<CustomElectiveModal slot={humanisticSlot} onClose={vi.fn()} onSave={onSave} />);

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

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('ELH1', {
      code: '0148',
      name: 'Historia de la Ciencia',
      uc: 2,
      type: 'humanistic',
      reqs: [],
      reqCr: 0,
    });
  });

  test('auto-generates a code when optional code field is left blank', () => {
    const onSave = vi.fn();
    render(<CustomElectiveModal slot={technicalSlot} onClose={vi.fn()} onSave={onSave} />);

    expect(screen.getByTestId('custom-elective-uc-input')).toHaveValue(4);

    fireEvent.change(screen.getByTestId('custom-elective-name-input'), {
      target: { value: 'Energías Renovables' },
    });
    fireEvent.change(screen.getByTestId('custom-elective-uc-input'), {
      target: { value: '5' },
    });
    fireEvent.click(screen.getByTestId('custom-elective-submit'));

    expect(onSave).toHaveBeenCalledTimes(1);
    const [slotCode, payload] = onSave.mock.calls[0];
    expect(slotCode).toBe('ELE_P1');
    expect(payload.code).toMatch(/^CUSTOM_ELE_P1_/);
    expect(payload.name).toBe('Energías Renovables');
    expect(payload.uc).toBe(5);
    expect(payload.type).toBe('technical');
    expect(payload.reqs).toEqual([]);
    expect(payload.reqCr).toBe(0);
  });

  test('closes on cancel button, close button, backdrop click, and Escape key', () => {
    const onClose = vi.fn();
    render(<CustomElectiveModal slot={humanisticSlot} onClose={onClose} onSave={vi.fn()} />);

    fireEvent.click(screen.getByTestId('custom-elective-cancel'));
    fireEvent.click(screen.getByTestId('custom-elective-close'));
    fireEvent.click(screen.getByTestId('custom-elective-backdrop'));
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(4);
  });
});
