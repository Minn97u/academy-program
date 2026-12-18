import { cn } from "@/shared/lib/utils";

/** 상세 화면 위쪽의 숫자 요약 줄. */
export function MetaGrid({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(160px,100%),1fr))] border-t border-line max-phone:grid-cols-2 max-phone:gap-y-1",
        className,
      )}
      {...props}
    />
  );
}

/** 이름 + 값 한 칸. `small`은 숫자가 아닌 글자 값(담당 선생님, 일정)에 쓴다. */
export function Meta({
  label,
  small,
  className,
  valueClassName,
  children,
}: {
  label: React.ReactNode;
  small?: boolean;
  className?: string;
  valueClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-0.5 pt-4 pr-4", className)}>
      <span className="text-caption text-fg-2">{label}</span>
      <span
        className={cn(
          small ? "pt-[5px] text-md font-bold" : "text-display font-extrabold tracking-[-0.03em] tabular-nums",
          valueClassName,
        )}
      >
        {children}
      </span>
    </div>
  );
}

/** 값 뒤의 단위(점, 명, %). */
export function MetaUnit({ children }: { children: React.ReactNode }) {
  return <span className="ms-[3px] align-baseline text-body font-semibold tracking-normal text-fg-2">{children}</span>;
}
