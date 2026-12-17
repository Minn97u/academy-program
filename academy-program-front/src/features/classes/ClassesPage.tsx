"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHead } from "@/shared/ui/PageHead";
import { api } from "@/shared/api";
import { scheduleLabel } from "@/shared/lib/date";
import { useSettings } from "@/shared/lib/settings";
import { useQuery } from "@/shared/lib/use-query";
import type { ClassRoom } from "@/shared/types/models";
import { Empty, ErrorBox, Loading, Seg } from "@/shared/ui/controls";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { Icon } from "@/shared/ui/Icon";
import { Skeleton } from "@/shared/ui/kit/skeleton";
import { useToast } from "@/shared/ui/toast";
import { ClassFormModal } from "./ClassFormModal";
import styles from "./ClassesPage.module.css";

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
  { key: "name", header: "반 이름", cell: (r) => <span className="link">{r.name}</span>, width: "minmax(0, 1.4fr)", card: "title", sortValue: (r) => r.name },
  { key: "grade", header: "학년", cell: (r) => <span className={styles.grade}>{r.grade}</span>, width: "64px", card: "trail" },
  { key: "schedule", header: "수업 일정", cell: (r) => <span className="num">{scheduleLabel(r)}</span>, width: "minmax(150px, 1fr)" },
  { key: "students", header: "학생 수", cell: (r) => <span className="num">{r.studentCount}명</span>, width: "76px", align: "end", sortValue: (r) => r.studentCount },
  { key: "exams", header: "등록 시험", cell: (r) => <span className="num">{r.examCount}회</span>, width: "88px", align: "end", sortValue: (r) => r.examCount },
  {
    key: "actions",
    header: "바로가기",
    cell: (r) => (
      <div className={styles.rowActions}>
        <ClassActions room={r} className="btn btn-s btn-sm" />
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
    <button type="button" className="btn btn-p" onClick={() => setCreating(true)}>
      정규반 등록
    </button>
  );

  return (
    <div className="page stack gap16">
      <PageHead title="내 정규반" action={createButton} />
      <div className="row between wrap gap12">
        <span className="b">정규반 {items.length}개</span>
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
        <div className={styles.cards} role="status" aria-label="불러오는 중">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`card ${styles.skeletonCard}`}>
              <Skeleton className="h-6 w-3/5 rounded-full" />
              <Skeleton className="h-9 w-full rounded-(--radius-control)" />
              <Skeleton className="h-4 w-2/5 rounded-full" />
              <Skeleton className="h-9 w-1/2 rounded-full" />
            </div>
          ))}
        </div>
      )}
      {loading && !data && view === "table" && (
        <section className="card" aria-label="정규반 목록">
          <Loading shape="list" />
        </section>
      )}
      {data && items.length === 0 && (
        <div className="card">
          <Empty
            title="아직 담당 정규반이 없어요"
            desc="정규반을 등록하면 학생 명단, 출결, 시험을 반별로 관리할 수 있어요. 등록하려면 학원 관리자에게 받은 등록 키가 필요해요."
            action={createButton}
          />
        </div>
      )}

      {view === "card" && items.length > 0 && (
        <div className={styles.cards}>
          {items.map((room) => (
            <article key={room.id} className={`card ${styles.card}`}>
              <div className={styles.cardHeading}>
                <h2 className={styles.name}>
                  <Link href={`/classes/${room.id}`} className="link">{room.name}</Link>
                </h2>
                <span className={styles.grade}>{room.grade}</span>
              </div>
              <div className={styles.schedule}>
                <Icon name="clock" size="s" />
                <span className="num">{scheduleLabel(room)}</span>
              </div>
              <dl className={styles.metrics}>
                <div><dt>학생</dt><dd className="num">{room.studentCount}명</dd></div>
                <div><dt>등록 시험</dt><dd className="num">{room.examCount}회</dd></div>
              </dl>
              {room.description && <p className={styles.description}>{room.description}</p>}
              <div className={styles.actions}>
                <ClassActions room={room} className="btn btn-s btn-sm" />
              </div>
            </article>
          ))}
        </div>
      )}

      {view === "table" && items.length > 0 && (
        <section className="card" aria-label="정규반 목록">
          <DataTable label="정규반 목록" columns={COLUMNS} rows={items} rowKey={(r) => r.id} rowHref={(r) => `/classes/${r.id}`} minWidth={760} />
        </section>
      )}

      {creating && <ClassFormModal onClose={() => setCreating(false)} onSaved={created} />}
    </div>
  );
}
