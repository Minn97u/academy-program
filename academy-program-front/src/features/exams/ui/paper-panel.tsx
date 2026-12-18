"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/shared/api";
import { DIFFICULTIES, DIFFICULTY_LABEL } from "@/shared/lib/format";
import { useQuery } from "@/shared/hooks/use-query";
import type { Difficulty, ExamPaper, ExamPaperFile, ExamQuestion } from "@/shared/types/models";
import { Dropdown, ErrorBox, Loading } from "@/shared/ui/controls";
import { Badge } from "@/shared/ui/badge";
import { Icon } from "@/shared/ui/icon";
import { Input, Textarea } from "@/shared/ui/input";
import { Notice } from "@/shared/ui/notice";
import { Button } from "@/shared/ui/kit/button";
import { errorTextClass } from "@/shared/ui/field";
import { cn } from "@/shared/lib/utils";
import { useToast } from "@/shared/ui/toast";

const ACCEPT = "application/pdf,image/png,image/jpeg,image/webp";
const MIMES = ACCEPT.split(",");
const MAX_FILES = 10;
const MAX_EACH = 20 * 1024 * 1024;
const MAX_TOTAL = 30 * 1024 * 1024;
const POLL_MS = 3000;
const MAX_QUESTIONS = 200;
const MAX_POINTS = 1000;

const DIFF_OPTIONS = DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] }));

const errBoxClass = "rounded-card bg-error-bg px-[18px] py-3.5 text-caption font-semibold text-error";
const fileListClass = "flex flex-col overflow-hidden rounded-control border border-line";
const fileRowClass = "flex min-h-10 items-center gap-2.5 border-b border-line py-1 pr-1.5 pl-3.5 text-caption last:border-b-0";
const fileNameClass = "min-w-0 flex-1 truncate";
const fileSizeClass = "text-fg-3 tabular-nums";
/** 문항 편집 표의 한 줄. 표 폭이 680px 아래로 좁아지면(컨테이너 쿼리) 두 칸으로 접힌다. */
const questionGridClass =
  "grid grid-cols-[112px_minmax(0,1fr)_minmax(0,1.4fr)_100px_84px_72px] items-start gap-x-2.5 gap-y-2 px-3.5 py-3 @max-[679px]:grid-cols-[repeat(2,minmax(0,1fr))]";
const fieldClass = "flex min-w-0 flex-col gap-0.5";
/** 좁은 표에서만 보이는 칸 이름 */
const capClass = "hidden text-caption text-fg-2 @max-[679px]:block";

const fmtSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`);

/** 서버 규칙과 같은 기준으로 올릴 파일을 검사한다. 문제가 없으면 빈 문자열. */
function checkFiles(files: File[]): string {
  if (files.length > MAX_FILES) return `파일은 최대 ${MAX_FILES}개까지 올릴 수 있어요.`;
  const badType = files.find((f) => !MIMES.includes(f.type));
  if (badType) return `'${badType.name}'은(는) 올릴 수 없는 형식이에요. PDF, PNG, JPEG, WEBP만 가능해요.`;
  const big = files.find((f) => f.size > MAX_EACH);
  if (big) return `'${big.name}'이(가) 20MB를 넘어요. 파일당 20MB 이하만 올릴 수 있어요.`;
  if (files.reduce((sum, f) => sum + f.size, 0) > MAX_TOTAL) return "파일 크기의 합계가 30MB를 넘어요.";
  return "";
}

/** 시험지 업로드와 AI 문항 분석, 문항 정보 편집을 맡는 패널. 문항 목록이나 문항 수가 바뀔 수 있을 때 onChanged를, 편집 중인 내용이 생기거나 사라질 때 onDirtyChange를 부른다. */
export function PaperPanel({ examId, onChanged, onDirtyChange }: { examId: number; onChanged?: () => void; onDirtyChange?: (dirty: boolean) => void }) {
  const toast = useToast();
  const { data: paper, error, reload } = useQuery(() => api.exams.paper(examId), [examId]);
  const [replacing, setReplacing] = useState(false);
  const [manual, setManual] = useState(false);
  const [confirm, setConfirm] = useState<"reanalyze" | "replace" | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionErr, setActionErr] = useState("");
  const [editorDirty, setEditorDirty] = useState(false);
  // 서버에서 마지막으로 받은 문항 목록과, 편집기가 직접 저장해 이미 반영한 목록.
  const [seenKey, setSeenKey] = useState<string | null>(null);
  const [adoptedKey, setAdoptedKey] = useState<string | null>(null);
  const [editorGen, setEditorGen] = useState(0);
  const cancelBtn = useRef<HTMLButtonElement>(null);

  const status = paper?.status ?? null;
  const prev = useRef(status);
  const changed = useRef(onChanged);
  const dirtyChanged = useRef(onDirtyChange);
  const wrongEntered = useRef(0);
  useEffect(() => {
    changed.current = onChanged;
    dirtyChanged.current = onDirtyChange;
    wrongEntered.current = paper?.wrongEnteredCount ?? 0;
  });

  const handleDirty = useCallback((dirty: boolean) => {
    setEditorDirty(dirty);
    dirtyChanged.current?.(dirty);
  }, []);

  // 분석 중일 때만 3초마다 상태를 다시 확인한다.
  useEffect(() => {
    if (status !== "ANALYZING") return;
    const t = setInterval(reload, POLL_MS);
    return () => clearInterval(t);
  }, [status, reload]);

  // 분석이 끝나거나 실패하면 알리고 부모가 시험 정보를 다시 읽게 한다.
  useEffect(() => {
    const before = prev.current;
    prev.current = status;
    if (before !== "ANALYZING" || status === "ANALYZING" || status === null) return;
    if (status === "DONE") toast(wrongEntered.current > 0 ? "문항 분석이 끝났어요. 이미 입력한 오답 번호가 새 문항과 맞는지 확인해 주세요" : "문항 분석이 끝났어요");
    else toast("문항 분석에 실패했어요");
    changed.current?.();
  }, [status, toast]);

  // 확인 창이 뜨면 취소 버튼으로 포커스를 옮긴다.
  useEffect(() => {
    if (confirm) cancelBtn.current?.focus();
  }, [confirm]);

  const paperKey = paper ? questionsKey(paper) : null;
  if (paperKey !== null && paperKey !== seenKey) {
    setSeenKey(paperKey);
    setAdoptedKey(null);
    // 편집기가 방금 저장한 목록이면 입력 중인 화면을 그대로 두고, 밖에서 바뀐 목록이면 편집기를 새로 시작한다.
    if (seenKey !== null && paperKey !== adoptedKey) setEditorGen((g) => g + 1);
  }

  if (error && !paper)
    return (
      <div className="flex flex-col gap-2">
        <ErrorBox message={error} />
        <div>
          <Button variant="outline" size="sm" onClick={() => reload()}>
            다시 시도
          </Button>
        </div>
      </div>
    );
  if (!paper) return <Loading />;

  const hasQuestions = paper.questions.length > 0;
  const showUpload = replacing || (status === null && !hasQuestions && !manual);
  const showEditor = hasQuestions || manual || status === "DONE";

  const reanalyze = async () => {
    setBusy(true);
    setActionErr("");
    try {
      await api.exams.reanalyzePaper(examId);
      setConfirm(null);
      reload();
      // 부모 화면의 분석 상태 표시도 "분석 중"으로 바뀌게 한다.
      onChanged?.();
    } catch (e) {
      setActionErr(errorMessage(e, "분석을 시작하지 못했어요"));
    } finally {
      setBusy(false);
    }
  };
  // 기존 문항 분석이나 저장하지 않은 수정 내용을 덮어쓰는 동작은 확인을 거친다.
  const ask = (action: "reanalyze" | "replace") => {
    setActionErr("");
    if (hasQuestions || editorDirty) setConfirm(action);
    else if (action === "reanalyze") void reanalyze();
    else setReplacing(true);
  };
  const confirmed = () => {
    if (confirm === "reanalyze") void reanalyze();
    else {
      setConfirm(null);
      setReplacing(true);
    }
  };
  const confirmText = confirm
    ? [
        confirm === "reanalyze" ? "다시 분석하면 기존 문항 분석이 새 결과로 바뀌어요." : "시험지를 새로 올려 분석하면 기존 문항 분석이 새 결과로 바뀌어요.",
        editorDirty ? "저장하지 않은 수정 내용은 사라져요." : "",
        paper.wrongEnteredCount > 0
          ? `이미 ${paper.wrongEnteredCount}명의 오답 번호가 입력돼 있어요. 새 분석에서 문항 수나 순서가 달라지면 오답 번호가 다른 문항을 가리킬 수 있으니, 분석이 끝나면 성적 입력 탭에서 확인해 주세요. 문항 수가 줄면 범위를 벗어난 오답 번호는 지워져요.`
          : "",
        "계속할까요?",
      ]
        .filter(Boolean)
        .join(" ")
    : "";

  const files = <FileList examId={examId} files={paper.files} />;
  const retry = error ? (
    <div className={cn(errBoxClass, "flex flex-wrap items-center justify-between gap-2")} role="alert">
      <span>{error}</span>
      <Button variant="outline" size="sm" onClick={() => reload()}>
        다시 시도
      </Button>
    </div>
  ) : null;

  const main =
    status === "ANALYZING" ? (
      <div className="flex flex-col gap-3">
        {retry}
        <Notice role="status">AI가 시험지를 분석하고 있어요. 보통 1분 안팎이 걸려요. 이 화면을 벗어나도 분석은 계속돼요.</Notice>
        {/* 막대는 `slide` 키프레임(-100% → 300%)으로 움직인다. 움직임 줄이기 설정이면 멈춘 채 절반 투명한 전체 막대로 보인다. */}
        <div
          className="relative h-1.5 overflow-hidden rounded-pill bg-hover after:absolute after:inset-y-0 after:left-0 after:w-[35%] after:animate-slide after:rounded-[inherit] after:bg-brand after:content-[''] motion-reduce:after:w-full motion-reduce:after:animate-none motion-reduce:after:opacity-50"
          aria-hidden="true"
        />
        {files}
      </div>
    ) : (
      <div className="flex flex-col gap-3">
        {retry}
        {status === "FAILED" && (
          <div className={errBoxClass} role="alert">
            <div>{paper.error || "시험지를 분석하지 못했어요."}</div>
            {hasQuestions && <div>이전 문항 정보는 그대로예요.</div>}
          </div>
        )}
        {paper.files.length > 0 && files}
        <div className="flex flex-wrap items-center gap-2">
          {paper.files.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => ask("reanalyze")} disabled={busy}>
              <Icon name="refresh" size="s" />
              다시 분석
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => ask("replace")} disabled={busy}>
            <Icon name="upload" size="s" />
            {paper.files.length > 0 ? "시험지 교체" : "시험지 올리기"}
          </Button>
          {status === "FAILED" && !showEditor && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setActionErr("");
                setManual(true);
              }}
              disabled={busy}
            >
              AI 없이 직접 입력
            </Button>
          )}
        </div>
        {confirm && (
          <Notice className="flex-wrap justify-between" role="alertdialog" aria-label={confirm === "reanalyze" ? "다시 분석 확인" : "시험지 교체 확인"}>
            <span>{confirmText}</span>
            <div className="flex items-center gap-1.5">
              <Button ref={cancelBtn} variant="ghost" size="sm" onClick={() => setConfirm(null)}>
                취소
              </Button>
              <Button size="sm" onClick={confirmed} disabled={busy}>
                {confirm === "reanalyze" ? "다시 분석 실행" : "계속"}
              </Button>
            </div>
          </Notice>
        )}
        {actionErr && <span className={errorTextClass}>{actionErr}</span>}
        {showEditor && (
          <>
            <p className="text-caption text-fg-2">
              {paper.questionCount}문항{hasQuestions ? ` · ${new Set(paper.questions.map((q) => q.unit)).size}개 단원` : ""}
            </p>
            <QuestionEditor
              key={editorGen}
              examId={examId}
              paper={paper}
              onAdopt={setAdoptedKey}
              onDirtyChange={handleDirty}
              onSaved={() => {
                reload();
                onChanged?.();
              }}
            />
          </>
        )}
      </div>
    );

  return (
    <>
      {showUpload && (
        <UploadArea
          examId={examId}
          canCancel={status !== null || hasQuestions || manual}
          onCancel={() => setReplacing(false)}
          onManual={() => {
            setReplacing(false);
            setManual(true);
          }}
          onUploaded={() => {
            setReplacing(false);
            setManual(false);
            reload();
            onChanged?.();
          }}
        />
      )}
      {/* 시험지를 교체하려고 업로드 화면을 보는 동안에도 편집기를 지우지 않아, 취소하면 수정 내용이 돌아온다. */}
      {(!showUpload || showEditor) && <div hidden={showUpload}>{main}</div>}
    </>
  );
}

function FileList({ examId, files }: { examId: number; files: ExamPaperFile[] }) {
  if (files.length === 0) return null;
  return (
    <ul className={fileListClass} aria-label="업로드한 시험지">
      {files.map((f) => (
        <li key={f.id} className={fileRowClass}>
          <Icon name="upload" size="s" />
          <a className={cn(fileNameClass, "hover:underline hover:underline-offset-3")} href={api.exams.paperFileUrl(examId, f.id)} target="_blank" rel="noreferrer" title="원본 열기">
            {f.name}
          </a>
          <span className={fileSizeClass}>{fmtSize(f.size)}</span>
        </li>
      ))}
    </ul>
  );
}

function UploadArea({
  examId,
  canCancel,
  onCancel,
  onManual,
  onUploaded,
}: {
  examId: number;
  canCancel: boolean;
  onCancel: () => void;
  onManual: () => void;
  onUploaded: () => void;
}) {
  const [picked, setPicked] = useState<File[]>([]);
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // 드롭 영역 밖에 파일을 놓아도 브라우저가 그 파일을 열며 화면을 벗어나지 않게 한다.
  useEffect(() => {
    const stop = (e: DragEvent) => e.preventDefault();
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", stop);
    };
  }, []);

  const add = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const same = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
    const incoming = Array.from(list).filter((f, i, all) => !picked.some((p) => same(p, f)) && all.findIndex((x) => same(x, f)) === i);
    if (incoming.length === 0) return;
    const accepted = [...picked];
    const rejected: string[] = [];
    for (const f of incoming) {
      let reason = "";
      if (!MIMES.includes(f.type)) reason = "PDF, PNG, JPEG, WEBP만 가능해요";
      else if (f.size > MAX_EACH) reason = "20MB 초과";
      else if (accepted.length >= MAX_FILES) reason = `최대 ${MAX_FILES}개 초과`;
      else if (accepted.reduce((sum, a) => sum + a.size, 0) + f.size > MAX_TOTAL) reason = "합계 30MB 초과";
      if (reason) rejected.push(`'${f.name}' (${reason})`);
      else accepted.push(f);
    }
    setPicked(accepted);
    setErr(rejected.length > 0 ? `다음 파일은 추가하지 못했어요: ${rejected.join(", ")}` : "");
  };
  const remove = (i: number) => {
    setPicked(picked.filter((_, j) => j !== i));
    setErr("");
  };

  const upload = async () => {
    const msg = picked.length === 0 ? "시험지 파일을 먼저 선택하세요." : checkFiles(picked);
    setErr(msg);
    if (msg) return;
    setUploading(true);
    try {
      await api.exams.uploadPaper(examId, picked);
      onUploaded();
    } catch (e) {
      setErr(errorMessage(e, "업로드에 실패했어요"));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(
          "flex flex-col items-center gap-2.5 rounded-card border-[1.5px] border-dashed border-edge bg-surface px-5 py-7 text-center transition-[background-color,border-color] duration-(--motion-fast)",
          drag && "border-brand-outline bg-brand-subtle",
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          add(e.dataTransfer.files);
        }}
      >
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          hidden
          aria-label="시험지 파일 선택"
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
        <Icon name="upload" size="l" />
        <Button variant="outline" onClick={() => input.current?.click()} disabled={uploading}>
          시험지 파일 선택
        </Button>
        <p className="text-caption text-fg-2">여기로 파일을 끌어다 놓아도 돼요.</p>
        <p className="text-caption text-fg-2">PDF 또는 시험지 사진(PNG·JPEG·WEBP)을 최대 10개까지 올릴 수 있어요. 사진은 문항 순서대로 골라 주세요. 파일당 20MB, 합계 30MB 이하여야 해요.</p>
      </div>
      {picked.length > 0 && (
        <ul className={fileListClass} aria-label="선택한 파일">
          {picked.map((f, i) => (
            <li key={`${f.name}:${i}`} className={fileRowClass}>
              <span className={fileNameClass}>{f.name}</span>
              <span className={fileSizeClass}>{fmtSize(f.size)}</span>
              <Button variant="ghost" size="icon-sm" aria-label={`${f.name} 제거`} onClick={() => remove(i)} disabled={uploading}>
                <Icon name="x" size="s" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {err && (
        <span className={errorTextClass} role="alert">
          {err}
        </span>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={upload} disabled={uploading || picked.length === 0}>
          {uploading ? "올리는 중…" : "업로드하고 분석 시작"}
        </Button>
        <Button variant="ghost" onClick={onManual} disabled={uploading}>
          AI 없이 직접 입력
        </Button>
        {canCancel && (
          <Button variant="ghost" onClick={onCancel} disabled={uploading}>
            취소
          </Button>
        )}
      </div>
    </div>
  );
}

type Row = {
  number: number;
  label: string;
  unit: string;
  type: string;
  summary: string;
  difficulty: Difficulty;
  points: string;
  remedy: string;
};

const toRows = (paper: ExamPaper): Row[] =>
  Array.from({ length: paper.questionCount }, (_, i) => {
    const n = i + 1;
    const q = paper.questions.find((x) => x.number === n);
    return {
      number: n,
      label: q?.label || String(n),
      unit: q?.unit ?? "",
      type: q?.type ?? "",
      summary: q?.summary ?? "",
      difficulty: q?.difficulty ?? "MEDIUM",
      points: q?.points == null ? "" : String(q.points),
      remedy: q?.remedy ?? "",
    };
  });

const isBlank = (r: Row) => !r.unit.trim() && !r.type.trim() && !r.summary.trim() && !r.remedy.trim() && r.points.trim() === "";
const pointsOk = (r: Row) => r.points.trim() === "" || (Number.isFinite(Number(r.points)) && Number(r.points) >= 0 && Number(r.points) <= MAX_POINTS);
const unitBad = (r: Row) => !isBlank(r) && !r.unit.trim();
const typeBad = (r: Row) => !isBlank(r) && !r.type.trim();
const blankRow = (): Row => ({ number: 0, label: "0", unit: "", type: "", summary: "", difficulty: "MEDIUM", points: "", remedy: "" });
/** 번호를 위치(index + 1)에 맞춘다. 인쇄 번호 그대로였던 표시 이름은 새 번호를 따라가고, 직접 정한 이름은 유지한다. */
const renumber = (list: Row[]): Row[] =>
  list.map((r, i) => {
    const n = i + 1;
    return r.number === n ? r : { ...r, number: n, label: r.label === String(r.number) ? String(n) : r.label };
  });
const questionsKey = (paper: ExamPaper) => `${paper.questionCount}:${JSON.stringify(paper.questions)}`;

/** 서버 문항 목록이 바깥에서 바뀌면 부모가 key를 바꿔 새로 시작한다. 폴링·재렌더·자기 저장으로는 입력값이 초기화되지 않는다. */
function QuestionEditor({
  examId,
  paper,
  onSaved,
  onAdopt,
  onDirtyChange,
}: {
  examId: number;
  paper: ExamPaper;
  onSaved: () => void;
  onAdopt: (key: string) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const toast = useToast();
  const [base, setBase] = useState(() => JSON.stringify(toRows(paper)));
  const [baseCount, setBaseCount] = useState(paper.questionCount);
  const [rows, setRows] = useState(() => toRows(paper));
  const [shifted, setShifted] = useState(false);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const list = useRef<HTMLDivElement>(null);

  const dirty = JSON.stringify(rows) !== base;
  const firstBad = (() => {
    for (const r of rows) {
      if (unitBad(r)) return `${r.number}-unit`;
      if (typeBad(r)) return `${r.number}-type`;
      if (!pointsOk(r)) return `${r.number}-points`;
    }
    return null;
  })();
  const patch = (n: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.number === n ? { ...r, ...p } : r)));
  const insertAt = (i: number) => {
    setRows((rs) => renumber([...rs.slice(0, i), blankRow(), ...rs.slice(i)]));
    setShifted(true);
  };
  const removeAt = (i: number) => {
    setRows((rs) => renumber(rs.filter((_, j) => j !== i)));
    setShifted(true);
  };

  const report = useRef(onDirtyChange);
  useEffect(() => {
    report.current = onDirtyChange;
  });
  useEffect(() => {
    report.current(dirty);
  }, [dirty]);
  useEffect(() => () => report.current(false), []);

  // 저장하지 않은 수정이 있으면 탭을 닫거나 새로고침할 때 브라우저가 확인하게 한다.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = async () => {
    setTried(true);
    setSaveErr("");
    if (firstBad) {
      list.current?.querySelector<HTMLElement>(`[data-field="${firstBad}"]`)?.focus();
      return;
    }
    const questions: ExamQuestion[] = rows
      .filter((r) => !isBlank(r))
      .map((r) => ({
        number: r.number,
        label: r.label,
        unit: r.unit.trim(),
        type: r.type.trim(),
        summary: r.summary.trim(),
        difficulty: r.difficulty,
        points: r.points.trim() === "" ? null : Number(r.points),
        remedy: r.remedy.trim(),
      }));
    setSaving(true);
    try {
      const saved = await api.exams.saveQuestions(examId, questions, rows.length);
      const next = toRows(saved);
      setRows(next);
      setBase(JSON.stringify(next));
      setBaseCount(saved.questionCount);
      setShifted(false);
      setTried(false);
      onAdopt(questionsKey(saved));
      toast("문항 정보를 저장했어요");
      onSaved();
    } catch (e) {
      setSaveErr(errorMessage(e, "저장에 실패했어요"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <fieldset className="m-0 min-w-0 border-0 p-0" disabled={saving}>
        <div className="flex flex-col gap-2">
          <div className="overflow-hidden rounded-control border border-line @container" ref={list}>
            <div className={cn(questionGridClass, "border-b border-line bg-hover py-2 text-xs font-semibold text-fg-3 @max-[679px]:hidden")} aria-hidden="true">
              <span>번호</span>
              <span>단원</span>
              <span>유형</span>
              <span>난이도</span>
              <span>배점</span>
              <span />
              <span className="col-[1/3]">문항 요약</span>
              <span className="col-[3/-1]">보완 포인트</span>
            </div>
            {rows.map((r, i) => (
              <div key={r.number} className={cn(questionGridClass, "border-b border-line last:border-b-0")} role="group" aria-label={`${r.number}번 문항`}>
                <div className="flex min-w-0 items-center gap-1.5 self-center font-bold tabular-nums @max-[679px]:col-start-1">
                  <span className="shrink-0">{r.number}번</span>
                  {r.label !== String(r.number) && (
                    <Badge shape="tag" className="inline-block max-w-full min-w-0 flex-initial truncate leading-[22px]" title={r.label}>
                      {r.label}
                    </Badge>
                  )}
                </div>
                <div className={cn(fieldClass, "@max-[679px]:col-[1/-1]")}>
                  <span className={capClass} aria-hidden="true">
                    단원
                  </span>
                  <Input
                    placeholder="단원"
                    aria-label={`${r.number}번 단원`}
                    aria-invalid={tried && unitBad(r) ? true : undefined}
                    data-field={`${r.number}-unit`}
                    maxLength={60}
                    value={r.unit}
                    onChange={(e) => patch(r.number, { unit: e.target.value })}
                  />
                </div>
                <div className={cn(fieldClass, "@max-[679px]:col-[1/-1]")}>
                  <span className={capClass} aria-hidden="true">
                    유형
                  </span>
                  <Input
                    placeholder="유형"
                    aria-label={`${r.number}번 유형`}
                    aria-invalid={tried && typeBad(r) ? true : undefined}
                    data-field={`${r.number}-type`}
                    maxLength={100}
                    value={r.type}
                    onChange={(e) => patch(r.number, { type: e.target.value })}
                  />
                </div>
                <div className={fieldClass}>
                  <span className={capClass} aria-hidden="true">
                    난이도
                  </span>
                  <Dropdown full label={`${r.number}번 난이도`} value={r.difficulty} options={DIFF_OPTIONS} onChange={(v) => patch(r.number, { difficulty: v })} />
                </div>
                <div className={fieldClass}>
                  <span className={capClass} aria-hidden="true">
                    배점
                  </span>
                  <Input
                    type="number"
                    min={0}
                    max={MAX_POINTS}
                    step={0.5}
                    placeholder="배점"
                    aria-label={`${r.number}번 배점`}
                    aria-invalid={tried && !pointsOk(r) ? true : undefined}
                    data-field={`${r.number}-points`}
                    value={r.points}
                    onChange={(e) => patch(r.number, { points: e.target.value })}
                  />
                </div>
                <div className="flex items-center justify-end gap-1 self-center @max-[679px]:col-start-2 @max-[679px]:row-start-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="이 위에 문항 추가"
                    title="이 위에 문항 추가"
                    onClick={() => insertAt(i)}
                    disabled={rows.length >= MAX_QUESTIONS}
                  >
                    <Icon name="plus" size="s" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="이 문항 삭제"
                    title="이 문항 삭제"
                    onClick={() => removeAt(i)}
                    disabled={rows.length <= 1}
                  >
                    <Icon name="trash" size="s" />
                  </Button>
                </div>
                <div className={cn(fieldClass, "col-[1/3] @max-[679px]:col-[1/-1]")}>
                  <span className={capClass} aria-hidden="true">
                    문항 요약
                  </span>
                  <Textarea
                    className="min-h-16"
                    rows={2}
                    placeholder="문항 요약"
                    aria-label={`${r.number}번 문항 요약`}
                    maxLength={200}
                    value={r.summary}
                    onChange={(e) => patch(r.number, { summary: e.target.value })}
                  />
                </div>
                <div className={cn(fieldClass, "col-[3/-1] @max-[679px]:col-[1/-1]")}>
                  <span className={capClass} aria-hidden="true">
                    보완 포인트
                  </span>
                  <Textarea
                    className="min-h-16"
                    rows={2}
                    placeholder="보완 포인트"
                    aria-label={`${r.number}번 보완 포인트`}
                    maxLength={500}
                    value={r.remedy}
                    onChange={(e) => patch(r.number, { remedy: e.target.value })}
                  />
                </div>
              </div>
            ))}
          </div>
          <div>
            <Button variant="outline" size="sm" onClick={() => insertAt(rows.length)} disabled={rows.length >= MAX_QUESTIONS}>
              <Icon name="plus" size="s" />
              맨 끝에 문항 추가
            </Button>
          </div>
        </div>
      </fieldset>
      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line bg-surface pt-3 pb-0.5">
        <div className="flex flex-col">
          <span className="text-caption text-fg-2">{dirty ? "저장하지 않은 변경 사항이 있어요" : "변경 사항이 없어요"}</span>
          {rows.length !== baseCount && (
            <span className="text-caption font-semibold">
              문항 수 {baseCount} → {rows.length}
            </span>
          )}
          {shifted && paper.wrongEnteredCount > 0 && (
            <span className="text-caption text-fg-2">
              이미 입력한 오답 번호는 시험지의 문항 순서 기준이에요. 문항을 추가·삭제했다면 성적 입력 탭에서 오답 번호를 다시 확인해 주세요. 문항 수가 줄면 범위를 벗어난 오답 번호는 지워져요.
            </span>
          )}
          {tried && firstBad && (
            <span className={errorTextClass} role="alert">
              내용이 있는 문항은 단원과 유형을 입력하고, 배점은 0 이상 {MAX_POINTS} 이하의 숫자로 입력하세요.
            </span>
          )}
          {saveErr && (
            <span className={errorTextClass} role="alert">
              {saveErr}
            </span>
          )}
        </div>
        <Button onClick={save} disabled={!dirty || saving}>
          {saving ? "저장 중…" : "문항 정보 저장"}
        </Button>
      </div>
    </div>
  );
}
