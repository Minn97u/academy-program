"use client";

import Link from "next/link";
import { resultStatus } from "@/shared/lib/format";
import type { ExamDetail } from "@/shared/types/models";
import { Empty } from "@/shared/ui/controls";
import { DataTable, type Column } from "@/shared/ui/DataTable";

type Participant = ExamDetail["students"][number];
type Row = { student: Participant; rank: number | null };

/** 오답 문항 수 칸. 만점이 아닌데 오답 번호가 비어 있으면 입력 누락이 보이도록 미입력으로 표시한다. */
function wrongCount(exam: ExamDetail, result: Participant["result"]) {
  const n = result?.wrongNumbers.length ?? 0;
  if (n === 0 && result?.status === "DONE" && result.score != null && result.score < exam.total) return <span className="small muted">미입력</span>;
  return <span className="small num">{n}개</span>;
}

/** 학생별 결과: 점수 순 랭킹 표. */
export function ExamResults({ exam }: { exam: ExamDetail }) {
  const done = exam.students.filter((s) => s.result?.status === "DONE" && s.result.score != null).sort((a, b) => (b.result?.score ?? 0) - (a.result?.score ?? 0));
  const rest = exam.students.filter((s) => !done.includes(s));
  if (done.length === 0) return <Empty title="입력된 결과가 없어요" desc="성적 입력 탭에서 학생별 점수를 먼저 입력하세요." />;

  // 동점은 같은 순위(1, 1, 3 방식).
  const rows: Row[] = [
    ...done.map((student) => ({ student, rank: done.findIndex((x) => x.result?.score === student.result?.score) + 1 })),
    ...rest.map((student) => ({ student, rank: null })),
  ];

  const reportLink = (student: Participant) => (
    <Link href={`/exams/${exam.id}/report/${student.id}`} className="btn btn-s btn-sm">
      리포트
    </Link>
  );

  const columns: Column<Row>[] = [
    { key: "rank", header: "순위", width: "64px", card: "trail", cell: ({ rank }) => (rank == null ? <span className="rank-n muted">—</span> : <span className="rank-n">{rank}위</span>) },
    {
      key: "name",
      header: "학생 이름",
      width: "minmax(120px, 1.4fr)",
      card: "title",
      cell: ({ student }) => (
        <Link href={`/students/${student.id}`} className="link">
          {student.name}
        </Link>
      ),
    },
    {
      key: "score",
      header: "시험 점수",
      cell: ({ student, rank }) => {
        if (rank != null) return <span className="b num">{student.result?.score ?? 0}점</span>;
        const rs = resultStatus(student.result?.status);
        return <span className={`bdg ${rs.tone}`}>{rs.label}</span>;
      },
    },
    {
      key: "delta",
      header: "반 평균 대비",
      cell: ({ student, rank }) => {
        if (rank == null || exam.avgScore == null) return <span className="muted">—</span>;
        const d = Math.round(((student.result?.score ?? 0) - exam.avgScore) * 10) / 10;
        return <span className={`delta ${d === 0 ? "flat" : d > 0 ? "up" : "down"}`}>{`${d > 0 ? "+" : ""}${d}점`}</span>;
      },
    },
    { key: "wrong", header: "오답 문항 수", cell: ({ student, rank }) => (rank == null ? <span className="muted">—</span> : wrongCount(exam, student.result)) },
    {
      key: "report",
      header: "리포트",
      cell: ({ student }) => (student.result?.status === "DONE" ? reportLink(student) : <span className="muted">—</span>),
    },
  ];

  return (
    <section className="card" aria-labelledby="results-title">
      <div className="card-hp">
        <h2 id="results-title" className="card-t">
          학생별 결과
        </h2>
      </div>
      <DataTable label="학생별 결과" columns={columns} rows={rows} rowKey={({ student }) => student.id} />
      <p className="xs muted" style={{ padding: "12px 20px 16px" }}>
        동점은 같은 순위로 표시되며, 성적을 입력하지 않았거나 응시하지 않은 학생은 순위에서 제외됩니다.
      </p>
    </section>
  );
}
