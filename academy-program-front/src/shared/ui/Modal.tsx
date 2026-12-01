"use client";

import { useEffect, useId, useRef } from "react";
import { Icon } from "./Icon";

export function Modal({
  title,
  desc,
  onClose,
  footer,
  children,
  width,
}: {
  title: string;
  desc?: string;
  onClose: () => void;
  footer: React.ReactNode;
  children: React.ReactNode;
  width?: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="modal"
      aria-labelledby={titleId}
      aria-describedby={desc ? descriptionId : undefined}
      style={width ? { width: `min(${width}px, calc(100% - 32px))` } : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
      }}
    >
      <div className="modal-h">
        <div>
          <h2 id={titleId} className="h2">{title}</h2>
          {desc && <p id={descriptionId} className="card-s">{desc}</p>}
        </div>
        <button type="button" className="btn btn-g btn-icon" onClick={onClose} aria-label="닫기">
          <Icon name="x" />
        </button>
      </div>
      <div className="modal-b">{children}</div>
      <div className="modal-f">{footer}</div>
    </dialog>
  );
}
