import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/shared/lib/utils";

const badgeVariants = cva(
  "inline-flex w-fit items-center rounded-pill font-semibold whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "bg-hover text-fg-2",
        ok: "bg-success-bg text-success",
        warn: "bg-warning-bg text-warning",
        err: "bg-error-bg text-error",
      },
      shape: {
        pill: "h-6 px-2.5 text-xs",
        tag: "h-[22px] rounded-chip px-2 text-xs font-medium",
      },
    },
    defaultVariants: { tone: "neutral", shape: "pill" },
  },
);

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>;

/** 상태를 짧게 보이는 알약. `shape="tag"`는 모서리가 덜 둥근 분류 꼬리표. */
export function Badge({ tone, shape, className, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone, shape }), className)} {...props} />;
}
