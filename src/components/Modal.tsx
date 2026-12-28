"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";

export function Modal({
  title,
  onClose,
  children,
  testId,
  returnFocusTo,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  testId?: string;
  returnFocusTo?: HTMLElement | null;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const returnFocusToRef = useRef<HTMLElement | null>(returnFocusTo ?? null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    returnFocusToRef.current = returnFocusTo ?? null;
  }, [returnFocusTo]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    previousFocusRef.current =
      returnFocusToRef.current ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const dialog = dialogRef.current;
    if (dialog) {
      const focusable = dialog.querySelector<HTMLElement>(
        'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      (focusable ?? dialog).focus();
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((element) => element.getClientRects().length > 0);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      const target = previousFocusRef.current;
      if (target && document.contains(target)) {
        window.setTimeout(() => {
          if (document.contains(target)) target.focus();
        }, 0);
      }
    };
  }, []);

  function handleOverlayClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) {
      onCloseRef.current();
    }
  }

  return (
    <div className="hl-overlay" onClick={handleOverlayClick}>
      <div
        ref={dialogRef}
        className="hl-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        data-testid={testId}
      >
        <div className="hl-dialog-head">
          <h2 className="hl-dialog-title">{title}</h2>
        </div>
        {children}
      </div>
    </div>
  );
}
