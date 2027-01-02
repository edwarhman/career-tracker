import React, { useState, useMemo, useRef, useEffect, useLayoutEffect } from 'react';
import { pensum, specialtiesList, electiveOptions } from './data/pensum';
import SubjectCard from './components/SubjectCard';
import Header from './components/Header';
import SliderButton from './components/SliderButton';
import TranscriptUploadModal from './components/TranscriptUploadModal';
import CustomElectiveModal from './components/CustomElectiveModal';
import PrerequisiteLinks from './components/PrerequisiteLinks';
import { extractTextFromPdfFile } from './utils/pdfExtractor';
import { parseAndMapTranscript, findElectiveDetails } from './utils/transcriptParser';
import { buildPrerequisiteEdges, getRelatedNodes } from './utils/prerequisiteGraph';

const getSystemTheme = () => {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return 'dark';
};

const isNarrowViewport = () => {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(max-width: 768px)').matches;
  }
  return false;
};

function App() {
  const [selectedSpecialty, setSelectedSpecialty] = useState(() => {
    return localStorage.getItem('selected_specialty') || specialtiesList[0];
  });
  const [approvedSubjects, setApprovedSubjects] = useState(() => {
    const saved = localStorage.getItem('approved_subjects');
    return saved ? JSON.parse(saved) : [];
  });
  const [chosenElectives, setChosenElectives] = useState(() => {
    const saved = localStorage.getItem('chosen_electives');
    return saved ? JSON.parse(saved) : {};
  });
  const [customElectives, setCustomElectives] = useState(() => {
    const saved = localStorage.getItem('custom_electives');
    return saved ? JSON.parse(saved) : {};
  });
  const [customElectiveSlot, setCustomElectiveSlot] = useState(null);
  const [layout, setLayout] = useState(() => {
    const saved = localStorage.getItem('board_layout');
    return saved === 'horizontal' ? 'horizontal' : 'vertical';
  });
  const [isMobileViewport, setIsMobileViewport] = useState(isNarrowViewport);
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('app_theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
    return 'system';
  });
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);
  const [showLinks, setShowLinks] = useState(() => {
    const saved = localStorage.getItem('show_prereq_links');
    if (saved !== null) return saved === 'true';
    return !isNarrowViewport();
  });
  const [hoveredSubject, setHoveredSubject] = useState(null);
  const [isTranscriptModalOpen, setIsTranscriptModalOpen] = useState(false);
  const [transcriptProgress, setTranscriptProgress] = useState(null);
  const [transcriptModalError, setTranscriptModalError] = useState('');
  const [transcriptNotice, setTranscriptNotice] = useState(null);
  const isImportingTranscript = Boolean(transcriptProgress);
  const scrollRef = useRef(null);
  const gridRef = useRef(null);

  // Calculate total credits
  const totalCredits = useMemo(() => {
    let uc = 0;
    approvedSubjects.forEach(code => {
      const subject = pensum.find(s => s.code === code);
      if (subject) {
        const chosenCode = chosenElectives[code];
        const chosenObj = chosenCode ? findElectiveDetails(chosenCode, null, customElectives) : null;
        uc += chosenObj?.uc ?? subject.uc;
      }
    });
    return uc;
  }, [approvedSubjects, chosenElectives, customElectives]);

  const isApproved = (code) => {
    if (approvedSubjects.includes(code)) return true;
    // Check if the code is a specific elective chosen in an approved slot
    return Object.entries(chosenElectives).some(([slotCode, chosenCode]) => 
      chosenCode === code && approvedSubjects.includes(slotCode)
    );
  };

  const getEffectiveRequirements = (subjectSlot) => {
    const specialtyOverride = subjectSlot.specialtyReqs?.[selectedSpecialty];
    let reqCr = specialtyOverride?.reqCr ?? subjectSlot.reqCr ?? 0;
    let reqs = [...(specialtyOverride?.reqs ?? subjectSlot.reqs ?? [])];

    const chosenCode = chosenElectives[subjectSlot.code];
    if (chosenCode) {
      const isHumanistic = subjectSlot.code.startsWith('ELH');
      // Case-insensitive specialty matching
      const techKey = Object.keys(electiveOptions.technical).find(
        k => k.toLowerCase() === selectedSpecialty.toLowerCase()
      );
      const pool = isHumanistic ? electiveOptions.humanistic : 
                   (techKey ? electiveOptions.technical[techKey] : []);
      
      const specific = findElectiveDetails(chosenCode, pool, customElectives);
      if (specific) {
        // Use the specific elective's own requirements instead of clamping against the slot placeholder (e.g. 150 U.C.)
        reqCr = specific.reqCr ?? 0;
        reqs = [...(specific.reqs || [])];
      }
    }
    return { reqCr, reqs };
  };

  const isAvailable = (subject) => {
    if (isApproved(subject.code)) return false; 
    
    const { reqCr, reqs } = getEffectiveRequirements(subject);

    if (reqCr > 0 && totalCredits < reqCr) {
      return false;
    }
    
    for (let req of reqs) {
      if (!isApproved(req)) {
        return false;
      }
    }
    
    return true;
  };

  const scrollBoard = (direction) => {
    if (scrollRef.current) {
      const scrollAmount = direction === 'left' ? -304 : 304; 
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const getMissingRequirements = (subject) => {
    let missingInfo = [];
    const { reqCr, reqs } = getEffectiveRequirements(subject);

    if (reqCr > 0 && totalCredits < reqCr) {
      missingInfo.push(`Tener ${reqCr} U.C.`);
    }
    for (let reqCode of reqs) {
      if (!isApproved(reqCode)) {
        const prereq = pensum.find(s => s.code === reqCode);
        if (prereq) {
          missingInfo.push(`Aprobar ${prereq.name}`);
        } else {
          const electivePrereq = findElectiveDetails(reqCode, null, customElectives);
          if (electivePrereq) {
             missingInfo.push(`Aprobar ${electivePrereq.name}`);
          } else {
             missingInfo.push(`Aprobar materia cód. ${reqCode}`);
          }
        }
      }
    }
    return missingInfo;
  };

  const toggleSubject = (code) => {
    if (isMobileViewport) {
      setHoveredSubject(null);
    }
    setApprovedSubjects(prev => {
      if (prev.includes(code)) {
        if (getApprovedDependents(code).length > 0) {
          return prev;
        }
        return prev.filter(c => c !== code);
      } else {
        return [...prev, code];
      }
    });
  };

  const clearData = () => {
    if (window.confirm('¿Estás seguro de que deseas borrar todo tu progreso?')) {
      setApprovedSubjects([]);
      setChosenElectives({});
      setCustomElectives({});
      localStorage.clear();
      window.location.reload();
    }
  };

  useEffect(() => {
    localStorage.setItem('approved_subjects', JSON.stringify(approvedSubjects));
  }, [approvedSubjects]);

  useEffect(() => {
    localStorage.setItem('selected_specialty', selectedSpecialty);
  }, [selectedSpecialty]);

  useEffect(() => {
    localStorage.setItem('chosen_electives', JSON.stringify(chosenElectives));
  }, [chosenElectives]);

  useEffect(() => {
    localStorage.setItem('custom_electives', JSON.stringify(customElectives));
  }, [customElectives]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mediaQuery = window.matchMedia('(max-width: 768px)');
    const handleChange = (event) => {
      setIsMobileViewport(event.matches);
    };
    setIsMobileViewport(mediaQuery.matches);

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    mediaQuery.addListener?.(handleChange);
    return () => mediaQuery.removeListener?.(handleChange);
  }, []);

  const effectiveLayout = isMobileViewport ? 'horizontal' : layout;

  const handleLayoutChange = (nextLayout) => {
    setLayout(nextLayout);
    localStorage.setItem('board_layout', nextLayout);
  };

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (typeof el.scrollTo === 'function') {
      el.scrollTo({ left: 0, top: 0, behavior: 'instant' });
    }
    el.scrollLeft = 0;
    el.scrollTop = 0;
  }, [effectiveLayout]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mediaQuery = window.matchMedia('(prefers-color-scheme: light)');
    const handleChange = (event) => {
      setSystemTheme(event.matches ? 'light' : 'dark');
    };
    setSystemTheme(mediaQuery.matches ? 'light' : 'dark');

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    mediaQuery.addListener?.(handleChange);
    return () => mediaQuery.removeListener?.(handleChange);
  }, []);

  const resolvedTheme = theme === 'system' ? systemTheme : theme;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    localStorage.setItem('app_theme', theme);
  }, [theme, resolvedTheme]);

  useEffect(() => {
    if (!showLinks) {
      setHoveredSubject(null);
    }
  }, [showLinks]);

  const toggleLinks = () => {
    setShowLinks(prev => {
      const next = !prev;
      localStorage.setItem('show_prereq_links', String(next));
      return next;
    });
  };

  const handleElectiveChoice = (code, value) => {
    setChosenElectives(prev => ({ ...prev, [code]: value }));
  };

  const handleSaveCustomElective = (slotCode, electiveObj) => {
    setCustomElectives(prev => ({ ...prev, [electiveObj.code]: electiveObj }));
    setChosenElectives(prev => ({ ...prev, [slotCode]: electiveObj.code }));
    setCustomElectiveSlot(null);
  };

  const exportData = () => {
    const data = {
      selectedSpecialty,
      approvedSubjects,
      chosenElectives,
      customElectives,
      version: "1.2",
      exportDate: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tracker_${selectedSpecialty.replace(/\s+/g, '_').toLowerCase()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importData = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (data.approvedSubjects && Array.isArray(data.approvedSubjects)) {
          if (data.selectedSpecialty && specialtiesList.includes(data.selectedSpecialty)) {
            setSelectedSpecialty(data.selectedSpecialty);
          }
          if (data.chosenElectives) {
            setChosenElectives(data.chosenElectives);
          }
          setCustomElectives(
            data.customElectives && typeof data.customElectives === 'object'
              ? data.customElectives
              : {}
          );
          setApprovedSubjects(data.approvedSubjects);
        } else {
          alert('Error: El archivo no contiene un formato de progreso válido.');
        }
      } catch (err) {
        alert('Error al procesar el archivo JSON.');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const openTranscriptModal = () => {
    setTranscriptModalError('');
    setIsTranscriptModalOpen(true);
  };

  const closeTranscriptModal = () => {
    if (isImportingTranscript) return;
    setTranscriptModalError('');
    setIsTranscriptModalOpen(false);
  };

  const importTranscript = async (file) => {
    if (!file) return;

    setTranscriptModalError('');
    setTranscriptNotice(null);
    setTranscriptProgress({
      message: `Leyendo archivo "${file.name}"...`,
      detail: 'Preparando lectura del kardex en PDF',
      percent: 10,
    });

    try {
      const text = await extractTextFromPdfFile(file, (step) => {
        setTranscriptProgress({
          message: step.message,
          detail: `Procesando ${file.name}`,
          percent: step.percent ?? 30,
        });
      });

      setTranscriptProgress({
        message: 'Analizando materias aprobadas, electivas y especialidad...',
        detail: 'Mapeando códigos del kardex con el pensum UCV',
        percent: 90,
      });

      const result = parseAndMapTranscript(text, selectedSpecialty);

      setSelectedSpecialty(result.selectedSpecialty);
      setCustomElectives(result.customElectives || {});
      setChosenElectives(result.chosenElectives);
      setApprovedSubjects(result.approvedSubjects);

      const customCount = Object.keys(result.customElectives || {}).length;
      const summaryParts = [
        `Especialidad: ${result.selectedSpecialty}`,
        `${result.approvedCount} materias aprobadas (${result.totalCredits} U.C.)`,
      ];
      if (customCount > 0) {
        summaryParts.push(
          `${customCount} electiva${customCount === 1 ? '' : 's'} personalizada${customCount === 1 ? '' : 's'}`
        );
      }
      if (result.inProgressCount > 0) {
        summaryParts.push(`${result.inProgressCount} en curso`);
      }

      const details =
        result.unmatchedCourses.length > 0
          ? `Materias no mapeadas en el pensum: ${result.unmatchedCourses
              .map((c) => `${c.code} (${c.name})`)
              .join(', ')}`
          : null;

      setTranscriptNotice({
        type: 'success',
        message: `Kardex analizado — ${summaryParts.join(' · ')}.`,
        details,
      });
      setIsTranscriptModalOpen(false);
    } catch (err) {
      setTranscriptModalError(
        err?.message ||
          'No se pudo analizar el archivo PDF. Verifica que sea un kardex UCV válido.'
      );
    } finally {
      setTranscriptProgress(null);
    }
  };

  // Group subjects by Semester (1 to 10)
  const semesters = Array.from({ length: 10 }, (_, i) => i + 1);

  const getSubjectsForSemester = (sem) => {
    return pensum.filter(subject => {
      if (subject.common && subject.semester === sem) return true;
      if (subject.specialties && subject.specialties[selectedSpecialty] === sem) return true;
      return false;
    });
  };

  const visibleSubjects = useMemo(() => {
    return pensum.filter(
      subject => subject.common || subject.specialties?.[selectedSpecialty] !== undefined
    );
  }, [selectedSpecialty]);

  const getApprovedDependents = (code) => {
    if (!isApproved(code)) return [];
    const satisfiedCodes = new Set([code]);
    if (chosenElectives[code]) {
      satisfiedCodes.add(chosenElectives[code]);
    }

    const dependents = [];
    for (const other of visibleSubjects) {
      if (other.code === code) continue;
      if (!isApproved(other.code)) continue;

      const { reqs } = getEffectiveRequirements(other);
      if (reqs.some(req => satisfiedCodes.has(req))) {
        const chosenOtherCode = chosenElectives[other.code];
        const chosenOtherObj = chosenOtherCode
          ? findElectiveDetails(chosenOtherCode, null, customElectives)
          : null;
        dependents.push(chosenOtherObj?.name || other.name);
      }
    }
    return dependents;
  };

  const prereqEdges = useMemo(() => {
    return buildPrerequisiteEdges(
      visibleSubjects,
      chosenElectives,
      getEffectiveRequirements,
      isApproved
    );
  }, [visibleSubjects, chosenElectives, approvedSubjects, selectedSpecialty, customElectives]);

  const relatedNodes = useMemo(() => {
    if (!showLinks || !hoveredSubject) {
      return getRelatedNodes(null, prereqEdges);
    }
    return getRelatedNodes(hoveredSubject, prereqEdges);
  }, [showLinks, hoveredSubject, prereqEdges]);

  const getLinkHighlight = (code) => {
    if (!showLinks || !hoveredSubject) return null;
    if (code === hoveredSubject) return 'source';
    if (relatedNodes.prereqMetCodes.has(code)) return 'prereq-met';
    if (relatedNodes.prereqMissingCodes.has(code)) return 'prereq-missing';
    if (relatedNodes.dependentCodes.has(code)) return 'dependent';
    return 'dimmed';
  };

  const renderSemesterGrid = (sem) => {
    const subjects = getSubjectsForSemester(sem);
    if (subjects.length === 0) return null;
    let semUc = subjects.reduce((sum, s) => sum + s.uc, 0);

    return (
      <div key={sem} className={`semester-col ${sem >= 8 ? 'specialty-semester' : ''}`}>
        <div className="semester-header">
          <div className="semester-title-group">
            <h2>Semestre {sem}</h2>
            {sem >= 8 ? (
              <span className="specialty-badge">{selectedSpecialty}</span>
            ) : (
              <span className="specialty-badge basic-cycle">Ciclo Básico</span>
            )}
          </div>
          <span className="semester-uc">{semUc} U.C.</span>
        </div>
        <div className="semester-subjects">
          {subjects.map(subject => {
            const approved = isApproved(subject.code);
            const available = isAvailable(subject);
            const missing = (!approved && !available) ? getMissingRequirements(subject) : [];
            
            // Elective Logic - Robust detection
            const isHumanistic = subject.code.startsWith('ELH');
            const isTechnical = subject.code.startsWith('ELE_') || 
                                subject.name.toLowerCase().includes('electiva técnica');
            
            // Case-insensitive specialty matching
            const techKey = Object.keys(electiveOptions.technical).find(
              k => k.toLowerCase() === selectedSpecialty.toLowerCase()
            );
            const techOptions = techKey ? electiveOptions.technical[techKey] : [];
            
            const baseOptions = isHumanistic ? electiveOptions.humanistic : 
                                isTechnical ? techOptions : null;
            const slotType = isHumanistic ? 'humanistic' : isTechnical ? 'technical' : null;
            const customForSlot = slotType
              ? Object.values(customElectives).filter(
                  (c) =>
                    c.type === slotType &&
                    !(baseOptions || []).some((opt) => opt.code === c.code)
                )
              : [];
            const options = baseOptions ? [...baseOptions, ...customForSlot] : null;

            const chosenCode = chosenElectives[subject.code];
            const chosenElectiveObj = findElectiveDetails(chosenCode, options, customElectives);
            const blockedBy = approved ? getApprovedDependents(subject.code) : [];

            return (
              <SubjectCard 
                key={subject.code} 
                subject={subject} 
                approved={approved} 
                available={available} 
                missing={missing}
                blockedBy={blockedBy}
                chosenElectiveName={chosenElectiveObj?.name}
                chosenElectiveCode={chosenCode}
                chosenElectiveUc={chosenElectiveObj?.uc}
                onElectiveChange={(val) => handleElectiveChoice(subject.code, val)}
                onRequestCustomElective={
                  options && options.length > 0 ? () => setCustomElectiveSlot(subject) : undefined
                }
                electiveOptions={options && options.length > 0 ? options : null}
                linkHighlight={getLinkHighlight(subject.code)}
                isMobile={isMobileViewport && showLinks}
                onTapFocus={
                  isMobileViewport && showLinks
                    ? (code) => setHoveredSubject(prev => (prev === code ? null : code))
                    : undefined
                }
                onMouseEnter={
                  !isMobileViewport && showLinks ? () => setHoveredSubject(subject.code) : undefined
                }
                onMouseLeave={
                  !isMobileViewport && showLinks
                    ? () => setHoveredSubject(prev => (prev === subject.code ? null : prev))
                    : undefined
                }
                onClick={toggleSubject} 
              />
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="app-container">
      <Header 
        specialtiesList={specialtiesList}
        selectedSpecialty={selectedSpecialty}
        onSpecialtyChange={setSelectedSpecialty}
        totalCredits={totalCredits}
        onExport={exportData}
        onImport={importData}
        onOpenTranscriptModal={openTranscriptModal}
        isImportingTranscript={isImportingTranscript}
        onClear={clearData}
        layout={effectiveLayout}
        onLayoutChange={handleLayoutChange}
        theme={theme}
        resolvedTheme={resolvedTheme}
        onThemeChange={setTheme}
        showLinks={showLinks}
        onToggleLinks={toggleLinks}
      />

      <TranscriptUploadModal
        isOpen={isTranscriptModalOpen}
        onClose={closeTranscriptModal}
        onFileSelect={importTranscript}
        progress={transcriptProgress}
        externalError={transcriptModalError}
      />

      <CustomElectiveModal
        slot={customElectiveSlot}
        onClose={() => setCustomElectiveSlot(null)}
        onSave={handleSaveCustomElective}
      />

      <div
        className={`links-legend-bar ${showLinks ? '' : 'is-hidden'}`}
        aria-hidden={!showLinks}
        data-testid="links-legend"
      >
        <div className="links-legend-inner">
          <span className="links-legend-item">
            <span className="legend-line prereq-met" /> Requisito aprobado
          </span>
          <span className="links-legend-item">
            <span className="legend-line prereq-missing" /> Requisito pendiente
          </span>
          <span className="links-legend-item">
            <span className="legend-line dependent" /> Desbloquea materia
          </span>
          <span className="links-legend-hint">
            Pasa el cursor sobre una materia para resaltar sus enlaces
          </span>
        </div>
      </div>

      {transcriptNotice && (
        <div
          className={`transcript-banner glass ${transcriptNotice.type}`}
          role="status"
          data-testid="transcript-banner"
        >
          <div className="transcript-banner-content">
            <span>{transcriptNotice.message}</span>
            {transcriptNotice.details && (
              <small className="transcript-banner-details">{transcriptNotice.details}</small>
            )}
          </div>
          <button
            type="button"
            className="transcript-banner-close"
            onClick={() => setTranscriptNotice(null)}
            aria-label="Cerrar notificación"
          >
            ✕
          </button>
        </div>
      )}

      <div className={`board-wrapper layout-${effectiveLayout}`} data-testid="board-wrapper">
        {effectiveLayout === 'horizontal' && (
          <SliderButton direction="left" onClick={() => scrollBoard('left')} />
        )}

        <main
          className="board-container"
          ref={scrollRef}
          onClick={isMobileViewport && hoveredSubject ? () => setHoveredSubject(null) : undefined}
        >
          <div className="semesters-grid" ref={gridRef}>
            <PrerequisiteLinks
              containerRef={gridRef}
              scrollContainerRef={scrollRef}
              edges={prereqEdges}
              layout={effectiveLayout}
              hoveredCode={showLinks ? hoveredSubject : null}
              enabled={showLinks}
              renderKey={`${selectedSpecialty}-${effectiveLayout}-${approvedSubjects.length}-${Object.keys(chosenElectives).length}`}
            />
            <div className="basic-cycle-group">
              {semesters.filter(s => s < 8).map(sem => renderSemesterGrid(sem))}
            </div>
            <div className="specialty-group">
              {semesters.filter(s => s >= 8).map(sem => renderSemesterGrid(sem))}
            </div>
          </div>
        </main>
        
        {effectiveLayout === 'horizontal' && (
          <SliderButton direction="right" onClick={() => scrollBoard('right')} />
        )}
      </div>
    </div>
  );
}

export default App;
