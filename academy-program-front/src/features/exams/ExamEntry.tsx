"use client";

import { useRef, useState } from "react";
import { api, errorMessage } from "@/shared/api";
import { score as formatScore, resultStatus } from "@/shared/lib/format";
import type { ExamDetail } from "@/shared/types/models";
import { Dropdown, Seg } from "@/shared/ui/controls";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { Field, fieldProps, focusFirstInvalid } from "@/shared/ui/Field";
import { Icon } from "@/shared/ui/Icon";
import { useToast } from "@/shared/ui/toast";
import { draftFromResult, draftKey, droppedMessage, isDirty, parseWrong, scoreGuide, validateDraft, type Confirm, type Draft } from "./exam-entry";
import s from "./ExamDetailPage.module.css";

type Participant = ExamDetail["students"][number];
type Failure = { kind: "field" | "request"; message: string };
type Ask = Confirm & { key: string; next: boolean };
type Outcome = "saved" | "invalid" | "confirm" | "failed";
type Mode = "one" | "table";

const omit = <T,>(rec: Record<number, T>, ids: number[]) => {
  if (!ids.some((id) => id in rec)) return rec;
  const next = { ...rec };
  for (const id of ids) delete next[id];
  return next;
};

/**
 * 성적 입력 상태. 학생별 입력 초안을 이 화면(탭을 오가도 유지되는 위치)에서 들고 있어서,
 * 학생을 바꾸거나 탭을 옮겨도 저장하지 않은 입력이 사라지지 않는다.
 */
export function useExamEntry(exam: ExamDetail, reload: () => void) {
  const toast = useToast();
  const max = exam.questionCount;
  const students = exam.students;
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  // 저장 요청은 끝났지만 목록을 다시 읽기 전인 학생. 이 동안 옛 저장값과 비교해 미저장으로 보이지 않게 한다.
  const [justSaved, setJustSaved] = useState<Record<number, string>>({});
  const [failures, setFailures] = useState<Record<number, Failure>>({});
  const [asks, setAsks] = useState<Record<number, Ask>>({});
  const [dropped, setDropped] = useState<Record<number, string[]>>({});
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("one");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const current: Participant | undefined = students.find((x) => x.id === selectedId) ?? students[0];

  // 서버가 방금 저장한 값을 돌려주기 시작하면 그 학생의 초안을 비운다. 그 사이 더 고친 입력은 남긴다.
  const caughtUp = Object.keys(justSaved)
    .map(Number)
    .filter((id) => {
      const student = students.find((x) => x.id === id);
      return !student || draftKey(draftFromResult(student.result), max) === justSaved[id];
    });
  if (caughtUp.length > 0) {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const id of caughtUp) if (next[id] && draftKey(next[id], max) === justSaved[id]) delete next[id];
      return next;
    });
    setJustSaved((prev) => omit(prev, caughtUp));
  }

  const draftOf = (student: Participant): Draft => drafts[student.id] ?? draftFromResult(student.result);
  const dirtyOf = (student: Participant) => {
    const draft = drafts[student.id];
    return Boolean(draft) && justSaved[student.id] !== draftKey(draft, max) && isDirty(draft, student.result, max);
  };
  const askOf = (student: Participant): Ask | null => {
    const ask = asks[student.id];
    return ask && dirtyOf(student) && ask.key === draftKey(draftOf(student), max) ? ask : null;
  };
  const dirtyStudents = students.filter(dirtyOf);

  const edit = (student: Participant, patch: Partial<Draft>) => {
    setDrafts((prev) => ({ ...prev, [student.id]: { ...(prev[student.id] ?? draftFromResult(student.result)), ...patch } }));
    setFailures((prev) => omit(prev, [student.id]));
    setAsks((prev) => omit(prev, [student.id]));
    if ("wrongText" in patch) setDropped((prev) => omit(prev, [student.id]));
  };
  const reset = (student: Participant) => {
    setDrafts((prev) => omit(prev, [student.id]));
    setJustSaved((prev) => omit(prev, [student.id]));
    setFailures((prev) => omit(prev, [student.id]));
    setAsks((prev) => omit(prev, [student.id]));
    setDropped((prev) => omit(prev, [student.id]));
  };
  /** 오답 입력란을 벗어날 때: 문항 번호로 정리하고 범위 밖 입력을 알린다. */
  const commitWrong = (student: Participant) => {
    const draft = draftOf(student);
    const parsed = parseWrong(draft.wrongText, max);
    const text = parsed.numbers.join(", ");
    if (text !== draft.wrongText) setDrafts((prev) => ({ ...prev, [student.id]: { ...(prev[student.id] ?? draftFromResult(student.result)), wrongText: text } }));
    setDropped((prev) => (parsed.dropped.length > 0 ? { ...prev, [student.id]: parsed.dropped } : omit(prev, [student.id])));
  };

  const run = async <T,>(task: () => Promise<T>): Promise<T | null> => {
    if (busyRef.current) return null;
    busyRef.current = true;
    setBusy(true);
    try {
      return await task();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const saveOne = async (student: Participant, draft: Draft, force: boolean, next: boolean): Promise<{ outcome: Outcome; dropped: string[] }> => {
    const check = validateDraft(exam, draft);
    if (!check.ok) {
      setFailures((prev) => ({ ...prev, [student.id]: { kind: "field", message: check.message } }));
      return { outcome: "invalid", dropped: [] };
    }
    const key = draftKey(draft, max);
    if (check.confirm && !force) {
      setFailures((prev) => omit(prev, [student.id]));
      setAsks((prev) => ({ ...prev, [student.id]: { ...check.confirm!, key, next } }));
      return { outcome: "confirm", dropped: check.dropped };
    }
    try {
      await api.exams.saveResult(exam.id, student.id, check.payload);
    } catch (e) {
      setFailures((prev) => ({ ...prev, [student.id]: { kind: "request", message: errorMessage(e, "저장하지 못했어요. 입력한 내용은 그대로 두었으니 잠시 뒤 다시 저장해 주세요.") } }));
      return { outcome: "failed", dropped: check.dropped };
    }
    setJustSaved((prev) => ({ ...prev, [student.id]: key }));
    setFailures((prev) => omit(prev, [student.id]));
    setAsks((prev) => omit(prev, [student.id]));
    setDropped((prev) => omit(prev, [student.id]));
    if (check.payload.status === "DONE") {
      const text = check.payload.wrongNumbers.join(", ");
      setDrafts((prev) => (prev[student.id] && draftKey(prev[student.id], max) === key ? { ...prev, [student.id]: { ...prev[student.id], wrongText: text } } : prev));
    }
    reload();
    return { outcome: "saved", dropped: check.dropped };
  };

  const savedToast = (student: Participant, out: string[], absent: boolean) =>
    toast(out.length > 0 && !absent ? `${student.name} 결과를 저장했어요. ${droppedMessage(out, max)}` : `${student.name} 결과를 저장했어요`);

  /** 선택한 학생 저장. next면 저장 뒤 다음 학생으로 옮긴다. force는 확인을 이미 받았을 때. */
  const saveCurrent = (next: boolean, force = false) =>
    run(async () => {
      if (!current) return "failed" as Outcome;
      const draft = draftOf(current);
      const out = await saveOne(current, draft, force, next);
      if (out.outcome === "saved") {
        savedToast(current, out.dropped, draft.absent);
        const i = students.indexOf(current);
        if (next && i < students.length - 1) setSelectedId(students[i + 1].id);
      }
      return out.outcome;
    });

  /** 확인을 받은 한 명 저장(표의 행). */
  const saveRow = (student: Participant) =>
    run(async () => {
      const draft = draftOf(student);
      const out = await saveOne(student, draft, true, false);
      if (out.outcome === "saved") savedToast(student, out.dropped, draft.absent);
      return out.outcome;
    });

  /** 미저장 학생을 차례로 저장. 검사에 걸린 학생은 남기고, 확인이 필요한 학생은 건너뛴다. */
  const saveAll = () =>
    run(async () => {
      const targets = dirtyStudents.map((student) => ({ student, draft: draftOf(student) }));
      let saved = 0;
      let firstFail: number | null = null;
      let firstSkip: number | null = null;
      for (const { student, draft } of targets) {
        const out = await saveOne(student, draft, false, false);
        if (out.outcome === "saved") saved += 1;
        else if (out.outcome === "confirm") firstSkip ??= student.id;
        else {
          firstFail ??= student.id;
          if (out.outcome === "failed") break;
        }
      }
      if (saved > 0) toast(`${saved}명의 결과를 저장했어요`);
      const focusId = firstFail ?? firstSkip;
      if (focusId != null) setSelectedId(focusId);
      return { saved, failed: firstFail != null };
    });

  const clearResult = (student: Participant) =>
    run(async () => {
      try {
        await api.exams.removeResult(exam.id, student.id);
        reset(student);
        toast(`${student.name} 입력을 지웠어요`);
      } catch (e) {
        toast(errorMessage(e, "입력을 지우지 못했어요. 잠시 뒤 다시 시도해 주세요."), { tone: "error" });
      }
      reload();
    });

  return {
    students,
    current,
    select: setSelectedId,
    mode,
    setMode,
    busy,
    failures,
    dropped,
    draftOf,
    dirtyOf,
    askOf,
    dirtyCount: dirtyStudents.length,
    edit,
    reset,
    commitWrong,
    saveCurrent,
    saveRow,
    saveAll,
    clearResult,
  };
}

export type ExamEntryState = ReturnType<typeof useExamEntry>;

const NARROW = "(max-width: 1180px)";

/** 성적 입력 탭: 한 명씩 / 표로 입력. 두 방식은 같은 초안을 쓴다. */
export function ExamEntry({ exam, entry }: { exam: ExamDetail; entry: ExamEntryState }) {
  if (!entry.current) return null;
  return (
    <div className="stack gap16">
      <div>
        <Seg
          value={entry.mode}
          onChange={entry.setMode}
          options={[
            { value: "one", label: "한 명씩" },
            { value: "table", label: "표로 입력" },
          ]}
        />
      </div>
      {entry.mode === "one" ? <OneByOne exam={exam} entry={entry} /> : <EntryTable exam={exam} entry={entry} />}
    </div>
  );
}

/** 왼쪽 학생 목록, 오른쪽 선택 학생 편집기(좁은 화면에서는 편집기가 먼저). */
function OneByOne({ exam, entry }: { exam: ExamDetail; entry: ExamEntryState }) {
  const editorRef = useRef<HTMLElement>(null);
  const scoreRef = useRef<HTMLInputElement>(null);
  const cur = entry.current!;

  const pick = (student: Participant) => {
    entry.select(student.id);
    if (!window.matchMedia(NARROW).matches) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => {
      editorRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      scoreRef.current?.focus({ preventScroll: true });
    });
  };

  const columns: Column<Participant>[] = [
    { key: "name", header: "학생 이름", width: "minmax(110px, 1.3fr)", card: "title", cell: (student) => <span className="b">{student.name}</span> },
    { key: "score", header: "점수", width: "minmax(0, .7fr)", cell: (student) => <span className="b num">{student.result?.status === "ABSENT" ? "—" : formatScore(student.result?.score)}</span> },
    {
      key: "wrong",
      header: "오답 문항",
      width: "minmax(0, 1.3fr)",
      cell: (student) => <span className="small muted ell">{student.result?.wrongNumbers.length ? student.result.wrongNumbers.join(", ") : "—"}</span>,
    },
    {
      key: "status",
      header: "입력 상태",
      width: "minmax(0, 1.2fr)",
      card: "trail",
      cell: (student) => {
        const rs = resultStatus(student.result?.status);
        return (
          <span className={s.statusStack}>
            <span className={`bdg ${rs.tone}`}>{rs.label}</span>
            {entry.dirtyOf(student) && <span className="bdg t-warn">미저장</span>}
          </span>
        );
      },
    },
  ];

  return (
    <div className={`entry ${s.entry}`}>
      <section className="card" aria-labelledby="roster-title">
        <div className="card-hp">
          <h2 id="roster-title" className="card-t">
            학생 선택
          </h2>
          <p className="card-s">학생을 고르면 점수와 오답 문항을 입력할 수 있어요</p>
        </div>
        <DataTable label="학생 선택" columns={columns} rows={entry.students} rowKey={(student) => student.id} onRowSelect={pick} selectedKey={cur.id} />
      </section>
      <Editor exam={exam} entry={entry} editorRef={editorRef} scoreRef={scoreRef} />
    </div>
  );
}

function Editor({
  exam,
  entry,
  editorRef,
  scoreRef,
}: {
  exam: ExamDetail;
  entry: ExamEntryState;
  editorRef: React.RefObject<HTMLElement | null>;
  scoreRef: React.RefObject<HTMLInputElement | null>;
}) {
  const cur = entry.current!;
  const [clearFor, setClearFor] = useState<number | null>(null);
  const saved = cur.result;
  const draft = entry.draftOf(cur);
  const dirty = entry.dirtyOf(cur);
  const ask = entry.askOf(cur);
  const failure = entry.failures[cur.id];
  const dropped = entry.dropped[cur.id] ?? [];
  const pos = entry.students.indexOf(cur);
  const last = entry.students.length - 1;
  const typed = parseWrong(draft.wrongText, exam.questionCount);
  const guide = scoreGuide(exam, draft);
  const fieldError = failure?.kind === "field" ? failure.message : undefined;
  const requestError = failure?.kind === "request" ? failure.message : undefined;
  const otherDirty = entry.dirtyCount - (dirty ? 1 : 0);
  const meta = new Map(exam.questions.map((q) => [q.number, q]));
  const metaTitle = (n: number) => {
    const q = meta.get(n);
    return q ? `${n}번 · ${q.unit} · ${q.type}` : undefined;
  };
  const wrongMeta = typed.numbers.flatMap((n) => meta.get(n) ?? []);

  const setWrong = (numbers: number[]) => entry.edit(cur, { wrongText: numbers.join(", ") });
  const toggle = (n: number) => setWrong(typed.numbers.includes(n) ? typed.numbers.filter((x) => x !== n) : [...typed.numbers, n].sort((a, b) => a - b));

  const submit = async (next: boolean, force = false) => {
    const out = await entry.saveCurrent(next, force);
    if (out === "invalid") requestAnimationFrame(() => focusFirstInvalid(editorRef.current));
    if (out === "saved" && next && pos < last) requestAnimationFrame(() => scoreRef.current?.focus({ preventScroll: true }));
  };
  const saveAll = async () => {
    const out = await entry.saveAll();
    if (out?.failed) requestAnimationFrame(() => focusFirstInvalid(editorRef.current));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    void submit(true);
  };
  const jump = entry.students.map((student) => ({ value: student.id, label: entry.dirtyOf(student) ? `${student.name} · 미저장` : student.name }));

  return (
    <section ref={editorRef} className={`card card-pad stack gap16 editor ${s.editorCol}`} aria-label={`${cur.name} 성적 입력`}>
      <div className="row between gap8">
        <div className="stack gap4">
          <span className="xs muted num">
            학생 {pos + 1} / {entry.students.length}
          </span>
          <h2 className="h2">{cur.name}</h2>
        </div>
        <div className="row gap6">
          <button type="button" className="btn btn-s btn-icon" onClick={() => entry.select(entry.students[pos - 1].id)} disabled={pos === 0} aria-label="이전 학생">
            <Icon name="chevL" size="s" />
          </button>
          <button type="button" className="btn btn-s btn-icon" onClick={() => entry.select(entry.students[pos + 1].id)} disabled={pos === last} aria-label="다음 학생">
            <Icon name="chevR" size="s" />
          </button>
        </div>
      </div>
      <div className={s.jump}>
        <Dropdown full label="학생 바로 가기" value={cur.id} options={jump} onChange={entry.select} />
      </div>

      <div>
        <Field id="score-inp" label={`점수 / ${exam.total}점`} error={fieldError}>
          <input
            ref={scoreRef}
            {...fieldProps("score-inp", { error: fieldError })}
            className="inp score-inp"
            type="number"
            inputMode="numeric"
            placeholder={draft.absent ? "미응시" : "점수 입력"}
            value={draft.absent ? "" : draft.score}
            onChange={(e) => entry.edit(cur, { score: e.target.value })}
            onKeyDown={onKey}
            disabled={draft.absent}
          />
          <div aria-live="polite" className={s.guide}>
            {guide.expected != null && guide.wrongPoints != null && (
              <>
                <p className="small num">
                  오답 배점 합계 −{guide.wrongPoints}점 · 계산 점수 <b>{guide.expected}점</b>
                </p>
                {draft.score.trim() === "" && (
                  <button type="button" className={`btn btn-s btn-sm ${s.fix}`} onClick={() => entry.edit(cur, { score: String(guide.expected) })}>
                    {guide.expected}점 입력
                  </button>
                )}
                {guide.differs && (
                  <p className={`small ${s.warn}`}>
                    <span>
                      입력한 점수 {guide.typed}점이 오답 문항으로 계산한 {guide.expected}점과 달라요.
                    </span>
                    <button type="button" className={`btn btn-s btn-sm ${s.fix}`} onClick={() => entry.edit(cur, { score: String(guide.expected) })}>
                      {guide.expected}점으로 바꾸기
                    </button>
                  </p>
                )}
              </>
            )}
            {guide.hint && <p className="small muted">{guide.hint}</p>}
          </div>
        </Field>
        <button type="button" className={`xs link-b ${s.textAction}`} onClick={() => entry.edit(cur, { absent: !draft.absent })}>
          {draft.absent ? "응시로 변경" : "미응시 처리"}
        </button>
      </div>

      <div className="field">
        <div className="row between">
          <span className="lab">
            틀린 문항 선택 <span className="muted">({typed.numbers.length}개)</span>
          </span>
          <button type="button" className={`xs link-b ${s.textAction}`} onClick={() => setWrong([])} disabled={draft.absent}>
            선택 해제
          </button>
        </div>
        <div className="qgrid">
          {Array.from({ length: exam.questionCount }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              className={`qb${typed.numbers.includes(n) ? " on" : ""}`}
              onClick={() => toggle(n)}
              aria-label={`${n}번 문항`}
              title={metaTitle(n)}
              aria-pressed={typed.numbers.includes(n)}
              disabled={draft.absent}
            >
              {n}
            </button>
          ))}
        </div>
        {wrongMeta.length > 0 && (
          <ul className="stack gap4 xs" aria-label="틀린 문항 분석" style={{ marginTop: 8 }}>
            {wrongMeta.map((q) => (
              <li key={q.number} className="row gap8">
                <span className="b num">{q.number}번</span>
                <span className="ell">
                  {q.unit} · {q.type}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="field">
        <label className="lab" htmlFor="wrong-inp">
          직접 입력
        </label>
        <input
          id="wrong-inp"
          className="inp"
          placeholder="예: 3, 7, 12, 18"
          value={draft.wrongText}
          onChange={(e) => entry.edit(cur, { wrongText: e.target.value })}
          onBlur={() => entry.commitWrong(cur)}
          onKeyDown={onKey}
          disabled={draft.absent}
        />
        {dropped.length > 0 && <span className="xs muted">{droppedMessage(dropped, exam.questionCount)}</span>}
      </div>

      {clearFor === cur.id && (
        <div className="notice n-info row between wrap gap8" role="alert">
          <span>
            입력한 점수와 오답 문항을 지울까요?
            {saved?.hasComment && " 저장된 리포트 종합 코멘트도 함께 지워져요."}
          </span>
          <div className={`row gap6 ${s.noticeBtns}`}>
            <button type="button" className="btn btn-g btn-sm" onClick={() => setClearFor(null)}>
              취소
            </button>
            <button
              type="button"
              className="btn btn-d btn-sm"
              disabled={entry.busy}
              onClick={() => {
                setClearFor(null);
                void entry.clearResult(cur);
              }}
            >
              지우기
            </button>
          </div>
        </div>
      )}

      <div className={s.statusRow}>
        <span className="xs muted row gap6">
          {saved ? (
            dirty ? (
              "저장하지 않은 변경이 있어요"
            ) : (
              <>
                <Icon name="check" size="s" />
                저장됨
              </>
            )
          ) : dirty ? (
            "아직 저장되지 않았어요"
          ) : (
            "입력 전이에요"
          )}
        </span>
        <span className="row gap16 wrap">
          {dirty && (
            <button type="button" className={`xs link-b ${s.textAction}`} onClick={() => entry.reset(cur)}>
              변경 취소
            </button>
          )}
          {saved && (
            <button type="button" className={`xs link-b ${s.textAction}`} onClick={() => setClearFor(cur.id)}>
              입력 지우기
            </button>
          )}
        </span>
      </div>
      {otherDirty > 0 && (
        <button type="button" className="btn btn-s" onClick={saveAll} disabled={entry.busy}>
          {entry.busy ? "저장 중…" : `미저장 ${entry.dirtyCount}명 모두 저장`}
        </button>
      )}

      <div className={s.footer}>
        {ask && (
          <div className="notice n-info row between wrap gap8" role="alert">
            <span>{ask.message}</span>
            <div className={`row gap6 ${s.noticeBtns}`}>
              <button type="button" className="btn btn-g btn-sm" onClick={() => entry.edit(cur, {})} disabled={entry.busy}>
                취소
              </button>
              <button type="button" className="btn btn-p btn-sm" onClick={() => submit(ask.next, true)} disabled={entry.busy}>
                {entry.busy ? "저장 중…" : "그대로 저장"}
              </button>
            </div>
          </div>
        )}
        {requestError && (
          <p className="err-t" role="alert" style={{ marginTop: 0 }}>
            {requestError}
          </p>
        )}
        <div className={`action-bar ${s.bar}`}>
          <button type="button" className="btn btn-s" onClick={() => submit(false)} disabled={entry.busy}>
            {entry.busy ? "저장 중…" : "저장"}
          </button>
          <button type="button" className="btn btn-p" onClick={() => submit(true)} disabled={entry.busy}>
            {entry.busy ? "저장 중…" : "저장 후 다음 학생"}
          </button>
        </div>
      </div>
      <p className="xs muted">Enter 키로 저장 후 다음 학생으로 이동합니다.</p>
    </section>
  );
}

/** 모든 학생을 한 표에서 입력. 초안은 한 명씩 입력과 같은 것을 쓴다. */
function EntryTable({ exam, entry }: { exam: ExamDetail; entry: ExamEntryState }) {
  const tableRef = useRef<HTMLDivElement>(null);
  const { students } = entry;

  const focusNext = (index: number, column: "score" | "wrong") => {
    for (let i = index + 1; i < students.length; i += 1) {
      const el = document.getElementById(`t-${column}-${students[i].id}`) as HTMLInputElement | null;
      if (el && !el.disabled) return el.focus();
    }
  };
  const saveAll = async () => {
    const out = await entry.saveAll();
    if (out) requestAnimationFrame(() => focusFirstInvalid(tableRef.current));
  };

  const asked = students.flatMap((student) => entry.askOf(student) ?? []);
  const invalid = students.filter((student) => entry.failures[student.id]?.kind === "field").length;
  const reasons = [
    asked.some((a) => a.kind === "mismatch") && "점수가 오답 문항으로 계산한 점수와 달라요",
    asked.some((a) => a.kind === "allWrong") && "모든 문항이 오답인데 점수가 있어요",
  ].filter(Boolean);

  return (
    <div className="stack gap16">
      <section className="card" aria-labelledby="table-title">
        <div className="card-hp">
          <h2 id="table-title" className="card-t">
            표로 입력
          </h2>
          <p className="card-s">점수와 오답 문항을 채우고 한 번에 저장하세요. 오답 문항은 3, 7, 12처럼 쉼표로 구분해요.</p>
        </div>
        <div ref={tableRef} role="table" aria-label="학생별 성적 입력" className={s.grid}>
          <div role="rowgroup" className={s.gridHead}>
            <div role="row" className={s.gridRow}>
              <div role="columnheader">학생 이름</div>
              <div role="columnheader">미응시</div>
              <div role="columnheader">점수</div>
              <div role="columnheader">오답 문항</div>
              <div role="columnheader">상태</div>
            </div>
          </div>
          <div role="rowgroup">
            {students.map((student, index) => {
              const draft = entry.draftOf(student);
              const dirty = entry.dirtyOf(student);
              const failure = entry.failures[student.id];
              const ask = entry.askOf(student);
              const dropped = entry.dropped[student.id] ?? [];
              const msgId = `t-msg-${student.id}`;
              const fieldError = failure?.kind === "field";
              return (
                <div key={student.id} role="row" className={`${s.gridRow} ${s.gridBody}`}>
                  <div role="cell" className={`${s.tName} b`}>
                    {student.name}
                  </div>
                  <div role="cell" className={s.tAbsent}>
                    <label className={s.check}>
                      <input
                        type="checkbox"
                        checked={draft.absent}
                        aria-label={`${student.name} 미응시`}
                        onChange={(e) => entry.edit(student, { absent: e.target.checked })}
                      />
                      <span className={s.checkText}>미응시</span>
                    </label>
                  </div>
                  <div role="cell" className={s.tScore}>
                    <span className={s.mlab}>점수</span>
                    <input
                      id={`t-score-${student.id}`}
                      className="inp num"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder={draft.absent ? "미응시" : `/ ${exam.total}`}
                      aria-label={`${student.name} 점수`}
                      aria-invalid={fieldError ? true : undefined}
                      aria-describedby={failure ? msgId : undefined}
                      value={draft.absent ? "" : draft.score}
                      disabled={draft.absent}
                      onChange={(e) => entry.edit(student, { score: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter") return;
                        e.preventDefault();
                        focusNext(index, "score");
                      }}
                    />
                  </div>
                  <div role="cell" className={s.tWrong}>
                    <span className={s.mlab}>오답 문항</span>
                    <input
                      id={`t-wrong-${student.id}`}
                      className="inp"
                      type="text"
                      autoComplete="off"
                      placeholder="3, 7, 12"
                      aria-label={`${student.name} 오답 문항`}
                      value={draft.wrongText}
                      disabled={draft.absent}
                      onChange={(e) => entry.edit(student, { wrongText: e.target.value })}
                      onBlur={() => entry.commitWrong(student)}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter") return;
                        e.preventDefault();
                        entry.commitWrong(student);
                        focusNext(index, "wrong");
                      }}
                    />
                  </div>
                  <div role="cell" className={s.tStatus}>
                    {dirty ? (
                      <span className="bdg t-warn">미저장</span>
                    ) : student.result ? (
                      <span className="bdg t-ok">저장됨</span>
                    ) : (
                      <span className="small muted">입력 전</span>
                    )}
                    {failure && (
                      <p id={msgId} className="err-t" style={{ marginTop: 0 }}>
                        {failure.message}
                      </p>
                    )}
                    {ask && (
                      <>
                        <p id={msgId} className={`small ${s.warn}`}>
                          {ask.short}
                        </p>
                        <button type="button" className={`btn btn-s btn-sm ${s.fix}`} onClick={() => entry.saveRow(student)} disabled={entry.busy} aria-describedby={msgId}>
                          그대로 저장
                        </button>
                      </>
                    )}
                    {dropped.length > 0 && <p className="xs muted">{droppedMessage(dropped, exam.questionCount)}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <div className={s.tableSummary} role="status">
        {asked.length > 0 && (
          <p className="small">
            확인이 필요한 {asked.length}명은 아직 저장하지 않았어요. {reasons.join(" · ")}. 각 행의 &lsquo;그대로 저장&rsquo;으로 저장할 수 있어요.
          </p>
        )}
        {invalid > 0 && <p className="small err-t" style={{ marginTop: 0 }}>입력을 고쳐야 하는 학생이 {invalid}명 있어요. 표시된 행을 확인한 뒤 다시 저장하세요.</p>}
      </div>
      <div className="action-bar">
        <button type="button" className="btn btn-p" onClick={saveAll} disabled={entry.busy || entry.dirtyCount === 0}>
          {entry.busy ? "저장 중…" : entry.dirtyCount === 0 ? "저장할 변경이 없어요" : `변경 ${entry.dirtyCount}명 저장`}
        </button>
      </div>
    </div>
  );
}
