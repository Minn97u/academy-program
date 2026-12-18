"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type KeyboardEvent } from "react";
import { PageHead } from "@/shared/ui/page-head";
import { api, errorMessage } from "@/shared/api";
import { DOW, addDays, addMonths, fullDate, monthCells, monthLabel } from "@/shared/lib/date";
import { ATT_LABEL } from "@/shared/lib/format";
import { useQuery } from "@/shared/hooks/use-query";
import { useToday } from "@/shared/hooks/use-today";
import type { AttendanceStatus } from "@/shared/types/models";
import { Dropdown, Empty, ErrorBox, Loading } from "@/shared/ui/controls";
import { DatePicker } from "@/shared/ui/date-picker";
import { Modal } from "@/shared/ui/modal";
import { Icon } from "@/shared/ui/icon";
import { Button, buttonVariants } from "@/shared/ui/kit/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { Textarea } from "@/shared/ui/input";
import { Notice } from "@/shared/ui/notice";
import { labelClass } from "@/shared/ui/field";
import { linkClass } from "@/shared/ui/text-link";
import { cn } from "@/shared/lib/utils";
import { useToast } from "@/shared/ui/toast";

const STATUSES: { key: AttendanceStatus; total: string; selected: string }[] = [
  { key: "PRESENT", total: "text-success", selected: "border-green bg-green text-ink" },
  { key: "LATE", total: "text-warning", selected: "border-yellow bg-yellow text-ink" },
  { key: "ABSENT", total: "text-error", selected: "border-red bg-red text-on-ink" },
];

// 출결 달력 칸: 칸 사이를 1px 선으로 나누려고 바깥 격자 배경(bg-line)을 비치게 하고 테두리·모서리를 없앤다.
const CAL_CELL = "flex min-h-[38px] w-full flex-col gap-0.5 rounded-none border-0 bg-surface px-1 py-[3px] text-xs";
// 행 안의 버튼(비고·해제)은 좁은 목록(≤490px)에서 두 번째 줄로 내려가며 44px 터치 영역을 갖는다.
const ROW_ICON_BTN = "@max-[490px]:row-start-2 @max-[490px]:size-11";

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
    <div className="flex flex-col gap-5">
      <PageHead title="출결 관리" />
      <section className="flex flex-wrap items-end gap-x-5 gap-y-3" aria-label="출결 조회 조건">
        <div className="flex min-w-0 flex-col">
          <label className={labelClass} htmlFor="attendance-date">날짜</label>
          <div className="flex items-center gap-1.5">
            <Button type="button" variant="outline" size="icon" onClick={() => pickDate(addDays(date, -1))} aria-label="전날">
              <Icon name="chevL" size="s" />
            </Button>
            <DatePicker id="attendance-date" value={date} onChange={pickDate} />
            <Button type="button" variant="outline" size="icon" onClick={() => pickDate(addDays(date, 1))} aria-label="다음 날">
              <Icon name="chevR" size="s" />
            </Button>
            <Button type="button" variant="outline" onClick={() => pickDate(today)} disabled={date === today && calMonth === today.slice(0, 7)}>오늘</Button>
          </div>
        </div>
        <div className="flex w-[min(280px,100%)] min-w-0 flex-col">
          <label className={labelClass} htmlFor="attendance-class">정규반</label>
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
        {/* 달력이 목록 아래로 내려가는 폭에서만 보이는 바로가기 */}
        <a href="#attendance-calendar" className={cn(buttonVariants({ variant: "ghost" }), "hidden tablet:max-laptop:inline-flex max-mobile:inline-flex")}>달력 보기</a>
      </section>
      {classes.error && <ErrorBox message={classes.error} onRetry={classes.reload} />}

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(260px,300px)] items-start gap-5 tablet:max-laptop:grid-cols-[minmax(0,1fr)] max-mobile:grid-cols-[minmax(0,1fr)]">
        <Card as="section">
          <CardHeader inset className="min-h-[74px] flex-wrap">
            <div>
              <CardTitle>출석부</CardTitle>
              <CardDescription role="status">
                {pendingSelection ? "출석부를 불러오는 중…" : !sheets.stale && rows.length > 0
                  ? unchecked === 0 ? `${rows.length}명 출결 완료` : `전체 ${rows.length}명 중 ${unchecked}명 미체크`
                  : "상태를 선택하면 바로 저장됩니다."}
              </CardDescription>
              {!sheets.error && rows.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1.5 text-caption data-[pending=true]:invisible" data-pending={pendingSelection} aria-label="상태별 인원">
                  {STATUSES.map(({ key, total }) => (
                    <li key={key} className={total}>
                      {ATT_LABEL[key]} <strong className="tabular-nums">{rows.filter((row) => row.status === key).length}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardHeader>
          {offSheet && !sheets.error && (
            <Notice inert={pendingSelection}>
              <Icon name="info" />
              <div>이 반은 선택한 날짜에 정규 수업이 없어요. 보충 수업 등 필요하면 그대로 체크할 수 있습니다.</div>
            </Notice>
          )}
          {sheets.error && <ErrorBox message={sheets.error} onRetry={sheets.reload} />}
          {sheets.loading && !sheets.data && <Loading shape="list" />}
          {sheets.data && !sheets.error && (
            <div className="@container border-t border-line aria-busy:text-fg-2" inert={pendingSelection} aria-busy={pendingSelection}>
              {sheets.data.filter((sheet) => sheet.students.length > 0).map((sheet, groupIndex) => {
                const sheetUnchecked = sheet.students.filter((student) => !student.status).length;
                return (
                  <section key={sheet.classId} aria-labelledby={`att-class-${sheet.classId}`}>
                    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-hover px-5 py-2.5 @max-[490px]:px-3.5", groupIndex > 0 && "border-t border-t-line")}>
                      <h3 id={`att-class-${sheet.classId}`} className="text-body font-extrabold tracking-[-0.01em] wrap-anywhere">{sheet.className}</h3>
                      <span className="text-caption tabular-nums text-fg-2">{sheet.startTime}–{sheet.endTime}</span>
                      <span className="text-caption text-fg-2">{sheetUnchecked === 0 ? "출결 완료" : `미체크 ${sheetUnchecked}명`}</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="ms-auto"
                        onClick={() => allPresent(sheet.classId)}
                        disabled={sheets.stale || sheetUnchecked === 0 || bulkSaving !== null}
                      >
                        {bulkSaving === sheet.classId ? "저장 중…" : `미체크 ${sheetUnchecked}명 출석 처리`}
                      </Button>
                    </div>
                    <ul aria-label={`${sheet.className} 출석부`}>
                      {sheet.students.map((student) => {
                        const r = { ...student, classId: sheet.classId, className: sheet.className };
                        const nameId = `att-name-${r.classId}-${r.id}`;
                        const tabbable = STATUSES.findIndex((s) => s.key === r.status);
                        return (
                          <li key={r.id} className="grid min-h-[60px] grid-cols-[minmax(0,1fr)_auto_40px_40px] items-center gap-2 border-b border-line px-5 py-2 text-body last:border-b-0 @max-[490px]:grid-cols-[minmax(0,1fr)_44px_44px] @max-[490px]:px-3.5 @max-[490px]:py-3">
                            <Link id={nameId} href={`/students/${r.id}`} className={cn(linkClass, "col-start-1 min-w-0 wrap-anywhere @max-[490px]:col-[1/-1]")}>
                              {r.name}
                            </Link>
                            <div className="col-start-2 inline-flex gap-2 @max-[490px]:col-start-1 @max-[490px]:row-start-2 @max-[490px]:justify-self-start" role="radiogroup" aria-labelledby={nameId}>
                              {STATUSES.map((s, index) => {
                                const selected = r.status === s.key;
                                return (
                                <button
                                  key={s.key}
                                  type="button"
                                  role="radio"
                                  className={cn(
                                    "h-11 rounded-pill border border-edge bg-surface px-2.5 text-[13px] font-semibold text-fg-2 max-phone:px-2",
                                    "enabled:active:scale-[.94] motion-reduce:enabled:active:scale-100",
                                    !selected && "hover:border-edge-hover",
                                    // 선택되면 통통 튀며 커지는 효과(scale .82 → 1). 움직임 줄이기 설정에서는 끈다.
                                    selected && cn(s.selected, "animate-in zoom-in-[0.82] font-extrabold duration-(--motion-dialog) [animation-timing-function:var(--ease-spring)] motion-reduce:animate-none"),
                                  )}
                                  aria-checked={selected}
                                  tabIndex={index === (tabbable < 0 ? 0 : tabbable) ? 0 : -1}
                                  onClick={() => { if (r.status !== s.key) void save(r, s.key); }}
                                  onKeyDown={(event) => onRadioKey(event, r, index)}
                                >
                                  {ATT_LABEL[s.key]}
                                </button>
                                );
                              })}
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className={cn("relative col-start-3 justify-self-center @max-[490px]:col-start-2", ROW_ICON_BTN, r.memo && "text-brand-ink hover:text-brand-ink")}
                              disabled={!r.status}
                              onClick={() => { setMemoError(null); setMemoEdit({ row: r, text: r.memo }); }}
                              aria-label={`${r.name} 비고 ${r.memo ? "보기 또는 수정" : "추가"}`}
                            >
                              <Icon name="note" size="s" />
                              {r.memo && <span className="absolute top-[5px] right-[5px] size-[5px] rounded-full bg-current" />}
                            </Button>
                            {r.status && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className={cn("col-start-4 justify-self-center text-fg-2 hover:text-fg @max-[490px]:col-start-3", ROW_ICON_BTN)}
                                onClick={() => void clear(r)}
                                aria-label={`${r.name} 출결 해제`}
                                title="출결 해제"
                              >
                                <Icon name="x" size="s" />
                              </Button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
              {rows.length === 0 && (
                <Empty title={offSheet ? "이 반에 등록된 학생이 없어요" : "이 날짜에 조회할 출결 대상이 없어요"} desc="다른 날짜나 정규반을 선택해 보세요." />
              )}
            </div>
          )}
        </Card>

        <Card as="section" tabIndex={-1} id="attendance-calendar" className="w-full max-w-[360px] scroll-mt-[72px] p-3.5" aria-label="출결 달력">
          <CardHeader>
            <CardTitle>{monthLabel(calMonth)}</CardTitle>
            <div className="flex items-center gap-1.5">
              <Button type="button" variant="outline" size="icon-sm" onClick={() => setCalMonth(addMonths(calMonth, -1))} aria-label="이전 달">
                <Icon name="chevL" size="s" />
              </Button>
              <Button type="button" variant="outline" size="icon-sm" onClick={() => setCalMonth(addMonths(calMonth, 1))} aria-label="다음 달">
                <Icon name="chevR" size="s" />
              </Button>
            </div>
          </CardHeader>
          <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-px border border-line bg-line">
            {DOW.map((w) => (
              <span key={w} className="bg-surface py-1 text-center text-xs font-semibold text-fg-2">
                {w}
              </span>
            ))}
            {monthCells(calMonth).map((d, i) => {
              if (!d) return <div key={`b${i}`} className={cn(CAL_CELL, "bg-transparent")} />;
              const n = calCount.get(d);
              return (
                <button key={d} type="button" className={cn(CAL_CELL, "hover:bg-hover aria-pressed:bg-brand-subtle aria-pressed:shadow-[inset_0_0_0_1px_var(--color-brand-outline)]", !n && "bg-canvas text-fg-2")} onClick={() => pickDate(d)} aria-pressed={d === date} aria-current={d === today ? "date" : undefined} aria-label={n ? `${fullDate(d)}, ${n}명 체크` : fullDate(d)}>
                  <span className={cn("font-semibold", d === today && "text-brand-ink underline underline-offset-3")}>{Number(d.slice(8))}</span>
                  {n ? <span className="self-start text-xs leading-[1.2] font-semibold whitespace-nowrap text-fg-2">{n}명</span> : null}
                </button>
              );
            })}
          </div>
        </Card>
      </div>
      {memoEdit && (
        <Modal
          title={`${memoEdit.row.name} 비고`}
          onClose={() => { if (!memoSaving) setMemoEdit(null); }}
          footer={(
            <div className="flex w-full flex-wrap justify-end gap-2">
              {memoError && <p className="mb-1 basis-full text-caption text-error" role="alert">{memoError}</p>}
              <Button type="button" variant="outline" onClick={() => setMemoEdit(null)} disabled={memoSaving}>취소</Button>
              <Button type="button" onClick={saveMemo} disabled={memoSaving}>{memoSaving ? "저장 중…" : "저장"}</Button>
            </div>
          )}
        >
          <label className="flex min-w-0 flex-col">
            <span className={labelClass}>비고 내용</span>
            <Textarea maxLength={200} value={memoEdit.text} onChange={(event) => { setMemoError(null); setMemoEdit({ ...memoEdit, text: event.target.value }); }} />
          </label>
        </Modal>
      )}
    </div>
  );
}
