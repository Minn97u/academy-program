"use client";

import { useRef, useState } from "react";
import { api, ApiError } from "@/shared/api";
import { GRADES } from "@/shared/lib/format";
import { useQuery } from "@/shared/hooks/use-query";
import type { Student, StudentInput } from "@/shared/types/models";
import { Button } from "@/shared/ui/kit/button";
import { Input, Textarea } from "@/shared/ui/input";
import { Chips } from "@/shared/ui/controls";
import { Field, fieldProps, focusFirstInvalid, labelClass } from "@/shared/ui/field";
import { Modal } from "@/shared/ui/modal";

/** 학생 등록·수정 모달. initial이 있으면 수정, defaultClass는 반 상세에서 열 때 미리 선택. */
export function StudentFormModal({
  initial,
  defaultClass,
  onClose,
  onSaved,
}: {
  initial?: Student;
  defaultClass?: { id: number; grade: string };
  onClose: () => void;
  onSaved: (s: Student) => void;
}) {
  const classes = useQuery(() => api.classes.list(), []);
  const [form, setForm] = useState<StudentInput>(
    initial
      ? { name: initial.name, grade: initial.grade, classId: initial.classId, phone: initial.phone, memo: initial.memo }
      : { name: "", grade: defaultClass?.grade ?? "중2", classId: defaultClass?.id ?? null, phone: "", memo: "" },
  );
  const [nameErr, setNameErr] = useState("");
  const [serverErr, setServerErr] = useState("");
  const [saving, setSaving] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const set = <K extends keyof StudentInput>(k: K, v: StudentInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const classOptions = (classes.data ?? []).filter((c) => c.grade === form.grade);

  const save = async () => {
    if (saving) return;
    setServerErr("");
    if (!form.name.trim()) {
      setNameErr("학생 이름을 입력해 주세요.");
      requestAnimationFrame(() => focusFirstInvalid(bodyRef.current));
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, name: form.name.trim() };
      onSaved(initial ? await api.students.update(initial.id, payload) : await api.students.create(payload));
    } catch (e) {
      setServerErr(e instanceof ApiError ? e.message : "저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={initial ? "학생 정보 수정" : "학생 등록"}
      desc={initial ? "변경 내용은 즉시 반영됩니다" : "등록일 이후 시험부터 응시 대상에 포함됩니다"}
      onClose={onClose}
      footer={
        <>
          {serverErr && (
            <p className="mt-1.5 mr-auto text-caption text-error" role="alert">
              {serverErr}
            </p>
          )}
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            취소
          </Button>
          <Button type="button" onClick={save} disabled={saving}>
            {saving ? (initial ? "저장 중…" : "등록 중…") : initial ? "저장" : "학생 등록"}
          </Button>
        </>
      }
    >
      <div ref={bodyRef} className="flex flex-col gap-4">
        <Field id="ms-name" label="이름" error={nameErr}>
          <Input
            {...fieldProps("ms-name", { error: nameErr })}
            placeholder="학생 이름"
            autoComplete="off"
            value={form.name}
            onChange={(e) => {
              set("name", e.target.value);
              if (nameErr) setNameErr("");
            }}
          />
        </Field>
        <div className="flex min-w-0 flex-col">
          <span className={labelClass} id="ms-grade-l">
            학년
          </span>
          <Chips
            labelledBy="ms-grade-l"
            value={form.grade}
            options={GRADES.map((g) => ({ value: g, label: g }))}
            onChange={(g) => {
              set("grade", g);
              set("classId", null);
            }}
          />
        </div>
        <div className="flex min-w-0 flex-col">
          <span className={labelClass} id="ms-class-l">
            소속 정규반
          </span>
          <Chips
            labelledBy="ms-class-l"
            describedBy={classes.data && classOptions.length === 0 ? "ms-class-hint" : undefined}
            value={form.classId ?? 0}
            options={[{ value: 0, label: "미배정" }, ...classOptions.map((c) => ({ value: c.id, label: c.name }))]}
            onChange={(id) => set("classId", id || null)}
          />
          {classes.data && classOptions.length === 0 && (
            <p id="ms-class-hint" className="mt-1.5 text-caption text-fg-2">
              내 정규반 중 선택한 학년의 반이 없어요. 먼저 정규반을 만들어 주세요.
            </p>
          )}
        </div>
        <Field id="ms-ph" label="보호자 연락처 (선택)">
          <Input
            {...fieldProps("ms-ph")}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="010-0000-0000"
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
          />
        </Field>
        <Field id="ms-m" label="메모 (선택)">
          <Textarea
            {...fieldProps("ms-m")}
            className="min-h-18"
            placeholder="첫 상담 내용, 학습 수준 등"
            value={form.memo}
            onChange={(e) => set("memo", e.target.value)}
          />
        </Field>
      </div>
    </Modal>
  );
}
