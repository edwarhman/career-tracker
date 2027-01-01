import React, { useEffect, useState } from 'react';

const CustomElectiveModal = ({ slot, onClose, onSave }) => {
  const isOpen = Boolean(slot);
  const isHumanistic = slot?.code?.startsWith('ELH');
  const defaultUc = isHumanistic ? 3 : slot?.uc || 4;

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [uc, setUc] = useState(String(defaultUc));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    setName('');
    setCode('');
    setUc(String(isHumanistic ? 3 : slot?.uc || 4));
    setError('');

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isHumanistic, slot, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const parsedUc = Number(uc);

    if (!trimmedName) {
      setError('Ingresa el nombre de la electiva.');
      return;
    }

    if (!Number.isInteger(parsedUc) || parsedUc < 1 || parsedUc > 12) {
      setError('Las U.C. deben ser un número entero entre 1 y 12.');
      return;
    }

    const cleanedCode = code
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    const finalCode = cleanedCode || `CUSTOM_${slot.code}_${Date.now().toString(36).toUpperCase()}`;

    onSave(slot.code, {
      code: finalCode,
      name: trimmedName,
      uc: parsedUc,
      type: isHumanistic ? 'humanistic' : 'technical',
      reqs: [],
      reqCr: 0,
    });
  };

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={handleBackdropClick}
      data-testid="custom-elective-backdrop"
    >
      <div
        className="modal-card glass"
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-elective-modal-title"
        data-testid="custom-elective-modal"
      >
        <div className="modal-header">
          <div>
            <h2 id="custom-elective-modal-title">Electiva Personalizada</h2>
            <p className="modal-subtitle">
              Registra una materia fuera del catálogo para <strong>{slot.name}</strong>.
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Cerrar modal"
            data-testid="custom-elective-close"
          >
            ✕
          </button>
        </div>

        <form className="custom-elective-form" onSubmit={handleSubmit} noValidate>
          <div className="form-field">
            <label htmlFor="custom-elective-name">Nombre de la materia *</label>
            <input
              id="custom-elective-name"
              type="text"
              className="form-input"
              placeholder={isHumanistic ? 'Ej: Historia de la Ciencia' : 'Ej: Energías Renovables'}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              autoFocus
              data-testid="custom-elective-name-input"
            />
          </div>

          <div className="form-row">
            <div className="form-field">
              <label htmlFor="custom-elective-code">Código (opcional)</label>
              <input
                id="custom-elective-code"
                type="text"
                className="form-input"
                placeholder={isHumanistic ? 'Ej: 0148' : 'Ej: 2399'}
                maxLength={10}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                data-testid="custom-elective-code-input"
              />
            </div>

            <div className="form-field form-field-uc">
              <label htmlFor="custom-elective-uc">U.C. *</label>
              <input
                id="custom-elective-uc"
                type="number"
                className="form-input"
                min={1}
                max={12}
                value={uc}
                onChange={(e) => {
                  setUc(e.target.value);
                  if (error) setError('');
                }}
                data-testid="custom-elective-uc-input"
              />
            </div>
          </div>

          {error && (
            <p className="dropzone-error" role="alert" data-testid="custom-elective-error">
              {error}
            </p>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="modal-btn-secondary"
              onClick={onClose}
              data-testid="custom-elective-cancel"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="modal-btn-primary"
              data-testid="custom-elective-submit"
            >
              Guardar electiva
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CustomElectiveModal;
