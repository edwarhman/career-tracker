import { pensum, specialtiesList, electiveOptions } from '../data/pensum.js';

const NON_PASSING_OBSERVATIONS = [
  'RETIRADA',
  'NO ASISTIO',
  'ABANDONADA',
  'REPROBADA',
  'APLAZADA',
  'ANULADA',
  'EN CURSO',
  'INSCRITA',
];

const COMPLETED_COURSE_REGEX =
  /^\s*(\d{7,9})\s+(.+)\s+([A-Z0-9]{1,3})\s+(\d{1,2})\s+(\d{1,2}|AP|EQ|EX)\s+([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9\s./-]*)\s*$/i;

const IN_PROGRESS_COURSE_REGEX =
  /^\s*(\d{7,9})\s+(.+?)\s+([A-Z0-9]{1,3})\s+(\d{1,2})\s*$/i;

const PERIOD_REGEX = /^\s*PERIODO\s+(\d{4}-\d)\b/i;
const IN_PROGRESS_SECTION_REGEX =
  /A\s*S\s*I\s*G\s*N\s*A\s*T\s*U\s*R\s*A\s*S\s+E\s*N\s+C\s*U\s*R\s*S\s*O|PERIODO\s+ACTUAL\s+EN\s+CURSO/i;
const SUMMARY_SECTION_REGEX =
  /S\s*U\s*M\s*A\s*R\s*I\s*O\s+D\s*E\s*L\s+E\s*X\s*P\s*E\s*D\s*I\s*E\s*N\s*T\s*E|\bFINKARDEX\b/i;

export function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

export function detectSpecialty(text) {
  const match = String(text || '').match(/CARRERA\s*:\s*([^\n\r]+)/i);
  if (!match) return null;

  const rawLine = match[1].split(/CONDICION|GUIA/i)[0];
  const normalized = normalizeText(rawLine);

  if (normalized.includes('POTENCIA')) return 'Potencia';
  if (normalized.includes('ELECTRONICA') || normalized.includes('CONTROL')) {
    return 'Electrónica y Control';
  }
  if (normalized.includes('COMUNICACION') || normalized.includes('TELECOMUNICACION')) {
    return 'Comunicaciones';
  }
  if (normalized.includes('INDUSTRIAL')) return 'Industrial';

  return null;
}

export function isPassingAttempt(gradeRaw, observationRaw) {
  const grade = normalizeText(gradeRaw);
  const observation = normalizeText(observationRaw);

  if (NON_PASSING_OBSERVATIONS.some((term) => observation.includes(term))) {
    return false;
  }

  if (/^\d{1,2}$/.test(grade)) {
    const numericGrade = Number(grade);
    if (numericGrade >= 10 && numericGrade <= 20) {
      return true;
    }
  }

  if (grade === 'AP' || grade === 'EQ' || grade === 'EX') {
    return true;
  }

  if (
    observation.includes('EQUIVALENCIA') ||
    (observation.includes('APROBAD') && !observation.includes('NO APROBAD'))
  ) {
    return true;
  }

  return false;
}

const SMALL_WORDS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'o', 'en', 'a', 'para', 'con', 'por']);
const ROMAN_NUMERALS = new Set(['I', 'II', 'III', 'IV', 'V', 'VI']);

export function formatCourseName(rawName) {
  const cleaned = String(rawName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';

  return cleaned
    .split(' ')
    .map((word, index) => {
      const upper = word.toUpperCase();
      if (ROMAN_NUMERALS.has(upper)) return upper;
      const lower = word.toLowerCase();
      if (index > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

export function findElectiveDetails(code, preferredOptions = null, customElectives = null) {
  if (!code) return null;

  if (preferredOptions) {
    const preferredMatch = preferredOptions.find((opt) => opt.code === code);
    if (preferredMatch) return preferredMatch;
  }

  const humanisticMatch = electiveOptions.humanistic.find((opt) => opt.code === code);
  if (humanisticMatch) return humanisticMatch;

  for (const pool of Object.values(electiveOptions.technical)) {
    const techMatch = pool.find((opt) => opt.code === code);
    if (techMatch) return techMatch;
  }

  const pensumMatch = pensum.find((s) => s.code === code);
  if (pensumMatch) return pensumMatch;

  if (customElectives && customElectives[code]) {
    return customElectives[code];
  }

  return null;
}

export function parseTranscriptText(text) {
  const lines = String(text || '').split(/\r?\n/);
  const detectedSpecialty = detectSpecialty(text);

  const studentMatch = String(text || '').match(/ESTUDIANTE\s*:\s*([^\n\r]+?)(?:\s+CARNET\s*:|$)/i);
  const studentName = studentMatch ? studentMatch[1].trim() : null;

  let section = 'history';
  let currentPeriod = null;

  const historyAttempts = [];
  const approvedByCode = new Map();
  const inProgressByCode = new Map();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (SUMMARY_SECTION_REGEX.test(line)) {
      section = 'summary';
      continue;
    }

    if (IN_PROGRESS_SECTION_REGEX.test(line)) {
      section = 'in_progress';
      continue;
    }

    if (section === 'history') {
      const periodMatch = line.match(PERIOD_REGEX);
      if (periodMatch) {
        currentPeriod = periodMatch[1];
        continue;
      }

      const courseMatch = line.match(COMPLETED_COURSE_REGEX);
      if (courseMatch) {
        const [, fullCode, name, sec, ucStr, gradeRaw, observation] = courseMatch;
        const code = fullCode.slice(-4);
        const uc = Number(ucStr);
        const passed = isPassingAttempt(gradeRaw, observation);

        const record = {
          fullCode,
          code,
          name: name.trim(),
          section: sec,
          uc,
          grade: /^\d{1,2}$/.test(gradeRaw) ? Number(gradeRaw) : normalizeText(gradeRaw),
          observation: observation.trim(),
          period: currentPeriod,
          passed,
        };

        historyAttempts.push(record);
        if (passed && !approvedByCode.has(code)) {
          approvedByCode.set(code, record);
        }
      }
    } else if (section === 'in_progress') {
      const inProgressMatch = line.match(IN_PROGRESS_COURSE_REGEX);
      if (inProgressMatch) {
        const [, fullCode, name, sec, ucStr] = inProgressMatch;
        const code = fullCode.slice(-4);
        if (!inProgressByCode.has(code)) {
          inProgressByCode.set(code, {
            fullCode,
            code,
            name: name.trim(),
            section: sec,
            uc: Number(ucStr),
          });
        }
      }
    }
  }

  return {
    studentName,
    detectedSpecialty,
    historyAttempts,
    approvedCourses: Array.from(approvedByCode.values()),
    inProgressCourses: Array.from(inProgressByCode.values()),
  };
}

export function mapTranscriptToTracker(parsed, fallbackSpecialty = specialtiesList[0]) {
  const selectedSpecialty =
    parsed.detectedSpecialty && specialtiesList.includes(parsed.detectedSpecialty)
      ? parsed.detectedSpecialty
      : fallbackSpecialty;

  const allPensumByCode = new Map(pensum.map((subject) => [subject.code, subject]));

  const directSubjectCodes = new Set(
    pensum
      .filter(
        (subject) =>
          (subject.common || subject.specialties?.[selectedSpecialty] !== undefined) &&
          !subject.code.startsWith('ELH') &&
          !subject.code.startsWith('ELE_')
      )
      .map((subject) => subject.code)
  );

  const humanisticSlots = pensum
    .filter((subject) => subject.code.startsWith('ELH'))
    .sort((a, b) => a.semester - b.semester || a.code.localeCompare(b.code));

  const technicalSlots = pensum
    .filter(
      (subject) =>
        subject.code.startsWith('ELE_') &&
        subject.specialties?.[selectedSpecialty] !== undefined
    )
    .sort(
      (a, b) =>
        a.specialties[selectedSpecialty] - b.specialties[selectedSpecialty] ||
        a.code.localeCompare(b.code)
    );

  const humanisticPoolCodes = new Set(electiveOptions.humanistic.map((opt) => opt.code));
  const specialtyTechPoolCodes = new Set(
    (electiveOptions.technical[selectedSpecialty] || []).map((opt) => opt.code)
  );
  const allTechPoolCodes = new Set(
    Object.values(electiveOptions.technical)
      .flat()
      .map((opt) => opt.code)
  );

  const approvedSubjects = [];
  const chosenElectives = {};
  const customElectives = {};

  const approvedHumanistic = [];
  const preferredTechElectives = [];
  const secondaryTechElectives = [];
  const otherCourses = [];
  const unmatchedCourses = [];

  const registerCustomIfUnknown = (course, type) => {
    if (!findElectiveDetails(course.code)) {
      customElectives[course.code] = {
        code: course.code,
        name: formatCourseName(course.name) || course.code,
        uc: course.uc || (type === 'humanistic' ? 2 : 4),
        type,
        reqs: [],
        reqCr: 0,
      };
    }
  };

  for (const course of parsed.approvedCourses) {
    const { code } = course;

    if (directSubjectCodes.has(code)) {
      approvedSubjects.push(code);
    } else if (
      humanisticPoolCodes.has(code) ||
      ((code.startsWith('01') || code.startsWith('09')) && !allPensumByCode.has(code))
    ) {
      approvedHumanistic.push(course);
    } else if (specialtyTechPoolCodes.has(code)) {
      preferredTechElectives.push(course);
    } else if (
      allTechPoolCodes.has(code) ||
      allPensumByCode.has(code) ||
      code.startsWith('2')
    ) {
      secondaryTechElectives.push(course);
    } else {
      otherCourses.push(course);
    }
  }

  // Assign humanistic electives deterministically to ELH1, ELH2, ...
  let humSlotIndex = 0;
  for (const course of approvedHumanistic) {
    const slot = humanisticSlots[humSlotIndex];
    if (slot) {
      registerCustomIfUnknown(course, 'humanistic');
      chosenElectives[slot.code] = course.code;
      approvedSubjects.push(slot.code);
      humSlotIndex += 1;
    } else {
      unmatchedCourses.push(course);
    }
  }

  // Assign technical electives deterministically (specialty pool first, then cross-specialty)
  const techCandidates = [...preferredTechElectives, ...secondaryTechElectives];
  let techSlotIndex = 0;

  for (const course of techCandidates) {
    const slot = technicalSlots[techSlotIndex];
    if (slot) {
      registerCustomIfUnknown(course, 'technical');
      chosenElectives[slot.code] = course.code;
      approvedSubjects.push(slot.code);
      techSlotIndex += 1;
    } else if (allPensumByCode.has(course.code)) {
      // Preserve approved cross-specialty subjects from pensum so credits and specialty switching stay accurate
      approvedSubjects.push(course.code);
    } else {
      unmatchedCourses.push(course);
    }
  }

  // Assign unrecognized courses from other schools/faculties to remaining free elective slots
  for (const course of otherCourses) {
    const freeTechSlot = technicalSlots[techSlotIndex];
    const freeHumSlot = humanisticSlots[humSlotIndex];

    if (freeTechSlot && course.uc >= 3) {
      registerCustomIfUnknown(course, 'technical');
      chosenElectives[freeTechSlot.code] = course.code;
      approvedSubjects.push(freeTechSlot.code);
      techSlotIndex += 1;
    } else if (freeHumSlot) {
      registerCustomIfUnknown(course, 'humanistic');
      chosenElectives[freeHumSlot.code] = course.code;
      approvedSubjects.push(freeHumSlot.code);
      humSlotIndex += 1;
    } else {
      unmatchedCourses.push(course);
    }
  }

  // Compute total credits using the same rule as App.jsx (including customElectives U.C.)
  let totalCredits = 0;
  for (const code of approvedSubjects) {
    const subject = allPensumByCode.get(code);
    if (subject) {
      const chosenCode = chosenElectives[code];
      const chosenObj = chosenCode
        ? findElectiveDetails(chosenCode, null, customElectives)
        : null;
      totalCredits += chosenObj?.uc ?? subject.uc;
    }
  }

  return {
    selectedSpecialty,
    approvedSubjects,
    chosenElectives,
    customElectives,
    totalCredits,
    approvedCount: parsed.approvedCourses.length,
    inProgressCount: parsed.inProgressCourses.length,
    unmatchedCourses,
    studentName: parsed.studentName,
  };
}

export function parseAndMapTranscript(text, fallbackSpecialty = specialtiesList[0]) {
  const parsed = parseTranscriptText(text);

  if (parsed.historyAttempts.length === 0 && parsed.inProgressCourses.length === 0) {
    throw new Error(
      'No se reconocieron materias de un kardex de la Facultad de Ingeniería UCV en el PDF.'
    );
  }

  return mapTranscriptToTracker(parsed, fallbackSpecialty);
}
