"use client";

import { useEffect, useState } from "react";
import type { ClassRoom } from "@/shared/types/models";
import { cn } from "@/shared/lib/utils";

/** 오늘 수업마다 돌려 쓰는 색. 시계의 호와 아래 목록의 점이 같은 색을 쓴다. */
const TONES = ["tone-orange", "tone-sky", "tone-green", "tone-lilac", "tone-yellow"] as const;
export const classTone = (index: number) => TONES[index % TONES.length];

const minutesOf = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** 1분마다 바뀌는 현재 시각(자정부터 지난 분). 홈은 브라우저에서만 그리므로 첫 값부터 실제 시각이다. */
function useNowMinutes() {
  const read = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  };
  const [now, setNow] = useState(read);
  useEffect(() => {
    const id = setInterval(() => setNow(read()), 15_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function spanLabel(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}시간`, m && `${m}분`].filter(Boolean).join(" ") || "곧";
}

const SIZE = 220;
const C = SIZE / 2;
/** 오후 수업은 바깥 고리, 오전 수업은 안쪽 고리에 그린다. 12시간 시계 하나에 하루를 담기 위해서다. */
const RING_PM = 96;
const RING_AM = 76;

/** 12시간 시계에서 분(0~1439)의 위치. 12시 방향이 0이다. */
function point(minutes: number, r: number) {
  const a = ((minutes % 720) / 720) * 2 * Math.PI - Math.PI / 2;
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
}

function arc(start: number, end: number, r: number) {
  const span = Math.min(end - start, 719);
  const [x1, y1] = point(start, r);
  const [x2, y2] = point(start + span, r);
  return `M ${x1} ${y1} A ${r} ${r} 0 ${span > 360 ? 1 : 0} 1 ${x2} ${y2}`;
}

function Hand({ minutes, length, width, perHour }: { minutes: number; length: number; width: number; perHour?: boolean }) {
  // 시침은 12시간에 한 바퀴, 분침은 1시간에 한 바퀴.
  const turn = perHour ? (minutes % 720) / 720 : (minutes % 60) / 60;
  const a = turn * 2 * Math.PI - Math.PI / 2;
  return <line x1={C} y1={C} x2={C + length * Math.cos(a)} y2={C + length * Math.sin(a)} strokeWidth={width} strokeLinecap="round" className="stroke-ink" />;
}

/** 오늘 수업을 시계 위의 색 호로 보여 주고, 옆에 지금 상태(수업 중 / 다음 수업까지)를 적는다. 어느 호가 어느 반인지는 아래 수업 목록의 색 점으로 잇는다. */
export function TodayClock({ classes }: { classes: ClassRoom[] }) {
  const now = useNowMinutes();
  const slots = classes.map((room, i) => ({ room, tone: classTone(i), start: minutesOf(room.startTime), end: minutesOf(room.endTime) }));
  const live = slots.find((s) => s.start <= now && now < s.end);
  const next = slots.find((s) => s.start > now);
  const done = slots.filter((s) => s.end <= now).length;

  let headline: string;
  let detail: string | null = null;
  if (slots.length === 0) {
    headline = "오늘은 수업이 없어요";
  } else if (live) {
    headline = `${live.room.name} 수업 중`;
    detail = `${live.room.endTime}에 끝나요 · ${spanLabel(live.end - now)} 남음`;
  } else if (next) {
    headline = `다음 수업까지 ${spanLabel(next.start - now)}`;
    detail = `${next.room.startTime} ${next.room.name}`;
  } else {
    headline = "오늘 수업을 모두 마쳤어요";
  }

  const clockLabel = slots.length
    ? `오늘 수업 시계: ${slots.map((s) => `${s.room.startTime}부터 ${s.room.endTime}까지 ${s.room.name}`).join(", ")}`
    : "오늘 수업 시계: 수업 없음";

  return (
    <div className="flex items-center gap-6 px-5 py-5 @max-[420px]:flex-col @max-[420px]:items-start max-phone:px-3">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="size-[180px] flex-none @max-[420px]:self-center" role="img" aria-label={clockLabel}>
        <circle cx={C} cy={C} r={C - 2} className="fill-subtle" />
        {Array.from({ length: 12 }, (_, h) => {
          const [x1, y1] = point(h * 60, h % 3 === 0 ? 62 : 64);
          const [x2, y2] = point(h * 60, 68);
          return <line key={h} x1={x1} y1={y1} x2={x2} y2={y2} strokeLinecap="round" strokeWidth={h % 3 === 0 ? 3 : 2} className="stroke-edge-hover" />;
        })}
        {[12, 3, 6, 9].map((h) => {
          const [x, y] = point((h % 12) * 60, 50);
          return (
            <text key={h} x={x} y={y} textAnchor="middle" dominantBaseline="central" className="fill-fg-3 text-[13px] font-semibold">
              {h}
            </text>
          );
        })}
        {slots.map((s) => (
          <path
            key={s.room.id}
            d={arc(s.start, s.end, s.start >= 720 ? RING_PM : RING_AM)}
            fill="none"
            strokeWidth={14}
            strokeLinecap="round"
            className={cn(s.tone, "stroke-tone transition-opacity duration-(--motion-fast)", s.end <= now && "opacity-35")}
          />
        ))}
        <Hand minutes={now} length={44} width={6} perHour />
        <Hand minutes={now} length={62} width={3.5} />
        <circle cx={C} cy={C} r={6} className="fill-brand" />
      </svg>

      <div className="flex min-w-0 flex-col gap-3">
        <div>
          <p className="text-title font-bold tracking-[-0.02em] wrap-anywhere">{headline}</p>
          {detail && <p className="mt-0.5 text-fg-2 tabular-nums">{detail}</p>}
        </div>
        {slots.length > 0 && (
          <p className="text-caption text-fg-3 tabular-nums">
            {slots.length}개 중 {done}개 끝남
          </p>
        )}
      </div>
    </div>
  );
}
