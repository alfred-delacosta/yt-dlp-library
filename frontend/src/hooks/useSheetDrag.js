import { useEffect, useRef, useState } from 'react';

const CLOSE_DISTANCE = 72;
const CLOSE_VELOCITY = 0.55;

export function useSheetScrollLock(open) {
  useEffect(() => {
    if (!open) return undefined;

    const { body, documentElement } = document;
    const scrollY = window.scrollY;
    const previous = {
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyWidth: body.style.width,
      htmlOverflow: documentElement.style.overflow,
    };

    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.width = '100%';
    documentElement.style.overflow = 'hidden';

    return () => {
      body.style.overflow = previous.bodyOverflow;
      body.style.position = previous.bodyPosition;
      body.style.top = previous.bodyTop;
      body.style.width = previous.bodyWidth;
      documentElement.style.overflow = previous.htmlOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [open]);
}

export function useSheetDrag({ open, onClose, panelRef }) {
  const drag = useRef({
    active: false,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    offset: 0,
  });
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (!open) {
      drag.current.active = false;
      drag.current.offset = 0;
      setOffset(0);
    }
  }, [open]);

  function setPanelOffset(next) {
    drag.current.offset = next;
    setOffset(next);
    if (panelRef.current) {
      panelRef.current.style.transform = next ? `translateY(${next}px)` : '';
      panelRef.current.style.transition = next ? 'none' : '';
    }
  }

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    drag.current = {
      active: true,
      startY: event.clientY,
      lastY: event.clientY,
      lastTime: event.timeStamp,
      offset: 0,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event) {
    if (!drag.current.active) return;
    const next = Math.max(0, event.clientY - drag.current.startY);
    drag.current.lastY = event.clientY;
    drag.current.lastTime = event.timeStamp;
    setPanelOffset(next);
  }

  function finishDrag(event) {
    if (!drag.current.active) return;
    const distance = Math.max(0, event.clientY - drag.current.startY);
    const elapsed = Math.max(1, event.timeStamp - drag.current.lastTime);
    const velocity = (event.clientY - drag.current.lastY) / elapsed;
    drag.current.active = false;

    if (distance >= CLOSE_DISTANCE || (distance >= 28 && velocity >= CLOSE_VELOCITY)) {
      setPanelOffset(0);
      onClose?.();
      return;
    }

    setPanelOffset(0);
  }

  return {
    offset,
    handleProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
    },
  };
}
