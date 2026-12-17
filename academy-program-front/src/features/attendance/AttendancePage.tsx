"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type KeyboardEvent } from "react";
import { PageHead } from "@/shared/ui/PageHead";
import { api, errorMessage } from "@/shared/api";
import { DOW, addDays, addMonths, fullDate, monthCells, monthLabel } from "@/shared/lib/date";
import { ATT_LABEL } from "@/shared/lib/format";
import { useQuery } from "@/shared/lib/use-query";
import { useToday } from "@/shared/lib/use-today";
import type { AttendanceStatus } from "@/shared/types/models";
import { Dropdown, ErrorBox, Loading } from "@/shared/ui/controls";
import { DatePicker } from "@/shared/ui/DatePicker";
import { Modal } from "@/shared/ui/Modal";
import { Icon } from "@/shared/ui/Icon";
import { useToast } from "@/shared/ui/toast";
import styles from "./AttendancePage.module.css";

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
  return today ? <Board key={initialClassId} today={today} initialClassId={initialClassId} /> : <Loading shape="list" />;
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
  const [bulkSaving, setBulkSaving] = useState<number | null>(null);
  const [memoEdit, setMemoEdit] = useState<{ row: (typeof rows)[number]; text: string } | null>(null);
  const [memoSaving, setMemoSaving] = useState(false);
  const [memoError, setMemoError] = useState<string | null>(null);

  const save = async (r: (typeof rows)[number], status: AttendanceStatus) => {
    try {
      await api.attendance.save({ classId: r.classId, studentId: r.id, date: displayed.date, status });
      sheets.reload();
      cal.reload();
    } catch (e) {
      toast(errorMessage(e, `${r.name} 출결을 저장하지 못했어요`), { tone: "error" });
    }
  };
  const onRadioKey = (event: KeyboardEvent<HTMLButtonElement>, r: (typeof rows)[number], index: number) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + STATUSES.length) % STATUSES.length;
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();
    if (r.status !== STATUSES[next].key) void save(r, STATUSES[next].key);
  };
  const saveMemo = async () => {
    if (!memoEdit?.row.status || memoSaving) return;
    setMemoSaving(true);
    setMemoError(null);
    try {
      await api.attendance.updateMemo({
        classId: memoEdit.row.classId, studentId: memoEdit.row.id, date: displayed.date,
        memo: memoEdit.text,
      });
      setMemoEdit(null);
      sheets.reload();
    } catch (error) {
      setMemoError(errorMessage(error, "비고를 저장하지 못했어요. 다시 시도해 주세요."));
    } finally {
      setMemoSaving(false);
    }
  };
  const clear = async (r: (typeof rows)[number]) => {
    const previous = r.status;
    if (!previous) return;
    const { classId: rowClassId, id: studentId, memo, name } = r;
    const recordDate = displayed.date;
    try {
      await api.attendance.remove(studentId, recordDate);
    } catch (e) {
      toast(errorMessage(e, `${name} 출결을 해제하지 못했어요`), { tone: "error" });
      return;
    } finally {
      sheets.reload();
      cal.reload();
    }
    toast(`${name} 출결을 해제했어요`, {
      action: {
        label: "되돌리기",
        onClick: () => {
          api.attendance
            .save({ classId: rowClassId, studentId, date: recordDate, status: previous, memo })
            .catch((e) => toast(errorMessage(e, `${name} 출결을 되돌리지 못했어요`), { tone: "error" }))
            .finally(() => {
              sheets.reload();
              cal.reload();
            });
        },
      },
    });
  };
  const allPresent = async (targetClassId: number) => {
    setBulkSaving(targetClassId);
    const targets = rows.filter((r) => r.classId === targetClassId && !r.status);
    const results = await Promise.allSettled(
      targets.map((r) => api.attendance.save({ classId: r.classId, studentId: r.id, date: displayed.date, status: "PRESENT" })),
    );
    const failed = results.filter((x) => x.status === "rejected").length;
    setBulkSaving(null);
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
            <DatePicker id="attendance-date" value={date} onChange={pickDate} />
            <button type="button" className="btn btn-s btn-icon" onClick={() => pickDate(addDays(date, 1))} aria-label="다음 날">
              <Icon name="chevR" size="s" />
            </button>
            <button type="button" className="btn btn-s" onClick={() => pickDate(today)} disabled={date === today && calMonth === today.slice(0, 7)}>오늘</button>
          </div>
        </div>
        <div className="field attendance-class-filter">
          <label className="lab" htmlFor="attendance-class">정규반</label>
          <Dropdown
            id="attendance-class"
            full
            value={classId}
            onChange={setClassId}
            options={[
              { value: 0, label: "수업 있는 반 전체" },
              ...(classId !== 0 && !classes.data?.some((room) => room.id === classId)
                ? [{ value: classId, label: sheets.stale ? "선택한 반" : sheets.data?.[0]?.className ?? "선택한 반" }]
                : []),
              ...(classes.data ?? []).map((room) => ({ value: room.id, label: room.name })),
            ]}
          />
        </div>
        <a href="#attendance-calendar" className="btn btn-g attendance-calendar-jump">달력 보기</a>
      </section>
      {classes.error && <ErrorBox message={classes.error} onRetry={classes.reload} />}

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
          </div>
          {offSheet && !sheets.error && (
            <div className="notice n-info" inert={pendingSelection}>
              <Icon name="info" />
              <div>이 반은 선택한 날짜에 정규 수업이 없어요. 보충 수업 등 필요하면 그대로 체크할 수 있습니다.</div>
            </div>
          )}
          {sheets.error && <ErrorBox message={sheets.error} onRetry={sheets.reload} />}
          {sheets.loading && !sheets.data && <Loading shape="list" />}
          {sheets.data && !sheets.error && (
            <div className={styles.list} inert={pendingSelection} aria-busy={pendingSelection}>
              {sheets.data.filter((sheet) => sheet.students.length > 0).map((sheet) => {
                const sheetUnchecked = sheet.students.filter((student) => !student.status).length;
                return (
                  <section key={sheet.classId} className={styles.group} aria-labelledby={`att-class-${sheet.classId}`}>
                    <div className={styles.groupHead}>
                      <h3 id={`att-class-${sheet.classId}`} className={styles.groupName}>{sheet.className}</h3>
                      <span className={`${styles.groupMeta} num`}>{sheet.startTime}–{sheet.endTime}</span>
                      <span className={styles.groupMeta}>{sheetUnchecked === 0 ? "출결 완료" : `미체크 ${sheetUnchecked}명`}</span>
                      <button
                        type="button"
                        className="btn btn-s btn-sm"
                        onClick={() => allPresent(sheet.classId)}
                        disabled={sheets.stale || sheetUnchecked === 0 || bulkSaving !== null}
                      >
                        {bulkSaving === sheet.classId ? "저장 중…" : `미체크 ${sheetUnchecked}명 출석 처리`}
                      </button>
                    </div>
                    <ul className={styles.rows} aria-label={`${sheet.className} 출석부`}>
                      {sheet.students.map((student) => {
                        const r = { ...student, classId: sheet.classId, className: sheet.className };
                        const nameId = `att-name-${r.classId}-${r.id}`;
                        const tabbable = STATUSES.findIndex((s) => s.key === r.status);
                        return (
                          <li key={r.id} className={styles.row}>
                            <Link id={nameId} href={`/students/${r.id}`} className={`link ${styles.name}`}>
                              {r.name}
                            </Link>
                            <div className={`att-seg ${styles.seg}`} role="radiogroup" aria-labelledby={nameId}>
                              {STATUSES.map((s, index) => (
                                <button
                                  key={s.key}
                                  type="button"
                                  role="radio"
                                  className={`att-b${r.status === s.key ? ` ${s.cls}` : ""}`}
                                  aria-checked={r.status === s.key}
                                  tabIndex={index === (tabbable < 0 ? 0 : tabbable) ? 0 : -1}
                                  onClick={() => { if (r.status !== s.key) void save(r, s.key); }}
                                  onKeyDown={(event) => onRadioKey(event, r, index)}
                                >
                                  {ATT_LABEL[s.key]}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              className={`btn btn-g btn-sm btn-icon attendance-memo ${styles.memo}${r.memo ? " has-memo" : ""}`}
                              disabled={!r.status}
                              onClick={() => { setMemoError(null); setMemoEdit({ row: r, text: r.memo }); }}
                              aria-label={`${r.name} 비고 ${r.memo ? "보기 또는 수정" : "추가"}`}
                            >
                              <Icon name="note" size="s" />
                              {r.memo && <span className="memo-dot" />}
                            </button>
                            {r.status && (
                              <button
                                type="button"
                                className={`btn btn-g btn-sm btn-icon ${styles.clear}`}
                                onClick={() => void clear(r)}
                                aria-label={`${r.name} 출결 해제`}
                                title="출결 해제"
                              >
                                <Icon name="x" size="s" />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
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
          footer={(
            <div className={styles.memoFoot}>
              {memoError && <p className={`err-t ${styles.memoErr}`} role="alert">{memoError}</p>}
              <button type="button" className="btn btn-s" onClick={() => setMemoEdit(null)} disabled={memoSaving}>취소</button>
              <button type="button" className="btn btn-p" onClick={saveMemo} disabled={memoSaving}>{memoSaving ? "저장 중…" : "저장"}</button>
            </div>
          )}
        >
          <label className="field">
            <span className="lab">비고 내용</span>
            <textarea className="inp" maxLength={200} value={memoEdit.text} onChange={(event) => { setMemoError(null); setMemoEdit({ ...memoEdit, text: event.target.value }); }} />
          </label>
        </Modal>
      )}
    </div>
  );
}
