"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { PageHead } from "@/shared/ui/page-head";
import { api, ApiError } from "@/shared/api";
import { useSettings } from "@/shared/hooks/use-settings";
import type { Settings } from "@/shared/types/models";
import { Card, CardTitle } from "@/shared/ui/card";
import { ErrorBox, Loading } from "@/shared/ui/controls";
import { errorTextClass, Field, fieldProps, focusFirstInvalid } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Button } from "@/shared/ui/kit/button";
import { brandLinkClass } from "@/shared/ui/text-link";
import { useToast } from "@/shared/ui/toast";

/** 설정 한 줄. 입력이 좁은 폭에서 아래로 내려가며, 마지막 줄만 구분선이 없다. */
const SET_ROW = "flex flex-wrap items-center justify-between gap-4 border-b border-line py-4 last:border-b-0";

export function SettingsPage() {
  const { data, error, reload } = useSettings();
  return (
    <div className="flex flex-col gap-5">
      <PageHead title="설정" />
      {error ? <ErrorBox message={error} onRetry={reload} /> : !data ? <Loading shape="form" /> : (
        <SettingsForm key={`${data.teacher.name}|${data.academyName}`} data={data} onSaved={reload} />
      )}
      {process.env.NODE_ENV === "development" && (
        <p className="text-caption">
          <Link href="/settings/design-system" className={brandLinkClass}>디자인 시스템</Link>
        </p>
      )}
    </div>
  );
}

function SettingsForm({ data, onSaved }: { data: Settings; onSaved: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ teacherName: data.teacher.name, academyName: data.academyName });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ teacherName?: string; academyName?: string }>({});
  const [submitErr, setSubmitErr] = useState("");
  const formRef = useRef<HTMLDivElement>(null);

  const dirty = form.teacherName !== data.teacher.name || form.academyName !== data.academyName;
  const edit = (key: "teacherName" | "academyName", value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setSubmitErr("");
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const save = async () => {
    const errs: typeof errors = {};
    if (!form.teacherName.trim()) errs.teacherName = "선생님 이름을 입력하세요.";
    if (!form.academyName.trim()) errs.academyName = "학원 이름을 입력하세요.";
    setErrors(errs);
    setSubmitErr("");
    if (errs.teacherName || errs.academyName) {
      requestAnimationFrame(() => focusFirstInvalid(formRef.current));
      return;
    }
    setSaving(true);
    try {
      await api.settings.update({ teacherName: form.teacherName.trim(), academyName: form.academyName.trim() });
      toast("설정을 저장했어요");
      onSaved();
    } catch (e) {
      setSubmitErr(e instanceof ApiError ? e.message : "저장하지 못했어요. 잠시 뒤에 다시 시도하세요.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))] items-start gap-5">
      <Card as="section" pad>
        <CardTitle>프로필</CardTitle>
        <div ref={formRef} className={SET_ROW}>
          <div className="min-w-0 flex-[1_1_220px]">
            <Field id="set-name" label="선생님 이름" error={errors.teacherName}>
              <Input {...fieldProps("set-name", { error: errors.teacherName })} value={form.teacherName} onChange={(e) => edit("teacherName", e.target.value)} />
            </Field>
          </div>
          <div className="min-w-0 flex-[1_1_220px]">
            <Field id="set-ac" label="학원 이름" error={errors.academyName}>
              <Input {...fieldProps("set-ac", { error: errors.academyName })} value={form.academyName} onChange={(e) => edit("academyName", e.target.value)} />
            </Field>
          </div>
        </div>
        {submitErr && <p className={errorTextClass} role="alert">{submitErr}</p>}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <span className="text-caption text-fg-2">학원 이름은 학생 리포트 상단에 표시돼요.</span>
          <Button onClick={save} disabled={!dirty || saving}>
            {saving ? "저장 중…" : "저장"}
          </Button>
        </div>
      </Card>
      <Card as="section" pad>
        <CardTitle>데이터</CardTitle>
        <div className={SET_ROW}>
          <div className="flex min-w-0 flex-auto flex-col">
            <span className="text-caption font-semibold">저장 위치</span>
            <span className="text-caption text-fg-2">정규반, 학생, 시험, 출결 기록은 각 관리 화면에서 수정하거나 삭제할 수 있습니다.</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
