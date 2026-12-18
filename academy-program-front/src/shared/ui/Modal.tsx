"use client";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/kit/dialog";

/** 화면 위에 뜨는 입력·확인 창. 부모가 렌더하는 동안 열려 있고, 닫히면 onClose를 부른다. */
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
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent style={width ? { width: `min(${width}px, calc(100% - 2rem))` } : undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {desc && <DialogDescription>{desc}</DialogDescription>}
        </DialogHeader>
        <div className="flex flex-col gap-4">{children}</div>
        <DialogFooter>{footer}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
