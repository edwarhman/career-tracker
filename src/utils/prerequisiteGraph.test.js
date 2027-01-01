import { describe, it, expect } from 'vitest';
import {
  buildPrerequisiteEdges,
  getRelatedNodes,
  computeEdgePath,
} from './prerequisiteGraph';

describe('prerequisiteGraph utilities', () => {
  const sampleSubjects = [
    { code: '0251', name: 'Cálculo I', reqs: [] },
    { code: '0252', name: 'Cálculo II', reqs: ['0251'] },
    { code: '0253', name: 'Cálculo III', reqs: ['0252'] },
    { code: 'ELH1', name: 'Electiva Humanística I', reqs: [] },
    { code: 'ELH2', name: 'Electiva Humanística II', reqs: [] },
  ];

  it('builds edges for direct prerequisites and chosen elective prerequisites', () => {
    const chosenElectives = { ELH1: '0101', ELH2: '0106' };
    const getEffectiveRequirements = (subject) => {
      if (subject.code === 'ELH2') {
        return { reqCr: 50, reqs: ['0101'] };
      }
      return { reqCr: 0, reqs: subject.reqs };
    };
    const isApproved = (code) => code === '0251';

    const edges = buildPrerequisiteEdges(
      sampleSubjects,
      chosenElectives,
      getEffectiveRequirements,
      isApproved
    );

    expect(edges).toEqual([
      { id: '0251->0252', from: '0251', to: '0252', satisfied: true },
      { id: '0252->0253', from: '0252', to: '0253', satisfied: false },
      { id: 'ELH1->ELH2', from: 'ELH1', to: 'ELH2', satisfied: false },
    ]);
  });

  it('classifies incoming met/missing prerequisites and outgoing dependents for a hovered subject', () => {
    const edges = [
      { id: '0251->0252', from: '0251', to: '0252', satisfied: true },
      { id: '0331->0252', from: '0331', to: '0252', satisfied: false },
      { id: '0252->0253', from: '0252', to: '0253', satisfied: false },
    ];

    const related = getRelatedNodes('0252', edges);
    expect(related.incomingEdges).toHaveLength(2);
    expect(related.outgoingEdges).toHaveLength(1);
    expect([...related.prereqMetCodes]).toEqual(['0251']);
    expect([...related.prereqMissingCodes]).toEqual(['0331']);
    expect([...related.dependentCodes]).toEqual(['0253']);
  });

  it('computes cubic Bézier paths with straight perpendicular lead-in terminating at the arrow base', () => {
    const container = { left: 0, top: 0, width: 1000, height: 800 };
    const fromRect = { left: 100, top: 50, width: 200, height: 100 };
    const toRect = { left: 400, top: 300, width: 200, height: 100 };

    const vertical = computeEdgePath(fromRect, toRect, container, 'vertical');
    expect(vertical.x1).toBe(200);
    expect(vertical.y1).toBe(150);
    expect(vertical.x2).toBe(500);
    expect(vertical.y2).toBe(300);
    // Curve enters straight vertically into the back of the 9px arrow (y = 300 - 9 = 291)
    expect(vertical.d).toMatch(/^M 200\.0 150\.0 C .+ 500\.0 285\.0 L 500\.0 291\.0$/);

    const horizontal = computeEdgePath(fromRect, toRect, container, 'horizontal');
    expect(horizontal.x1).toBe(300);
    expect(horizontal.y1).toBe(100);
    expect(horizontal.x2).toBe(400);
    expect(horizontal.y2).toBe(350);
    // Curve enters straight horizontally into the back of the 9px arrow (x = 400 - 9 = 391)
    expect(horizontal.d).toMatch(/^M 300\.0 100\.0 C .+ 385\.0 350\.0 L 391\.0 350\.0$/);
  });
});
