"use client";

import { useMemo, useState } from "react";
import { PageHead } from "@/shared/ui/page-head";
import { api } from "@/shared/api";
import { GRADES } from "@/shared/lib/format";
import { useQuery } from "@/shared/hooks/use-query";
import { Button } from "@/shared/ui/kit/button";
import { Card } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Dropdown, Empty, ErrorBox } from "@/shared/ui/controls";
import { Icon } from "@/shared/ui/icon";
import { useToast } from "@/shared/ui/toast";
import { StudentFormModal } from "./student-form-modal";
import { DataTable } from "@/shared/ui/data-table";
import { studentColumns } from "./student-columns";

export function StudentsPage() {
  const [q, setQ] = useState("");
  const [grade, setGrade] = useState("all");
  const [classId, setClassId] = useState(0);
  const [creating, setCreating] = useState(false);
  const toast = useToast();
  const classes = useQuery(() => api.classes.list(), []);
  const students = useQuery(() => api.students.list(), []);

  const all = students.data ?? [];
  const columns = useMemo(() => studentColumns(), []);
  // 학년 필터는 지금 불러온 학생들에게 실제로 있는 학년만 보인다.
  const gradeOptions = GRADES.filter((g) => all.some((s) => s.grade === g));
  const rows = all.filter(
    (s) => (!q.trim() || s.name.includes(q.trim())) && (grade === "all" || s.grade === grade) && (!classId || s.classId === classId),
  );
  const hasFilter = !!q || grade !== "all" || classId !== 0;
  // 학년을 바꾸면 그 학년에 없는 반 필터는 함께 푼다.
  const pickGrade = (g: string) => {
    setGrade(g);
    if (g !== "all" && classes.data?.find((c) => c.id === classId)?.grade !== g) setClassId(0);
  };
  const reset = () => {
    setQ("");
    setGrade("all");
    setClassId(0);
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        title="학생 관리"
        action={
          <Button type="button" onClick={() => setCreating(true)}>
            <Icon name="plus" size="s" />
            학생 등록
          </Button>
        }
      />
      <Card as="section" className="flex flex-wrap items-center gap-2 px-5 py-3 max-tablet:px-3.5">
        <div className="relative w-[min(260px,100%)]">
          <span className="absolute top-3 left-3 text-fg-3">
            <Icon name="search" size="s" />
          </span>
          <Input className="pl-9" placeholder="학생 이름 검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="학생 이름 검색" />
        </div>
        <Dropdown value={grade} onChange={pickGrade} options={[{ value: "all", label: "학년 전체" }, ...gradeOptions.map((g) => ({ value: g, label: g }))]} />
        <Dropdown
          value={classId}
          onChange={setClassId}
          options={[{ value: 0, label: "정규반 전체" }, ...(classes.data ?? []).filter((c) => grade === "all" || c.grade === grade).map((c) => ({ value: c.id, label: c.name }))]}
        />
        {hasFilter && (
          <Button type="button" variant="ghost" size="sm" onClick={reset}>
            필터 초기화
          </Button>
        )}
        <div className="min-w-0 flex-auto" />
        <span className="text-caption text-fg-2">
          {students.data ? (hasFilter ? `내 정규반 학생 ${all.length}명 중 ${rows.length}명` : `내 정규반 학생 ${all.length}명`) : ""}
        </span>
      </Card>

      {students.error && <ErrorBox message={students.error} onRetry={students.reload} />}
      <Card as="section">
        <DataTable
          label="학생 목록"
          columns={columns}
          rows={rows}
          rowKey={(s) => s.id}
          rowHref={(s) => `/students/${s.id}`}
          minWidth={760}
          loading={!students.data && !students.error}
          empty={
            students.data && (
              <Empty
                title={hasFilter ? "조건에 맞는 학생이 없어요" : "아직 등록된 학생이 없어요"}
                action={
                  hasFilter ? (
                    <Button type="button" variant="outline" onClick={reset}>
                      필터 초기화
                    </Button>
                  ) : (
                    <Button type="button" onClick={() => setCreating(true)}>
                      학생 등록
                    </Button>
                  )
                }
              />
            )
          }
        />
      </Card>

      {creating && (
        <StudentFormModal
          onClose={() => setCreating(false)}
          onSaved={(s) => {
            setCreating(false);
            toast(`'${s.name}' 학생을 등록했어요`);
            students.reload();
          }}
        />
      )}
    </div>
  );
}
