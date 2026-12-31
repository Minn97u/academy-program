"use client";

import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/kit/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/kit/select";
import { Skeleton } from "@/shared/ui/kit/skeleton";
import { Tabs as TabsRoot, TabsList, TabsTrigger } from "@/shared/ui/kit/tabs";
import { Toggle } from "@/shared/ui/kit/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/kit/toggle-group";

export interface Option<T extends string | number> {
  value: T;
  label: string;
}

/** 필터·폼 선택 상자. `full`이면 입력란처럼 칸을 채운다. */
export function Dropdown<T extends string | number>({
  value,
  options,
  onChange,
  right,
  full,
  label,
  id,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
}: {
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  right?: boolean;
  full?: boolean;
  label?: string;
  id?: string;
  /** `fieldProps()`를 그대로 펼쳐 넣을 수 있다. */
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}) {
  return (
    <Select items={options} value={value} onValueChange={(next) => { if (next !== null) onChange(next as T); }}>
      <SelectTrigger
        id={id}
        aria-label={label}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={full ? "w-full rounded-control pl-3 font-medium" : undefined}
      >
        <SelectValue className="truncate" />
      </SelectTrigger>
      <SelectContent align={right ? "end" : "start"}>
        {options.map((option) => (
          <SelectItem key={String(option.value)} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** 둘 중 하나를 고르는 세그먼트. */
export function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: Option<T>[]; onChange: (v: T) => void }) {
  return (
    <ToggleGroup
      value={[String(value)]}
      onValueChange={(next) => {
        const picked = options.find((option) => String(option.value) === next[0]);
        if (picked) onChange(picked.value);
      }}
      spacing={0.5}
      className="max-w-full flex-wrap rounded-full bg-hover p-1"
    >
      {options.map((option) => (
        <ToggleGroupItem key={String(option.value)} value={String(option.value)}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** 화면 안에서 보기를 바꾸는 알약 탭. 패널은 각 화면이 직접 그린다. */
export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: Option<T>[]; onChange: (v: T) => void }) {
  return (
    <TabsRoot value={value} onValueChange={(next) => onChange(next as T)}>
      <TabsList>
        {options.map((option) => (
          <TabsTrigger key={option.value} value={option.value}>
            {option.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </TabsRoot>
  );
}

/** 하나 또는 여러 개를 고르는 칩. 폼에서는 `labelledBy`로 라벨 요소의 id를, `describedBy`로 안내·오류 요소의 id를 넘긴다. */
export function Chips<T extends string | number>({
  value,
  options,
  onChange,
  labelledBy,
  describedBy,
}: {
  value: T | T[];
  options: Option<T>[];
  onChange: (v: T) => void;
  labelledBy?: string;
  describedBy?: string;
}) {
  const on = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <div className="flex flex-wrap gap-1.5" role={labelledBy ? "group" : undefined} aria-labelledby={labelledBy} aria-describedby={describedBy}>
      {options.map((option) => (
        <Toggle key={String(option.value)} variant="outline" pressed={on(option.value)} onPressedChange={() => onChange(option.value)}>
          {option.label}
        </Toggle>
      ))}
    </div>
  );
}

export function Empty({ title, desc, action, className }: { title: string; desc?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-2.5 px-5 py-10 text-center", className)}>
      <p className="text-md font-semibold">{title}</p>
      {desc && <p className="text-caption text-fg-2">{desc}</p>}
      {action}
    </div>
  );
}

const ROW_WIDTHS = ["w-3/5", "w-4/5", "w-1/2", "w-2/3", "w-3/4"];

function SkeletonRows({ count }: { count: number }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className="flex min-h-14 items-center gap-6 border-b border-line px-(--skel-x,20px) last:border-b-0">
      <Skeleton className={cn("h-4 rounded-full", ROW_WIDTHS[i % ROW_WIDTHS.length])} />
      <Skeleton className="hidden h-4 w-1/6 shrink-0 rounded-full sm:block" />
      <Skeleton className="ml-auto h-6 w-16 shrink-0 rounded-full" />
    </div>
  ));
}

/** 불러오는 동안 자리를 잡는 뼈대. `shape`는 곧 나타날 내용의 모양(목록·상세·폼). */
export function Loading({ shape = "list" }: { shape?: "list" | "detail" | "form" }) {
  return (
    <div role="status" aria-label="불러오는 중" className="flex flex-col">
      {shape === "list" && (
        <>
          <div className="flex h-11 items-center border-b border-line px-5">
            <Skeleton className="h-3.5 w-1/3 rounded-full" />
          </div>
          <SkeletonRows count={5} />
        </>
      )}
      {shape === "detail" && (
        <>
          <div className="flex flex-col gap-2 p-5">
            <Skeleton className="h-6 w-2/5 rounded-full" />
            <Skeleton className="h-4 w-1/4 rounded-full" />
          </div>
          <div className="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 rounded-card" />
            ))}
          </div>
          <SkeletonRows count={4} />
        </>
      )}
      {shape === "form" && (
        <div className="flex flex-col gap-5 p-5">
          {["w-16", "w-24", "w-20", "w-28"].map((labelWidth, i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className={cn("h-3.5 rounded-full", labelWidth)} />
              <Skeleton className="h-11 w-full rounded-control" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** 문제 이름과 복구 방법을 알리는 오류 상자. `onRetry`가 있으면 "다시 시도" 버튼을 함께 보인다. */
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-card bg-error-bg px-[18px] py-3.5 text-caption font-medium text-error"
      role="alert"
    >
      <span className="min-w-0">{message}</span>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          다시 시도
        </Button>
      )}
    </div>
  );
}
