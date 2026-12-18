import { GRADES, delta, dirTextClass, initial, pct, score, signed } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/badge";
import { cn } from "@/shared/lib/utils";
import type { Student } from "@/shared/types/models";
import type { Column } from "@/shared/ui/data-table";

/** 학생 목록·반 상세에서 공통으로 쓰는 DataTable 열. 이미 한 반만 보여 주는 목록에서는 `withClass: false`. */
export function studentColumns({ withClass = true }: { withClass?: boolean } = {}): Column<Student>[] {
  return [
    {
      key: "name",
      header: "학생 이름",
      width: "minmax(0, 1.6fr)",
      card: "title",
      sortValue: (s) => s.name,
      cell: (s) => (
        <span className="flex items-center gap-2.5">
          <span className="grid size-[34px] flex-none place-items-center rounded-full bg-brand-subtle text-caption font-semibold text-brand-ink" aria-hidden="true">
            {initial(s.name)}
          </span>
          <span className="block truncate font-medium">{s.name}</span>
        </span>
      ),
    },
    ...(withClass
      ? ([
          {
            key: "grade",
            header: "학년",
            width: "minmax(0, 0.7fr)",
            sortValue: (s) => {
              const i = GRADES.indexOf(s.grade);
              return i < 0 ? GRADES.length : i;
            },
            cell: (s) => s.grade,
          },
          {
            key: "class",
            header: "소속 정규반",
            width: "minmax(0, 1.4fr)",
            sortValue: (s) => s.className,
            cell: (s) => <span className={cn("block truncate", !s.className && "text-fg-2")}>{s.className ?? "미배정"}</span>,
          },
        ] satisfies Column<Student>[])
      : []),
    {
      key: "recent",
      header: "최근 점수",
      width: "minmax(0, 0.9fr)",
      card: "trail",
      sortValue: (s) => s.recentScore,
      cell: (s) => <span className="font-medium tabular-nums">{score(s.recentScore)}</span>,
    },
    {
      key: "avg",
      header: "평균 점수",
      width: "minmax(0, 0.9fr)",
      sortValue: (s) => s.avgScore,
      cell: (s) => <span className="tabular-nums">{score(s.avgScore)}</span>,
    },
    {
      key: "delta",
      header: "직전 대비",
      width: "minmax(0, 0.9fr)",
      card: "hide",
      cell: (s) => {
        const d = delta(s.scores);
        return <span className={cn("text-[13px] font-medium", dirTextClass(d))}>{signed(d)}</span>;
      },
    },
    {
      key: "attendance",
      header: "출석률",
      width: "minmax(0, 0.8fr)",
      sortValue: (s) => s.attendance.rate,
      cell: (s) => <span className="tabular-nums">{pct(s.attendance.rate)}</span>,
    },
    ...(withClass
      ? ([
          {
            key: "exams",
            header: "응시 기록",
            // 마지막 열은 배지 폭에 맞춰 오른쪽 끝에 붙인다. 시험 목록과 같은 규칙.
            width: "88px",
            align: "end",
            card: "hide",
            cell: (s) => <Badge>시험 {s.scores.length}회</Badge>,
          },
        ] satisfies Column<Student>[])
      : []),
  ];
}
