"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { cn } from "@/shared/lib/utils";
import { PageHead } from "@/shared/ui/page-head";
import { api, errorMessage } from "@/shared/api";
import { dot } from "@/shared/lib/date";
import { EXAM_TYPES } from "@/shared/lib/format";
import { useQuery } from "@/shared/hooks/use-query";
import { useToday } from "@/shared/hooks/use-today";
import type { ExamInput } from "@/shared/types/models";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { ErrorBox, Loading } from "@/shared/ui/controls";
import { Card, CardDescription } from "@/shared/ui/card";
import { errorTextClass, focusFirstInvalid } from "@/shared/ui/field";
import { Icon } from "@/shared/ui/icon";
import { Button, buttonVariants } from "@/shared/ui/kit/button";
import { Notice } from "@/shared/ui/notice";
import { useToast } from "@/shared/ui/toast";
import { ExamFields, ExamFormModal, validateExam, type ExamErrors } from "./exam-form-modal";
import { PaperPanel } from "./paper-panel";

const STEPS = ["기본 정보", "시험지 분석 (선택)", "완료"];

/** 시험 등록: 기본 정보 → 시험지 분석(선택) → 완료. 진행 단계는 URL(`?exam=<id>`, `&done=1`)이 정한다. */
export function ExamNewPage({ classId, examId, done }: { classId?: number; examId?: number; done: boolean }) {
  const today = useToday();
  if (examId) return <Created examId={examId} done={done} />;
  return today ? <Wizard classId={classId} today={today} /> : <Loading shape="form" />;
}

const initialForm = (classId: number | undefined, today: string): ExamInput => ({ name: "", type: "ACADEMY", classId: classId ?? 0, date: today, total: 100, questionCount: 20 });

function Stepper({ step }: { step: number }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {STEPS.map((label, i) => (
        <div key={label} className="flex items-center gap-2">
          <div className={cn("flex items-center gap-2.5 text-body font-bold", i === step ? "text-fg" : "text-fg-2")} aria-current={i === step ? "step" : undefined}>
            <span
              className={cn(
                "grid size-[30px] place-items-center rounded-full text-caption font-extrabold",
                i === step ? "bg-brand text-on-brand" : i < step ? "bg-brand-subtle text-brand-ink" : "bg-hover",
              )}
            >
              {i + 1}
            </span>
            {label}
          </div>
          {i < STEPS.length - 1 && <span className="h-0.5 w-10 rounded-[2px] bg-edge" />}
        </div>
      ))}
    </div>
  );
}

function Wizard({ classId, today }: { classId?: number; today: string }) {
  const router = useRouter();
  const classes = useQuery(() => api.classes.list(), []);
  const [form, setForm] = useState<ExamInput>(() => initialForm(classId, today));
  const [err, setErr] = useState<ExamErrors>({});
  const [submitErr, setSubmitErr] = useState("");
  const [saving, setSaving] = useState(false);
  const bodyRef = useRef<HTMLElement>(null);
  const set = <K extends keyof ExamInput>(k: K, v: ExamInput[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErr((e) => (e[k] ? { ...e, [k]: undefined } : e));
    setSubmitErr("");
  };

  const submit = async () => {
    if (saving) return;
    const e = validateExam(form);
    setErr(e);
    if (Object.values(e).some(Boolean)) {
      requestAnimationFrame(() => focusFirstInvalid(bodyRef.current));
      return;
    }
    setSaving(true);
    setSubmitErr("");
    try {
      const created = await api.exams.create({ ...form, name: form.name.trim() });
      setForm(initialForm(classId, today));
      router.replace(`/exams/new?exam=${created.id}`);
    } catch (x) {
      setSubmitErr(errorMessage(x, "시험을 등록하지 못했어요. 잠시 뒤 다시 시도해 주세요."));
    } finally {
      // 이 화면은 숨겨진 채 보존될 수 있으므로, 성공했을 때도 버튼을 다시 쓸 수 있게 돌려놓는다.
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHead title="시험 등록" desc="기본 정보를 입력하고, 시험지를 올리면 AI가 문항을 분석해요." back={{ href: "/exams", label: "시험 관리" }} />
      <Stepper step={0} />
      {/* ref가 필요해 Card 대신 같은 클래스를 직접 쓴다. */}
      <section ref={bodyRef} className="flex min-w-0 flex-col gap-5 rounded-panel bg-surface px-6 py-[22px] max-phone:px-3.5">
        <div>
          <h2 className="text-title font-extrabold tracking-[-0.02em]">기본 정보</h2>
          <CardDescription>시험명과 대상 정규반, 총점과 문항 수를 입력하세요.</CardDescription>
        </div>
        <ExamFields
          prefix="wz"
          form={form}
          set={set}
          err={err}
          classOptions={(classes.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          questionCountHint="시험지를 분석하면 문항 수는 분석 결과로 맞춰져요."
        />
      </section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/exams" className={buttonVariants({ variant: "ghost" })}>
          취소
        </Link>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <p className="max-w-[36ch] text-caption text-fg-2">
            이 버튼을 누르면 시험이 바로 등록돼요. 시험지 분석은 건너뛰어도 돼요.
          </p>
          <Button type="button" onClick={submit} disabled={saving}>
            {saving ? "등록 중…" : "시험 등록하고 다음"}
            <Icon name="chevR" size="s" />
          </Button>
        </div>
      </div>
      {submitErr && (
        <p className={cn(errorTextClass, "text-right")} role="alert">
          {submitErr}
        </p>
      )}
    </div>
  );
}

/** 등록된 시험의 2단계(시험지 분석)와 3단계(완료). 시험 정보는 URL의 시험 번호로 읽는다. */
function Created({ examId, done }: { examId: number; done: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const classes = useQuery(() => api.classes.list(), []);
  const { data: exam, error, reload } = useQuery(() => api.exams.get(examId), [examId]);
  const [dirty, setDirty] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [editing, setEditing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [removing, setRemoving] = useState(false);

  const header = (step: number) => (
    <>
      <PageHead title="시험 등록" desc="기본 정보를 입력하고, 시험지를 올리면 AI가 문항을 분석해요." back={{ href: "/exams", label: "시험 관리" }} />
      <Stepper step={step} />
    </>
  );

  if (error)
    return (
      <div className="flex flex-col gap-5">
        {header(done ? 2 : 1)}
        <ErrorBox message={error} onRetry={reload} />
        <div>
          <Link href="/exams/new" className={buttonVariants({ variant: "outline" })}>
            시험 등록으로 돌아가기
          </Link>
        </div>
      </div>
    );
  if (!exam) return <Loading shape="form" />;

  const analyzing = exam.paperStatus === "ANALYZING";
  const hasQuestions = exam.questions.length > 0;
  const paperSummary = analyzing
    ? "분석 중 (시험 화면에서 확인할 수 있어요)"
    : hasQuestions
      ? `${exam.questions.length}문항 등록됨`
      : exam.paperStatus === "FAILED"
        ? "분석 실패"
        : "미등록";
  const cls = classes.data?.find((c) => c.id === exam.classId);

  const toDone = () => {
    setConfirmLeave(false);
    reload();
    router.replace(`/exams/new?exam=${exam.id}&done=1`);
  };
  const forward = () => (dirty ? setConfirmLeave(true) : toDone());
  const onDirtyChange = (d: boolean) => {
    setDirty(d);
    if (!d) setConfirmLeave(false);
  };

  const cancelItems = [
    "시험 기본 정보",
    ...(exam.paperStatus !== null ? ["업로드한 시험지 파일"] : []),
    ...(hasQuestions ? [`분석된 문항 ${exam.questions.length}개`] : []),
    ...(exam.enteredCount > 0 ? [`입력한 성적 ${exam.enteredCount}건`] : []),
  ];
  const cancelRegistration = async () => {
    setRemoving(true);
    try {
      await api.exams.remove(exam.id);
      toast(`'${exam.name}' 시험을 삭제했어요`);
      router.replace("/exams");
    } catch (x) {
      toast(errorMessage(x, "시험을 삭제하지 못했어요. 잠시 뒤 다시 시도해 주세요."), { tone: "error" });
    } finally {
      setRemoving(false);
      setCancelling(false);
    }
  };

  if (!done)
    return (
      <div className="flex flex-col gap-5">
        {header(1)}
        <Card as="section" pad className="flex flex-col gap-3" aria-label="등록된 시험 정보">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-title font-extrabold tracking-[-0.02em]">{`'${exam.name}' 시험이 등록됐어요`}</h2>
              <p className="mt-1 text-caption text-fg-2">
                {[cls?.name ?? exam.className, dot(exam.date), `${exam.total}점`, `${exam.questionCount}문항`].join(" · ")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
                기본 정보 수정
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setCancelling(true)}>
                등록 취소
              </Button>
            </div>
          </div>
        </Card>
        <Card as="section" pad className="flex flex-col gap-5">
          <div>
            <h2 className="text-title font-extrabold tracking-[-0.02em]">시험지 분석 (선택)</h2>
            <CardDescription>시험지를 올리면 AI가 문항별 단원과 유형을 분석해요. 나중에 시험 화면의 문항 분석 탭에서 해도 돼요.</CardDescription>
          </div>
          <PaperPanel examId={exam.id} onChanged={reload} onDirtyChange={onDirtyChange} />
        </Card>
        {confirmLeave && (
          <Notice className="flex-wrap justify-between" role="alert">
            <span>저장하지 않은 문항 수정이 있어요. 저장하지 않고 넘어가면 사라져요.</span>
            <div className="flex items-center gap-1.5">
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmLeave(false)}>
                돌아가기
              </Button>
              <Button type="button" variant="destructive" size="sm" onClick={toDone}>
                저장하지 않고 다음
              </Button>
            </div>
          </Notice>
        )}
        <div className="flex items-center justify-between">
          <span />
          <Button type="button" onClick={forward}>
            {!hasQuestions && !analyzing ? "건너뛰기" : "다음"}
            <Icon name="chevR" size="s" />
          </Button>
        </div>
        {editing && (
          <ExamFormModal
            exam={exam}
            onClose={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              toast("시험 기본 정보를 저장했어요");
              reload();
            }}
          />
        )}
        {cancelling && (
          <ConfirmDialog
            title={`'${exam.name}' 시험을 삭제할까요?`}
            desc="등록을 취소하면 이 시험이 시험 목록에서 사라지고, 되돌릴 수 없어요."
            items={cancelItems}
            confirmLabel="시험 삭제"
            busy={removing}
            onConfirm={cancelRegistration}
            onClose={() => setCancelling(false)}
          />
        )}
      </div>
    );

  return (
    <div className="flex flex-col gap-5">
      {header(2)}
      <Card as="section" pad className="flex flex-col items-center gap-5 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-green text-ink">
          <Icon name="check" size="l" />
        </span>
        <div>
          <h2 className="text-title font-extrabold tracking-[-0.02em]">시험이 등록되었어요!</h2>
          <p className="mt-1 text-caption text-fg-2">
            이제 학생별 점수와 오답 문항을 입력할 차례예요.
          </p>
        </div>
        <div className="flex w-[min(480px,100%)] flex-col rounded-[14px] border border-line px-[18px] py-1.5 text-left">
          {[
            ["시험명", exam.name],
            ["시험 유형", EXAM_TYPES[exam.type].label],
            ["대상 정규반", cls?.name ?? exam.className],
            ["시험 날짜", dot(exam.date)],
            ["총점 / 문항 수", `${exam.total}점 / ${exam.questionCount}문항`],
            ["문항 분석", paperSummary],
            ["응시 대상", `${exam.participantCount}명`],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-3 border-b border-line py-2.5 text-caption">
              <span className="text-fg-2">{k}</span>
              <span className="text-right font-semibold">
                {v}
              </span>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Link href={`/exams/${exam.id}`} className={buttonVariants()}>
            성적 입력하기
          </Link>
          <Link href="/exams" className={buttonVariants({ variant: "ghost" })}>
            시험 목록으로
          </Link>
        </div>
      </Card>
    </div>
  );
}
