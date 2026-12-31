"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/shared/lib/utils";
import { Button, buttonVariants } from "@/shared/ui/kit/button";
import { Badge } from "@/shared/ui/badge";
import { Notice } from "@/shared/ui/notice";
import { Textarea } from "@/shared/ui/input";
import { brandLinkClass } from "@/shared/ui/text-link";
import { PageHead } from "@/shared/ui/page-head";
import { api, errorMessage } from "@/shared/api";
import { dot } from "@/shared/lib/date";
import { DIFFICULTY_LABEL, EXAM_TYPES, dirTextClass, score, signed } from "@/shared/lib/format";
import { useSettings } from "@/shared/hooks/use-settings";
import { useQuery } from "@/shared/hooks/use-query";
import { Empty, ErrorBox, Loading } from "@/shared/ui/controls";
import { Icon } from "@/shared/ui/icon";
import { useToast } from "@/shared/ui/toast";
import type { ExamDetail, ExamReport } from "@/shared/types/models";

// 인쇄에서도 배경색이 빠지지 않게 한다.
const exact = "[-webkit-print-color-adjust:exact] [print-color-adjust:exact]";
const KPI = cn(
  "flex min-w-0 flex-col gap-0.5 rounded-card bg-subtle px-4 py-3.5",
  "print:break-inside-avoid print:rounded-none print:border print:border-edge print:bg-white print:p-3 print:shadow-none",
  exact,
);
const kpiL = "text-caption text-fg-2";
const kpiV = "text-display font-bold tracking-[-0.03em] wrap-anywhere";
const kpiS = "text-caption text-fg-3";
const sectionT = "text-title font-bold tracking-[-0.02em] break-after-avoid";
const caption = "text-caption text-fg-3";
const confirmBox = "flex flex-wrap items-center gap-2 rounded-card bg-warning-bg px-3.5 py-2.5 text-caption text-warning";
const navBtn = "min-w-0 justify-start";
const navName = "min-w-0 truncate";
const cell = "border-b border-line px-2.5 py-2 text-left align-top max-[600px]:px-1.5";
const th = cn(cell, "text-caption font-medium whitespace-nowrap text-fg-2");
const numCell = "text-right whitespace-nowrap";
const typeCol = "max-[600px]:hidden print:table-cell";
const hideSm = "max-[600px]:hidden print:table-cell";

export function ExamReportPage({ examId, studentId }: { examId: number; studentId: number }) {
  const report = useQuery(() => api.exams.report(examId, studentId), [examId, studentId]);
  const exam = useQuery(() => api.exams.get(examId), [examId]);
  const error = report.error ?? exam.error;
  if (error) {
    return (
      <ErrorBox
        message={error}
        onRetry={() => {
          report.reload();
          exam.reload();
        }}
      />
    );
  }
  // 다른 학생으로 넘어가는 동안 이전 학생의 리포트가 남아 보이지 않게 한다.
  if (!report.data || !exam.data || report.stale) return <Loading shape="detail" />;
  return <ReportView key={report.data.student.id} report={report.data} exam={exam.data} />;
}

const pctText = (n: number | null) => (n == null ? "—" : `${n}%`);

function ReportView({ report: r, exam }: { report: ExamReport; exam: ExamDetail }) {
  const toast = useToast();
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const { data: settings } = useSettings();
  const [comment, setComment] = useState(r.comment);
  const [saved, setSaved] = useState(r.comment);
  const [saving, setSaving] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [confirmDraft, setConfirmDraft] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [serverComment, setServerComment] = useState(r.comment);

  // 숨겨진 Activity에서 다시 보일 때 서버 값이 바뀌었으면, 편집 중이 아닐 때만 새 값을 받아들인다.
  if (r.comment !== serverComment) {
    setServerComment(r.comment);
    if (comment === saved) {
      setComment(r.comment);
      setSaved(r.comment);
    }
  }

  const examHref = `/exams/${r.exam.id}`;
  const hasScore = r.status === "DONE" && r.score != null;
  const absent = r.status === "ABSENT";
  const entered = r.status !== null;
  const diff = r.score != null && r.classAvg != null ? Math.round((r.score - r.classAvg) * 10) / 10 : null;
  const wrongCount = r.wrongNumbers.length;
  const correctRate = r.exam.questionCount > 0 ? Math.round(((r.exam.questionCount - wrongCount) / r.exam.questionCount) * 100) : null;
  const difficulties = r.difficulties.filter((d) => d.total > 0);
  // 단원·유형별 분석과 AI 초안은 문항 분석과 오답 문항이 모두 있어야 의미가 있다.
  const hasBreakdown = hasScore && r.analyzed && r.wrongEntered;
  const classShown = r.classEntered >= 2;
  const busy = drafting || saving;
  const dirty = comment !== saved;
  // 응시 대상 중 미응시를 뺀 인원보다 성적이 들어온 인원이 적으면 석차와 반 평균은 일부 학생 기준이다.
  const missing = Math.max(0, exam.participantCount - exam.absentCount - r.takers);
  const partial = missing > 0;
  const order = exam.students;
  const pos = order.findIndex((st) => st.id === r.student.id);
  const prev = pos > 0 ? order[pos - 1] : null;
  const next = pos >= 0 && pos < order.length - 1 ? order[pos + 1] : null;
  const reportHref = (id: number) => `/exams/${r.exam.id}/report/${id}`;
  // 저장하지 않은 코멘트가 있으면 이동 전에 물어본다.
  const goTo = (e: React.MouseEvent, href: string) => {
    if (busy) {
      e.preventDefault();
      return;
    }
    if (dirty) {
      e.preventDefault();
      setPendingHref(href);
    }
  };
  const saveAndGo = async () => {
    if (pendingHref && (await save())) router.push(pendingHref);
  };

  const runDraft = async () => {
    setConfirmDraft(false);
    setDraftError(null);
    setDrafting(true);
    try {
      const res = await api.exams.draftComment(r.exam.id, r.student.id);
      setComment(res.comment);
      toast("AI 초안을 작성했어요. 다듬은 뒤 저장해 주세요");
    } catch (e) {
      setDraftError(errorMessage(e, "AI 초안을 작성하지 못했어요"));
    } finally {
      setDrafting(false);
    }
  };
  const draft = () => {
    if (comment.trim()) setConfirmDraft(true);
    else void runDraft();
  };
  const save = async (): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await api.exams.saveComment(r.exam.id, r.student.id, comment);
      setSaved(res.comment);
      setComment(res.comment);
      toast("코멘트를 저장했어요");
      return true;
    } catch (e) {
      toast(errorMessage(e, "코멘트를 저장하지 못했어요"), { tone: "error" });
      return false;
    } finally {
      setSaving(false);
    }
  };
  // 인쇄물에는 저장된 코멘트만 실리도록 저장이 끝난 뒤에 인쇄하고, PDF 파일명이 되는 문서 제목을 인쇄하는 동안만 바꾼다.
  const print = async () => {
    if (comment !== saved && !(await save())) return;
    const prevTitle = document.title;
    document.title = `${r.student.name} - ${r.exam.name} 리포트`;
    window.addEventListener(
      "afterprint",
      () => {
        document.title = prevTitle;
      },
      { once: true },
    );
    window.print();
  };

  return (
    // 화면에서는 대시보드 카드, 인쇄에서는 A4 한 장짜리 리포트
    <div className="flex flex-col gap-5 print:gap-0">
      {/* 인쇄 버튼은 DOM 마지막(폰에서 하단 고정)에 두고, 넓은 화면에서는 제목 바로 아래로 올린다. */}
      <div className="order-[-2] print:hidden">
        <PageHead title={`${r.student.name} 학생 리포트`} back={{ href: examHref, label: r.exam.name }} />
      </div>

      {partial && (
        <Notice className="print:hidden">
          <span>
            아직 {missing}명의 성적이 입력되지 않았어요. 석차와 반 평균은 입력된 {r.takers}명 기준이에요.{" "}
            <Link href={examHref} className={brandLinkClass}>
              성적 입력으로 이동
            </Link>
          </span>
        </Notice>
      )}

      {pos >= 0 && order.length > 1 && (
        <nav className="flex flex-col gap-2 print:hidden" aria-label="학생 이동">
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
            {prev ? (
              <Link href={reportHref(prev.id)} className={cn(buttonVariants({ variant: "outline" }), navBtn)} onClick={(e) => goTo(e, reportHref(prev.id))}>
                <Icon name="chevL" size="s" />
                <span className={navName}>{prev.name}</span>
              </Link>
            ) : (
              <Button type="button" variant="outline" className={navBtn} disabled>
                <Icon name="chevL" size="s" />
                <span className={navName}>이전 학생 없음</span>
              </Button>
            )}
            <span className="text-center text-caption font-semibold text-fg-2 tabular-nums" aria-label={`학생 ${order.length}명 중 ${pos + 1}번째`}>
              {pos + 1} / {order.length}
            </span>
            {next ? (
              <Link href={reportHref(next.id)} className={cn(buttonVariants({ variant: "outline" }), navBtn, "justify-end")} onClick={(e) => goTo(e, reportHref(next.id))}>
                <span className={navName}>{next.name}</span>
                <Icon name="chevR" size="s" />
              </Link>
            ) : (
              <Button type="button" variant="outline" className={cn(navBtn, "justify-end")} disabled>
                <span className={navName}>다음 학생 없음</span>
                <Icon name="chevR" size="s" />
              </Button>
            )}
          </div>
          {pendingHref && (
            <div className={confirmBox} role="alert">
              <span>저장하지 않은 코멘트가 있어요. 이동하면 이 학생의 코멘트 변경이 사라져요.</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => setPendingHref(null)} disabled={saving}>
                취소
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => router.push(pendingHref)} disabled={saving}>
                저장 안 하고 이동
              </Button>
              <Button type="button" size="sm" onClick={() => void saveAndGo()} disabled={saving}>
                {saving ? "저장 중…" : "저장하고 이동"}
              </Button>
            </div>
          )}
        </nav>
      )}

      <article className="mx-auto flex w-full max-w-[900px] min-w-0 flex-col gap-7 rounded-panel bg-surface p-8 max-[600px]:rounded-card max-[600px]:px-4 max-[600px]:py-5 print:max-w-none print:gap-[18px] print:rounded-none print:bg-white print:p-0 print:shadow-none">
        <header className="flex flex-col gap-4 border-b-2 border-ink pb-5">
          <div className="flex flex-col gap-1">
            <span className="text-caption font-semibold text-fg-2">{settings?.academyName ?? ""}</span>
            <h2 className="text-display font-bold tracking-[-0.03em] wrap-anywhere">시험 분석 리포트</h2>
          </div>
          <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(150px,100%),1fr))] gap-x-5 gap-y-3 [&>div]:flex [&>div]:min-w-0 [&>div]:flex-col [&>div]:gap-0.5 [&_dd]:m-0 [&_dd]:text-body [&_dd]:font-medium [&_dd]:wrap-anywhere [&_dt]:text-caption [&_dt]:text-fg-3">
            <div>
              <dt>학생</dt>
              <dd>
                {r.student.name} ({r.student.grade})
              </dd>
            </div>
            <div>
              <dt>반</dt>
              <dd>{r.exam.className}</dd>
            </div>
            <div>
              <dt>시험</dt>
              <dd>
                {r.exam.name} · {EXAM_TYPES[r.exam.type].label}
              </dd>
            </div>
            <div>
              <dt>시험일</dt>
              <dd className="tabular-nums">{dot(r.exam.date)}</dd>
            </div>
          </dl>
        </header>

        {!entered && (
          <Empty
            title="아직 성적이 입력되지 않았어요"
            action={
              <Link href={examHref} className={cn(buttonVariants({ variant: "outline" }), "print:hidden")}>
                시험 화면으로 이동
              </Link>
            }
          />
        )}

        {absent && <Notice>{r.student.name} 학생은 이 시험에 응시하지 않았어요.</Notice>}

        {hasScore && (
          <section
            className="grid grid-cols-[repeat(auto-fit,minmax(min(130px,100%),1fr))] gap-3 print:grid-cols-[repeat(5,minmax(0,1fr))] print:gap-2"
            aria-label="핵심 지표"
          >
            {/* A4 폭에서는 지표 5개가 한 줄에 들어가게 고정한다. */}
            <div className={KPI}>
              <span className={kpiL}>점수</span>
              <span className={kpiV}>{score(r.score, "")}</span>
              <span className={kpiS}>/ {r.exam.total}점</span>
            </div>
            <div className={KPI}>
              <span className={kpiL}>반 평균</span>
              <span className={kpiV}>{score(r.classAvg, "")}</span>
              <span className={kpiS}>평균 대비 {signed(diff)}</span>
              {partial && <span className={kpiS}>{r.takers}명 입력 기준</span>}
            </div>
            <div className={KPI}>
              <span className={kpiL}>석차</span>
              <span className={kpiV}>{r.rank == null ? "—" : `${r.rank}등`}</span>
              <span className={kpiS}>/ {r.takers}명</span>
              {partial && <span className={kpiS}>{r.takers}명 입력 기준</span>}
            </div>
            <div className={KPI}>
              <span className={kpiL}>오답 수</span>
              <span className={kpiV}>{r.wrongEntered ? `${wrongCount}문항` : "—"}</span>
              <span className={kpiS}>/ {r.exam.questionCount}문항</span>
            </div>
            <div className={KPI}>
              <span className={kpiL}>정답률</span>
              <span className={kpiV}>{r.wrongEntered ? pctText(correctRate) : "—"}</span>
              <span className={cn(kpiS, !r.wrongEntered && "print:hidden")}>{r.wrongEntered ? "문항 기준" : "오답 미입력"}</span>
            </div>
          </section>
        )}

        {hasScore && r.unanalyzedWrong.length > 0 && <Notice>문항 정보가 없어 분석에 포함되지 않은 오답: {r.unanalyzedWrong.map((n) => `${n}번`).join(", ")}</Notice>}

        {hasScore && !r.analyzed && (
          <Notice className="print:hidden">
            <span>
              문항 분석이 없어 유형별 분석을 볼 수 없어요. 시험의 문항 분석 탭에서 시험지를 올리면 단원·유형별 리포트가 만들어져요.{" "}
              <Link href={`${examHref}?tab=paper`} className={brandLinkClass}>
                문항 분석 탭으로 이동
              </Link>
            </span>
          </Notice>
        )}

        {hasScore && r.analyzed && !r.wrongEntered && (
          <Notice className="print:hidden">
            <span>
              틀린 문항이 입력되지 않아 단원·유형별 분석을 볼 수 없어요. 시험 화면에서 틀린 문항을 입력하면 리포트가 채워져요.{" "}
              <Link href={examHref} className={brandLinkClass}>
                성적 입력으로 이동
              </Link>
            </span>
          </Notice>
        )}

        {hasBreakdown && (
          <>
            {/* 섹션은 쪽을 넘겨 이어지게 두고, 제목이 쪽 끝에 홀로 남지 않게만 한다. 행·카드 단위의 쪼개짐은 각 블록이 막는다. */}
            <section className="flex flex-col gap-3">
              <h3 className={sectionT}>단원별 성취도</h3>
              {r.questions.length < r.exam.questionCount && (
                <p className={caption}>
                  전체 {r.exam.questionCount}문항 중 문항 정보가 있는 {r.questions.length}문항만 분석했어요.
                </p>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-fg-2 print:break-after-avoid" aria-hidden="true">
                <span className="inline-flex items-center gap-1.5">
                  <i className={cn("h-2 w-3 rounded-pill bg-brand", exact)} />
                  학생
                </span>
                {classShown && (
                  <span className="inline-flex items-center gap-1.5">
                    <i className={cn("h-[5px] w-3 rounded-pill bg-sky", exact)} />반 평균
                  </span>
                )}
              </div>
              <p className={caption}>
                {classShown ? `반 정답률은 오답 문항까지 입력된 ${r.classEntered}명 기준이에요.` : "반 정답률은 오답 문항이 입력된 학생이 2명 이상일 때 표시돼요."}
              </p>
              <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
                {r.units.map((u) => (
                  <li key={u.unit} className="flex flex-col gap-1.5 break-inside-avoid">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-caption">
                      <span className="font-semibold wrap-anywhere">{u.unit}</span>
                      <span className="text-fg-2 tabular-nums">
                        정답 {u.total - u.wrong}/{u.total} · {u.correctRate}%
                        {classShown && u.classCorrectRate != null && ` · 반 평균 ${u.classCorrectRate}%`}
                      </span>
                    </div>
                    <div
                      className="flex flex-col gap-[3px]"
                      role="img"
                      aria-label={`${u.unit} 학생 정답률 ${u.correctRate}%${!classShown || u.classCorrectRate == null ? "" : `, 반 평균 ${u.classCorrectRate}%`}`}
                    >
                      <div className={cn("h-2.5 overflow-hidden rounded-pill bg-hover", exact)}>
                        <div className={cn("h-full rounded-pill bg-brand", exact)} style={{ width: `${u.correctRate}%` }} />
                      </div>
                      {classShown && u.classCorrectRate != null && (
                        <div className={cn("h-[5px] overflow-hidden rounded-pill bg-hover", exact)}>
                          <div className={cn("h-full rounded-pill bg-sky", exact)} style={{ width: `${u.classCorrectRate}%` }} />
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {difficulties.length > 0 && (
              <section className="flex flex-col gap-3">
                <h3 className={sectionT}>난이도별 결과</h3>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(140px,100%),1fr))] gap-3">
                  {difficulties.map((d) => (
                    <div key={d.difficulty} className="flex flex-col gap-0.5 rounded-card border border-line px-4 py-3 break-inside-avoid print:rounded-none print:shadow-none">
                      <span className="text-caption text-fg-2">난이도 {DIFFICULTY_LABEL[d.difficulty]}</span>
                      <span className="text-title font-bold tabular-nums">
                        {d.total - d.wrong}/{d.total}
                      </span>
                      <span className={kpiS}>정답 수 / 문항 수</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="flex flex-col gap-3">
              <h3 className={sectionT}>보완이 필요한 유형</h3>
              {r.weakTypes.length === 0 ? (
                wrongCount === 0 ? (
                  <p className={cn("rounded-card bg-success-bg p-4 text-caption font-semibold text-success", exact)}>틀린 문항이 없어요. 모든 유형을 잘 풀었어요.</p>
                ) : (
                  <p className={caption}>틀린 문항에 문항 정보가 없어 유형을 분석하지 못했어요.</p>
                )
              ) : (
                <div className="flex flex-col gap-3">
                  {r.weakTypes.map((w) => (
                    <div key={`${w.unit}/${w.type}`} className="flex flex-col gap-2 rounded-card border border-line p-4 break-inside-avoid print:rounded-none print:shadow-none">
                      <Badge shape="tag" className="h-auto max-w-full min-h-[22px] py-[3px] whitespace-normal wrap-anywhere">
                        {w.unit}
                      </Badge>
                      <span className="text-md font-semibold wrap-anywhere">{w.type}</span>
                      <span className="text-caption text-fg-2">
                        {w.numbers.map((n) => `${n}번`).join(", ")} · {w.numbers.length}/{w.total}문항 오답
                      </span>
                      {w.remedies.length > 0 && (
                        <ul className="m-0 flex list-inside flex-col gap-1 p-0 text-caption leading-[1.6]">
                          {w.remedies.map((m) => (
                            <li key={m}>{m}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="flex flex-col gap-3">
              <h3 className={sectionT}>문항별 결과</h3>
              <div className="overflow-x-auto print:overflow-visible">
                <table className="w-full border-collapse text-caption [&_tr]:break-inside-avoid">
                  <thead>
                    <tr>
                      <th scope="col" className={th}>
                        번호
                      </th>
                      <th scope="col" className={th}>
                        단원
                      </th>
                      <th scope="col" className={cn(th, typeCol)}>
                        유형
                      </th>
                      <th scope="col" className={cn(th, hideSm)}>
                        난이도
                      </th>
                      <th scope="col" className={cn(th, numCell, hideSm)}>
                        배점
                      </th>
                      <th scope="col" className={th}>
                        결과
                      </th>
                      <th scope="col" className={cn(th, numCell)}>
                        반 정답률
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.questions.map((q) => (
                      <tr key={q.number} className={cn(q.wrong && cn("bg-error-bg", exact))}>
                        <td className={cn(cell, "tabular-nums")}>{q.label !== String(q.number) ? `${q.number} (${q.label})` : q.number}</td>
                        <td className={cell}>
                          {q.unit}
                          <span className="hidden text-caption text-fg-2 max-[600px]:block print:hidden">{q.type}</span>
                        </td>
                        <td className={cn(cell, typeCol)}>{q.type}</td>
                        <td className={cn(cell, hideSm)}>{DIFFICULTY_LABEL[q.difficulty]}</td>
                        <td className={cn(cell, numCell, hideSm)}>{q.points == null ? "—" : q.points}</td>
                        <td className={cn(cell, "whitespace-nowrap", q.wrong ? "font-bold text-error" : "font-medium")}>{q.wrong ? "✕ 오답" : "○ 정답"}</td>
                        <td className={cn(cell, numCell)}>{classShown ? pctText(q.classCorrectRate) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {entered && (
          <section className="flex flex-col gap-3">
            <h3 className={sectionT}>종합 코멘트</h3>
            <div className="print:hidden">
              <div className="flex flex-col gap-2">
                <Textarea
                  className="h-auto min-h-[140px] resize-y p-3 leading-[1.65]"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="학생의 이번 시험 결과에 대한 선생님의 코멘트를 적어 주세요."
                  aria-label="종합 코멘트"
                  maxLength={2000}
                  disabled={busy}
                />
                <div className="text-right text-caption text-fg-3 tabular-nums">{comment.length} / 2000</div>
                {draftError && (
                  <p className="text-caption text-error wrap-anywhere" role="alert">
                    {draftError}
                  </p>
                )}
                {confirmDraft && (
                  <div className={confirmBox} role="alert">
                    <span>작성한 코멘트가 AI 초안으로 바뀌어요. 계속할까요?</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDraft(false)}>
                      취소
                    </Button>
                    <Button type="button" size="sm" onClick={() => void runDraft()}>
                      덮어쓰기
                    </Button>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  {hasBreakdown && (
                    <Button type="button" variant="outline" onClick={draft} disabled={drafting || saving}>
                      <Icon name="refresh" size="s" />
                      {drafting ? "AI가 초안을 쓰는 중이에요…" : "AI 초안 작성"}
                    </Button>
                  )}
                  <Button type="button" onClick={() => void save()} disabled={saving || drafting || comment === saved}>
                    {saving ? "저장 중..." : "코멘트 저장"}
                  </Button>
                </div>
              </div>
            </div>
            <div className="hidden print:block print:text-body print:leading-[1.8] print:wrap-anywhere print:whitespace-pre-wrap">
              {comment.trim() ? (
                comment
              ) : (
                <span
                  className={cn(
                    "hidden print:block print:h-[7.2em] print:break-inside-avoid print:[background-image:repeating-linear-gradient(to_bottom,transparent_0,transparent_calc(1.8em_-_1px),var(--color-edge)_calc(1.8em_-_1px),var(--color-edge)_1.8em)]",
                    exact,
                  )}
                />
              )}
            </div>
          </section>
        )}
      </article>

      {/* 폰(≤760px)에서는 화면 아래에 고정되는 action-bar */}
      <div className="order-[-1] flex flex-wrap items-center justify-end gap-2 max-mobile:sticky max-mobile:bottom-0 max-mobile:z-15 max-mobile:order-0 max-mobile:-mx-(--content-x) max-mobile:flex-nowrap max-mobile:border-t max-mobile:border-line max-mobile:bg-surface max-mobile:px-(--content-x) max-mobile:pt-3 max-mobile:pb-[calc(12px+env(safe-area-inset-bottom))] max-mobile:[&>*]:min-w-0 max-mobile:[&>*]:flex-[1_1_0] max-mobile:[&>*]:justify-center print:hidden">
        <Button type="button" onClick={() => void print()} disabled={busy}>
          <Icon name="print" size="s" />
          인쇄 / PDF 저장
        </Button>
      </div>
    </div>
  );
}
