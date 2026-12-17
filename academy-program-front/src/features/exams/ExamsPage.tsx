"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHead } from "@/shared/ui/PageHead";
import { api } from "@/shared/api";
import { dot } from "@/shared/lib/date";
import { EXAM_TYPES, examStatus, score } from "@/shared/lib/format";
import { useQuery } from "@/shared/lib/use-query";
import type { Exam, ExamType } from "@/shared/types/models";
import { Dropdown, Empty, ErrorBox } from "@/shared/ui/controls";
import { type Column, DataTable } from "@/shared/ui/DataTable";
import { Icon } from "@/shared/ui/Icon";

const COLUMNS: Column<Exam>[] = [
  {
    key: "name",
    header: "시험명",
    width: "minmax(190px, 2fr)",
    card: "title",
    sortValue: (x) => x.name,
    cell: (x) => (
      <span className="row gap8">
        <span className="muted">
          <Icon name="file" size="s" />
        </span>
        <span className="b ell">{x.name}</span>
      </span>
    ),
  },
  { key: "type", header: "시험 유형", width: "minmax(0, 1fr)", card: "hide", cell: (x) => <span className="small muted">{EXAM_TYPES[x.type].label}</span> },
  { key: "class", header: "대상 정규반", width: "minmax(0, 1.2fr)", sortValue: (x) => x.className, cell: (x) => <span className="small ell">{x.className}</span> },
  { key: "date", header: "시험 날짜", width: "minmax(0, .8fr)", sortValue: (x) => x.date, cell: (x) => <span className="muted num">{dot(x.date)}</span> },
  { key: "total", header: "총점", width: "minmax(0, .5fr)", card: "hide", cell: (x) => <span className="num">{x.total}</span> },
  { key: "avg", header: "평균 점수", width: "minmax(0, .7fr)", sortValue: (x) => x.avgScore, cell: (x) => <span className="b num">{score(x.avgScore)}</span> },
  {
    key: "entered",
    header: "입력/응시",
    width: "minmax(0, .6fr)",
    cell: (x) => (
      <span className="num">
        {x.enteredCount}/{x.participantCount}
      </span>
    ),
  },
  {
    key: "status",
    header: "입력 상태",
    // 마지막 열은 배지 폭에 맞춰 오른쪽 끝에 붙인다. 표의 오른쪽 여백이 왼쪽과 같아진다.
    width: "104px",
    align: "end",
    card: "trail",
    sortValue: (x) => (x.participantCount === 0 ? null : x.enteredCount / x.participantCount),
    cell: (x) => {
      const st = examStatus(x);
      return <span className={`bdg ${st.tone}`}>{st.label}</span>;
    },
  },
];

export function ExamsPage() {
  const [q, setQ] = useState("");
  const [type, setType] = useState<ExamType | "all">("all");
  const [classId, setClassId] = useState(0);
  const [month, setMonth] = useState("all");
  const classes = useQuery(() => api.classes.list(), []);
  const exams = useQuery(() => api.exams.list(), []);

  const all = exams.data ?? [];
  const months = Array.from(new Set(all.map((e) => e.date.slice(0, 7)))).sort().reverse();
  const needle = q.trim().toLowerCase();
  const rows = all.filter(
    (e) =>
      (type === "all" || e.type === type) &&
      (!classId || e.classId === classId) &&
      (month === "all" || e.date.startsWith(month)) &&
      (!needle || e.name.toLowerCase().includes(needle)),
  );
  const hasFilter = needle !== "" || type !== "all" || classId !== 0 || month !== "all";
  const reset = () => {
    setQ("");
    setType("all");
    setClassId(0);
    setMonth("all");
  };

  return (
    <div className="page stack gap16">
      <PageHead
        title="시험 관리"
        action={
          <Link href="/exams/new" className="btn btn-p">
            <Icon name="plus" size="s" />
            시험 등록
          </Link>
        }
      />
      <section className="card list-toolbar">
        <div style={{ position: "relative", width: "min(260px, 100%)" }}>
          <span style={{ position: "absolute", left: 12, top: 12, color: "var(--c-text-3)" }}>
            <Icon name="search" size="s" />
          </span>
          <input className="inp" style={{ paddingLeft: 36 }} placeholder="시험명 검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="시험명 검색" />
        </div>
        <Dropdown
          label="시험 유형"
          value={type}
          onChange={setType}
          options={[{ value: "all" as const, label: "시험 유형 전체" }, ...(Object.keys(EXAM_TYPES) as ExamType[]).map((t) => ({ value: t, label: EXAM_TYPES[t].label }))]}
        />
        <Dropdown label="정규반" value={classId} onChange={setClassId} options={[{ value: 0, label: "정규반 전체" }, ...(classes.data ?? []).map((c) => ({ value: c.id, label: c.name }))]} />
        <Dropdown label="기간" value={month} onChange={setMonth} options={[{ value: "all", label: "전체 기간" }, ...months.map((m) => ({ value: m, label: `${m.slice(0, 4)}년 ${Number(m.slice(5))}월` }))]} />
        {hasFilter && (
          <button type="button" className="btn btn-g btn-sm" onClick={reset}>
            필터 초기화
          </button>
        )}
        <div className="grow" />
        <span className="small muted">내 정규반 시험 {rows.length}건</span>
      </section>

      {exams.error && <ErrorBox message={exams.error} onRetry={exams.reload} />}
      <section className="card">
        <DataTable
          label="시험 목록"
          columns={COLUMNS}
          rows={rows}
          rowKey={(x) => x.id}
          rowHref={(x) => `/exams/${x.id}`}
          minWidth={920}
          defaultSort={{ key: "date", dir: "desc" }}
          loading={exams.loading}
          empty={
            exams.data && (
              <Empty
                title={hasFilter ? "조건에 맞는 시험이 없어요" : "아직 등록된 시험이 없어요"}
                desc={hasFilter ? "검색어나 필터를 바꾸거나 초기화해 보세요." : "첫 시험을 등록해 보세요!"}
                action={
                  hasFilter ? (
                    <button type="button" className="btn btn-s" onClick={reset}>
                      필터 초기화
                    </button>
                  ) : (
                    <Link href="/exams/new" className="btn btn-p">
                      시험 등록
                    </Link>
                  )
                }
              />
            )
          }
        />
      </section>
    </div>
  );
}
