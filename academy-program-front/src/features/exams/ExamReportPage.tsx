"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHead } from "@/shared/ui/PageHead";
import { api, errorMessage } from "@/shared/api";
import { dot } from "@/shared/lib/date";
import { DIFFICULTY_LABEL, EXAM_TYPES, dirCls, score, signed } from "@/shared/lib/format";
import { useSettings } from "@/shared/lib/settings";
import { useQuery } from "@/shared/lib/use-query";
import { Empty, ErrorBox, Loading } from "@/shared/ui/controls";
import { Icon } from "@/shared/ui/Icon";
import { useToast } from "@/shared/ui/toast";
import type { ExamDetail, ExamReport } from "@/shared/types/models";
import s from "./ExamReportPage.module.css";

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
    <div className={`page ${s.wrap}`}>
      <div className={`${s.screenOnly} ${s.top}`}>
        <PageHead title={`${r.student.name} 학생 리포트`} back={{ href: examHref, label: r.exam.name }} />
      </div>

      {partial && (
        <div className={`notice n-info ${s.screenOnly}`}>
          <span>
            아직 {missing}명의 성적이 입력되지 않았어요. 석차와 반 평균은 입력된 {r.takers}명 기준이에요.{" "}
            <Link href={examHref} className="link-b">
              성적 입력으로 이동
            </Link>
          </span>
        </div>
      )}

      {pos >= 0 && order.length > 1 && (
        <nav className={`${s.screenOnly} ${s.studentNav}`} aria-label="학생 이동">
          <div className={s.navRow}>
            {prev ? (
              <Link href={reportHref(prev.id)} className={`btn btn-s ${s.navBtn}`} onClick={(e) => goTo(e, reportHref(prev.id))}>
                <Icon name="chevL" size="s" />
                <span className={s.navName}>{prev.name}</span>
              </Link>
            ) : (
              <button type="button" className={`btn btn-s ${s.navBtn}`} disabled>
                <Icon name="chevL" size="s" />
                <span className={s.navName}>이전 학생 없음</span>
              </button>
            )}
            <span className={`${s.navPos} num`} aria-label={`학생 ${order.length}명 중 ${pos + 1}번째`}>
              {pos + 1} / {order.length}
            </span>
            {next ? (
              <Link href={reportHref(next.id)} className={`btn btn-s ${s.navBtn} ${s.navNext}`} onClick={(e) => goTo(e, reportHref(next.id))}>
                <span className={s.navName}>{next.name}</span>
                <Icon name="chevR" size="s" />
              </Link>
            ) : (
              <button type="button" className={`btn btn-s ${s.navBtn} ${s.navNext}`} disabled>
                <span className={s.navName}>다음 학생 없음</span>
                <Icon name="chevR" size="s" />
              </button>
            )}
          </div>
          {pendingHref && (
            <div className={s.confirm} role="alert">
              <span>저장하지 않은 코멘트가 있어요. 이동하면 이 학생의 코멘트 변경이 사라져요.</span>
              <button type="button" className="btn btn-g btn-sm" onClick={() => setPendingHref(null)} disabled={saving}>
                취소
              </button>
              <button type="button" className="btn btn-s btn-sm" onClick={() => router.push(pendingHref)} disabled={saving}>
                저장 안 하고 이동
              </button>
              <button type="button" className="btn btn-p btn-sm" onClick={() => void saveAndGo()} disabled={saving}>
                {saving ? "저장 중…" : "저장하고 이동"}
              </button>
            </div>
          )}
        </nav>
      )}

      <article className={s.sheet}>
        <header className={s.head}>
          <div className="stack gap4">
            <span className={s.academy}>{settings?.academyName ?? ""}</span>
            <h2 className={s.docTitle}>시험 분석 리포트</h2>
          </div>
          <dl className={s.defs}>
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
              <dd className="num">{dot(r.exam.date)}</dd>
            </div>
          </dl>
        </header>

        {!entered && (
          <Empty
            title="아직 성적이 입력되지 않았어요"
            action={
              <Link href={examHref} className={`btn btn-s ${s.screenOnly}`}>
                시험 화면으로 이동
              </Link>
            }
          />
        )}

        {absent && <div className="notice n-info">{r.student.name} 학생은 이 시험에 응시하지 않았어요.</div>}

        {hasScore && (
          <section className={s.kpis} aria-label="핵심 지표">
            <div className={s.kpi}>
              <span className={s.kpiL}>점수</span>
              <span className={s.kpiV}>{score(r.score, "")}</span>
              <span className={s.kpiS}>/ {r.exam.total}점</span>
            </div>
            <div className={s.kpi}>
              <span className={s.kpiL}>반 평균</span>
              <span className={s.kpiV}>{score(r.classAvg, "")}</span>
              <span className={`${s.kpiS} ${dirCls(diff)}`}>평균 대비 {signed(diff)}</span>
              {partial && <span className={s.kpiS}>{r.takers}명 입력 기준</span>}
            </div>
            <div className={s.kpi}>
              <span className={s.kpiL}>석차</span>
              <span className={s.kpiV}>{r.rank == null ? "—" : `${r.rank}등`}</span>
              <span className={s.kpiS}>/ {r.takers}명</span>
              {partial && <span className={s.kpiS}>{r.takers}명 입력 기준</span>}
            </div>
            <div className={s.kpi}>
              <span className={s.kpiL}>오답 수</span>
              <span className={s.kpiV}>{r.wrongEntered ? `${wrongCount}문항` : "—"}</span>
              <span className={s.kpiS}>/ {r.exam.questionCount}문항</span>
            </div>
            <div className={s.kpi}>
              <span className={s.kpiL}>정답률</span>
              <span className={s.kpiV}>{r.wrongEntered ? pctText(correctRate) : "—"}</span>
              <span className={`${s.kpiS} ${r.wrongEntered ? "" : s.screenOnly}`}>{r.wrongEntered ? "문항 기준" : "오답 미입력"}</span>
            </div>
          </section>
        )}

        {hasScore && r.unanalyzedWrong.length > 0 && (
          <div className="notice n-info">문항 정보가 없어 분석에 포함되지 않은 오답: {r.unanalyzedWrong.map((n) => `${n}번`).join(", ")}</div>
        )}

        {hasScore && !r.analyzed && (
          <div className={`notice n-info ${s.screenOnly}`}>
            <span>
              문항 분석이 없어 유형별 분석을 볼 수 없어요. 시험의 문항 분석 탭에서 시험지를 올리면 단원·유형별 리포트가 만들어져요.{" "}
              <Link href={`${examHref}?tab=paper`} className="link-b">
                문항 분석 탭으로 이동
              </Link>
            </span>
          </div>
        )}

        {hasScore && r.analyzed && !r.wrongEntered && (
          <div className={`notice n-info ${s.screenOnly}`}>
            <span>
              틀린 문항이 입력되지 않아 단원·유형별 분석을 볼 수 없어요. 시험 화면에서 틀린 문항을 입력하면 리포트가 채워져요.{" "}
              <Link href={examHref} className="link-b">
                성적 입력으로 이동
              </Link>
            </span>
          </div>
        )}

        {hasBreakdown && (
          <>
            <section className={s.section}>
              <h3 className={s.sectionT}>단원별 성취도</h3>
              {r.questions.length < r.exam.questionCount && (
                <p className={s.caption}>
                  전체 {r.exam.questionCount}문항 중 문항 정보가 있는 {r.questions.length}문항만 분석했어요.
                </p>
              )}
              <div className={s.legend} aria-hidden="true">
                <span>
                  <i className={s.swatch} />
                  학생
                </span>
                {classShown && (
                  <span>
                    <i className={`${s.swatch} ${s.swatchClass}`} />반 평균
                  </span>
                )}
              </div>
              <p className={s.caption}>
                {classShown ? `반 정답률은 오답 문항까지 입력된 ${r.classEntered}명 기준이에요.` : "반 정답률은 오답 문항이 입력된 학생이 2명 이상일 때 표시돼요."}
              </p>
              <ul className={s.unitList}>
                {r.units.map((u) => (
                  <li key={u.unit} className={s.unit}>
                    <div className={s.unitTop}>
                      <span className={s.unitName}>{u.unit}</span>
                      <span className={`${s.unitScore} num`}>
                        정답 {u.total - u.wrong}/{u.total} · {u.correctRate}%
                        {classShown && u.classCorrectRate != null && ` · 반 평균 ${u.classCorrectRate}%`}
                      </span>
                    </div>
                    <div
                      className={s.bars}
                      role="img"
                      aria-label={`${u.unit} 학생 정답률 ${u.correctRate}%${!classShown || u.classCorrectRate == null ? "" : `, 반 평균 ${u.classCorrectRate}%`}`}
                    >
                      <div className={s.track}>
                        <div className={s.fill} style={{ width: `${u.correctRate}%` }} />
                      </div>
                      {classShown && u.classCorrectRate != null && (
                        <div className={`${s.track} ${s.trackThin}`}>
                          <div className={`${s.fill} ${s.fillClass}`} style={{ width: `${u.classCorrectRate}%` }} />
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {difficulties.length > 0 && (
              <section className={s.section}>
                <h3 className={s.sectionT}>난이도별 결과</h3>
                <div className={s.diffGrid}>
                  {difficulties.map((d) => (
                    <div key={d.difficulty} className={s.diff}>
                      <span className={s.diffL}>난이도 {DIFFICULTY_LABEL[d.difficulty]}</span>
                      <span className={`${s.diffV} num`}>
                        {d.total - d.wrong}/{d.total}
                      </span>
                      <span className={s.kpiS}>정답 수 / 문항 수</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className={s.section}>
              <h3 className={s.sectionT}>보완이 필요한 유형</h3>
              {r.weakTypes.length === 0 ? (
                wrongCount === 0 ? (
                  <p className={s.good}>틀린 문항이 없어요. 모든 유형을 잘 풀었어요.</p>
                ) : (
                  <p className={s.caption}>틀린 문항에 문항 정보가 없어 유형을 분석하지 못했어요.</p>
                )
              ) : (
                <div className={s.weakList}>
                  {r.weakTypes.map((w) => (
                    <div key={`${w.unit}/${w.type}`} className={s.weak}>
                      <span className={`bdg tag ${s.weakUnit}`}>{w.unit}</span>
                      <span className={s.weakType}>{w.type}</span>
                      <span className={s.weakMeta}>
                        {w.numbers.map((n) => `${n}번`).join(", ")} · {w.numbers.length}/{w.total}문항 오답
                      </span>
                      {w.remedies.length > 0 && (
                        <ul className={s.remedies}>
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

            <section className={s.section}>
              <h3 className={s.sectionT}>문항별 결과</h3>
              <div className={s.tableScroll}>
                <table className={s.table}>
                  <thead>
                    <tr>
                      <th scope="col">번호</th>
                      <th scope="col">단원</th>
                      <th scope="col" className={s.typeCol}>
                        유형
                      </th>
                      <th scope="col" className={s.hideSm}>
                        난이도
                      </th>
                      <th scope="col" className={`${s.num} ${s.hideSm}`}>
                        배점
                      </th>
                      <th scope="col">결과</th>
                      <th scope="col" className={s.num}>
                        반 정답률
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.questions.map((q) => (
                      <tr key={q.number} className={q.wrong ? s.wrongRow : undefined}>
                        <td className="num">{q.label !== String(q.number) ? `${q.number} (${q.label})` : q.number}</td>
                        <td>
                          {q.unit}
                          <span className={s.typeSub}>{q.type}</span>
                        </td>
                        <td className={s.typeCol}>{q.type}</td>
                        <td className={s.hideSm}>{DIFFICULTY_LABEL[q.difficulty]}</td>
                        <td className={`${s.num} ${s.hideSm}`}>{q.points == null ? "—" : q.points}</td>
                        <td className={s.result}>{q.wrong ? "✕ 오답" : "○ 정답"}</td>
                        <td className={s.num}>{classShown ? pctText(q.classCorrectRate) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {entered && (
          <section className={s.section}>
            <h3 className={s.sectionT}>종합 코멘트</h3>
            <div className={s.screenOnly}>
              <div className="stack gap8">
                <textarea
                  className={`inp ${s.commentBox}`}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="학생의 이번 시험 결과에 대한 선생님의 코멘트를 적어 주세요."
                  aria-label="종합 코멘트"
                  maxLength={2000}
                  disabled={busy}
                />
                <div className={`${s.counter} num`}>{comment.length} / 2000</div>
                {draftError && (
                  <p className={s.inlineError} role="alert">
                    {draftError}
                  </p>
                )}
                {confirmDraft && (
                  <div className={s.confirm} role="alert">
                    <span>작성한 코멘트가 AI 초안으로 바뀌어요. 계속할까요?</span>
                    <button type="button" className="btn btn-g btn-sm" onClick={() => setConfirmDraft(false)}>
                      취소
                    </button>
                    <button type="button" className="btn btn-p btn-sm" onClick={() => void runDraft()}>
                      덮어쓰기
                    </button>
                  </div>
                )}
                <div className={s.commentTools}>
                  {hasBreakdown && (
                    <button type="button" className="btn btn-s" onClick={draft} disabled={drafting || saving}>
                      <Icon name="refresh" size="s" />
                      {drafting ? "AI가 초안을 쓰는 중이에요…" : "AI 초안 작성"}
                    </button>
                  )}
                  <button type="button" className="btn btn-p" onClick={() => void save()} disabled={saving || drafting || comment === saved}>
                    {saving ? "저장 중..." : "코멘트 저장"}
                  </button>
                </div>
              </div>
            </div>
            <div className={s.printComment}>{comment.trim() ? comment : <span className={s.blankLines} />}</div>
          </section>
        )}
      </article>

      <div className={`action-bar ${s.screenOnly} ${s.bar}`}>
        <button type="button" className="btn btn-p" onClick={() => void print()} disabled={busy}>
          <Icon name="print" size="s" />
          인쇄 / PDF 저장
        </button>
      </div>
    </div>
  );
}
