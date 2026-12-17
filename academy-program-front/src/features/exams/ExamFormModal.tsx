"use client";

import { useRef, useState } from "react";
import { api, errorMessage } from "@/shared/api";
import { EXAM_TYPES } from "@/shared/lib/format";
import { useQuery } from "@/shared/lib/use-query";
import type { Exam, ExamInput, ExamType } from "@/shared/types/models";
import { Dropdown } from "@/shared/ui/controls";
import { DatePicker } from "@/shared/ui/DatePicker";
import { Field, fieldProps, focusFirstInvalid } from "@/shared/ui/Field";
import { Modal } from "@/shared/ui/Modal";

export type ExamErrors = Partial<Record<keyof ExamInput, string>>;

/** 시험 기본 정보 검사. 제출할 때 한 번에 돌려 칸마다 오류를 보여준다. */
export function validateExam(form: ExamInput): ExamErrors {
  const e: ExamErrors = {};
  if (!form.name.trim()) e.name = "시험명을 입력해 주세요.";
  if (!form.classId) e.classId = "대상 정규반을 선택해 주세요.";
  if (!form.date) e.date = "시험 날짜를 선택해 주세요.";
  if (!Number.isInteger(form.total) || form.total < 1) e.total = "총점은 1 이상의 정수로 입력해 주세요.";
  if (!Number.isInteger(form.questionCount) || form.questionCount < 1) e.questionCount = "문항 수는 1 이상의 정수로 입력해 주세요.";
  return e;
}

/** 시험 등록 위저드와 수정 창이 함께 쓰는 입력 칸 묶음. */
export function ExamFields({
  prefix,
  form,
  set,
  err,
  classOptions,
  questionCountHint,
  questionCountDisabled,
}: {
  prefix: string;
  form: ExamInput;
  set: <K extends keyof ExamInput>(k: K, v: ExamInput[K]) => void;
  err: ExamErrors;
  classOptions: { value: number; label: string }[];
  questionCountHint: string;
  questionCountDisabled?: boolean;
}) {
  const typeLabel = `${prefix}-type-l`;
  const dateProps = fieldProps(`${prefix}-date`, { error: err.date });
  return (
    <>
      <Field id={`${prefix}-name`} label="시험명" error={err.name}>
        <input
          {...fieldProps(`${prefix}-name`, { error: err.name })}
          className="inp"
          placeholder="예: 11월 3주차 정기 테스트"
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
        />
      </Field>
      <div className="field">
        <span id={typeLabel} className="lab">
          시험 유형
        </span>
        <div role="group" aria-labelledby={typeLabel} className="g" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(190px, 100%), 1fr))", gap: 10 }}>
          {(Object.keys(EXAM_TYPES) as ExamType[]).map((t) => (
            <button key={t} type="button" className={`tcard${form.type === t ? " on" : ""}`} aria-pressed={form.type === t} onClick={() => set("type", t)}>
              <span className="b">{EXAM_TYPES[t].label}</span>
              <span className="xs muted">{EXAM_TYPES[t].desc}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="g" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))", gap: 16 }}>
        <Field id={`${prefix}-class`} label="대상 정규반" error={err.classId}>
          <Dropdown full {...fieldProps(`${prefix}-class`, { error: err.classId })} value={form.classId} onChange={(v) => set("classId", v)} options={[{ value: 0, label: "정규반 선택" }, ...classOptions]} />
        </Field>
        <Field id={`${prefix}-date`} label="시험 날짜" error={err.date}>
          <DatePicker {...dateProps} className="w-full" value={form.date} onChange={(v) => set("date", v)} />
        </Field>
        <Field id={`${prefix}-total`} label="총점" error={err.total}>
          <input {...fieldProps(`${prefix}-total`, { error: err.total })} className="inp" type="number" min={1} value={form.total} onChange={(e) => set("total", Number(e.target.value))} />
        </Field>
        <Field id={`${prefix}-q`} label="문항 수" error={err.questionCount} hint={questionCountHint}>
          <input
            {...fieldProps(`${prefix}-q`, { error: err.questionCount, hint: questionCountHint })}
            className="inp"
            type="number"
            min={1}
            value={form.questionCount}
            disabled={questionCountDisabled}
            onChange={(e) => set("questionCount", Number(e.target.value))}
          />
        </Field>
      </div>
    </>
  );
}

const toInput = (exam: Exam): ExamInput => ({ name: exam.name, type: exam.type, classId: exam.classId, date: exam.date, total: exam.total, questionCount: exam.questionCount });

/** 등록된 시험의 기본 정보를 고치는 창. 바뀐 칸만 서버로 보낸다. */
export function ExamFormModal({ exam, onClose, onSaved }: { exam: Exam; onClose: () => void; onSaved: (exam: Exam) => void }) {
  const classes = useQuery(() => api.classes.list(), []);
  const initial = toInput(exam);
  const [form, setForm] = useState<ExamInput>(initial);
  const [err, setErr] = useState<ExamErrors>({});
  const [submitErr, setSubmitErr] = useState("");
  const [saving, setSaving] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const analyzing = exam.paperStatus === "ANALYZING";

  const set = <K extends keyof ExamInput>(k: K, v: ExamInput[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErr((e) => (e[k] ? { ...e, [k]: undefined } : e));
    setSubmitErr("");
  };

  const mine = classes.data ?? [];
  const classOptions = (mine.some((c) => c.id === exam.classId) ? mine : [{ id: exam.classId, name: exam.className }, ...mine]).map((c) => ({ value: c.id, label: c.name }));

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (saving) return;
    const e = validateExam(form);
    setErr(e);
    if (Object.values(e).some(Boolean)) {
      requestAnimationFrame(() => focusFirstInvalid(bodyRef.current));
      return;
    }
    const next = { ...form, name: form.name.trim() };
    const patch: Partial<ExamInput> = {};
    for (const k of Object.keys(next) as (keyof ExamInput)[]) {
      if (next[k] !== initial[k]) (patch as Record<string, unknown>)[k] = next[k];
    }
    if (Object.keys(patch).length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    setSubmitErr("");
    try {
      onSaved(await api.exams.update(exam.id, patch));
    } catch (x) {
      setSubmitErr(errorMessage(x, "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="시험 기본 정보 수정"
      desc={`'${exam.name}' 시험의 기본 정보를 고쳐요.`}
      onClose={() => {
        if (!saving) onClose();
      }}
      width={640}
      footer={
        <>
          {submitErr && (
            <p className="err-t" role="alert" style={{ margin: 0, alignSelf: "center", marginRight: "auto" }}>
              {submitErr}
            </p>
          )}
          <button type="button" className="btn btn-g" onClick={onClose} disabled={saving}>
            취소
          </button>
          <button type="submit" form="exam-edit-form" className="btn btn-p" disabled={saving}>
            {saving ? "저장 중…" : "저장"}
          </button>
        </>
      }
    >
      <form id="exam-edit-form" onSubmit={submit} noValidate>
        <div ref={bodyRef} className="stack gap20">
          <ExamFields
            prefix="ef"
            form={form}
            set={set}
            err={err}
            classOptions={classOptions}
            questionCountDisabled={analyzing}
            questionCountHint={analyzing ? "시험지를 분석하는 동안에는 문항 수를 바꿀 수 없어요. 분석이 끝나면 다시 수정해 주세요." : "시험지를 분석하면 문항 수는 분석 결과로 맞춰져요."}
          />
        </div>
      </form>
    </Modal>
  );
}
