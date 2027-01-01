/**
 * Pure deterministic utilities for computing prerequisite dependency edges
 * and SVG Bézier paths between subject cards.
 */

export function buildPrerequisiteEdges(
  visibleSubjects,
  chosenElectives = {},
  getEffectiveRequirements,
  isApproved
) {
  // Map both visible card codes AND chosen elective codes -> rendered card code
  const codeToCardCode = new Map();
  for (const subject of visibleSubjects) {
    codeToCardCode.set(subject.code, subject.code);
    const chosenCode = chosenElectives[subject.code];
    if (chosenCode) {
      codeToCardCode.set(chosenCode, subject.code);
    }
  }

  const edges = [];
  const seen = new Set();

  for (const subject of visibleSubjects) {
    const { reqs } = getEffectiveRequirements(subject);
    if (!reqs || reqs.length === 0) continue;

    for (const reqCode of reqs) {
      const fromCardCode = codeToCardCode.get(reqCode);
      if (!fromCardCode || fromCardCode === subject.code) continue;

      const id = `${fromCardCode}->${subject.code}`;
      if (seen.has(id)) continue;
      seen.add(id);

      edges.push({
        id,
        from: fromCardCode,
        to: subject.code,
        satisfied: Boolean(isApproved(reqCode)),
      });
    }
  }

  return edges;
}

export function getRelatedNodes(hoveredCode, edges) {
  if (!hoveredCode) {
    return {
      incomingEdges: [],
      outgoingEdges: [],
      prereqMetCodes: new Set(),
      prereqMissingCodes: new Set(),
      dependentCodes: new Set(),
    };
  }

  const incomingEdges = [];
  const outgoingEdges = [];
  const prereqMetCodes = new Set();
  const prereqMissingCodes = new Set();
  const dependentCodes = new Set();

  for (const edge of edges) {
    if (edge.to === hoveredCode) {
      incomingEdges.push(edge);
      if (edge.satisfied) {
        prereqMetCodes.add(edge.from);
      } else {
        prereqMissingCodes.add(edge.from);
      }
    } else if (edge.from === hoveredCode) {
      outgoingEdges.push(edge);
      dependentCodes.add(edge.to);
    }
  }

  return {
    incomingEdges,
    outgoingEdges,
    prereqMetCodes,
    prereqMissingCodes,
    dependentCodes,
  };
}

/**
 * Computes a smooth cubic Bézier path connecting two card bounding rects
 * in coordinates relative to containerRect.
 *
 * The path terminates at the base of the arrowhead (inset by ARROW_LENGTH)
 * via a short straight perpendicular lead-in segment so the curve always
 * enters the center of the back of the arrow cleanly, even on wide spans.
 */
export const ARROW_LENGTH = 9;
const ARROW_LEAD = 6;

export function computeEdgePath(fromRect, toRect, containerRect, layout = 'vertical') {
  const fromLeft = fromRect.left - containerRect.left;
  const fromTop = fromRect.top - containerRect.top;
  const toLeft = toRect.left - containerRect.left;
  const toTop = toRect.top - containerRect.top;

  if (layout === 'horizontal') {
    const goingRight = toLeft >= fromLeft;
    const sign = goingRight ? 1 : -1;
    const x1 = goingRight ? fromLeft + fromRect.width : fromLeft;
    const y1 = fromTop + fromRect.height / 2;
    const tipX = goingRight ? toLeft : toLeft + toRect.width;
    const y2 = toTop + toRect.height / 2;

    const endX = tipX - sign * ARROW_LENGTH;
    const leadX = endX - sign * ARROW_LEAD;
    const dx = Math.max(32, Math.abs(leadX - x1) * 0.45);

    const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + sign * dx).toFixed(1)} ${y1.toFixed(1)}, ${(leadX - sign * dx).toFixed(1)} ${y2.toFixed(1)}, ${leadX.toFixed(1)} ${y2.toFixed(1)} L ${endX.toFixed(1)} ${y2.toFixed(1)}`;
    return { d, x1, y1, x2: tipX, y2 };
  }

  // Vertical layout: prerequisite above -> dependent below
  const sameRow = Math.abs(fromTop - toTop) < Math.min(fromRect.height, toRect.height) * 0.5;

  if (sameRow) {
    const goingRight = toLeft >= fromLeft;
    const sign = goingRight ? 1 : -1;
    const x1 = goingRight ? fromLeft + fromRect.width : fromLeft;
    const y1 = fromTop + fromRect.height / 2;
    const tipX = goingRight ? toLeft : toLeft + toRect.width;
    const y2 = toTop + toRect.height / 2;

    const endX = tipX - sign * ARROW_LENGTH;
    const leadX = endX - sign * ARROW_LEAD;
    const dx = Math.max(18, Math.abs(leadX - x1) * 0.4);

    const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + sign * dx).toFixed(1)} ${y1.toFixed(1)}, ${(leadX - sign * dx).toFixed(1)} ${y2.toFixed(1)}, ${leadX.toFixed(1)} ${y2.toFixed(1)} L ${endX.toFixed(1)} ${y2.toFixed(1)}`;
    return { d, x1, y1, x2: tipX, y2 };
  }

  const goingDown = toTop >= fromTop;
  const sign = goingDown ? 1 : -1;
  const x1 = fromLeft + fromRect.width / 2;
  const y1 = goingDown ? fromTop + fromRect.height : fromTop;
  const x2 = toLeft + toRect.width / 2;
  const tipY = goingDown ? toTop : toTop + toRect.height;

  const endY = tipY - sign * ARROW_LENGTH;
  const leadY = endY - sign * ARROW_LEAD;
  const verticalSpan = Math.abs(leadY - y1);
  const dy = Math.max(24, Math.min(180, verticalSpan * 0.55));

  const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${(y1 + sign * dy).toFixed(1)}, ${x2.toFixed(1)} ${(leadY - sign * dy).toFixed(1)}, ${x2.toFixed(1)} ${leadY.toFixed(1)} L ${x2.toFixed(1)} ${endY.toFixed(1)}`;

  return { d, x1, y1, x2, y2: tipY };
}
