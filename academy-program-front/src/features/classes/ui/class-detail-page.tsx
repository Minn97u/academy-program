"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { PageHead } from "@/shared/ui/page-head";
import { StudentFormModal, studentColumns } from "@/features/students";
import { api, errorMessage } from "@/shared/api";
import { dot, scheduleLabel } from "@/shared/lib/date";
import { EXAM_TYPES, examStatus, pct, score } from "@/shared/lib/format";
import type { Exam, Student } from "@/shared/types/models";
import { useQuery } from "@/shared/hooks/use-query";
import { Badge } from "@/shared/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { Empty, ErrorBox, Loading, Tabs } from "@/shared/ui/controls";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { DataTable, type Column } from "@/shared/ui/data-table";
import { Button, buttonVariants } from "@/shared/ui/kit/button";
import { Meta, MetaGrid, MetaUnit } from "@/shared/ui/meta";
import { useToast } from "@/shared/ui/toast";
import { ClassFormModal } from "./class-form-modal";

type Tab = "students" | "exams" | "attendance";

export function ClassDetailPage({ id }: { id: number }) {
  const router = useRouter();
  const toast = useToast();
  const cls = useQuery(() => api.classes.get(id), [id]);
  const students = useQuery(() => api.students.list({ classId: id }), [id]);
  const exams = useQuery(() => api.exams.list({ classId: id }), [id]);
  const [tab, setTab] = useState<Tab>("students");
  const [modal, setModal] = useState<"edit" | "student" | "delete" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const c = cls.data;
  const studentCols = useMemo(() => studentColumns({ withClass: false }), []);
  const examCols = useMemo(() => examColumns(), []);
  const attendanceCols = useMemo(() => attendanceColumns(), []);

  if (cls.error) return <ErrorBox message={cls.error} onRetry={cls.reload} />;
  if (!c) return <Loading shape="detail" />;

  const rows = students.data ?? [];
  const avg = rows.filter((s) => s.avgScore != null).map((s) => s.avgScore as number);
  const classAvg = avg.length ? Math.round((avg.reduce((a, b) => a + b, 0) / avg.length) * 10) / 10 : null;
  const att = rows.reduce((a, s) => ({ present: a.present + s.attendance.present, late: a.late + s.attendance.late, absent: a.absent + s.attendance.absent }), { present: 0, late: 0, absent: 0 });
  const attTotal = att.present + att.late + att.absent;
  const attRate = attTotal ? Math.round(((att.present + att.late) / attTotal) * 100) : null;

  const remove = async () => {
    setDeleting(true);
    try {
      await api.classes.remove(id);
      setModal(null);
      toast(`'${c.name}' 정규반을 삭제했어요`);
      router.push("/classes");
    } catch (e) {
      toast(errorMessage(e, "정규반을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요."), { tone: "error" });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHead title={c.name} desc={[c.grade, c.description]} back={{ href: "/classes", label: "내 정규반" }} />
      <Card as="section" pad>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" onClick={() => setModal("edit")}>
            반 정보 수정
          </Button>
          <Button variant="outline" onClick={() => setModal("student")}>
            학생 추가
          </Button>
          <Link href={`/attendance?classId=${c.id}`} className={buttonVariants({ variant: "outline" })}>
            출석 체크
          </Link>
          <Link href={`/exams/new?classId=${c.id}`} className={buttonVariants()}>
            시험 등록
          </Link>
        </div>
        <MetaGrid>
          <Meta label="담당 선생님" small>{c.teacher.name}</Meta>
          <Meta label="학생 수">
            {c.studentCount}
            <MetaUnit>명</MetaUnit>
          </Meta>
          <Meta label="수업 일정" small>{scheduleLabel(c)}</Meta>
          <Meta label="평균 성적">{score(classAvg)}</Meta>
          <Meta label="누적 출석률">{pct(attRate)}</Meta>
        </MetaGrid>
      </Card>

      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "students", label: "학생 명단" },
          { value: "exams", label: "시험" },
          { value: "attendance", label: "출결 기록" },
        ]}
      />

      {tab === "students" && (
        <>
          {students.error && <ErrorBox message={students.error} onRetry={students.reload} />}
          <Card as="section">
            <DataTable
              label={`${c.name} 학생 명단`}
              columns={studentCols}
              rows={rows}
              rowKey={(s) => s.id}
              rowHref={(s) => `/students/${s.id}`}
              minWidth={560}
              loading={!students.data && !students.error}
              empty={
                students.data && (
                  <Empty
                    title="아직 등록된 학생이 없어요"
                    action={
                      <Button onClick={() => setModal("student")}>
                        학생 추가
                      </Button>
                    }
                  />
                )
              }
            />
          </Card>
        </>
      )}

      {tab === "exams" && (
        <>
          {exams.error && <ErrorBox message={exams.error} onRetry={exams.reload} />}
          <Card as="section">
            <DataTable
              label={`${c.name} 시험 목록`}
              columns={examCols}
              rows={exams.data ?? []}
              rowKey={(x) => x.id}
              rowHref={(x) => `/exams/${x.id}`}
              minWidth={640}
              loading={!exams.data && !exams.error}
              empty={
                exams.data && (
                  <Empty
                    title="아직 등록된 시험이 없어요"
                    desc="첫 시험을 등록해 보세요!"
                    action={
                      <Link href={`/exams/new?classId=${c.id}`} className={buttonVariants()}>
                        시험 등록
                      </Link>
                    }
                  />
                )
              }
            />
          </Card>
        </>
      )}

      {tab === "attendance" && (
        <>
          {students.error && <ErrorBox message={students.error} onRetry={students.reload} />}
          <Card as="section">
            <CardHeader inset>
              <div>
                <CardTitle>학생별 출결 현황</CardTitle>
                <CardDescription>누적 기준이며 출석률은 (출석+지각) / 체크한 수업일입니다</CardDescription>
              </div>
              <Link href={`/attendance?classId=${c.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                출석 체크
              </Link>
            </CardHeader>
            <DataTable
              label={`${c.name} 학생별 출결 현황`}
              columns={attendanceCols}
              rows={rows}
              rowKey={(s) => s.id}
              rowHref={(s) => `/students/${s.id}`}
              minWidth={520}
              loading={!students.data && !students.error}
              empty={students.data && <Empty title="학생이 없어요" />}
            />
          </Card>
        </>
      )}

      <div className="flex items-center justify-end pt-2">
        <Button variant="destructive" size="sm" onClick={() => setModal("delete")}>
          정규반 삭제
        </Button>
      </div>

      {modal === "delete" && (
        <ConfirmDialog
          title={`'${c.name}' 정규반을 삭제할까요?`}
          desc="삭제한 뒤에는 되돌릴 수 없어요."
          items={[
            c.examCount > 0 && `시험 ${c.examCount}건과 입력된 성적이 함께 삭제돼요`,
            "이 반의 출결 기록이 함께 삭제돼요",
            c.studentCount > 0 && `학생 ${c.studentCount}명은 삭제되지 않고 미배정으로 남아요`,
          ].filter((item): item is string => Boolean(item))}
          confirmLabel="정규반 삭제"
          busy={deleting}
          onConfirm={remove}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "edit" && (
        <ClassFormModal
          initial={c}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            toast("반 정보를 저장했어요");
            cls.reload();
          }}
        />
      )}
      {modal === "student" && (
        <StudentFormModal
          defaultClass={{ id: c.id, grade: c.grade }}
          onClose={() => setModal(null)}
          onSaved={(s) => {
            setModal(null);
            toast(`'${s.name}' 학생을 등록했어요`);
            students.reload();
            cls.reload();
          }}
        />
      )}
    </div>
  );
}

function examColumns(): Column<Exam>[] {
  return [
    { key: "name", header: "시험명", width: "minmax(0, 2fr)", card: "title", sortValue: (x) => x.name, cell: (x) => <span className="block truncate font-semibold">{x.name}</span> },
    { key: "type", header: "유형", width: "minmax(0, 0.9fr)", cell: (x) => <span className="text-caption text-fg-2">{EXAM_TYPES[x.type].label}</span> },
    { key: "date", header: "날짜", width: "minmax(0, 1fr)", sortValue: (x) => x.date, cell: (x) => <span className="text-fg-2 tabular-nums">{dot(x.date)}</span> },
    {
      key: "entered",
      header: "응시",
      width: "minmax(0, 0.7fr)",
      cell: (x) => (
        <span className="tabular-nums">
          {x.enteredCount}/{x.participantCount}
        </span>
      ),
    },
    { key: "avg", header: "평균", width: "minmax(0, 0.7fr)", sortValue: (x) => x.avgScore, cell: (x) => <span className="font-semibold tabular-nums">{score(x.avgScore)}</span> },
    {
      key: "status",
      header: "입력 상태",
      width: "minmax(0, 1.2fr)",
      card: "trail",
      cell: (x) => <Badge tone={examStatus(x).tone}>{examStatus(x).label}</Badge>,
    },
  ];
}

function attendanceColumns(): Column<Student>[] {
  return [
    { key: "name", header: "학생", width: "minmax(0, 1.6fr)", card: "title", sortValue: (s) => s.name, cell: (s) => <span className="block truncate font-semibold">{s.name}</span> },
    { key: "present", header: "출석", width: "minmax(0, 0.7fr)", cell: (s) => <span className="tabular-nums">{s.attendance.present}</span> },
    { key: "late", header: "지각", width: "minmax(0, 0.7fr)", cell: (s) => <span className="tabular-nums">{s.attendance.late}</span> },
    { key: "absent", header: "결석", width: "minmax(0, 0.7fr)", cell: (s) => <span className="tabular-nums">{s.attendance.absent}</span> },
    { key: "rate", header: "출석률", width: "minmax(0, 0.8fr)", card: "trail", sortValue: (s) => s.attendance.rate, cell: (s) => <span className="font-semibold tabular-nums">{pct(s.attendance.rate)}</span> },
  ];
}
