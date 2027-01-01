import React, { useLayoutEffect, useState, useCallback, useMemo } from 'react';
import { computeEdgePath } from '../utils/prerequisiteGraph';

const PrerequisiteLinks = ({
  containerRef,
  scrollContainerRef,
  edges,
  layout,
  hoveredCode,
  enabled,
  renderKey,
}) => {
  const [geometry, setGeometry] = useState({ width: 0, height: 0, paths: [] });

  const measure = useCallback(() => {
    const container = containerRef?.current;
    if (!enabled || !container) {
      setGeometry({ width: 0, height: 0, paths: [] });
      return;
    }

    const containerRect = container.getBoundingClientRect();
    // Use the layout box (client/rect), NOT scrollWidth/scrollHeight, because this
    // <svg> itself is positioned inside `container` and would otherwise cause a
    // self-sustaining overflow feedback loop when switching horizontal -> vertical.
    const width = Math.ceil(containerRect.width || container.clientWidth);
    const height = Math.ceil(containerRect.height || container.clientHeight);

    const cardRects = new Map();
    const cards = container.querySelectorAll('[data-subject-code]');
    cards.forEach((el) => {
      const code = el.getAttribute('data-subject-code');
      if (code) {
        cardRects.set(code, el.getBoundingClientRect());
      }
    });

    const paths = [];
    for (const edge of edges) {
      const fromRect = cardRects.get(edge.from);
      const toRect = cardRects.get(edge.to);
      if (!fromRect || !toRect) continue;
      if (fromRect.width === 0 && fromRect.height === 0) continue;
      if (toRect.width === 0 && toRect.height === 0) continue;

      const coords = computeEdgePath(fromRect, toRect, containerRect, layout);
      paths.push({
        ...edge,
        ...coords,
      });
    }

    setGeometry({ width, height, paths });
  }, [containerRef, edges, layout, enabled]);

  useLayoutEffect(() => {
    if (!enabled) {
      setGeometry({ width: 0, height: 0, paths: [] });
      return undefined;
    }

    let rafId = null;
    const scheduleMeasure = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        measure();
      });
    };

    measure();

    const container = containerRef?.current;
    const scrollContainer = scrollContainerRef?.current;

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined' && container) {
      resizeObserver = new ResizeObserver(scheduleMeasure);
      resizeObserver.observe(container);
    }

    window.addEventListener('resize', scheduleMeasure);
    if (scrollContainer) {
      // Capture scroll events from nested .semester-subjects columns in horizontal mode
      scrollContainer.addEventListener('scroll', scheduleMeasure, true);
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      if (scrollContainer) {
        scrollContainer.removeEventListener('scroll', scheduleMeasure, true);
      }
    };
  }, [enabled, measure, containerRef, scrollContainerRef, renderKey]);

  const displayedPaths = useMemo(() => {
    if (!hoveredCode) {
      return geometry.paths.map((item) => ({
        ...item,
        kind: 'ambient',
      }));
    }

    const active = [];
    for (const item of geometry.paths) {
      if (item.to === hoveredCode) {
        active.push({
          ...item,
          kind: item.satisfied ? 'prereq-met' : 'prereq-missing',
        });
      } else if (item.from === hoveredCode) {
        active.push({
          ...item,
          kind: 'dependent',
        });
      }
    }
    return active;
  }, [geometry.paths, hoveredCode]);

  if (!enabled) return null;

  return (
    <svg
      className={`prereq-links-overlay ${hoveredCode ? 'has-focus' : ''}`}
      width={geometry.width || undefined}
      height={geometry.height || undefined}
      aria-hidden="true"
      data-testid="prereq-links-svg"
    >
      <defs>
        <marker
          id="arrow-ambient"
          viewBox="0 0 10 10"
          refX="0"
          refY="5"
          markerWidth="9"
          markerHeight="9"
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path d="M 0 2.2 L 9 5 L 0 7.8 z" className="prereq-marker ambient" />
        </marker>
        <marker
          id="arrow-prereq-met"
          viewBox="0 0 10 10"
          refX="0"
          refY="5"
          markerWidth="10"
          markerHeight="10"
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path d="M 0 1.2 L 9 5 L 0 8.8 z" className="prereq-marker prereq-met" />
        </marker>
        <marker
          id="arrow-prereq-missing"
          viewBox="0 0 10 10"
          refX="0"
          refY="5"
          markerWidth="10"
          markerHeight="10"
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path d="M 0 1.2 L 9 5 L 0 8.8 z" className="prereq-marker prereq-missing" />
        </marker>
        <marker
          id="arrow-dependent"
          viewBox="0 0 10 10"
          refX="0"
          refY="5"
          markerWidth="10"
          markerHeight="10"
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path d="M 0 1.2 L 9 5 L 0 8.8 z" className="prereq-marker dependent" />
        </marker>
      </defs>

      {displayedPaths.map((edge) => (
        <g key={edge.id} className={`prereq-link-group ${edge.kind}`}>
          <path
            d={edge.d}
            className={`prereq-link ${edge.kind}`}
            markerEnd={`url(#arrow-${edge.kind})`}
            data-testid={`prereq-link-${edge.from}-${edge.to}`}
          />
          {hoveredCode && (
            <circle
              cx={edge.x1}
              cy={edge.y1}
              r="3.5"
              className={`prereq-anchor ${edge.kind}`}
            />
          )}
        </g>
      ))}
    </svg>
  );
};

export default PrerequisiteLinks;
