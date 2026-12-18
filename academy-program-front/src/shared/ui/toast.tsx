"use client";

import { toast } from "sonner";
import { Toaster } from "@/shared/ui/kit/sonner";

export function ToastProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}

export interface ToastOptions {
  tone?: "default" | "error";
  action?: { label: string; onClick: () => void };
}

const ERROR_STYLE = {
  "--normal-bg": "var(--color-error-bg)",
  "--normal-text": "var(--color-error)",
  "--normal-border": "var(--color-error-bg)",
} as React.CSSProperties;

const show = (message: string, options?: ToastOptions) => {
  const action = options?.action;
  const base = { action, duration: action ? 8000 : undefined };
  if (options?.tone === "error") {
    // role=alert 로 감싸 스크린리더에 즉시(assertive) 읽힌다.
    toast.error(<span role="alert">{message}</span>, {
      ...base,
      style: ERROR_STYLE,
      classNames: { actionButton: "!bg-error !text-on-ink" },
    });
    return;
  }
  toast(message, base);
};

/** 화면 아래에 잠깐 뜨는 알림을 띄우는 함수를 돌려준다. `tone: "error"`는 오류 알림, `action`은 되돌리기 같은 단추 하나. */
export const useToast = () => show;
