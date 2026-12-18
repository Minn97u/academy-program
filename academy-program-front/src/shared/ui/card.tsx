import { cn } from "@/shared/lib/utils";

/** 흰 바탕 면. `pad`면 기본 안쪽 여백을 준다. */
export function Card({
  as: Tag = "div",
  pad,
  className,
  ...props
}: React.HTMLAttributes<HTMLElement> & { as?: "div" | "section" | "article" | "aside"; pad?: boolean }) {
  return <Tag className={cn("min-w-0 rounded-panel bg-surface", pad && "px-6 py-[22px] max-phone:px-3.5", className)} {...props} />;
}

/** 카드 머리: 제목과 오른쪽 행동. `inset`이면 패딩 없는 카드의 첫 줄로 쓴다(표·목록 위). */
export function CardHeader({ inset, className, ...props }: React.ComponentProps<"div"> & { inset?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3",
        inset ? "px-6 pt-5 pb-3.5 max-phone:px-3.5" : "mb-4",
        className,
      )}
      {...props}
    />
  );
}

export function CardTitle({ as: Tag = "h2", className, ...props }: React.HTMLAttributes<HTMLHeadingElement> & { as?: "h2" | "h3" | "p" }) {
  return <Tag className={cn("text-title font-extrabold tracking-[-0.02em] wrap-anywhere text-fg", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p className={cn("mt-0.5 text-caption text-fg-2", className)} {...props} />;
}
