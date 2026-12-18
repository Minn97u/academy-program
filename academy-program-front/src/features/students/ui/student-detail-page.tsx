"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { PageHead } from "@/shared/ui/page-head";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { DataTable, type Column } from "@/shared/ui/data-table";
import { Badge } from "@/shared/ui/badge";
import { Card, CardHeader, CardTitle } from "@/shared/ui/card";
import { Button } from "@/shared/ui/kit/button";
import { Textarea } from "@/shared/ui/input";
import { MetaGrid } from "@/shared/ui/meta";
import { linkClass } from "@/shared/ui/text-link";
import { cn } from "@/shared/lib/utils";
import { Field, fieldProps, focusFirstInvalid, labelClass } from "@/shared/ui/field";
import { api, errorMessage } from "@/shared/api";
import { DOW, addMonths, dot, monthCells, monthLabel } from "@/shared/lib/date";
import { ATT_LABEL, EXAM_TYPES, NOTE_KINDS, delta, dirTextClass, pct, score, signed } from "@/shared/lib/format";
import { useQuery } from "@/shared/hooks/use-query";
import { useToday } from "@/shared/hooks/use-today";
import { Chips, Empty, ErrorBox, Loading, Tabs } from "@/shared/ui/controls";
import { Icon } from "@/shared/ui/icon";
import { useToast } from "@/shared/ui/toast";
import type { StudentNote, StudentRecord } from "@/shared/types/models";
import { StudentFormModal } from "./student-form-modal";

type Tab = "records" | "attendance" | "notes";
const ATT_TONE = { PRESENT: "text-success", LATE: "text-warning", ABSENT: "text-error" } as const;
// 출결 달력 칸. 학생 상세 달력은 칸 사이를 1px 선으로 나누고(바깥 .cal 배경이 비쳐 보임) 모서리·테두리를 없앤다.
const CAL_CELL = "flex min-h-[68px] w-full flex-col gap-0.5 rounded-none border-0 bg-surface px-2.5 py-2 text-xs";

export function StudentDetailPage({ id }: { id: number }) {
  const router = useRouter();
  const toast = useToast();
  const { data: s, error, reload } = useQuery(() => api.students.get(id), [id]);
  const [tab, setTab] = useState<Tab>("records");
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState<StudentNote | null>(null);
  const [noteDeleting, setNoteDeleting] = useState(false);
  const [calOffset, setCalOffset] = useState(0);
  const [note, setNote] = useState({ kind: NOTE_KINDS[0], text: "" });
  const [noteError, setNoteError] = useState<string | undefined>();
  const [noteFailure, setNoteFailure] = useState<string | null>(null);
  const [noteSaving, setNoteSaving] = useState(false);
  const noteFormRef = useRef<HTMLFormElement>(null);
  const today = useToday();

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!s || !today) return <Loading shape="detail" />;
  const calMonth = addMonths(today.slice(0, 7), calOffset);

  const d = delta(s.scores);
  // recentScore는 응시한 시험 기준이므로, 시험명도 미응시 기록을 건너뛴 최근 응시 시험에서 가져온다.
  const recentExam = s.records.find((r) => r.status === "DONE" && r.score != null);
  const attByDate = new Map(s.attendanceRecords.map((a) => [a.date, a]));

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (noteSaving) return;
    if (!note.text.trim()) {
      setNoteError("메모 내용을 입력해 주세요.");
      requestAnimationFrame(() => focusFirstInvalid(noteFormRef.current));
      return;
    }
    setNoteSaving(true);
    setNoteFailure(null);
    try {
      await api.students.addNote(id, { kind: note.kind, text: note.text.trim() });
      setNote((cur) => ({ ...cur, text: "" }));
      toast("메모를 저장했어요");
      reload();
    } catch (err) {
      setNoteFailure(errorMessage(err, "메모를 저장하지 못했어요. 잠시 후 다시 시도해 주세요."));
    } finally {
      setNoteSaving(false);
    }
  };
  const removeNote = async () => {
    if (!noteToDelete) return;
    setNoteDeleting(true);
    try {
      await api.students.removeNote(id, noteToDelete.id);
      toast("메모를 삭제했어요");
      reload();
    } catch (err) {
      toast(errorMessage(err, "메모를 삭제하지 못했어요"), { tone: "error" });
    } finally {
      setNoteDeleting(false);
      setNoteToDelete(null);
    }
  };
  const remove = async () => {
    setDeleting(true);
    try {
      await api.students.remove(id);
      toast(`'${s.name}' 학생을 삭제했어요`);
      router.push("/students");
    } catch (err) {
      toast(errorMessage(err, "학생을 삭제하지 못했어요"), { tone: "error" });
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const recordColumns: Column<StudentRecord>[] = [
    {
      key: "name",
      header: "시험명",
      card: "title",
      width: "minmax(0, 2.2fr)",
      cell: (x) => <span className={linkClass}>{x.name}</span>,
    },
    { key: "type", header: "유형", width: "minmax(0, 1.3fr)", cell: (x) => <span className="text-caption text-fg-2">{EXAM_TYPES[x.type].label}</span> },
    {
      key: "date",
      header: "날짜",
      width: "minmax(0, 1fr)",
      sortValue: (x) => x.date,
      cell: (x) => <span className="tabular-nums text-fg-2">{dot(x.date)}</span>,
    },
    {
      key: "score",
      header: "점수",
      width: "minmax(0, 1fr)",
      sortValue: (x) => x.score,
      cell: (x) =>
        x.status === "ABSENT" ? <Badge>미응시</Badge> : <span className="font-medium tabular-nums">{score(x.score)}</span>,
    },
    {
      key: "diff",
      header: "반 평균 대비",
      width: "minmax(0, 1fr)",
      cell: (x) => {
        const diff = x.score != null && x.classAvg != null ? Math.round((x.score - x.classAvg) * 10) / 10 : null;
        return <span className={cn("tabular-nums", dirTextClass(diff))}>{signed(diff)}</span>;
      },
    },
    {
      key: "wrong",
      header: "오답 수",
      width: "minmax(0, 0.8fr)",
      cell: (x) => <span className="tabular-nums">{x.wrongNumbers.length ? `${x.wrongNumbers.length}개` : "—"}</span>,
    },
    {
      key: "report",
      header: "리포트",
      card: "trail",
      width: "minmax(0, 0.8fr)",
      cell: (x) =>
        x.reportReady ? (
          <Link href={`/exams/${x.examId}/report/${s.id}`} className="relative z-10 text-caption font-semibold text-brand-ink underline-offset-3 hover:underline focus-visible:underline max-mobile:inline-flex max-mobile:min-h-11 max-mobile:items-center" aria-label={`${x.name} 리포트 보기`}>
            리포트
          </Link>
        ) : (
          <span className="text-caption text-fg-2">—</span>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHead title={`${s.name} 학생`} back={{ href: "/students", label: "학생 관리" }} />
      <Card as="section" pad>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex min-w-0 flex-auto flex-col gap-1">
            <div className="flex flex-wrap items-center gap-4 text-caption text-fg-2">
              <span>{s.grade}</span>
              {s.classId ? (
                <Link href={`/classes/${s.classId}`} className={linkClass}>
                  {s.className}
                </Link>
              ) : (
                <span>미배정</span>
              )}
              {s.teacherName && <span>담당 {s.teacherName} 선생님</span>}
              <span>보호자 {s.phone || "—"}</span>
              <span>등록일 {dot(s.enrolledAt)}</span>
            </div>
            {s.memo && <p className="text-caption text-fg-2">{s.memo}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={() => setEditing(true)}>
              <Icon name="edit" size="s" />
              정보 수정
            </Button>
          </div>
        </div>
      </Card>

      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "records", label: "시험 기록" },
          { value: "attendance", label: "출결 기록" },
          { value: "notes", label: "상담 및 메모" },
        ]}
      />

      {tab === "records" && (
        <MetaGrid className="mt-0 grid-cols-[repeat(auto-fit,minmax(min(135px,100%),1fr))] border-t-0">
          <div className="flex flex-col gap-0.5 pr-4">
            <span className="text-caption text-fg-2">최근 시험 점수</span>
            <span className="text-display font-bold tracking-[-0.03em] tabular-nums">{score(s.recentScore)}</span>
            <span className="block truncate text-caption text-fg-2">{recentExam?.name ?? "응시 기록 없음"}</span>
          </div>
          <div className="flex flex-col gap-0.5 pr-4">
            <span className="text-caption text-fg-2">평균 점수</span>
            <span className="text-display font-bold tracking-[-0.03em] tabular-nums">{score(s.avgScore)}</span>
            <span className="text-caption text-fg-2">응시 {s.scores.length}회</span>
          </div>
          <div className="flex flex-col gap-0.5 pr-4">
            <span className="text-caption text-fg-2">직전 시험 대비</span>
            <span className={cn("pt-[5px] text-[15px] font-semibold", dirTextClass(d))}>{signed(d)}</span>
          </div>
        </MetaGrid>
      )}

      {tab === "records" && (
        <Card as="section" pad className="flex flex-col gap-3">
          <CardTitle>누적 취약 단원</CardTitle>
          {s.weakUnits.length === 0 ? (
            <p className="text-caption text-fg-2">
              {s.records.some((x) => x.reportReady && ((x.score != null && x.score >= x.total) || x.wrongNumbers.length > 0))
                ? "분석된 시험에서 틀린 문항이 없어요."
                : "문항 분석된 시험에 오답 문항을 입력하면 취약 단원이 여기에 모여요."}
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {s.weakUnits.slice(0, 6).map((w) => (
                <li key={w.unit} className="flex min-w-0 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-caption font-medium">{w.unit}</span>
                    <span className="text-caption tabular-nums text-fg-2">
                      오답 {w.wrong}/{w.total}문항 · 시험 {w.exams}회
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-pill bg-hover" role="img" aria-label={`${w.unit} 오답률 ${w.wrongRate}%`}>
                    <div className="h-full rounded-pill bg-red" style={{ width: `${w.wrongRate}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === "records" && (
        <Card as="section">
          <DataTable
            label="시험 기록"
            columns={recordColumns}
            rows={s.records}
            rowKey={(x) => x.examId}
            rowHref={(x) => `/exams/${x.examId}`}
            minWidth={720}
            defaultSort={{ key: "date", dir: "desc" }}
            empty={<Empty title="응시한 시험이 없어요." />}
          />
        </Card>
      )}

      {tab === "attendance" && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-4 border-b border-line py-2.5 text-caption">
            <span>누적 출석률 <strong className="font-semibold">{pct(s.attendance.rate)}</strong></span>
            <span>출석 {s.attendance.present}회</span>
            <span>지각 {s.attendance.late}회</span>
            <span>결석 {s.attendance.absent}회</span>
          </div>
          <Card as="section" className="w-full px-6 pt-5 pb-6 max-phone:px-3.5">
            <CardHeader>
              <CardTitle>{monthLabel(calMonth)} 출결</CardTitle>
              <div className="flex items-center gap-1.5">
                <Button type="button" variant="outline" size="icon-sm" onClick={() => setCalOffset(calOffset - 1)} aria-label="이전 달">
                  <Icon name="chevL" size="s" />
                </Button>
                <Button type="button" variant="outline" size="icon-sm" onClick={() => setCalOffset(calOffset + 1)} aria-label="다음 달">
                  <Icon name="chevR" size="s" />
                </Button>
              </div>
            </CardHeader>
            <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-px border border-line bg-line">
              {DOW.map((w) => (
                <span key={w} className="bg-surface py-1 text-center text-xs font-medium text-fg-2">
                  {w}
                </span>
              ))}
              {monthCells(calMonth).map((date, i) => {
                if (!date) return <div key={`b${i}`} className={cn(CAL_CELL, "bg-transparent")} />;
                const a = attByDate.get(date);
                return (
                  <div key={date} className={cn(CAL_CELL, !a && "bg-canvas text-fg-2")}>
                    <span className={cn("font-medium", date === today && "text-brand-ink")}>{Number(date.slice(8))}</span>
                    {a && <span className={cn("self-start text-xs leading-[1.2] font-medium whitespace-nowrap", ATT_TONE[a.status])}>{ATT_LABEL[a.status]}</span>}
                  </div>
                );
              })}
            </div>
            {s.attendanceRecords.some((record) => record.date.startsWith(calMonth) && record.memo) && (
              <details className="mt-3 text-caption [&_ul]:pl-5 [&_ul]:wrap-anywhere">
                <summary className="cursor-pointer">이달의 출결 비고</summary>
                <ul>
                  {s.attendanceRecords.filter((record) => record.date.startsWith(calMonth) && record.memo).map((record) => (
                    <li key={record.date}><strong className="font-semibold">{Number(record.date.slice(8))}일</strong> {record.memo}</li>
                  ))}
                </ul>
              </details>
            )}
          </Card>
        </div>
      )}

      {tab === "notes" && (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-5 max-desktop:grid-cols-1">
          <Card as="section" pad>
            <form ref={noteFormRef} className="flex flex-col gap-3" onSubmit={saveNote} noValidate>
              <CardTitle>새 메모</CardTitle>
              <div className="flex min-w-0 flex-col">
                <span id="note-kind-l" className={labelClass}>
                  종류
                </span>
                <Chips
                  value={note.kind}
                  options={NOTE_KINDS.map((k) => ({ value: k, label: k }))}
                  onChange={(kind) => setNote({ ...note, kind })}
                  labelledBy="note-kind-l"
                />
              </div>
              <Field id="note-text" label="메모 내용" error={noteError}>
                <Textarea
                  placeholder="학생의 학습 태도, 상담 내용, 다음 수업 계획 등을 기록하세요."
                  value={note.text}
                  onChange={(e) => {
                    setNote({ ...note, text: e.target.value });
                    if (noteError) setNoteError(undefined);
                  }}
                  {...fieldProps("note-text", { error: noteError })}
                />
              </Field>
              <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
                {noteFailure && (
                  <p className="flex-[1_1_200px] text-caption text-error" role="alert">
                    {noteFailure}
                  </p>
                )}
                <Button type="submit" disabled={noteSaving}>
                  {noteSaving ? "저장 중…" : "메모 저장"}
                </Button>
              </div>
            </form>
          </Card>
          <Card as="section" pad className="flex flex-col gap-3">
            <CardTitle>
              기록 <span className="text-caption text-fg-2">{s.notes.length}건</span>
            </CardTitle>
            {s.notes.map((n) => (
              <div key={n.id} className="flex flex-col gap-1.5 border-t border-line pt-3.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Badge shape="tag">{n.kind}</Badge>
                    <span className="text-caption tabular-nums text-fg-2">{dot(n.date)}</span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setNoteToDelete(n)}
                    aria-label={`${dot(n.date)} ${n.kind} 메모 삭제`}
                  >
                    <Icon name="trash" size="s" />
                  </Button>
                </div>
                <p className="text-caption leading-[1.65] wrap-anywhere whitespace-pre-wrap">
                  {n.text}
                </p>
              </div>
            ))}
            {s.notes.length === 0 && <Empty title="아직 작성된 메모가 없어요." />}
          </Card>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <span className="text-caption text-fg-2">학생을 삭제하면 시험 결과, 출결, 메모가 함께 삭제돼요.</span>
        <Button type="button" variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
          학생 삭제
        </Button>
      </div>

      {confirmDelete && (
        <ConfirmDialog
          title={`'${s.name}' 학생을 삭제할까요?`}
          desc="삭제하면 되돌릴 수 없어요."
          items={[
            s.records.length > 0 && `시험 기록 ${s.records.length}건이 함께 삭제돼요`,
            s.attendanceRecords.length > 0 && `출결 기록 ${s.attendanceRecords.length}건이 함께 삭제돼요`,
            s.notes.length > 0 && `상담·학습 메모 ${s.notes.length}건이 함께 삭제돼요`,
          ].filter((item): item is string => Boolean(item))}
          confirmLabel="학생 삭제"
          busy={deleting}
          onConfirm={remove}
          onClose={() => setConfirmDelete(false)}
        />
      )}

      {noteToDelete && (
        <ConfirmDialog
          title={`${dot(noteToDelete.date)} ${noteToDelete.kind} 메모를 삭제할까요?`}
          desc={`"${noteToDelete.text.length > 60 ? `${noteToDelete.text.slice(0, 60)}…` : noteToDelete.text}" 삭제한 메모는 되돌릴 수 없어요.`}
          confirmLabel="메모 삭제"
          busy={noteDeleting}
          onConfirm={removeNote}
          onClose={() => setNoteToDelete(null)}
        />
      )}

      {editing && (
        <StudentFormModal
          initial={s}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            toast("학생 정보를 저장했어요");
            reload();
          }}
        />
      )}
    </div>
  );
}
