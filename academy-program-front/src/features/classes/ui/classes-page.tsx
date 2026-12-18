"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHead } from "@/shared/ui/page-head";
import { api } from "@/shared/api";
import { scheduleLabel } from "@/shared/lib/date";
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

const GRADE = "inline-flex rounded-[5px] bg-brand-subtle px-[7px] py-0.5 text-xs font-[650] whitespace-nowrap text-brand-ink";
const CARD_GRID = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-4";
/** 바로가기 버튼. 모바일(≤760px)에서는 눌러야 할 높이를 44px로 맞춘다. */
const ACTION_LINK = cn(buttonVariants({ variant: "outline", size: "sm" }), "max-mobile:min-h-11");

function ClassActions({ room, className }: { room: ClassRoom; className: string }) {
  return (
    <>
      <Link href={`/attendance?classId=${room.id}`} className={className} aria-label={`${room.name} 출석 체크`}>
        출석 체크
      </Link>
      <Link href={`/exams/new?classId=${room.id}`} className={className} aria-label={`${room.name} 시험 등록`}>
        시험 등록
      </Link>
    </>
  );
}

const COLUMNS: Column<ClassRoom>[] = [
  { key: "name", header: "반 이름", cell: (r) => <span className={linkClass}>{r.name}</span>, width: "minmax(0, 1.4fr)", card: "title", sortValue: (r) => r.name },
  { key: "grade", header: "학년", cell: (r) => <span className={GRADE}>{r.grade}</span>, width: "64px", card: "trail" },
  { key: "schedule", header: "수업 일정", cell: (r) => <span className="tabular-nums">{scheduleLabel(r)}</span>, width: "minmax(150px, 1fr)" },
  { key: "students", header: "학생 수", cell: (r) => <span className="tabular-nums">{r.studentCount}명</span>, width: "76px", align: "end", sortValue: (r) => r.studentCount },
  { key: "exams", header: "등록 시험", cell: (r) => <span className="tabular-nums">{r.examCount}회</span>, width: "88px", align: "end", sortValue: (r) => r.examCount },
  {
    key: "actions",
    header: "바로가기",
    cell: (r) => (
      <div className="flex flex-wrap gap-2">
        <ClassActions room={r} className={ACTION_LINK} />
      </div>
    ),
    width: "204px",
    align: "end",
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
        <span className="font-semibold">정규반 {items.length}개</span>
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
            <Card key={i} className="flex flex-col gap-3 p-4">
              <Skeleton className="h-6 w-3/5 rounded-full" />
              <Skeleton className="h-9 w-full rounded-control" />
              <Skeleton className="h-4 w-2/5 rounded-full" />
              <Skeleton className="h-9 w-1/2 rounded-full" />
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
            <Card as="article" key={room.id} className="flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1.5">
                <h2 className="text-[18px] leading-[1.35] font-bold wrap-anywhere">
                  <Link href={`/classes/${room.id}`} className={linkClass}>{room.name}</Link>
                </h2>
                <span className={GRADE}>{room.grade}</span>
              </div>
              <div className="flex items-center gap-2 rounded-control bg-info-bg px-2.5 py-2 text-caption font-semibold text-info">
                <Icon name="clock" size="s" />
                <span className="tabular-nums">{scheduleLabel(room)}</span>
              </div>
              <dl className="m-0 grid grid-cols-2 gap-2.5">
                {[
                  ["학생", `${room.studentCount}명`],
                  ["등록 시험", `${room.examCount}회`],
                ].map(([label, value]) => (
                  <div key={label} className="flex flex-wrap items-baseline gap-x-[7px] gap-y-0.5">
                    <dt className="text-caption text-fg-2">{label}</dt>
                    <dd className="m-0 font-[650] tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              {room.description && <p className="line-clamp-2 text-caption text-fg-2 wrap-anywhere">{room.description}</p>}
              <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-2.5">
                <ClassActions room={room} className={ACTION_LINK} />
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
