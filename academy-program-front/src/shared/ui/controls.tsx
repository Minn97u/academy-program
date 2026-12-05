"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { BrandIcon, type BrandIconName } from "./BrandIcon";
import { Icon } from "./Icon";

export interface Option<T extends string | number> {
  value: T;
  label: string;
}

/** 필터 선택 버튼. 메뉴 내부는 화살표와 Tab으로 탐색할 수 있다. */
export function Dropdown<T extends string | number>({
  value,
  options,
  onChange,
  right,
  full,
  label,
}: {
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  right?: boolean;
  full?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const focusIndex = useRef<number | null>(null);
  const selectedIndex = options.findIndex((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    if (focusIndex.current !== null) {
      menu.current?.querySelectorAll("button")[focusIndex.current]?.focus();
      focusIndex.current = null;
    }
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  function closeAndFocusTrigger() {
    setOpen(false);
    trigger.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (open && event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeAndFocusTrigger();
      return;
    }

    const direction = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!direction || !options.length) return;
    event.preventDefault();
    const initial = selectedIndex >= 0 ? selectedIndex : direction === 1 ? 0 : options.length - 1;
    if (!open) {
      focusIndex.current = initial;
      setOpen(true);
      return;
    }

    const buttons = Array.from(menu.current?.querySelectorAll("button") ?? []);
    const index = buttons.findIndex((button) => button === event.target);
    const next = index < 0 ? initial : (index + direction + buttons.length) % buttons.length;
    buttons[next]?.focus();
  }

  const currentLabel = options[selectedIndex]?.label ?? "선택";
  return (
    <div
      ref={root}
      className={`dd${right ? " dd-r" : ""}`}
      onKeyDown={handleKeyDown}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={`dd-btn${full ? " full" : ""}`}
        onClick={() => setOpen(!open)}
        aria-label={label ? `${label}: ${currentLabel}` : undefined}
        aria-expanded={open}
        aria-controls={menuId}
      >
        <span className="ell">{currentLabel}</span>
        <Icon name="chevD" size="s" />
      </button>
      <div ref={menu} id={menuId} className={`dd-menu${full ? " full" : ""}`} data-open={open} inert={!open}>
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            className={`dd-opt${option.value === value ? " on" : ""}`}
            aria-pressed={option.value === value}
            onClick={() => {
              closeAndFocusTrigger();
              onChange(option.value);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** 목업 .seg 세그먼트 컨트롤. */
export function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: Option<T>[]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={String(o.value)} type="button" className={`seg-b${o.value === value ? " on" : ""}`} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: (Option<T> & { icon?: BrandIconName })[]; onChange: (v: T) => void }) {
  return (
    <div className="tabs">
      {options.map((o) => (
        <button key={o.value} type="button" className={`tab${o.value === value ? " on" : ""}`} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.icon && <BrandIcon name={o.icon} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** 목업 .chips 단일/다중 선택. */
export function Chips<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T | T[];
  options: Option<T>[];
  onChange: (v: T) => void;
}) {
  const on = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={String(o.value)} type="button" className={`chip-b${on(o.value) ? " on" : ""}`} aria-pressed={on(o.value)} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ title, desc, action }: { title: string; desc?: string; action?: React.ReactNode }) {
  return (
    <div className="empty">
      <p className="empty-t">{title}</p>
      {desc && <p className="small muted">{desc}</p>}
      {action}
    </div>
  );
}

export function Loading() {
  return (
    <div className="empty" role="status">
      <p className="small muted">불러오는 중…</p>
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return <div className="err-box">{message}</div>;
}
