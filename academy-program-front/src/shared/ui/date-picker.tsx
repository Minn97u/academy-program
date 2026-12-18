"use client";

import { useState } from "react";
import { CalendarIcon } from "lucide-react";
import { ko } from "react-day-picker/locale";
import { DOW, dayOfWeek, dot } from "@/shared/lib/date";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/kit/button";
import { Calendar } from "@/shared/ui/kit/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/kit/popover";

const toDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};
const toValue = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** 'YYYY-MM-DD' 문자열을 주고받는 날짜 선택. 버튼을 누르면 달력이 뜬다. */
export function DatePicker({
  value,
  onChange,
  id,
  className,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
}: {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  className?: string;
  /** `fieldProps()`를 그대로 펼쳐 넣을 수 있다. */
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = value ? toDate(value) : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            variant="outline"
            className={cn("justify-start rounded-control px-3 font-medium tabular-nums", className)}
          />
        }
      >
        <CalendarIcon className="text-fg-3" />
        {value ? `${dot(value)} (${DOW[dayOfWeek(value)]})` : "날짜 선택"}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <Calendar
          mode="single"
          locale={ko}
          selected={selected}
          defaultMonth={selected}
          onSelect={(date) => {
            if (!date) return;
            onChange(toValue(date));
            setOpen(false);
          }}
          className="[--cell-radius:999px] [--cell-size:--spacing(9)]"
        />
      </PopoverContent>
    </Popover>
  );
}
