"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHead } from "@/shared/ui/page-head";
import { api } from "@/shared/api";
import { DOW } from "@/shared/lib/date";
import { useSettings } from "@/shared/hooks/use-settings";
import { useQuery } from "@/shared/hooks/use-query";
import type { ClassRoom } from "@/shared/types/models";
import { cn } from "@/shared/lib/utils";
import { Card } from "@/shared/ui/card";
import { Empty, ErrorBox, Loading, Seg } from "@/shared/ui/controls";
import { DataTable, type Column } from "@/shared/ui/data-table";
import { Icon } from "@/shared/ui/icon";
import { Button, buttonVariants } from "@/shared/ui/kit/button";
import { Skeleton } from "@/shared/ui/kit/skeleton";
import { linkClass } from "@/shared/ui/text-link";
import { useToast } from "@/shared/ui/toast";
import { ClassFormModal } from "./class-form-modal";

const GRADE = "inline-flex rounded-[5px] bg-brand-subtle px-[7px] py-0.5 text-xs font-medium whitespace-nowrap text-brand-ink";
const CARD_GRID = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-4";
/** 바로가기 버튼. 갈 곳의 메뉴 색(출결=초록, 시험=노랑)을 입혀 글자를 읽기 전에 구분되게 한다. 모바일(≤760px)에서는 눌러야 할 높이를 44px로 맞춘다. */
const ACTION_LINK = cn(
  buttonVariants({ variant: "ghost", size: "sm" }),
  "bg-tone-soft font-medium text-tone-ink hover:bg-tone hover:text-ink max-mobile:min-h-11",
);

function ClassActions({ room, className }: { room: ClassRoom; className?: string }) {
  return (
    <>
      <Link href={`/attendance?classId=${room.id}`} className={cn(ACTION_LINK, "tone-green", className)} aria-label={`${room.name} 출석 체크`}>
        <Icon name="calcheck" size="s" />
        출석 체크
      </Link>
      <Link href={`/exams/new?classId=${room.id}`} className={cn(ACTION_LINK, "tone-yellow", className)} aria-label={`${room.name} 시험 등록`}>
        <Icon name="file" size="s" />
        시험 등록
      </Link>
    </>
  );
}

/** 수업 요일을 한 글자씩 떼어 보인다. "월수금"처럼 붙어 있으면 요일을 한눈에 세기 어렵다. */
function ClassDays({ days }: { days: number[] }) {
  return (
    <span className="inline-flex gap-1">
      <span className="sr-only">{days.map((d) => DOW[d]).join(", ")}요일</span>
      {days.map((d) => (
        <span key={d} aria-hidden="true" className="grid size-6 place-items-center rounded-chip bg-sky-soft text-xs font-medium text-sky-ink">
          {DOW[d]}
        </span>
      ))}
    </span>
  );
}

const timeLabel = (r: ClassRoom) => `${r.startTime}–${r.endTime}`;

const COLUMNS: Column<ClassRoom>[] = [
  {
    key: "name",
    header: "반 이름",
    cell: (r) => (
      <span className="flex min-w-0 flex-col gap-0.5 py-2.5 max-mobile:py-0">
        <span className={cn(linkClass, "truncate")}>{r.name}</span>
        {r.description && <span className="truncate text-caption font-normal text-fg-2">{r.description}</span>}
      </span>
    ),
    width: "minmax(0, 1.6fr)",
    card: "title",
    sortValue: (r) => r.name,
  },
  { key: "grade", header: "학년", cell: (r) => <span className={GRADE}>{r.grade}</span>, width: "56px", card: "trail" },
  { key: "days", header: "수업 요일", cell: (r) => <ClassDays days={r.days} />, width: "112px" },
  { key: "time", header: "수업 시간", cell: (r) => <span className="tabular-nums">{timeLabel(r)}</span>, width: "112px", sortValue: (r) => r.startTime },
  { key: "students", header: "학생", cell: (r) => <span className="tabular-nums">{r.studentCount}명</span>, width: "56px", align: "end", sortValue: (r) => r.studentCount },
  { key: "exams", header: "시험", cell: (r) => <span className="tabular-nums">{r.examCount}회</span>, width: "56px", align: "end", sortValue: (r) => r.examCount },
  {
    key: "actions",
    header: "바로가기",
    cell: (r) => (
      <div className="flex flex-wrap justify-end gap-2 max-mobile:justify-start">
        <ClassActions room={r} />
      </div>
    ),
    // 숫자 열과 버튼이 붙어 보이지 않게 버튼 폭보다 넉넉히 잡는다.
    width: "252px",
    align: "end",
    card: "wide",
  },
];

export function ClassesPage() {
  const { data, loading, error, reload } = useQuery(() => api.classes.list(), []);
  const settings = useSettings();
  const toast = useToast();
  const [view, setView] = useState<"card" | "table">("card");
  const [creating, setCreating] = useState(false);
  const items = data ?? [];

  const created = (room: ClassRoom) => {
    setCreating(false);
    reload();
    const mine = settings.data?.teacher.id;
    toast(
      mine !== undefined && room.teacherId !== mine
        ? `'${room.name}' 반을 등록했어요. 담당이 ${room.teacher.name} 선생님이라 내 정규반에는 보이지 않아요`
        : `'${room.name}' 반을 등록했어요`,
    );
  };

  const createButton = (
    <Button onClick={() => setCreating(true)}>
      정규반 등록
    </Button>
  );

  return (
    <div className="flex flex-col gap-4">
      <PageHead title="내 정규반" action={createButton} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-fg-2">정규반 {items.length}개</span>
        <Seg
          value={view}
          options={[
            { value: "card", label: "카드" },
            { value: "table", label: "표" },
          ]}
          onChange={setView}
        />
      </div>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && view === "card" && (
        <div className={CARD_GRID} role="status" aria-label="불러오는 중">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="flex flex-col gap-3 p-5">
              <Skeleton className="h-6 w-3/5 rounded-full" />
              <Skeleton className="h-4 w-4/5 rounded-full" />
              <Skeleton className="mt-2 h-20 w-full rounded-control" />
              <Skeleton className="h-9 w-full rounded-full" />
            </Card>
          ))}
        </div>
      )}
      {loading && !data && view === "table" && (
        <Card as="section" aria-label="정규반 목록">
          <Loading shape="list" />
        </Card>
      )}
      {data && items.length === 0 && (
        <Card>
          <Empty
            title="아직 담당 정규반이 없어요"
            desc="정규반을 등록하면 학생 명단, 출결, 시험을 반별로 관리할 수 있어요. 등록하려면 학원 관리자에게 받은 등록 키가 필요해요."
            action={createButton}
          />
        </Card>
      )}

      {view === "card" && items.length > 0 && (
        <div className={CARD_GRID}>
          {items.map((room) => (
            <Card as="article" key={room.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 text-title leading-[1.35] font-bold tracking-[-0.02em] wrap-anywhere">
                  <Link href={`/classes/${room.id}`} className={linkClass}>{room.name}</Link>
                </h2>
                <span className={cn(GRADE, "mt-0.5 flex-none")}>{room.grade}</span>
              </div>
              {room.description && <p className="mt-1 line-clamp-2 text-caption text-fg-2 wrap-anywhere">{room.description}</p>}
              <dl className="mt-4 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 border-t border-line pt-4">
                <dt className="text-caption text-fg-3">수업</dt>
                <dd className="m-0 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  <ClassDays days={room.days} />
                  <span className="tabular-nums">{timeLabel(room)}</span>
                </dd>
                <dt className="text-caption text-fg-3">학생</dt>
                <dd className="m-0 tabular-nums">{room.studentCount}명</dd>
                <dt className="text-caption text-fg-3">시험</dt>
                <dd className="m-0 tabular-nums">{room.examCount}회 등록</dd>
              </dl>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
                <ClassActions room={room} className="w-full" />
              </div>
            </Card>
          ))}
        </div>
      )}

      {view === "table" && items.length > 0 && (
        <Card as="section" aria-label="정규반 목록">
          <DataTable label="정규반 목록" columns={COLUMNS} rows={items} rowKey={(r) => r.id} rowHref={(r) => `/classes/${r.id}`} minWidth={760} />
        </Card>
      )}

      {creating && <ClassFormModal onClose={() => setCreating(false)} onSaved={created} />}
    </div>
  );
}
