import { cn } from "@/shared/lib/utils";

/** 파란 안내 상자. 안의 아이콘은 첫 줄 글자와 높이를 맞춘다. */
export function Notice({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-card bg-info-bg px-[18px] py-3.5 text-caption leading-[1.6] text-info [&>svg]:mt-0.5",
        className,
      )}
      {...props}
    />
  );
}
