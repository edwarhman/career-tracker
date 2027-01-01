import React, { useState } from 'react';
import FloatingTooltip from './FloatingTooltip';

export const CUSTOM_ELECTIVE_OPTION = '__custom__';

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
  onMouseEnter,
  onMouseLeave,
  onClick 
}) => {
  const [isShaking, setIsShaking] = useState(false);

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

  const handleClick = () => {
    if ((!approved && !available) || isLockedApproved) {
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 400);
      return;
    }
    onClick(subject.code);
  };

  return (
    <div 
      className={`subject-card ${statusClass} glass ${isLockedApproved ? 'locked-approved' : ''} ${isShaking ? 'shake' : ''} ${linkHighlight ? `link-${linkHighlight}` : ''}`}
      onClick={handleClick}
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
