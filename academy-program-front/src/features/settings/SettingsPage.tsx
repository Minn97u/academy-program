"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { PageHead } from "@/shared/ui/PageHead";
import { api, ApiError } from "@/shared/api";
import { useSettings } from "@/shared/lib/settings";
import type { Settings } from "@/shared/types/models";
import { ErrorBox, Loading } from "@/shared/ui/controls";
import { Field, fieldProps, focusFirstInvalid } from "@/shared/ui/Field";
import { useToast } from "@/shared/ui/toast";

export function SettingsPage() {
  const { data, error, reload } = useSettings();
  return (
    <div className="page stack gap20">
      <PageHead title="설정" />
      {error ? <ErrorBox message={error} onRetry={reload} /> : !data ? <Loading shape="form" /> : (
        <SettingsForm key={`${data.teacher.name}|${data.academyName}`} data={data} onSaved={reload} />
      )}
      {process.env.NODE_ENV === "development" && (
        <p className="small">
          <Link href="/settings/design-system" className="link-b">디자인 시스템</Link>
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
    <div className="settings-grid">
      <section className="card card-pad">
        <h2 className="card-t">프로필</h2>
        <div ref={formRef} className="set-row">
          <div className="settings-field">
            <Field id="set-name" label="선생님 이름" error={errors.teacherName}>
              <input {...fieldProps("set-name", { error: errors.teacherName })} className="inp" value={form.teacherName} onChange={(e) => edit("teacherName", e.target.value)} />
            </Field>
          </div>
          <div className="settings-field">
            <Field id="set-ac" label="학원 이름" error={errors.academyName}>
              <input {...fieldProps("set-ac", { error: errors.academyName })} className="inp" value={form.academyName} onChange={(e) => edit("academyName", e.target.value)} />
            </Field>
          </div>
        </div>
        {submitErr && <p className="err-t" role="alert">{submitErr}</p>}
        <div className="row between wrap gap12" style={{ marginTop: 8 }}>
          <span className="xs muted">학원 이름은 학생 리포트 상단에 표시돼요.</span>
          <button type="button" className="btn btn-p" onClick={save} disabled={!dirty || saving}>
            {saving ? "저장 중…" : "저장"}
          </button>
        </div>
      </section>
      <section className="card card-pad">
        <h2 className="card-t">데이터</h2>
        <div className="set-row">
          <div className="stack grow">
            <span className="b small">저장 위치</span>
            <span className="xs muted">정규반, 학생, 시험, 출결 기록은 각 관리 화면에서 수정하거나 삭제할 수 있습니다.</span>
          </div>
        </div>
      </section>
    </div>
  );
}
