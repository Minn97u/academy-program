import { cn } from "@/shared/lib/utils";

/** 입력란 공통 모양. 모바일(≤760px)에서는 iOS 확대를 막으려고 16px로 키운다. */
export const inputClass =
  "h-11 w-full rounded-control border border-edge bg-surface px-3 transition-[border-color,box-shadow] duration-(--motion-fast) placeholder:text-fg-3 placeholder:opacity-100 focus:border-brand-outline focus:shadow-[0_0_0_4px_var(--color-brand-subtle)] disabled:bg-canvas disabled:text-fg-3 aria-invalid:border-red max-mobile:text-base";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(inputClass, "h-auto min-h-24 resize-y py-2.5 leading-[1.6]", className)} {...props} />;
}
