"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { PageHead } from "@/shared/ui/PageHead";
import { api, errorMessage } from "@/shared/api";
import { DOW, addDays, addMonths, fullDate, monthCells, monthLabel } from "@/shared/lib/date";
import { ATT_LABEL } from "@/shared/lib/format";
import { useQuery } from "@/shared/lib/use-query";
import { useToday } from "@/shared/lib/use-today";
import type { AttendanceStatus } from "@/shared/types/models";
import { ErrorBox, Loading } from "@/shared/ui/controls";
import { Modal } from "@/shared/ui/Modal";
import { Icon } from "@/shared/ui/Icon";
import { useToast } from "@/shared/ui/toast";

const STATUSES: { key: AttendanceStatus; cls: string }[] = [
  { key: "PRESENT", cls: "present" },
  { key: "LATE", cls: "late" },
  { key: "ABSENT", cls: "absent" },
];

export function AttendancePage() {
  const today = useToday();
  const searchParams = useSearchParams();
  const requestedClass = Number(searchParams.get("classId"));
  const initialClassId = Number.isSafeInteger(requestedClass) && requestedClass > 0 ? requestedClass : 0;
  return today ? <Board key={initialClassId} today={today} initialClassId={initialClassId} /> : <Loading />;
}

function Board({ today, initialClassId }: { today: string; initialClassId: number }) {
  const toast = useToast();
  const [date, setDate] = useState(today);
  const [classId, setClassId] = useState(initialClassId);
  const [calMonth, setCalMonth] = useState(today.slice(0, 7));
  const classes = useQuery(() => api.classes.list(), []);
  const sheets = useQuery(() => api.attendance.byDate(date, classId || undefined), [date, classId]);
  const cal = useQuery(() => api.attendance.calendar(calMonth, classId || undefined), [calMonth, classId]);

  const rows = (sheets.data ?? []).flatMap((sheet) =>
    sheet.students.map((student) => ({ ...student, classId: sheet.classId, className: sheet.className })),
  );
  const [displayed, setDisplayed] = useState({ date, classId });
  if (!sheets.stale && sheets.data && (displayed.date !== date || displayed.classId !== classId)) {
    setDisplayed({ date, classId });
  }
  const pendingSelection = sheets.loading && sheets.stale;
  const unchecked = rows.filter((row) => !row.status).length;
  const calCount = new Map((cal.stale ? [] : cal.data ?? []).map((cell) => [cell.date, cell.count]));
  const offSheet = displayed.classId !== 0 && sheets.data?.[0]?.meetsToday === false;
  const [bulkSaving, setBulkSaving] = useState(false);
  const [memoEdit, setMemoEdit] = useState<{ row: (typeof rows)[number]; text: string } | null>(null);
  const [memoSaving, setMemoSaving] = useState(false);

  const save = async (r: (typeof rows)[number], status: AttendanceStatus) => {
    try {
      await api.attendance.save({ classId: r.classId, studentId: r.id, date: displayed.date, status });
      sheets.reload();
      cal.reload();
    } catch (e) {
      toast(errorMessage(e, "저장에 실패했어요"));
    }
  };
  const saveMemo = async () => {
    if (!memoEdit?.row.status || memoSaving) return;
    setMemoSaving(true);
    try {
      await api.attendance.updateMemo({
        classId: memoEdit.row.classId, studentId: memoEdit.row.id, date: displayed.date,
        memo: memoEdit.text,
      });
      setMemoEdit(null);
      sheets.reload();
    } catch (error) {
      toast(errorMessage(error, "비고를 저장하지 못했어요"));
    } finally {
      setMemoSaving(false);
    }
  };
  const clear = async (r: (typeof rows)[number]) => {
    try {
      await api.attendance.remove(r.id, displayed.date);
    } catch (e) {
      toast(errorMessage(e, "체크를 해제하지 못했어요"));
    }
    sheets.reload();
    cal.reload();
  };
  const allPresent = async () => {
    setBulkSaving(true);
    const targets = rows.filter((r) => !r.status);
    const results = await Promise.allSettled(
      targets.map((r) => api.attendance.save({ classId: r.classId, studentId: r.id, date: displayed.date, status: "PRESENT" })),
    );
    const failed = results.filter((x) => x.status === "rejected").length;
    setBulkSaving(false);
    toast(failed ? `${targets.length - failed}명 체크, ${failed}명은 저장하지 못했어요` : `${targets.length}명을 출석으로 체크했어요`);
    sheets.reload();
    cal.reload();
  };
  const pickDate = (d: string) => {
    setDate(d);
    setCalMonth(d.slice(0, 7));
  };

  return (
    <div className="page stack gap20">
      <PageHead title="출결 관리" />
      <section className="attendance-toolbar" aria-label="출결 조회 조건">
        <div className="field">
          <label className="lab" htmlFor="attendance-date">날짜</label>
          <div className="attendance-date-controls">
            <button type="button" className="btn btn-s btn-icon" onClick={() => pickDate(addDays(date, -1))} aria-label="전날">
              <Icon name="chevL" size="s" />
            </button>
            <input id="attendance-date" className="inp attendance-date" type="date" value={date} onChange={(event) => {
              if (event.target.value && event.target.validity.valid) pickDate(event.target.value);
            }} min="1900-01-01" max="9999-12-31" />
            <button type="button" className="btn btn-s btn-icon" onClick={() => pickDate(addDays(date, 1))} aria-label="다음 날">
              <Icon name="chevR" size="s" />
            </button>
            <button type="button" className="btn btn-s" onClick={() => pickDate(today)} disabled={date === today && calMonth === today.slice(0, 7)}>오늘</button>
          </div>
        </div>
        <div className="field attendance-class-filter">
          <label className="lab" htmlFor="attendance-class">정규반</label>
          <select id="attendance-class" className="inp" value={classId} onChange={(event) => setClassId(Number(event.target.value))}>
            <option value={0}>수업 있는 반 전체</option>
            {classId !== 0 && !classes.data?.some((room) => room.id === classId) && (
              <option value={classId}>{sheets.stale ? "선택한 반" : sheets.data?.[0]?.className ?? "선택한 반"}</option>
            )}
            {classes.data?.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
          </select>
        </div>
        <a href="#attendance-calendar" className="btn btn-g attendance-calendar-jump">달력 보기</a>
      </section>
      {classes.error && <ErrorBox message={classes.error} />}

      <div className="g attendance-layout">
        <section className="card">
          <div className="card-h card-hp attendance-roster-head">
            <div>
              <h2 className="card-t">출석부</h2>
              <p className="card-s" role="status">
                {pendingSelection ? "출석부를 불러오는 중…" : !sheets.stale && rows.length > 0
                  ? unchecked === 0 ? `${rows.length}명 출결 완료` : `전체 ${rows.length}명 중 ${unchecked}명 미체크`
                  : "상태를 선택하면 바로 저장됩니다."}
              </p>
              {!sheets.error && rows.length > 0 && (
                <ul className="attendance-counts" data-pending={pendingSelection} aria-label="상태별 인원">
                  {STATUSES.map(({ key, cls }) => (
                    <li key={key} className={`attendance-total ${cls}`}>
                      {ATT_LABEL[key]} <strong className="num">{rows.filter((row) => row.status === key).length}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <button type="button" className="btn btn-s btn-sm" onClick={allPresent} disabled={sheets.stale || Boolean(sheets.error) || unchecked === 0 || bulkSaving}>
              {bulkSaving ? "저장 중…" : "미체크 학생 출석 처리"}
            </button>
          </div>
          {offSheet && !sheets.error && (
            <div className="notice n-info" inert={pendingSelection}>
              <Icon name="info" />
              <div>이 반은 선택한 날짜에 정규 수업이 없어요. 보충 수업 등 필요하면 그대로 체크할 수 있습니다.</div>
            </div>
          )}
          {sheets.error && <ErrorBox message={sheets.error} />}
          {sheets.loading && !sheets.data && <Loading />}
          {sheets.data && !sheets.error && (
            <div className={`tbl-wrap attendance-list${displayed.classId ? " single-class" : ""}`} inert={pendingSelection} aria-busy={pendingSelection}>
              <div className="th c-att">
                <span>학생 이름</span>
                <span className="attendance-class">정규반</span>
                <span>출석 상태</span>
                <span className="attendance-memo-heading">메모</span>
              </div>
              {rows.map((r) => (
                <div key={`${r.classId}-${r.id}`} className="tr c-att">
                  <Link href={`/students/${r.id}`} className="b attendance-student">
                    {r.name}
                  </Link>
                  <span className="small muted ell attendance-class">{r.className}</span>
                  <div className="att-seg">
                    {STATUSES.map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        className={`att-b${r.status === s.key ? ` ${s.cls}` : ""}`}
                        onClick={() => (r.status === s.key ? clear(r) : save(r, s.key))}
                        aria-pressed={r.status === s.key}
                        aria-label={`${r.name} ${ATT_LABEL[s.key]}`}
                      >
                        {ATT_LABEL[s.key]}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className={`btn btn-g btn-sm btn-icon attendance-memo${r.memo ? " has-memo" : ""}`}
                    disabled={!r.status}
                    onClick={() => setMemoEdit({ row: r, text: r.memo })}
                    aria-label={`${r.name} 비고 ${r.memo ? "보기 또는 수정" : "추가"}`}
                  >
                    <Icon name="note" size="s" />
                    {r.memo && <span className="memo-dot" />}
                  </button>
                </div>
              ))}
              {rows.length === 0 && (
                <div className="empty">
                  <p className="empty-t">{offSheet ? "이 반에 등록된 학생이 없어요" : "이 날짜에 조회할 출결 대상이 없어요"}</p>
                  <p className="small muted">다른 날짜나 정규반을 선택해 보세요.</p>
                </div>
              )}
            </div>
          )}
        </section>

        <section tabIndex={-1} id="attendance-calendar" className="card card-pad attendance-calendar" aria-label="출결 달력">
          <div className="card-h">
            <h2 className="card-t">{monthLabel(calMonth)}</h2>
            <div className="row gap6">
              <button type="button" className="btn btn-s btn-sm btn-icon" onClick={() => setCalMonth(addMonths(calMonth, -1))} aria-label="이전 달">
                <Icon name="chevL" size="s" />
              </button>
              <button type="button" className="btn btn-s btn-sm btn-icon" onClick={() => setCalMonth(addMonths(calMonth, 1))} aria-label="다음 달">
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
            {monthCells(calMonth).map((d, i) => {
              if (!d) return <div key={`b${i}`} className="cal-c blank" />;
              const n = calCount.get(d);
              return (
                <button key={d} type="button" className={`cal-c${d === date ? " sel" : ""}${d === today ? " today" : ""}${n ? "" : " off"}`} onClick={() => pickDate(d)} aria-pressed={d === date} aria-current={d === today ? "date" : undefined} aria-label={n ? `${fullDate(d)}, ${n}명 체크` : fullDate(d)}>
                  <span className="cal-d">{Number(d.slice(8))}</span>
                  {n ? <span className="cal-s">{n}명</span> : null}
                </button>
              );
            })}
          </div>
        </section>
      </div>
      {memoEdit && (
        <Modal
          title={`${memoEdit.row.name} 비고`}
          onClose={() => { if (!memoSaving) setMemoEdit(null); }}
          footer={<button type="button" className="btn btn-p" onClick={saveMemo} disabled={memoSaving}>{memoSaving ? "저장 중…" : "저장"}</button>}
        >
          <label className="field">
            <span className="lab">비고 내용</span>
            <textarea className="inp" maxLength={200} value={memoEdit.text} onChange={(event) => setMemoEdit({ ...memoEdit, text: event.target.value })} />
          </label>
        </Modal>
      )}
    </div>
  );
}
