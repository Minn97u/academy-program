"use client";

/** 라벨·도움말·오류를 한 묶음으로 잇는 폼 칸. 안쪽 입력에는 `fieldProps`를 펼쳐 넣는다. */
export function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <label className="lab" htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="small muted" style={{ marginTop: 6 }}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="err-t" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** `Field` 안의 입력에 펼쳐 넣는 속성. 오류가 있을 때만 aria-invalid를 켠다. */
export function fieldProps(
  id: string,
  state?: { error?: string; hint?: string },
): { id: string; "aria-invalid"?: true; "aria-describedby"?: string } {
  const describedBy = [state?.hint ? `${id}-hint` : "", state?.error ? `${id}-err` : ""].filter(Boolean).join(" ");
  return {
    id,
    ...(state?.error ? { "aria-invalid": true as const } : {}),
    ...(describedBy ? { "aria-describedby": describedBy } : {}),
  };
}

/** 저장이 막혔을 때 첫 번째 잘못된 입력으로 초점을 옮긴다. */
export function focusFirstInvalid(container: HTMLElement | null): void {
  container?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}
