"use client";

import { useRef, useState } from "react";
import { api, ApiError } from "@/shared/api";
import { DOW } from "@/shared/lib/date";
import { GRADES } from "@/shared/lib/format";
import { useSettings } from "@/shared/lib/settings";
import { useQuery } from "@/shared/lib/use-query";
import type { ClassInput, ClassRoom } from "@/shared/types/models";
import { Chips } from "@/shared/ui/controls";
import { Field, fieldProps, focusFirstInvalid } from "@/shared/ui/Field";
import { Modal } from "@/shared/ui/Modal";

const EMPTY: ClassInput = { name: "", grade: "중2", teacherId: 0, days: [], startTime: "17:00", endTime: "18:30", description: "" };

type Errors = { name?: string; days?: string; time?: string; key?: string };

/** 정규반 생성·수정 모달. initial이 있으면 수정. */
export function ClassFormModal({ initial, onClose, onSaved }: { initial?: ClassRoom; onClose: () => void; onSaved: (c: ClassRoom) => void }) {
  const teachers = useQuery(() => api.teachers.list(), []);
  const settings = useSettings();
  const [form, setForm] = useState<ClassInput>(
    initial
      ? { name: initial.name, grade: initial.grade, teacherId: initial.teacherId, days: initial.days, startTime: initial.startTime, endTime: initial.endTime, description: initial.description }
      : EMPTY,
  );
  const [adminKey, setAdminKey] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [submitErr, setSubmitErr] = useState("");
  const [saving, setSaving] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const set = <K extends keyof ClassInput>(k: K, v: ClassInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const clear = (...keys: (keyof Errors)[]) => {
    setSubmitErr("");
    setErrors((e) => {
      if (!keys.some((k) => e[k])) return e;
      const next = { ...e };
      for (const k of keys) delete next[k];
      return next;
    });
  };
  const teacherId = form.teacherId || settings.data?.teacher.id || teachers.data?.[0]?.id || 0;

  /** 오류가 생긴 칸 중 화면에서 가장 위에 있는 칸으로 초점을 옮긴다. 요일 칩은 aria-invalid 입력이 아니라 첫 칩으로 보낸다. */
  const focusInvalid = (errs: Errors) => {
    requestAnimationFrame(() => {
      if (errs.days && !errs.name) bodyRef.current?.querySelector<HTMLElement>("#mc-days-group button")?.focus();
      else focusFirstInvalid(bodyRef.current);
    });
  };

  const save = async () => {
    const errs: Errors = {};
    if (!form.name.trim()) errs.name = "반 이름을 입력하세요.";
    if (!form.days.length) errs.days = "수업 요일을 하나 이상 선택하세요.";
    if (form.startTime >= form.endTime) errs.time = "종료 시간은 시작 시간보다 늦어야 해요.";
    if (!initial && !adminKey) errs.key = "관리자 등록 키를 입력하세요.";
    setErrors(errs);
    setSubmitErr("");
    if (Object.keys(errs).length) return focusInvalid(errs);
    setSaving(true);
    try {
      const payload = { ...form, name: form.name.trim(), teacherId };
      onSaved(initial ? await api.classes.update(initial.id, payload) : await api.classes.create(payload, adminKey));
    } catch (e) {
      if (!initial && e instanceof ApiError && e.status === 403) {
        const next = { key: e.message };
        setErrors(next);
        focusInvalid(next);
      } else {
        setSubmitErr(e instanceof ApiError ? e.message : "저장에 실패했어요. 잠시 뒤에 다시 시도하세요.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={initial ? "정규반 수정" : "정규반 등록"}
      desc={initial ? "변경 내용은 바로 반영돼요" : "등록하면 정규반 목록에 바로 반영돼요"}
      onClose={onClose}
      footer={
        <>
          {submitErr && (
            <p className="err-t" role="alert" style={{ margin: 0, flex: "1 1 100%" }}>
              {submitErr}
            </p>
          )}
          <button type="button" className="btn btn-g" onClick={onClose}>
            취소
          </button>
          <button type="button" className="btn btn-p" onClick={save} disabled={saving}>
            {saving ? (initial ? "저장 중…" : "등록 중…") : initial ? "저장" : "정규반 등록"}
          </button>
        </>
      }
    >
      <div ref={bodyRef} className="flex flex-col gap-4">
        <Field id="mc-name" label="반 이름" error={errors.name}>
          <input
            {...fieldProps("mc-name", { error: errors.name })}
            className="inp"
            placeholder="예: 중2 심화 C반"
            value={form.name}
            onChange={(e) => {
              set("name", e.target.value);
              clear("name");
            }}
          />
        </Field>
        <div className="field">
          <span id="mc-grade-l" className="lab">학년</span>
          <Chips value={form.grade} labelledBy="mc-grade-l" options={GRADES.map((g) => ({ value: g, label: g }))} onChange={(g) => set("grade", g)} />
        </div>
        <div className="field">
          <span id="mc-teacher-l" className="lab">담당 선생님</span>
          <Chips value={teacherId} labelledBy="mc-teacher-l" options={(teachers.data ?? []).map((t) => ({ value: t.id, label: t.name }))} onChange={(id) => set("teacherId", id)} />
        </div>
        <div className="field" id="mc-days-group">
          <span id="mc-days-l" className="lab">수업 요일</span>
          <Chips
            value={form.days}
            labelledBy="mc-days-l"
            describedBy={errors.days ? "mc-days-err" : undefined}
            options={DOW.map((d, i) => ({ value: i, label: d }))}
            onChange={(d) => {
              set("days", form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d].sort());
              clear("days");
            }}
          />
          {errors.days && (
            <p id="mc-days-err" className="err-t" role="alert">
              {errors.days}
            </p>
          )}
        </div>
        <div className="row gap12" style={{ alignItems: "flex-start" }}>
          <div className="grow" style={{ minWidth: 0 }}>
            <Field id="mc-s" label="시작 시간">
              <input
                {...fieldProps("mc-s")}
                className="inp"
                type="time"
                value={form.startTime}
                onChange={(e) => {
                  set("startTime", e.target.value);
                  clear("time");
                }}
              />
            </Field>
          </div>
          <div className="grow" style={{ minWidth: 0 }}>
            <Field id="mc-e" label="종료 시간" error={errors.time}>
              <input
                {...fieldProps("mc-e", { error: errors.time })}
                className="inp"
                type="time"
                value={form.endTime}
                onChange={(e) => {
                  set("endTime", e.target.value);
                  clear("time");
                }}
              />
            </Field>
          </div>
        </div>
        <Field id="mc-d" label="설명">
          <textarea id="mc-d" className="inp" style={{ minHeight: 72 }} placeholder="반의 학습 목표나 진도를 적어 주세요" value={form.description} onChange={(e) => set("description", e.target.value)} />
        </Field>
        {!initial && (
          <Field id="mc-admin-key" label="관리자 등록 키" hint="정규반은 등록 키가 있어야 만들 수 있어요. 학원 관리자에게 받은 키를 입력하세요." error={errors.key}>
            <input
              {...fieldProps("mc-admin-key", { error: errors.key, hint: "hint" })}
              className="inp"
              type="password"
              autoComplete="off"
              value={adminKey}
              onChange={(e) => {
                setAdminKey(e.target.value);
                clear("key");
              }}
            />
          </Field>
        )}
      </div>
    </Modal>
  );
}
