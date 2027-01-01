import { describe, it, expect } from 'vitest';
import { pensum, specialtiesList, electiveOptions } from './pensum';

describe('Pensum Data Layer Integrity', () => {
  it('should have properly structured subjects', () => {
    pensum.forEach(subject => {
      expect(subject).toHaveProperty('code');
      expect(subject).toHaveProperty('name');
      expect(subject).toHaveProperty('uc');
      expect(subject.uc).toBeGreaterThan(0);
      expect(subject).toHaveProperty('reqs');
      expect(Array.isArray(subject.reqs)).toBe(true);
      expect(typeof subject.reqCr).toBe('number');
    });
  });

  it('no subject should have a prerequisite that does not exist in the pensum', () => {
    const allCodes = pensum.map(s => s.code);
    pensum.forEach(subject => {
      subject.reqs.forEach(req => {
        // Assert that the reference code exists in the master list
        const exists = allCodes.includes(req);
        if (!exists) {
            console.error(`Invalid prerequisite '${req}' in subject '${subject.name}'`);
        }
        expect(allCodes).toContain(req);
      });
    });
  });

  it('every specialty subject should only require prerequisites reachable within that same specialty', () => {
    specialtiesList.forEach(sp => {
      const reachableCodes = new Set(
        pensum
          .filter(s => s.common || s.specialties?.[sp] !== undefined)
          .map(s => s.code)
      );

      pensum
        .filter(s => s.specialties?.[sp] !== undefined)
        .forEach(subject => {
          subject.reqs.forEach(req => {
            expect(
              reachableCodes.has(req),
              `[${sp}] ${subject.code} (${subject.name}) requires unreachable prerequisite ${req}`
            ).toBe(true);
          });
        });
    });
  });

  it('Electrónica de Potencia I (2219) has specialty-specific prerequisites matching the official UCV pensum', () => {
    // Industrial (mandatory Sem 9): 2217 + 2315, 0 U.C.
    const industrial2219 = pensum.find(s => s.code === '2219');
    expect(industrial2219.specialties).toEqual({ Industrial: 9 });
    expect(industrial2219.reqs).toEqual(['2217', '2315']);
    expect(industrial2219.reqCr).toBe(0);

    // Electrónica y Control (elective): 2217 + 2133, 0 U.C.
    const elec2219 = electiveOptions.technical['Electrónica y Control'].find(e => e.code === '2219');
    expect(elec2219.reqs).toEqual(['2217', '2133']);
    expect(elec2219.reqCr).toBe(0);

    // Potencia (elective): 2217 + 150 U.C.
    const pot2219 = electiveOptions.technical['Potencia'].find(e => e.code === '2219');
    expect(pot2219.reqs).toEqual(['2217']);
    expect(pot2219.reqCr).toBe(150);
  });

  it('specialties should match the predefined list and valid semesters', () => {
    pensum.forEach(subject => {
      if (subject.specialties) {
        Object.keys(subject.specialties).forEach(sp => {
          expect(specialtiesList).toContain(sp);
          expect(subject.specialties[sp]).toBeGreaterThanOrEqual(8);
          expect(subject.specialties[sp]).toBeLessThanOrEqual(10);
        });
      } else {
        expect(subject.common).toBe(true);
      }
    });
  });
});
