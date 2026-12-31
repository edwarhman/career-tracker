import React, { useState, useMemo, useRef, useEffect } from 'react';
import { pensum, specialtiesList, electiveOptions } from './data/pensum';
import SubjectCard from './components/SubjectCard';
import Header from './components/Header';
import SliderButton from './components/SliderButton';
import TranscriptUploadModal from './components/TranscriptUploadModal';
import { extractTextFromPdfFile } from './utils/pdfExtractor';
import { parseAndMapTranscript, findElectiveDetails } from './utils/transcriptParser';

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
  const [layout, setLayout] = useState(() => {
    const saved = localStorage.getItem('board_layout');
    return saved === 'horizontal' ? 'horizontal' : 'vertical';
  });
  const [isTranscriptModalOpen, setIsTranscriptModalOpen] = useState(false);
  const [transcriptProgress, setTranscriptProgress] = useState(null);
  const [transcriptNotice, setTranscriptNotice] = useState(null);
  const isImportingTranscript = Boolean(transcriptProgress);
  const scrollRef = useRef(null);

  // Calculate total credits
  const totalCredits = useMemo(() => {
    let uc = 0;
    approvedSubjects.forEach(code => {
      const subject = pensum.find(s => s.code === code);
      if (subject) {
        const chosenCode = chosenElectives[code];
        const chosenObj = chosenCode ? findElectiveDetails(chosenCode) : null;
        uc += chosenObj?.uc ?? subject.uc;
      }
    });
    return uc;
  }, [approvedSubjects, chosenElectives]);

  const isApproved = (code) => {
    if (approvedSubjects.includes(code)) return true;
    // Check if the code is a specific elective chosen in an approved slot
    return Object.entries(chosenElectives).some(([slotCode, chosenCode]) => 
      chosenCode === code && approvedSubjects.includes(slotCode)
    );
  };

  const getEffectiveRequirements = (subjectSlot) => {
    let reqCr = subjectSlot.reqCr || 0;
    let reqs = [...(subjectSlot.reqs || [])];

    const chosenCode = chosenElectives[subjectSlot.code];
    if (chosenCode) {
      const isHumanistic = subjectSlot.code.startsWith('ELH');
      // Case-insensitive specialty matching
      const techKey = Object.keys(electiveOptions.technical).find(
        k => k.toLowerCase() === selectedSpecialty.toLowerCase()
      );
      const pool = isHumanistic ? electiveOptions.humanistic : 
                   (techKey ? electiveOptions.technical[techKey] : []);
      
      const specific = pool?.find(opt => opt.code === chosenCode);
      if (specific) {
        reqCr = Math.max(reqCr, specific.reqCr || 0);
        if (specific.reqs) {
          reqs = [...new Set([...reqs, ...specific.reqs])];
        }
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
          // Check if it's an elective code
          const allTechnical = Object.values(electiveOptions.technical).flat();
          const electivePrereq = [...electiveOptions.humanistic, ...allTechnical].find(e => e.code === reqCode);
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
    setApprovedSubjects(prev => {
      if (prev.includes(code)) {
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
    localStorage.setItem('board_layout', layout);
  }, [layout]);

  const handleElectiveChoice = (code, value) => {
    setChosenElectives(prev => ({ ...prev, [code]: value }));
  };

  const exportData = () => {
    const data = {
      selectedSpecialty,
      approvedSubjects,
      chosenElectives,
      version: "1.1",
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

  const importTranscript = async (file) => {
    if (!file) return;

    setIsTranscriptModalOpen(false);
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
      setChosenElectives(result.chosenElectives);
      setApprovedSubjects(result.approvedSubjects);

      const summaryParts = [
        `Especialidad: ${result.selectedSpecialty}`,
        `${result.approvedCount} materias aprobadas (${result.totalCredits} U.C.)`,
      ];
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
    } catch (err) {
      setTranscriptNotice({
        type: 'error',
        message:
          err?.message ||
          'No se pudo analizar el archivo PDF. Verifica que sea un kardex UCV válido.',
      });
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
            
            const options = isHumanistic ? electiveOptions.humanistic : 
                            isTechnical ? techOptions : null;

            const chosenCode = chosenElectives[subject.code];
            const chosenElectiveObj = findElectiveDetails(chosenCode, options);

            return (
              <SubjectCard 
                key={subject.code} 
                subject={subject} 
                approved={approved} 
                available={available} 
                missing={missing}
                chosenElectiveName={chosenElectiveObj?.name}
                chosenElectiveCode={chosenCode}
                chosenElectiveUc={chosenElectiveObj?.uc}
                onElectiveChange={(val) => handleElectiveChoice(subject.code, val)}
                electiveOptions={options && options.length > 0 ? options : null}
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
        onOpenTranscriptModal={() => setIsTranscriptModalOpen(true)}
        isImportingTranscript={isImportingTranscript}
        onClear={clearData}
        layout={layout}
        onLayoutChange={setLayout}
      />

      <TranscriptUploadModal
        isOpen={isTranscriptModalOpen}
        onClose={() => setIsTranscriptModalOpen(false)}
        onFileSelect={importTranscript}
      />

      {transcriptProgress && (
        <div
          className="transcript-banner glass loading"
          role="status"
          aria-live="polite"
          data-testid="transcript-progress"
        >
          <div className="transcript-progress-row">
            <span className="transcript-spinner" aria-hidden="true" />
            <div className="transcript-banner-content">
              <span>{transcriptProgress.message}</span>
              {transcriptProgress.detail && (
                <small className="transcript-banner-details">{transcriptProgress.detail}</small>
              )}
            </div>
            <span className="transcript-progress-percent">{transcriptProgress.percent}%</span>
          </div>
          <div className="transcript-progress-track" aria-hidden="true">
            <div
              className="transcript-progress-fill"
              style={{ width: `${transcriptProgress.percent}%` }}
            />
          </div>
        </div>
      )}

      {transcriptNotice && !transcriptProgress && (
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

      <div className={`board-wrapper layout-${layout}`} data-testid="board-wrapper">
        {layout === 'horizontal' && (
          <SliderButton direction="left" onClick={() => scrollBoard('left')} />
        )}

        <main className="board-container" ref={scrollRef}>
          <div className="semesters-grid">
            <div className="basic-cycle-group">
              {semesters.filter(s => s < 8).map(sem => renderSemesterGrid(sem))}
            </div>
            <div className="specialty-group">
              {semesters.filter(s => s >= 8).map(sem => renderSemesterGrid(sem))}
            </div>
          </div>
        </main>
        
        {layout === 'horizontal' && (
          <SliderButton direction="right" onClick={() => scrollBoard('right')} />
        )}
      </div>
    </div>
  );
}

export default App;
