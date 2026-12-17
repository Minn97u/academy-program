"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { PageHead } from "@/shared/ui/PageHead";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { Field, fieldProps, focusFirstInvalid } from "@/shared/ui/Field";
import { api, errorMessage } from "@/shared/api";
import { DOW, addMonths, dot, monthCells, monthLabel } from "@/shared/lib/date";
import { ATT_LABEL, EXAM_TYPES, NOTE_KINDS, delta, dirCls, pct, score, signed } from "@/shared/lib/format";
import { useQuery } from "@/shared/lib/use-query";
import { useToday } from "@/shared/lib/use-today";
import { Chips, Empty, ErrorBox, Loading, Tabs } from "@/shared/ui/controls";
import { Icon } from "@/shared/ui/Icon";
import { useToast } from "@/shared/ui/toast";
import type { StudentNote, StudentRecord } from "@/shared/types/models";
import { StudentFormModal } from "./StudentFormModal";
import styles from "./StudentDetailPage.module.css";

type Tab = "records" | "attendance" | "notes";
const ATT_TONE = { PRESENT: "t-ok", LATE: "t-warn", ABSENT: "t-err" } as const;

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
      cell: (x) => <span className="link">{x.name}</span>,
    },
    { key: "type", header: "유형", width: "minmax(0, 1.3fr)", cell: (x) => <span className="muted small">{EXAM_TYPES[x.type].label}</span> },
    {
      key: "date",
      header: "날짜",
      width: "minmax(0, 1fr)",
      sortValue: (x) => x.date,
      cell: (x) => <span className="muted num">{dot(x.date)}</span>,
    },
    {
      key: "score",
      header: "점수",
      width: "minmax(0, 1fr)",
      sortValue: (x) => x.score,
      cell: (x) =>
        x.status === "ABSENT" ? <span className="bdg t-mute">미응시</span> : <span className="b num">{score(x.score)}</span>,
    },
    {
      key: "diff",
      header: "반 평균 대비",
      width: "minmax(0, 1fr)",
      cell: (x) => {
        const diff = x.score != null && x.classAvg != null ? Math.round((x.score - x.classAvg) * 10) / 10 : null;
        return <span className={`num ${dirCls(diff)}`}>{signed(diff)}</span>;
      },
    },
    {
      key: "wrong",
      header: "오답 수",
      width: "minmax(0, 0.8fr)",
      cell: (x) => <span className="num">{x.wrongNumbers.length ? `${x.wrongNumbers.length}개` : "—"}</span>,
    },
    {
      key: "report",
      header: "리포트",
      card: "trail",
      width: "minmax(0, 0.8fr)",
      cell: (x) =>
        x.reportReady ? (
          <Link href={`/exams/${x.examId}/report/${s.id}`} className={styles.reportLink} aria-label={`${x.name} 리포트 보기`}>
            리포트
          </Link>
        ) : (
          <span className="muted small">—</span>
        ),
    },
  ];

  return (
    <div className="page stack gap20">
      <PageHead title={`${s.name} 학생`} back={{ href: "/students", label: "학생 관리" }} />
      <section className="card card-pad">
        <div className="row gap16 wrap">
          <div className="stack gap4 grow">
            <div className="row gap16 wrap small muted">
              <span>{s.grade}</span>
              {s.classId ? (
                <Link href={`/classes/${s.classId}`} className="link">
                  {s.className}
                </Link>
              ) : (
                <span>미배정</span>
              )}
              {s.teacherName && <span>담당 {s.teacherName} 선생님</span>}
              <span>보호자 {s.phone || "—"}</span>
              <span>등록일 {dot(s.enrolledAt)}</span>
            </div>
            {s.memo && <p className="small muted">{s.memo}</p>}
          </div>
          <div className="row gap8 wrap">
            <button type="button" className="btn btn-s" onClick={() => setEditing(true)}>
              <Icon name="edit" size="s" />
              정보 수정
            </button>
          </div>
        </div>
      </section>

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
        <div className="meta-grid student-metrics">
          <div className="meta">
            <span className="meta-l">최근 시험 점수</span>
            <span className="meta-v num">{score(s.recentScore)}</span>
            <span className="small muted ell">{recentExam?.name ?? "응시 기록 없음"}</span>
          </div>
          <div className="meta">
            <span className="meta-l">평균 점수</span>
            <span className="meta-v num">{score(s.avgScore)}</span>
            <span className="small muted">응시 {s.scores.length}회</span>
          </div>
          <div className="meta">
            <span className="meta-l">직전 시험 대비</span>
            <span className={`meta-v sm ${dirCls(d)}`}>{signed(d)}</span>

          </div>
        </div>
      )}

      {tab === "records" && (
        <section className="card card-pad stack gap12">
          <h2 className="card-t">누적 취약 단원</h2>
          {s.weakUnits.length === 0 ? (
            <p className="small muted">
              {s.records.some((x) => x.reportReady && ((x.score != null && x.score >= x.total) || x.wrongNumbers.length > 0))
                ? "분석된 시험에서 틀린 문항이 없어요."
                : "문항 분석된 시험에 오답 문항을 입력하면 취약 단원이 여기에 모여요."}
            </p>
          ) : (
            <ul className={styles.weakList}>
              {s.weakUnits.slice(0, 6).map((w) => (
                <li key={w.unit} className={styles.weakItem}>
                  <div className="row between wrap gap8">
                    <span className="b small">{w.unit}</span>
                    <span className="small muted num">
                      오답 {w.wrong}/{w.total}문항 · 시험 {w.exams}회
                    </span>
                  </div>
                  <div className={styles.track} role="img" aria-label={`${w.unit} 오답률 ${w.wrongRate}%`}>
                    <div className={styles.fill} style={{ width: `${w.wrongRate}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === "records" && (
        <section className="card">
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
        </section>
      )}

      {tab === "attendance" && (
        <div className="stack gap20">
          <div className="row gap16 wrap student-attendance-summary">
            <span>누적 출석률 <strong>{pct(s.attendance.rate)}</strong></span>
            <span>출석 {s.attendance.present}회</span>
            <span>지각 {s.attendance.late}회</span>
            <span>결석 {s.attendance.absent}회</span>
          </div>
          <section className="card card-pad student-calendar">
            <div className="card-h">
              <h2 className="card-t">{monthLabel(calMonth)} 출결</h2>
              <div className="row gap6">
                <button type="button" className="btn btn-s btn-sm btn-icon" onClick={() => setCalOffset(calOffset - 1)} aria-label="이전 달">
                  <Icon name="chevL" size="s" />
                </button>
                <button type="button" className="btn btn-s btn-sm btn-icon" onClick={() => setCalOffset(calOffset + 1)} aria-label="다음 달">
                  <Icon name="chevR" size="s" />
                </button>
              </div>
            </div>
            <div className="cal">
              {DOW.map((w) => (
                <span key={w} className="cal-h">
                  {w}
                </span>
              ))}
              {monthCells(calMonth).map((date, i) => {
                if (!date) return <div key={`b${i}`} className="cal-c blank" />;
                const a = attByDate.get(date);
                return (
                  <div key={date} className={`cal-c${a ? "" : " off"}${date === today ? " today" : ""}`}>
                    <span className="cal-d">{Number(date.slice(8))}</span>
                    {a && <span className={`cal-s ${ATT_TONE[a.status]}`}>{ATT_LABEL[a.status]}</span>}
                  </div>
                );
              })}
            </div>
            {s.attendanceRecords.some((record) => record.date.startsWith(calMonth) && record.memo) && (
              <details className="student-calendar-notes">
                <summary>이달의 출결 비고</summary>
                <ul>
                  {s.attendanceRecords.filter((record) => record.date.startsWith(calMonth) && record.memo).map((record) => (
                    <li key={record.date}><strong>{Number(record.date.slice(8))}일</strong> {record.memo}</li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        </div>
      )}

      {tab === "notes" && (
        <div className="g g-main2">
          <section className="card card-pad">
            <form ref={noteFormRef} className="stack gap12" onSubmit={saveNote} noValidate>
              <h2 className="card-t">새 메모</h2>
              <div className="field">
                <span id="note-kind-l" className="lab">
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
                <textarea
                  className="inp"
                  placeholder="학생의 학습 태도, 상담 내용, 다음 수업 계획 등을 기록하세요."
                  value={note.text}
                  onChange={(e) => {
                    setNote({ ...note, text: e.target.value });
                    if (noteError) setNoteError(undefined);
                  }}
                  {...fieldProps("note-text", { error: noteError })}
                />
              </Field>
              <div className={styles.formFoot}>
                {noteFailure && (
                  <p className="err-t" role="alert">
                    {noteFailure}
                  </p>
                )}
                <button type="submit" className="btn btn-p" disabled={noteSaving}>
                  {noteSaving ? "저장 중…" : "메모 저장"}
                </button>
              </div>
            </form>
          </section>
          <section className="card card-pad stack gap12">
            <h2 className="card-t">
              기록 <span className="small muted">{s.notes.length}건</span>
            </h2>
            {s.notes.map((n) => (
              <div key={n.id} className="wk">
                <div className="row between">
                  <span className="row gap8">
                    <span className="bdg tag">{n.kind}</span>
                    <span className="small muted num">{dot(n.date)}</span>
                  </span>
                  <button
                    type="button"
                    className="btn btn-g btn-sm btn-icon"
                    onClick={() => setNoteToDelete(n)}
                    aria-label={`${dot(n.date)} ${n.kind} 메모 삭제`}
                  >
                    <Icon name="trash" size="s" />
                  </button>
                </div>
                <p className="small" style={{ lineHeight: 1.65, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                  {n.text}
                </p>
              </div>
            ))}
            {s.notes.length === 0 && <Empty title="아직 작성된 메모가 없어요." />}
          </section>
        </div>
      )}

      <div className="row between wrap gap8" style={{ paddingTop: 8 }}>
        <span className="small muted">학생을 삭제하면 시험 결과, 출결, 메모가 함께 삭제돼요.</span>
        <button type="button" className="btn btn-d btn-sm" onClick={() => setConfirmDelete(true)}>
          학생 삭제
        </button>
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
