"use client";

import Link from "next/link";
import { api } from "@/shared/api";
import { useQuery } from "@/shared/hooks/use-query";
import { cn } from "@/shared/lib/utils";
import type { Student } from "@/shared/types/models";
import { Badge, type BadgeTone } from "@/shared/ui/badge";
import { Card, CardHeader, CardTitle } from "@/shared/ui/card";
import { Empty, ErrorBox, Loading } from "@/shared/ui/controls";
import { Icon } from "@/shared/ui/icon";
import { buttonVariants } from "@/shared/ui/kit/button";
import { HEAD_BUTTON, ITEM_META, ITEM_TITLE, META_GROUP, ROW, SECTION, SECTION_HEAD } from "./styles";

/** 최근 시험 점수가 직전 시험보다 이만큼(점) 이상 떨어지면 살펴본다. */
const SCORE_DROP = 10;
/** 출석률(%)이 이 값보다 낮으면 살펴본다. */
const LOW_RATE = 80;
/** 홈에는 급한 순으로 이만큼만 보여 준다. */
const LIMIT = 5;

interface Signal {
  label: string;
  tone: BadgeTone;
  /** 정렬용 심각도. 하락 점수, 기준 대비 모자란 출석률(%p)을 그대로 쓴다. */
  weight: number;
}

function signalsOf(student: Student): Signal[] {
  const signals: Signal[] = [];
  if (student.scores.length >= 2) {
    const [prev, last] = student.scores.slice(-2);
    if (prev - last >= SCORE_DROP) signals.push({ label: `성적 ${prev - last}점 하락`, tone: "err", weight: prev - last });
  }
  const rate = student.attendance.rate;
  if (rate !== null && rate < LOW_RATE) signals.push({ label: `출석률 ${rate}%`, tone: "warn", weight: LOW_RATE - rate });
  return signals;
}

/** 성적이 떨어졌거나 출석이 잦게 빠지는, 내 반 학생을 홈 하단에 모아 보여 준다. */
export function WatchStudents({ classIds }: { classIds: Set<number> | null }) {
  const students = useQuery(() => api.students.list(), []);

  const watched = classIds && students.data
    ? students.data
        .filter((student) => student.classId !== null && classIds.has(student.classId))
        .map((student) => ({ student, signals: signalsOf(student) }))
        .filter((item) => item.signals.length > 0)
        .sort((a, b) => sum(b.signals) - sum(a.signals) || a.student.name.localeCompare(b.student.name, "ko"))
    : null;

  return (
    <Card as="section" className={SECTION} aria-labelledby="watch-students">
      <CardHeader inset className={SECTION_HEAD}>
        <CardTitle id="watch-students" className="flex items-baseline gap-2">
          살펴볼 학생 {watched && <span className="text-caption text-fg-2 tabular-nums">{watched.length}</span>}
        </CardTitle>
        <Link href="/students" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), HEAD_BUTTON)}>
          학생 관리 <Icon name="chevR" size="s" />
        </Link>
      </CardHeader>
      {students.error && <ErrorBox message={students.error} onRetry={students.reload} />}
      {!watched && !students.error && <Loading shape="list" />}
      {watched && watched.length === 0 && (
        <Empty
          title="지금 살펴볼 학생이 없습니다."
          desc={`최근 시험이 직전보다 ${SCORE_DROP}점 이상 떨어졌거나 출석률이 ${LOW_RATE}% 미만인 학생을 보여 줍니다.`}
        />
      )}
      {watched?.slice(0, LIMIT).map(({ student, signals }) => {
        const recent = student.scores.slice(-2);
        return (
          <Link
            key={student.id}
            href={`/students/${student.id}`}
            className={cn(
              ROW,
              "grid-cols-[minmax(0,1fr)_auto_auto] hover:bg-hover focus-visible:-outline-offset-2 max-phone:grid-cols-[minmax(0,1fr)_auto]",
            )}
          >
            <span className="flex min-w-0 flex-col">
              <span role="heading" aria-level={3} className={ITEM_TITLE}>{student.name}</span>
              <span className={cn(ITEM_META, META_GROUP)}>
                <span>{student.className}</span>
                {recent.length > 0 && <span className="tabular-nums">최근 점수 {recent.join(" → ")}</span>}
              </span>
            </span>
            <span className="flex flex-wrap justify-end gap-1.5">
              {signals.map((signal) => (
                <Badge key={signal.label} tone={signal.tone}>{signal.label}</Badge>
              ))}
            </span>
            <Icon name="chevR" size="s" className="text-fg-2 max-phone:hidden" />
          </Link>
        );
      })}
      {watched && watched.length > LIMIT && (
        <p className={cn(ITEM_META, "border-t border-line px-5 py-3 max-phone:px-3")}>
          외 {watched.length - LIMIT}명은 학생 관리에서 확인하세요.
        </p>
      )}
    </Card>
  );
}

function sum(signals: Signal[]) {
  return signals.reduce((total, signal) => total + signal.weight, 0);
}
