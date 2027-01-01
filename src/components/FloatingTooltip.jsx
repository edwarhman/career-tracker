import React, { useState, useRef, useLayoutEffect, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

const VIEWPORT_PADDING = 8;
const TOOLTIP_GAP = 8;

const FloatingTooltip = ({ icon, title, items, testId }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState(null);
  const triggerRef = useRef(null);
  const tooltipRef = useRef(null);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    const tooltipEl = tooltipRef.current;
    if (!triggerEl || !tooltipEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const tooltipRect = tooltipEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Default: open above the icon, right-aligned with the icon
    let top = triggerRect.top - tooltipRect.height - TOOLTIP_GAP;
    let placement = 'top';

    // Auto-flip below if there isn't enough room near the top of the viewport
    if (top < VIEWPORT_PADDING && triggerRect.bottom + TOOLTIP_GAP + tooltipRect.height <= vh - VIEWPORT_PADDING) {
      top = triggerRect.bottom + TOOLTIP_GAP;
      placement = 'bottom';
    } else if (top < VIEWPORT_PADDING) {
      top = VIEWPORT_PADDING;
    }

    // Clamp horizontally inside viewport
    let left = triggerRect.right - tooltipRect.width;
    if (left + tooltipRect.width > vw - VIEWPORT_PADDING) {
      left = vw - tooltipRect.width - VIEWPORT_PADDING;
    }
    if (left < VIEWPORT_PADDING) {
      left = VIEWPORT_PADDING;
    }

    setCoords({ top: Math.round(top), left: Math.round(left), placement });
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) {
      setCoords(null);
      return;
    }
    updatePosition();
  }, [isOpen, updatePosition, title, items]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleCloseOnScroll = () => setIsOpen(false);
    const handleResize = () => updatePosition();

    window.addEventListener('scroll', handleCloseOnScroll, { capture: true, passive: true });
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('scroll', handleCloseOnScroll, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen, updatePosition]);

  const tooltipBody = (
    <>
      <strong>{title}</strong>
      <ul>
        {items.map((item, idx) => (
          <li key={idx}>- {item}</li>
        ))}
      </ul>
    </>
  );

  return (
    <div
      ref={triggerRef}
      className="tooltip-container"
      tabIndex={0}
      onClick={(e) => e.stopPropagation()}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onFocus={() => setIsOpen(true)}
      onBlur={() => setIsOpen(false)}
      data-testid={testId}
    >
      {icon}
      {!isOpen && <div className="sr-only">{tooltipBody}</div>}
      {isOpen &&
        createPortal(
          <div
            ref={tooltipRef}
            className={`tooltip-content tooltip-portal ${coords ? 'is-visible' : ''} placement-${coords?.placement || 'top'}`}
            role="tooltip"
            data-testid={`${testId}-tooltip`}
            style={
              coords
                ? { top: `${coords.top}px`, left: `${coords.left}px` }
                : { top: '-9999px', left: '-9999px' }
            }
          >
            {tooltipBody}
          </div>,
          document.body
        )}
    </div>
  );
};

export default FloatingTooltip;
