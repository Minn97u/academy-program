"use client";

import { useRef, useState } from "react";
import { api, errorMessage } from "@/shared/api";
import { score as formatScore, resultStatus } from "@/shared/lib/format";
import type { ExamDetail } from "@/shared/types/models";
import { Badge } from "@/shared/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { Dropdown, Seg } from "@/shared/ui/controls";
import { DataTable, type Column } from "@/shared/ui/data-table";
import { Field, errorTextClass, fieldProps, focusFirstInvalid, labelClass } from "@/shared/ui/field";
import { Icon } from "@/shared/ui/icon";
import { Input } from "@/shared/ui/input";
import { Notice } from "@/shared/ui/notice";
import { brandLinkClass } from "@/shared/ui/text-link";
import { useToast } from "@/shared/ui/toast";
import { Button } from "@/shared/ui/kit/button";
import { cn } from "@/shared/lib/utils";
import { draftFromResult, draftKey, droppedMessage, isDirty, parseWrong, scoreGuide, validateDraft, type Confirm, type Draft } from "@/features/exams/lib/exam-entry";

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

/** 점수 계산 안내·확인 필요 안내 상자 */
const warnClass = "flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-control bg-warning-bg px-3 py-2 text-caption font-medium text-warning";
/** 안내 안의 작은 보조 버튼(모바일에서는 누르기 쉽게 키운다) */
const fixClass = "h-9 max-mobile:h-11";
/** 글자 모양 행동 버튼 */
const textActionClass = cn(brandLinkClass, "min-h-8 text-caption max-mobile:min-h-11");
/** 표로 입력의 한 행(머리글·본문 공통 열 배치) */
const gridRowClass = "grid grid-cols-[minmax(110px,1.1fr)_72px_110px_minmax(140px,1.5fr)_minmax(130px,1.4fr)] items-start gap-3 px-5 py-2.5 *:min-w-0";
/** 좁은 화면에서만 보이는 칸 라벨 */
const mobileLabelClass = "mb-1 hidden text-caption font-semibold text-fg-2 max-mobile:block";
/**
 * 아래에 붙는 저장 막대. 모바일(≤760px)에서는 화면 아래에 붙고 자식 버튼이 폭을 나눠 가진다.
 * 가로 여백은 content 여백만큼 바깥으로 뺀다.
 */
const actionBarClass =
  "flex flex-wrap items-center gap-2 max-mobile:sticky max-mobile:bottom-0 max-mobile:z-15 max-mobile:mx-[calc(var(--content-x)*-1)] max-mobile:flex-nowrap max-mobile:border-t max-mobile:border-line max-mobile:bg-surface max-mobile:px-(--content-x) max-mobile:pt-3 max-mobile:pb-[calc(12px+env(safe-area-inset-bottom))] max-mobile:*:min-w-0 max-mobile:*:flex-1";

/** 성적 입력 탭: 한 명씩 / 표로 입력. 두 방식은 같은 초안을 쓴다. */
export function ExamEntry({ exam, entry }: { exam: ExamDetail; entry: ExamEntryState }) {
  if (!entry.current) return null;
  return (
    <div className="flex flex-col gap-4">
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
    { key: "name", header: "학생 이름", width: "minmax(110px, 1.3fr)", card: "title", cell: (student) => <span className="font-medium">{student.name}</span> },
    { key: "score", header: "점수", width: "minmax(0, .7fr)", cell: (student) => <span className="font-medium tabular-nums">{student.result?.status === "ABSENT" ? "—" : formatScore(student.result?.score)}</span> },
    {
      key: "wrong",
      header: "오답 문항",
      width: "minmax(0, 1.3fr)",
      cell: (student) => <span className="block truncate text-caption text-fg-2">{student.result?.wrongNumbers.length ? student.result.wrongNumbers.join(", ") : "—"}</span>,
    },
    {
      key: "status",
      header: "입력 상태",
      width: "minmax(0, 1.2fr)",
      card: "trail",
      cell: (student) => {
        const rs = resultStatus(student.result?.status);
        return (
          <span className="inline-flex flex-wrap justify-end gap-1">
            <Badge tone={rs.tone}>{rs.label}</Badge>
            {entry.dirtyOf(student) && <Badge tone="warn">미저장</Badge>}
          </span>
        );
      },
    },
  ];

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1.3fr)_minmax(340px,1fr)] items-start gap-5 max-desktop:grid-cols-1">
      <Card as="section" aria-labelledby="roster-title">
        <CardHeader inset className="m-0 block">
          <CardTitle id="roster-title">학생 선택</CardTitle>
          <CardDescription>학생을 고르면 점수와 오답 문항을 입력할 수 있어요</CardDescription>
        </CardHeader>
        <DataTable label="학생 선택" columns={columns} rows={entry.students} rowKey={(student) => student.id} onRowSelect={pick} selectedKey={cur.id} />
      </Card>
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
    // 좁은 화면(≤1180px)에서는 편집기가 목록보다 먼저 나오고 따라다니지 않는다.
    <section
      ref={editorRef}
      className="sticky top-24 flex min-w-0 flex-col gap-4 rounded-panel bg-surface px-6 py-[22px] max-desktop:static max-desktop:order-first max-desktop:scroll-mt-[68px] max-phone:px-3.5"
      aria-label={`${cur.name} 성적 입력`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <span className="text-caption text-fg-2 tabular-nums">
            학생 {pos + 1} / {entry.students.length}
          </span>
          <h2 className="text-title font-bold tracking-[-0.02em]">{cur.name}</h2>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="icon" onClick={() => entry.select(entry.students[pos - 1].id)} disabled={pos === 0} aria-label="이전 학생">
            <Icon name="chevL" size="s" />
          </Button>
          <Button variant="outline" size="icon" onClick={() => entry.select(entry.students[pos + 1].id)} disabled={pos === last} aria-label="다음 학생">
            <Icon name="chevR" size="s" />
          </Button>
        </div>
      </div>
      {/* 학생 바로 가기는 목록이 편집기 아래로 내려가는 좁은 화면에서만 쓴다. */}
      <div className="hidden max-desktop:block">
        <Dropdown full label="학생 바로 가기" value={cur.id} options={jump} onChange={entry.select} />
      </div>

      <div>
        <Field id="score-inp" label={`점수 / ${exam.total}점`} error={fieldError}>
          <Input
            ref={scoreRef}
            {...fieldProps("score-inp", { error: fieldError })}
            className="h-15 text-center text-[28px] font-bold tabular-nums max-mobile:text-[28px]"
            type="number"
            inputMode="numeric"
            placeholder={draft.absent ? "미응시" : "점수 입력"}
            value={draft.absent ? "" : draft.score}
            onChange={(e) => entry.edit(cur, { score: e.target.value })}
            onKeyDown={onKey}
            disabled={draft.absent}
          />
          {/* 점수 입력란 옆의 계산 안내 */}
          <div aria-live="polite" className="flex flex-col items-start gap-1.5 not-empty:mt-2">
            {guide.expected != null && guide.wrongPoints != null && (
              <>
                <p className="text-caption tabular-nums">
                  오답 배점 합계 −{guide.wrongPoints}점 · 계산 점수 <b className="font-semibold">{guide.expected}점</b>
                </p>
                {draft.score.trim() === "" && (
                  <Button variant="outline" size="sm" className={fixClass} onClick={() => entry.edit(cur, { score: String(guide.expected) })}>
                    {guide.expected}점 입력
                  </Button>
                )}
                {guide.differs && (
                  <p className={warnClass}>
                    <span>
                      입력한 점수 {guide.typed}점이 오답 문항으로 계산한 {guide.expected}점과 달라요.
                    </span>
                    <Button variant="outline" size="sm" className={fixClass} onClick={() => entry.edit(cur, { score: String(guide.expected) })}>
                      {guide.expected}점으로 바꾸기
                    </Button>
                  </p>
                )}
              </>
            )}
            {guide.hint && <p className="text-caption text-fg-2">{guide.hint}</p>}
          </div>
        </Field>
        <button type="button" className={textActionClass} onClick={() => entry.edit(cur, { absent: !draft.absent })}>
          {draft.absent ? "응시로 변경" : "미응시 처리"}
        </button>
      </div>

      <div className="flex min-w-0 flex-col">
        <div className="flex items-center justify-between">
          <span className={labelClass}>
            틀린 문항 선택 <span className="text-fg-2">({typed.numbers.length}개)</span>
          </span>
          <button type="button" className={textActionClass} onClick={() => setWrong([])} disabled={draft.absent}>
            선택 해제
          </button>
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1.5">
          {Array.from({ length: exam.questionCount }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              className={cn(
                "h-11 rounded-control border border-edge bg-surface text-center font-semibold tabular-nums transition-[background-color,border-color] duration-(--motion-fast) hover:border-brand-outline disabled:opacity-40",
                typed.numbers.includes(n) && "border-brand-outline bg-brand-subtle text-brand-ink",
              )}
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
          <ul className="mt-2 flex flex-col gap-1 text-caption" aria-label="틀린 문항 분석">
            {wrongMeta.map((q) => (
              <li key={q.number} className="flex items-center gap-2">
                <span className="font-medium tabular-nums">{q.number}번</span>
                <span className="truncate">
                  {q.unit} · {q.type}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex min-w-0 flex-col">
        <label className={labelClass} htmlFor="wrong-inp">
          직접 입력
        </label>
        <Input
          id="wrong-inp"
          placeholder="예: 3, 7, 12, 18"
          value={draft.wrongText}
          onChange={(e) => entry.edit(cur, { wrongText: e.target.value })}
          onBlur={() => entry.commitWrong(cur)}
          onKeyDown={onKey}
          disabled={draft.absent}
        />
        {dropped.length > 0 && <span className="text-caption text-fg-2">{droppedMessage(dropped, exam.questionCount)}</span>}
      </div>

      {clearFor === cur.id && (
        <Notice className="flex-wrap justify-between" role="alert">
          <span>
            입력한 점수와 오답 문항을 지울까요?
            {saved?.hasComment && " 저장된 리포트 종합 코멘트도 함께 지워져요."}
          </span>
          <div className="flex items-center gap-1.5 max-mobile:*:h-11">
            <Button variant="ghost" size="sm" onClick={() => setClearFor(null)}>
              취소
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={entry.busy}
              onClick={() => {
                setClearFor(null);
                void entry.clearResult(cur);
              }}
            >
              지우기
            </Button>
          </div>
        </Notice>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line pt-3.5">
        <span className="flex items-center gap-1.5 text-caption text-fg-2">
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
        <span className="flex flex-wrap items-center gap-4">
          {dirty && (
            <button type="button" className={textActionClass} onClick={() => entry.reset(cur)}>
              변경 취소
            </button>
          )}
          {saved && (
            <button type="button" className={textActionClass} onClick={() => setClearFor(cur.id)}>
              입력 지우기
            </button>
          )}
        </span>
      </div>
      {otherDirty > 0 && (
        <Button variant="outline" onClick={saveAll} disabled={entry.busy}>
          {entry.busy ? "저장 중…" : `미저장 ${entry.dirtyCount}명 모두 저장`}
        </Button>
      )}

      {/* 모바일에서는 저장 버튼과 그 위의 확인·오류 안내를 함께 화면 아래에 붙인다. */}
      <div className="flex flex-col gap-2.5 max-mobile:sticky max-mobile:bottom-0 max-mobile:z-15 max-mobile:-mx-6 max-mobile:border-t max-mobile:border-line max-mobile:bg-surface max-mobile:px-6 max-mobile:pt-3 max-mobile:pb-[calc(12px+env(safe-area-inset-bottom))] max-phone:-mx-3.5 max-phone:px-3.5">
        {ask && (
          <Notice className="flex-wrap justify-between" role="alert">
            <span>{ask.message}</span>
            <div className="flex items-center gap-1.5 max-mobile:*:h-11">
              <Button variant="ghost" size="sm" onClick={() => entry.edit(cur, {})} disabled={entry.busy}>
                취소
              </Button>
              <Button size="sm" onClick={() => submit(ask.next, true)} disabled={entry.busy}>
                {entry.busy ? "저장 중…" : "그대로 저장"}
              </Button>
            </div>
          </Notice>
        )}
        {requestError && (
          <p className={cn(errorTextClass, "mt-0")} role="alert">
            {requestError}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2 max-mobile:flex-nowrap max-mobile:*:min-w-0 max-mobile:*:flex-1">
          <Button variant="outline" onClick={() => submit(false)} disabled={entry.busy}>
            {entry.busy ? "저장 중…" : "저장"}
          </Button>
          <Button onClick={() => submit(true)} disabled={entry.busy}>
            {entry.busy ? "저장 중…" : "저장 후 다음 학생"}
          </Button>
        </div>
      </div>
      <p className="text-caption text-fg-2">Enter 키로 저장 후 다음 학생으로 이동합니다.</p>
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
    <div className="flex flex-col gap-4">
      <Card as="section" aria-labelledby="table-title">
        <CardHeader inset className="m-0 block">
          <CardTitle id="table-title">표로 입력</CardTitle>
          <CardDescription>점수와 오답 문항을 채우고 한 번에 저장하세요. 오답 문항은 3, 7, 12처럼 쉼표로 구분해요.</CardDescription>
        </CardHeader>
        <div ref={tableRef} role="table" aria-label="학생별 성적 입력" className="min-w-0">
          {/* 좁은 화면에서는 머리글을 숨기고 각 칸에 라벨을 붙인다. */}
          <div role="rowgroup" className="max-mobile:hidden">
            <div role="row" className={cn(gridRowClass, "h-11 items-center border-b border-line py-0 text-caption font-semibold text-fg-3")}>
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
                <div
                  key={student.id}
                  role="row"
                  className={cn(gridRowClass, "border-b border-line text-body last:border-b-0 max-mobile:grid-cols-[repeat(2,minmax(0,1fr))] max-mobile:items-center max-mobile:gap-x-3 max-mobile:gap-y-1.5 max-mobile:px-3.5 max-mobile:py-3")}
                >
                  {/* 상태 칸에 안내가 붙어 행이 커져도 이름·체크·상태가 입력란(44px) 높이에 맞도록 위쪽 기준으로 놓는다. */}
                  <div role="cell" className="flex min-h-11 items-center font-medium wrap-anywhere max-mobile:col-start-1 max-mobile:row-start-1 max-mobile:min-h-0 max-mobile:text-md">
                    {student.name}
                  </div>
                  <div role="cell" className="max-mobile:col-start-2 max-mobile:row-start-1 max-mobile:justify-self-end">
                    <label className="inline-flex min-h-11 min-w-11 cursor-pointer items-center gap-2">
                      <input
                        className="size-5 accent-brand"
                        type="checkbox"
                        checked={draft.absent}
                        aria-label={`${student.name} 미응시`}
                        onChange={(e) => entry.edit(student, { absent: e.target.checked })}
                      />
                      <span className="hidden max-mobile:inline">미응시</span>
                    </label>
                  </div>
                  <div role="cell" className="max-mobile:col-start-1 max-mobile:row-start-2">
                    <span className={mobileLabelClass}>점수</span>
                    <Input
                      id={`t-score-${student.id}`}
                      className="tabular-nums"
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
                  <div role="cell" className="max-mobile:col-start-2 max-mobile:row-start-2">
                    <span className={mobileLabelClass}>오답 문항</span>
                    <Input
                      id={`t-wrong-${student.id}`}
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
                  <div role="cell" className="flex min-h-11 flex-col items-start justify-center gap-1.5 max-mobile:col-[1/-1] max-mobile:row-start-3 max-mobile:min-h-0 max-mobile:flex-row max-mobile:flex-wrap max-mobile:items-center max-mobile:justify-start max-mobile:gap-x-2.5 max-mobile:gap-y-1.5">
                    {dirty ? (
                      <Badge tone="warn">미저장</Badge>
                    ) : student.result ? (
                      <Badge tone="ok">저장됨</Badge>
                    ) : (
                      <span className="text-caption text-fg-2">입력 전</span>
                    )}
                    {failure && (
                      <p id={msgId} className={cn(errorTextClass, "mt-0")}>
                        {failure.message}
                      </p>
                    )}
                    {ask && (
                      <>
                        <p id={msgId} className={warnClass}>
                          {ask.short}
                        </p>
                        <Button variant="outline" size="sm" className={fixClass} onClick={() => entry.saveRow(student)} disabled={entry.busy} aria-describedby={msgId}>
                          그대로 저장
                        </Button>
                      </>
                    )}
                    {dropped.length > 0 && <p className="text-caption text-fg-2">{droppedMessage(dropped, exam.questionCount)}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      <div className="flex flex-col gap-1 empty:hidden" role="status">
        {asked.length > 0 && (
          <p className="text-caption">
            확인이 필요한 {asked.length}명은 아직 저장하지 않았어요. {reasons.join(" · ")}. 각 행의 &lsquo;그대로 저장&rsquo;으로 저장할 수 있어요.
          </p>
        )}
        {invalid > 0 && <p className={cn(errorTextClass, "mt-0")}>입력을 고쳐야 하는 학생이 {invalid}명 있어요. 표시된 행을 확인한 뒤 다시 저장하세요.</p>}
      </div>
      <div className={actionBarClass}>
        <Button onClick={saveAll} disabled={entry.busy || entry.dirtyCount === 0}>
          {entry.busy ? "저장 중…" : entry.dirtyCount === 0 ? "저장할 변경이 없어요" : `변경 ${entry.dirtyCount}명 저장`}
        </Button>
      </div>
    </div>
  );
}
