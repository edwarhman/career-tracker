import { describe, it, expect } from 'vitest';
import {
  detectSpecialty,
  isPassingAttempt,
  parseTranscriptText,
  parseAndMapTranscript,
} from './transcriptParser';

const SAMPLE_TRANSCRIPT = `
UNIVERSIDAD CENTRAL DE VENEZUELA PAGINA: 1
FACULTAD DE INGENIERIA FECHA :15/12/2026 15:29
CONTROL DE ESTUDIOS - PREGRADO (www.ing.ucv.ve)
*** COPIA DEL EXPEDIENTE ***
ESTUDIANTE: PEREZ JUAN CARNET: 12345678
CARRERA : ELECTRICA (POTENCIA) CONDICION ACADEMICA: REGULAR
--------------------------------------------------------------------------------
PERIODO 2015-1 #1-2015
080000012 INTRODUCCION A LA INGENIERIA 9 2 10 FINAL
080000183 LENGUA Y COMUNICACION 8 2 08 FINAL
080000251 CALCULO I 10 5 02 REPARACION
080000331 FISICA GENERAL I 7 5 03 FINAL
080000551 GEOMETRIA DESCRIPTIVA I 8 5 00 RETIRADA
PERIODO 2015-3 * #2-2015
080000183 LENGUA Y COMUNICACION 17 2 0 RETIRADA
080000251 CALCULO I 2 5 10 FINAL
080000331 FISICA GENERAL I 14 5 10 FINAL
PERIODO 2019-1 #1-2019
080000101 INGLES I 1 3 16 FINAL
080000183 LENGUA Y COMUNICACION 3 2 15 FINAL
080000551 GEOMETRIA DESCRIPTIVA I 4 5 14 FINAL
PERIODO 2022-3 #2-2022
080000106 INGLES CONVERSACIONAL I 1 3 17 FINAL
PERIODO 2025-2 #I-2025
080202266 INSTRUMENTACION Y CONT.INDUST 1 4 15 FINAL
PERIODO 2025-3 * #2-2025
080202223 SIST.DE CONTROL II 1994 1 4 14 FINAL
080202345 SISTEMAS DE POTENCIA I 1 3 20 FINAL
PERIODO 2026-1 #1-2026
080202315 MAQUINAS ELECTRICAS I 1 6 14 FINAL
--------------------------------------------------------------------------------
PERIODO ACTUAL EN CURSO: 2027-1 *** Nro. de Inscripcion: 209
--------------------------------------------------------------------------------
A S I G N A T U R A S E N C U R S O
CODIGO DESCRIPCION SEC U.C. Observaciones
--------------------------------------------------------------------------------
080202316 MAQUINAS ELECTRICAS II 1 5
080202520 EJERC.PROFESIONAL Y GERENCIA 1 4
--------------------------------------------------------------------------------
S U M A R I O D E L E X P E D I E N T E
Aprobadas 11 42
`;

describe('transcriptParser', () => {
  describe('detectSpecialty', () => {
    it('detects all four UCV Electrical Engineering specialties deterministically', () => {
      expect(detectSpecialty('CARRERA : ELECTRICA (POTENCIA) CONDICION ACADEMICA: REGULAR')).toBe('Potencia');
      expect(detectSpecialty('CARRERA : ELECTRICA (ELECTRONICA) CONDICION ACADEMICA: REGULAR')).toBe('Electrónica y Control');
      expect(detectSpecialty('CARRERA : ELECTRICA (CONTROL) CONDICION ACADEMICA: REGULAR')).toBe('Electrónica y Control');
      expect(detectSpecialty('CARRERA : ELECTRICA (COMUNICACIONES) CONDICION ACADEMICA: REGULAR')).toBe('Comunicaciones');
      expect(detectSpecialty('CARRERA : ELECTRICA (TELECOMUNICACIONES)')).toBe('Comunicaciones');
      expect(detectSpecialty('CARRERA : ELECTRICA (INDUSTRIAL)')).toBe('Industrial');
      expect(detectSpecialty('SIN INFORMACION DE CARRERA')).toBeNull();
    });
  });

  describe('isPassingAttempt', () => {
    it('distinguishes passing grades, equivalences, and non-passing records', () => {
      expect(isPassingAttempt('10', 'FINAL')).toBe(true);
      expect(isPassingAttempt('20', 'FINAL')).toBe(true);
      expect(isPassingAttempt('12', 'REPARACION')).toBe(true);
      expect(isPassingAttempt('EQ', 'EQUIVALENCIA')).toBe(true);
      expect(isPassingAttempt('00', 'EQUIVALENCIA')).toBe(true);

      expect(isPassingAttempt('09', 'FINAL')).toBe(false);
      expect(isPassingAttempt('02', 'REPARACION')).toBe(false);
      expect(isPassingAttempt('00', 'RETIRADA')).toBe(false);
      expect(isPassingAttempt('0', 'RETIRADA')).toBe(false);
      expect(isPassingAttempt('00', 'NO ASISTIO')).toBe(false);
      expect(isPassingAttempt('15', 'RETIRADA')).toBe(false);
    });
  });

  describe('parseTranscriptText & parseAndMapTranscript', () => {
    it('parses retakes, electives, cross-specialty courses, and excludes in-progress courses', () => {
      const parsed = parseTranscriptText(SAMPLE_TRANSCRIPT);
      expect(parsed.detectedSpecialty).toBe('Potencia');
      expect(parsed.approvedCourses.map((c) => c.code)).toEqual([
        '0012',
        '0251',
        '0331',
        '0101',
        '0183',
        '0551',
        '0106',
        '2266',
        '2223',
        '2345',
        '2315',
      ]);
      expect(parsed.inProgressCourses.map((c) => c.code)).toEqual(['2316', '2520']);

      const mapped = parseAndMapTranscript(SAMPLE_TRANSCRIPT);
      expect(mapped.selectedSpecialty).toBe('Potencia');
      expect(mapped.approvedCount).toBe(11);
      expect(mapped.inProgressCount).toBe(2);
      expect(mapped.unmatchedCourses).toEqual([]);

      // Direct mandatory subjects approved
      expect(mapped.approvedSubjects).toContain('0012');
      expect(mapped.approvedSubjects).toContain('0251');
      expect(mapped.approvedSubjects).toContain('0331');
      expect(mapped.approvedSubjects).toContain('0183');
      expect(mapped.approvedSubjects).toContain('0551');
      expect(mapped.approvedSubjects).toContain('2345');
      expect(mapped.approvedSubjects).toContain('2315');

      // Humanistic electives mapped deterministically to ELH1 and ELH2
      expect(mapped.chosenElectives.ELH1).toBe('0101');
      expect(mapped.chosenElectives.ELH2).toBe('0106');
      expect(mapped.approvedSubjects).toContain('ELH1');
      expect(mapped.approvedSubjects).toContain('ELH2');

      // Cross-specialty technical courses: first fills ELE_P1, second kept as approved pensum subject without double-counting
      expect(mapped.chosenElectives.ELE_P1).toBe('2266');
      expect(mapped.approvedSubjects).toContain('ELE_P1');
      expect(mapped.approvedSubjects).not.toContain('2266');
      expect(mapped.approvedSubjects).toContain('2223');

      // In-progress courses must NOT be marked approved
      expect(mapped.approvedSubjects).not.toContain('2316');
      expect(mapped.approvedSubjects).not.toContain('2520');

      // Exact U.C. total: 2+5+5+2+5+3+6 (28) + 3+3 (6) + 4 (ELE_P1) + 4 (2223) = 42
      expect(mapped.totalCredits).toBe(42);
    });

    it('is strictly deterministic across repeated invocations', () => {
      const first = parseAndMapTranscript(SAMPLE_TRANSCRIPT);
      const second = parseAndMapTranscript(SAMPLE_TRANSCRIPT);
      expect(second).toEqual(first);
    });

    it('throws a clear error when the PDF text does not match a UCV transcript', () => {
      expect(() => parseAndMapTranscript('Documento cualquiera sin materias')).toThrow(
        /No se reconocieron materias/i
      );
    });

    it('maps unknown humanistic, technical, and cross-school electives into customElectives with real names and U.C.', () => {
      const transcriptWithUnknownElectives = `
        CARRERA : ELECTRICA (ELECTRONICA) CONDICION ACADEMICA: REGULAR
        PERIODO 2024-1 #1-2024
        080000251 CALCULO I 1 5 15 FINAL
        080000148 HISTORIA DE LA CIENCIA 1 2 18 FINAL
        080202399 ENERGIAS RENOVABLES II 1 5 16 FINAL
        080606120 TOPICOS DE COMPUTACION 1 4 17 FINAL
      `;

      const mapped = parseAndMapTranscript(transcriptWithUnknownElectives);
      expect(mapped.selectedSpecialty).toBe('Electrónica y Control');
      expect(mapped.unmatchedCourses).toEqual([]);

      // Unknown humanistic elective mapped to ELH1
      expect(mapped.chosenElectives.ELH1).toBe('0148');
      expect(mapped.approvedSubjects).toContain('ELH1');
      expect(mapped.customElectives['0148']).toEqual({
        code: '0148',
        name: 'Historia de la Ciencia',
        uc: 2,
        type: 'humanistic',
        reqs: [],
        reqCr: 0,
      });

      // Unknown technical elective mapped to ELE_E1
      expect(mapped.chosenElectives.ELE_E1).toBe('2399');
      expect(mapped.approvedSubjects).toContain('ELE_E1');
      expect(mapped.customElectives['2399']).toEqual({
        code: '2399',
        name: 'Energias Renovables II',
        uc: 5,
        type: 'technical',
        reqs: [],
        reqCr: 0,
      });

      // Unknown cross-school elective routed to next free technical slot (ELE_E2)
      expect(mapped.chosenElectives.ELE_E2).toBe('6120');
      expect(mapped.approvedSubjects).toContain('ELE_E2');
      expect(mapped.customElectives['6120']).toEqual({
        code: '6120',
        name: 'Topicos de Computacion',
        uc: 4,
        type: 'technical',
        reqs: [],
        reqCr: 0,
      });

      // Exact U.C.: Cálculo I (5) + Historia de la Ciencia (2) + Energias Renovables II (5) + Topicos (4) = 16
      expect(mapped.totalCredits).toBe(16);
    });
  });
});
