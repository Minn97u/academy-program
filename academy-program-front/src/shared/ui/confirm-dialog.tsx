"use client";

import { useRef } from "react";
import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import { AlertDialog, AlertDialogOverlay, AlertDialogPortal } from "@/shared/ui/kit/alert-dialog";
import { buttonVariants } from "@/shared/ui/kit/button";
import { DialogFooter } from "@/shared/ui/kit/dialog";

/**
 * 되돌릴 수 없는 일을 하기 전에 한 번 더 묻는 확인 창.
 * 부모가 렌더하는 동안 열려 있고, 취소·Esc로 onClose를 부른다. 바깥 클릭으로는 닫히지 않는다.
 */
export function ConfirmDialog({
  title,
  desc,
  items,
  confirmLabel,
  tone = "danger",
  busy,
  onConfirm,
  onClose,
}: {
  title: string;
  desc?: string;
  items?: string[];
  confirmLabel: string;
  tone?: "danger" | "default";
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <AlertDialogPortal>
        <AlertDialogOverlay className="bg-scrim supports-backdrop-filter:backdrop-blur-none duration-(--motion-popover)" />
        <AlertDialogPrimitive.Popup
          initialFocus={tone === "danger" ? cancelRef : true}
          className="fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[min(440px,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 gap-4.5 overflow-y-auto rounded-[28px] bg-popover p-6 text-sm text-popover-foreground shadow-overlay duration-(--motion-dialog) ease-spring outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-90 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
        >
          <div className="flex flex-col gap-1.5">
            <AlertDialogPrimitive.Title className="font-heading text-[17px] leading-snug font-extrabold tracking-tight text-balance">
              {title}
            </AlertDialogPrimitive.Title>
            {desc && (
              <AlertDialogPrimitive.Description className="text-[13px] text-fg-2">{desc}</AlertDialogPrimitive.Description>
            )}
          </div>
          {items && items.length > 0 && (
            <ul className="flex list-disc flex-col gap-1 pl-5 text-[13px] text-fg-2">
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          <DialogFooter>
            <AlertDialogPrimitive.Close ref={cancelRef} type="button" className={buttonVariants({ variant: "ghost" })} disabled={busy}>
              취소
            </AlertDialogPrimitive.Close>
            <button type="button" className={buttonVariants({ variant: tone === "danger" ? "destructive" : "default" })} disabled={busy} onClick={onConfirm}>
              {busy ? `${confirmLabel} 중…` : confirmLabel}
            </button>
          </DialogFooter>
        </AlertDialogPrimitive.Popup>
      </AlertDialogPortal>
    </AlertDialog>
  );
}
