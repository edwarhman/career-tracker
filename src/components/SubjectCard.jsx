import React, { useState, useRef, useEffect } from 'react';
import FloatingTooltip from './FloatingTooltip';

export const CUSTOM_ELECTIVE_OPTION = '__custom__';
export const LONG_PRESS_MS = 420;
const MOVE_CANCEL_THRESHOLD_PX = 10;

const SubjectCard = ({ 
  subject, 
  approved, 
  available, 
  missing = [], 
  blockedBy = [],
  chosenElectiveName,
  chosenElectiveCode,
  chosenElectiveUc,
  onElectiveChange,
  onRequestCustomElective,
  electiveOptions,
  linkHighlight = null,
  isMobile = false,
  onTapFocus,
  onMouseEnter,
  onMouseLeave,
  onClick 
}) => {
  const [isShaking, setIsShaking] = useState(false);
  const [isPressing, setIsPressing] = useState(false);
  const longPressTimerRef = useRef(null);
  const pointerStartRef = useRef(null);
  const longPressTriggeredRef = useRef(false);
  const pointerMovedRef = useRef(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setIsPressing(false);
  };

  useEffect(() => clearLongPress, []);

  let statusClass = 'unavailable';
  let statusText = 'No Disponible';
  
  if (approved) {
    statusClass = 'approved';
    statusText = 'Aprobada';
  } else if (available) {
    statusClass = 'available';
    statusText = 'Disponible';
  }

  const isElectiveSlot = electiveOptions && electiveOptions.length > 0;
  const displayTitle = (isElectiveSlot && chosenElectiveName) ? chosenElectiveName : subject.name;
  const displayUc = (isElectiveSlot && chosenElectiveUc) ? chosenElectiveUc : subject.uc;
  const hasExternalChosenElective =
    isElectiveSlot &&
    Boolean(chosenElectiveCode) &&
    !electiveOptions.some(opt => opt.code === chosenElectiveCode);

  const isLockedApproved = approved && blockedBy.length > 0;

  const triggerSubjectToggle = () => {
    if ((!approved && !available) || isLockedApproved) {
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 400);
      return;
    }
    onClick(subject.code);
  };

  const isInteractiveChild = (target) =>
    Boolean(target?.closest?.('select, .tooltip-container'));

  const handleClick = (e) => {
    if (isMobile) {
      e.stopPropagation();
      return;
    }
    triggerSubjectToggle();
  };

  const handlePointerDown = (e) => {
    if (!isMobile || e.button > 0 || isInteractiveChild(e.target)) return;

    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    pointerMovedRef.current = false;
    longPressTriggeredRef.current = false;
    setIsPressing(true);

    longPressTimerRef.current = setTimeout(() => {
      longPressTimerRef.current = null;
      longPressTriggeredRef.current = true;
      setIsPressing(false);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(18);
      }
      triggerSubjectToggle();
    }, LONG_PRESS_MS);
  };

  const handlePointerMove = (e) => {
    if (!isMobile || !pointerStartRef.current) return;
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    if (Math.hypot(dx, dy) > MOVE_CANCEL_THRESHOLD_PX) {
      pointerMovedRef.current = true;
      clearLongPress();
    }
  };

  const handlePointerUp = (e) => {
    if (!isMobile || !pointerStartRef.current) return;
    const wasMoved = pointerMovedRef.current;
    const wasLongPress = longPressTriggeredRef.current;
    pointerStartRef.current = null;
    clearLongPress();

    if (isInteractiveChild(e.target)) return;
    if (!wasMoved && !wasLongPress) {
      onTapFocus?.(subject.code);
    }
  };

  const handlePointerCancel = () => {
    if (!isMobile) return;
    pointerStartRef.current = null;
    pointerMovedRef.current = true;
    clearLongPress();
  };

  const handleContextMenu = (e) => {
    if (isMobile) {
      e.preventDefault();
    }
  };

  return (
    <div 
      className={`subject-card ${statusClass} glass ${isLockedApproved ? 'locked-approved' : ''} ${isShaking ? 'shake' : ''} ${isPressing ? 'is-pressing' : ''} ${linkHighlight ? `link-${linkHighlight}` : ''}`}
      onClick={handleClick}
      onPointerDown={isMobile ? handlePointerDown : undefined}
      onPointerMove={isMobile ? handlePointerMove : undefined}
      onPointerUp={isMobile ? handlePointerUp : undefined}
      onPointerCancel={isMobile ? handlePointerCancel : undefined}
      onContextMenu={isMobile ? handleContextMenu : undefined}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      data-subject-code={subject.code}
      data-testid={`subject-card-${subject.code}`}
    >
      <div className="subject-header">
        <span className="subject-code">{subject.code.replace('ELE_', '')}</span>
        <span className="subject-uc">{displayUc} u.c</span>
      </div>
      <h3 className="subject-name">{displayTitle}</h3>
      
      {isElectiveSlot && !approved && (
        <div className="elective-selector-container">
          <select 
            className="elective-select glass"
            value={chosenElectiveCode || ""}
            onChange={(e) => {
              if (e.target.value === CUSTOM_ELECTIVE_OPTION) {
                onRequestCustomElective?.(subject);
                return;
              }
              onElectiveChange(e.target.value);
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <option value="" disabled>Seleccionar Electiva...</option>
            {hasExternalChosenElective && (
              <option value={chosenElectiveCode}>{chosenElectiveName || chosenElectiveCode}</option>
            )}
            {electiveOptions.map((opt) => (
              <option key={opt.code} value={opt.code}>{opt.name}</option>
            ))}
            {onRequestCustomElective && (
              <option value={CUSTOM_ELECTIVE_OPTION}>+ Otra electiva (personalizada)...</option>
            )}
          </select>
        </div>
      )}

      <div className="subject-footer">
        <span className="status-badge">{statusText}</span>
        {missing && missing.length > 0 && (
          <FloatingTooltip
            icon={<span className="alert-icon">⚠️</span>}
            title="Falta para cursar:"
            items={missing}
            testId="missing-alert"
          />
        )}
        {isLockedApproved && (
          <FloatingTooltip
            icon={<span className="lock-icon" aria-hidden="true">🔒</span>}
            title="Requisito de materias aprobadas:"
            items={blockedBy}
            testId="locked-approved-alert"
          />
        )}
      </div>
    </div>
  );
};

export default SubjectCard;
