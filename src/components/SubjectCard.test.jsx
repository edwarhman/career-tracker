import { render, screen, fireEvent, act } from '@testing-library/react';
import { expect, test, describe, vi } from 'vitest';
import SubjectCard, { LONG_PRESS_MS } from './SubjectCard';

describe('SubjectCard Component', () => {
  const mockSubject = {
    code: '0331',
    name: 'Física General I',
    uc: 5,
    reqs: ['0111'],
    reqCr: 100
  };

  test('calls onClick with subject code when clicked if available', () => {
    const handleClick = vi.fn();
    render(<SubjectCard subject={mockSubject} approved={false} available={true} onClick={handleClick} />);
    
    // Test click interaction
    const card = screen.getByTestId('subject-card-0331');
    fireEvent.click(card);
    expect(handleClick).toHaveBeenCalledWith('0331');
  });

  test('does not call onClick and adds shake class when unavailable', () => {
    const handleClick = vi.fn();
    render(<SubjectCard subject={mockSubject} approved={false} available={false} missing={['Algo']} onClick={handleClick} />);
    
    const card = screen.getByTestId('subject-card-0331');
    fireEvent.click(card);
    
    expect(handleClick).not.toHaveBeenCalled();
    expect(card).toHaveClass('shake');
  });

  test('renders "Aprobada" text when approved is true and no warnings rendered', () => {
    render(<SubjectCard subject={mockSubject} approved={true} available={false} onClick={() => {}} />);
    
    expect(screen.getByText('Aprobada')).toBeInTheDocument();
    expect(screen.queryByText(/Faltan requisitos/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Faltan créditos/i)).not.toBeInTheDocument();
  });

  test('renders "Disponible" text when available is true and no warnings rendered', () => {
    render(<SubjectCard subject={mockSubject} approved={false} available={true} onClick={() => {}} />);
    
    expect(screen.getByText('Disponible')).toBeInTheDocument();
    expect(screen.queryByText(/Faltan requisitos/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Faltan créditos/i)).not.toBeInTheDocument();
  });

  test('renders "No Disponible" and warnings when missing both prereqs and credits', () => {
    const missingBoth = ['Aprobar Fake Req', 'Tener 100 U.C.'];
    render(<SubjectCard subject={mockSubject} approved={false} available={false} missing={missingBoth} onClick={() => {}} />);
    
    expect(screen.getByText('No Disponible')).toBeInTheDocument();
    expect(screen.getByTestId('missing-alert')).toBeInTheDocument();
    expect(screen.getByText('- Aprobar Fake Req')).toBeInTheDocument();
  });

  test('conditionally renders missing reqs tooltip if missing prereqs without missing credits', () => {
    const missingReq = ['Aprobar Fake Req'];
    render(<SubjectCard subject={mockSubject} approved={false} available={false} missing={missingReq} onClick={() => {}} />);
    
    expect(screen.getByText('No Disponible')).toBeInTheDocument();
    expect(screen.getByTestId('missing-alert')).toBeInTheDocument();
    expect(screen.getByText('- Aprobar Fake Req')).toBeInTheDocument();
    expect(screen.queryByText(/U\.C\./i)).not.toBeInTheDocument();
  });

  test('conditionally renders missing credits tooltip if missing credits without missing prereqs', () => {
    const missingCr = ['Tener 100 U.C.'];
    render(<SubjectCard subject={mockSubject} approved={false} available={false} missing={missingCr} onClick={() => {}} />);
    
    expect(screen.getByText('No Disponible')).toBeInTheDocument();
    expect(screen.getByTestId('missing-alert')).toBeInTheDocument();
    expect(screen.getByText('- Tener 100 U.C.')).toBeInTheDocument();
  });

  test('renders elective selector when electiveOptions are provided', () => {
    const opts = [{ code: 'EL1', name: 'Electiva A' }, { code: 'EL2', name: 'Electiva B' }];
    const handleElectiveChange = vi.fn();
    render(
      <SubjectCard 
        subject={{...mockSubject, name: 'Electiva Técnica I'}} 
        approved={false} 
        available={true} 
        electiveOptions={opts}
        onElectiveChange={handleElectiveChange}
        onClick={() => {}} 
      />
    );

    const select = screen.getByRole('combobox');
    expect(select).toBeInTheDocument();
    expect(screen.getByText('Electiva A')).toBeInTheDocument();
    
    fireEvent.change(select, { target: { value: 'EL1' } });
    expect(handleElectiveChange).toHaveBeenCalledWith('EL1');
  });

  test('displays chosenElective name as the subject title', () => {
    render(
      <SubjectCard 
        subject={{...mockSubject, name: 'Electiva Técnica I'}} 
        approved={true} 
        available={false} 
        electiveOptions={[{ code: 'IA1', name: 'Fundamentos de IA' }]}
        chosenElectiveName="Fundamentos de IA"
        chosenElectiveCode="IA1"
        onClick={() => {}} 
      />
    );

    expect(screen.getByText('Fundamentos de IA')).toBeInTheDocument();
    expect(screen.queryByText('Electiva Técnica I')).not.toBeInTheDocument();
  });

  test('prevents unchecking an approved subject when it is required by other approved subjects', () => {
    const handleClick = vi.fn();
    render(
      <SubjectCard
        subject={mockSubject}
        approved={true}
        available={false}
        blockedBy={['Física General II', 'Mecánica Aplicada']}
        onClick={handleClick}
      />
    );

    const card = screen.getByTestId('subject-card-0331');
    expect(card).toHaveClass('locked-approved');
    expect(screen.getByTestId('locked-approved-alert')).toBeInTheDocument();
    expect(screen.getByText('- Física General II')).toBeInTheDocument();
    expect(screen.getByText('- Mecánica Aplicada')).toBeInTheDocument();

    fireEvent.click(card);
    expect(handleClick).not.toHaveBeenCalled();
    expect(card).toHaveClass('shake');
  });

  test('renders lock and warning tooltips in a document.body portal on hover so parent overflow cannot clip them', () => {
    render(
      <SubjectCard
        subject={mockSubject}
        approved={true}
        available={false}
        blockedBy={['Física General II']}
        onClick={() => {}}
      />
    );

    const card = screen.getByTestId('subject-card-0331');
    const lockTrigger = screen.getByTestId('locked-approved-alert');

    // Before hover, portal tooltip is not mounted
    expect(screen.queryByTestId('locked-approved-alert-tooltip')).not.toBeInTheDocument();

    // Hovering mounts the tooltip directly into document.body (outside card & scroll containers)
    fireEvent.mouseEnter(lockTrigger);
    const portalTooltip = screen.getByTestId('locked-approved-alert-tooltip');
    expect(portalTooltip).toBeInTheDocument();
    expect(portalTooltip.parentElement).toBe(document.body);
    expect(card).not.toContainElement(portalTooltip);
    expect(portalTooltip).toHaveTextContent('Requisito de materias aprobadas:');
    expect(portalTooltip).toHaveTextContent('- Física General II');

    // Leaving unmounts the portal tooltip
    fireEvent.mouseLeave(lockTrigger);
    expect(screen.queryByTestId('locked-approved-alert-tooltip')).not.toBeInTheDocument();
  });

  test('on mobile: single tap shows links (onTapFocus), long press toggles subject, and swipe cancels both', () => {
    vi.useFakeTimers();
    const handleClick = vi.fn();
    const handleTapFocus = vi.fn();

    try {
      render(
        <SubjectCard
          subject={mockSubject}
          approved={false}
          available={true}
          isMobile={true}
          onTapFocus={handleTapFocus}
          onClick={handleClick}
        />
      );

      const card = screen.getByTestId('subject-card-0331');

      // 1) Short tap -> focuses links, does NOT approve
      fireEvent.pointerDown(card, { button: 0, clientX: 100, clientY: 100 });
      vi.advanceTimersByTime(120);
      fireEvent.pointerUp(card, { button: 0, clientX: 101, clientY: 101 });
      fireEvent.click(card);
      expect(handleTapFocus).toHaveBeenCalledTimes(1);
      expect(handleTapFocus).toHaveBeenCalledWith('0331');
      expect(handleClick).not.toHaveBeenCalled();

      // 2) Long press -> approves subject, does NOT trigger tap focus
      fireEvent.pointerDown(card, { button: 0, clientX: 100, clientY: 100 });
      expect(card).toHaveClass('is-pressing');
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_MS);
      });
      expect(handleClick).toHaveBeenCalledTimes(1);
      expect(handleClick).toHaveBeenCalledWith('0331');
      expect(card).not.toHaveClass('is-pressing');
      fireEvent.pointerUp(card, { button: 0, clientX: 100, clientY: 100 });
      expect(handleTapFocus).toHaveBeenCalledTimes(1);

      // 3) Swipe / scroll gesture (>10px movement) -> cancels both tap and long press
      fireEvent.pointerDown(card, { button: 0, clientX: 100, clientY: 100 });
      fireEvent.pointerMove(card, { clientX: 130, clientY: 100 });
      vi.advanceTimersByTime(LONG_PRESS_MS + 50);
      fireEvent.pointerUp(card, { button: 0, clientX: 130, clientY: 100 });
      expect(handleClick).toHaveBeenCalledTimes(1);
      expect(handleTapFocus).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
