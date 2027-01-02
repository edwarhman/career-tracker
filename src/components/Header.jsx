import React from 'react';

const Header = ({ 
  specialtiesList, 
  selectedSpecialty, 
  onSpecialtyChange, 
  totalCredits,
  onExport,
  onImport,
  onOpenTranscriptModal = () => {},
  isImportingTranscript = false,
  onClear,
  layout = 'vertical',
  onLayoutChange = () => {},
  theme = 'system',
  resolvedTheme,
  onThemeChange = () => {},
  showLinks = true,
  onToggleLinks = () => {}
}) => {
  const effectiveTheme = resolvedTheme || (theme === 'light' ? 'light' : 'dark');
  const iconSrc = effectiveTheme === 'light' ? '/logo-icon-light.png' : '/logo-icon.png';
  const wordmarkSrc = effectiveTheme === 'light' ? '/logo-wordmark-light.png' : '/logo-wordmark.png';

  const nextTheme = theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system';
  const themeCycleLabel =
    theme === 'system'
      ? 'Tema: Sistema (cambiar a claro)'
      : theme === 'light'
      ? 'Tema: Claro (cambiar a oscuro)'
      : 'Tema: Oscuro (cambiar a sistema)';

  const renderThemeIcon = (mode) => {
    if (mode === 'system') {
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      );
    }
    if (mode === 'light') {
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="5" />
          <line x1="12" y1="1" x2="12" y2="3" />
          <line x1="12" y1="21" x2="12" y2="23" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          <line x1="1" y1="12" x2="3" y2="12" />
          <line x1="21" y1="12" x2="23" y2="12" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </svg>
      );
    }
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    );
  };

  return (
    <header className="header glass">
      <div className="header-content">
        <div className="title-area">
          <h1 className="sr-only">Ruta Pensum — Ingeniería Eléctrica UCV</h1>
          <img
            src={iconSrc}
            alt="Logo Ruta Pensum"
            className="brand-icon"
            data-testid="brand-logo"
          />
          <img
            src={wordmarkSrc}
            alt="Ruta Pensum — Planificador Académico UCV"
            className="brand-wordmark"
            data-testid="brand-wordmark"
          />
        </div>
        <div className="controls-area">
          <div className="appearance-controls">
            <button
              type="button"
              role="switch"
              aria-checked={layout === 'vertical'}
              aria-label={layout === 'vertical' ? 'Cambiar a vista horizontal' : 'Cambiar a vista vertical'}
              title={layout === 'vertical' ? 'Vista vertical (clic para cambiar a horizontal)' : 'Vista horizontal (clic para cambiar a vertical)'}
              className={`layout-switch glass ${layout === 'vertical' ? 'is-vertical' : 'is-horizontal'}`}
              onClick={() => onLayoutChange(layout === 'vertical' ? 'horizontal' : 'vertical')}
              data-testid="layout-switch"
            >
              <span className="layout-switch-thumb" aria-hidden="true" />
              <span
                className={`layout-switch-option ${layout === 'horizontal' ? 'active' : ''}`}
                data-testid="layout-horizontal-btn"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="5" height="18" rx="1" />
                  <rect x="10" y="3" width="5" height="18" rx="1" />
                  <rect x="17" y="3" width="4" height="18" rx="1" />
                </svg>
              </span>
              <span
                className={`layout-switch-option ${layout === 'vertical' ? 'active' : ''}`}
                data-testid="layout-vertical-btn"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="5" rx="1" />
                  <rect x="3" y="10" width="18" height="5" rx="1" />
                  <rect x="3" y="17" width="18" height="4" rx="1" />
                </svg>
              </span>
            </button>
            <div className="layout-toggle theme-toggle glass" role="group" aria-label="Tema de la aplicación">
              <button
                type="button"
                className={`layout-toggle-btn ${theme === 'system' ? 'active' : ''}`}
                onClick={() => onThemeChange('system')}
                title="Tema del sistema"
                aria-label="Tema del sistema"
                aria-pressed={theme === 'system'}
                data-testid="theme-system-btn"
              >
                {renderThemeIcon('system')}
              </button>
              <button
                type="button"
                className={`layout-toggle-btn ${theme === 'light' ? 'active' : ''}`}
                onClick={() => onThemeChange('light')}
                title="Tema claro"
                aria-label="Tema claro"
                aria-pressed={theme === 'light'}
                data-testid="theme-light-btn"
              >
                {renderThemeIcon('light')}
              </button>
              <button
                type="button"
                className={`layout-toggle-btn ${theme === 'dark' ? 'active' : ''}`}
                onClick={() => onThemeChange('dark')}
                title="Tema oscuro"
                aria-label="Tema oscuro"
                aria-pressed={theme === 'dark'}
                data-testid="theme-dark-btn"
              >
                {renderThemeIcon('dark')}
              </button>
            </div>
            <button
              type="button"
              className="action-btn-mini glass theme-cycle-btn"
              onClick={() => onThemeChange(nextTheme)}
              title={themeCycleLabel}
              aria-label={themeCycleLabel}
              data-testid="theme-cycle-btn"
            >
              {renderThemeIcon(theme)}
            </button>
          </div>
          <div className="floating-actions-bar mobile-bar-bottom" data-testid="floating-actions-bar">
            <div className="control-group">
              <label htmlFor="specialty-select">Especialidad:</label>
              <select 
                id="specialty-select"
                value={selectedSpecialty} 
                onChange={(e) => onSpecialtyChange(e.target.value)}
                className="specialty-select"
              >
                {specialtiesList.map(sp => (
                  <option key={sp} value={sp}>{sp}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className={`transcript-upload-btn glass ${isImportingTranscript ? 'loading' : ''}`}
              onClick={onOpenTranscriptModal}
              disabled={isImportingTranscript}
              title="Subir kardex UCV en PDF"
              aria-label="Subir kardex PDF"
              data-testid="transcript-upload-btn"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <path d="M12 18v-6" />
                <polyline points="9 15 12 12 15 15" />
              </svg>
              <span className="transcript-upload-label">Subir Kardex</span>
            </button>
            <div className="action-group">
              <button
                type="button"
                className={`action-btn-mini glass ${showLinks ? 'active' : ''}`}
                onClick={onToggleLinks}
                title={showLinks ? 'Ocultar enlaces de requisitos' : 'Mostrar enlaces de requisitos'}
                aria-label={showLinks ? 'Ocultar enlaces de requisitos' : 'Mostrar enlaces de requisitos'}
                aria-pressed={showLinks}
                data-testid="links-toggle-btn"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="6" cy="6" r="2.5" />
                  <circle cx="18" cy="18" r="2.5" />
                  <circle cx="18" cy="6" r="2.5" />
                  <path d="M8.5 6H15.5" />
                  <path d="M6 8.5V12a6 6 0 0 0 6 6h3.5" />
                </svg>
              </button>
              <button className="action-btn-mini glass export-btn" onClick={onExport} title="Exportar Progreso" aria-label="Exportar Progreso">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              </button>
              <label className="action-btn-mini glass import-btn" title="Importar Progreso" aria-label="Importar Progreso">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                <input type="file" accept=".json" onChange={onImport} hidden />
              </label>
              <button className="action-btn-mini glass delete-btn" onClick={onClear} title="Borrar todo el progreso" aria-label="Borrar todo el progreso">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6m4-6v6"/></svg>
              </button>
            </div>
          </div>
          <div className="stats-card glass" data-testid="stats-card">
            <div className="stat">
              <span className="stat-label">Créditos Totales</span>
              <span className="stat-value">{totalCredits} U.C.</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
