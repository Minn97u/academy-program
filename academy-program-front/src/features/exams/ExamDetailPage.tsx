"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHead } from "@/shared/ui/PageHead";
import { api, errorMessage } from "@/shared/api";
import { dot } from "@/shared/lib/date";
import { EXAM_TYPES, examStatus, score } from "@/shared/lib/format";
import { useQuery } from "@/shared/lib/use-query";
import type { ExamDetail } from "@/shared/types/models";
import { ErrorBox, Loading, Tabs } from "@/shared/ui/controls";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { useToast } from "@/shared/ui/toast";
import { ExamEntry, useExamEntry } from "./ExamEntry";
import { ExamResults } from "./ExamResults";
import { PaperPanel } from "./PaperPanel";

type Tab = "entry" | "results" | "paper";

const PAPER_POLL_MS = 3000;

export function ExamDetailPage({ id, initialTab }: { id: number; initialTab: Tab }) {
  const { data: exam, error, stale, reload } = useQuery(() => api.exams.get(id), [id]);
  const analyzing = exam?.paperStatus === "ANALYZING";

  // 분석이 끝나면 헤더와 문항 수, 성적 입력 표가 어느 탭에서든 갱신되도록 분석 중에는 주기적으로 다시 읽는다.
  useEffect(() => {
    if (!analyzing) return;
    const timer = setInterval(reload, PAPER_POLL_MS);
    return () => clearInterval(timer);
  }, [analyzing, reload]);

  // 이미 불러온 화면은 다시 읽기에 실패해도 그대로 둔다. 입력 중인 성적이 화면과 함께 사라지지 않게 하려는 것이다.
  if (error && (!exam || stale)) return <ErrorBox message={error} onRetry={reload} />;
  if (!exam) return <Loading shape="detail" />;
  return <ExamDetailBody key={exam.id} exam={exam} reload={reload} initialTab={initialTab} />;
}

function ExamDetailBody({ exam, reload, initialTab }: { exam: ExamDetail; reload: () => void; initialTab: Tab }) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [paperDirty, setPaperDirty] = useState(false);
  const entry = useExamEntry(exam, reload);
  const unsaved = entry.dirtyCount;

  // 저장하지 않은 성적이 있으면 탭을 닫거나 새로고침할 때 브라우저가 한 번 더 묻는다. PaperPanel과 같은 방식.
  useEffect(() => {
    if (unsaved === 0) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const st = examStatus(exam);
  // 다시 분석하는 동안에는 예전 문항이 남아 있어도 진행 상태를 먼저 보여준다.
  const paperBadge =
    exam.paperStatus === "ANALYZING"
      ? { tone: "t-warn", label: "시험지 분석 중" }
      : exam.questions.length > 0
        ? { tone: "t-ok", label: `문항 분석 ${exam.questions.length}문항` }
        : exam.paperStatus === "FAILED"
          ? { tone: "t-err", label: "분석 실패" }
          : null;

  const resultCount = exam.students.filter((s) => s.result).length;
  const commentCount = exam.students.filter((s) => s.result?.hasComment).length;
  const deleteItems = [
    resultCount > 0 && `학생 ${resultCount}명의 입력된 성적이 함께 삭제돼요`,
    commentCount > 0 && `리포트 종합 코멘트 ${commentCount}건도 함께 삭제돼요`,
    exam.paperStatus !== null && "올린 시험지도 삭제돼요",
    exam.questions.length > 0 && `문항 정보 ${exam.questions.length}개도 삭제돼요`,
  ].filter((item): item is string => Boolean(item));

  const remove = async () => {
    setDeleting(true);
    try {
      await api.exams.remove(exam.id);
      toast(`'${exam.name}' 시험을 삭제했어요`);
      router.push("/exams");
    } catch (e) {
      setDeleting(false);
      setConfirmDelete(false);
      toast(errorMessage(e, "시험을 삭제하지 못했어요. 잠시 뒤 다시 시도해 주세요."), { tone: "error" });
    }
  };

  return (
    <div className="page stack gap20">
      <PageHead title={exam.name} back={{ href: "/exams", label: "시험 관리" }} />
      <section className="card card-pad">
        <div className="row between wrap gap12">
          <div className="stack gap6">
            <div className="row gap8 wrap">
              <span className="bdg t-mute">{EXAM_TYPES[exam.type].label}</span>
              <span className={`bdg ${st.tone}`}>{st.label}</span>
              {paperBadge && <span className={`bdg ${paperBadge.tone}`}>{paperBadge.label}</span>}
            </div>
            <div className="small muted row gap16 wrap">
              <Link href={`/classes/${exam.classId}`} className="link">
                {exam.className}
              </Link>
              <span>{dot(exam.date)}</span>
              <span>총점 {exam.total}점</span>
              <span>{exam.questionCount}문항</span>
            </div>
          </div>
        </div>
        <div className="meta-grid">
          <div className="meta">
            <span className="meta-l">입력 현황</span>
            <span className="meta-v num">
              {exam.enteredCount}/{exam.participantCount}
              <span className="kpi-u">명</span>
            </span>
          </div>
          <div className="meta">
            <span className="meta-l">평균 점수</span>
            <span className="meta-v num">{score(exam.avgScore)}</span>
          </div>
          <div className="meta">
            <span className="meta-l">최고 점수</span>
            <span className="meta-v num">{score(exam.maxScore)}</span>
          </div>
          <div className="meta">
            <span className="meta-l">최저 점수</span>
            <span className="meta-v num">{score(exam.minScore)}</span>
          </div>
        </div>
      </section>

      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "entry", label: unsaved > 0 ? `성적 입력 · 미저장 ${unsaved}명` : "성적 입력" },
          { value: "results", label: "학생별 결과" },
          { value: "paper", label: paperDirty ? "문항 분석 · 수정 중" : "문항 분석" },
        ]}
      />

      <section className="card card-pad" hidden={tab !== "paper"}>
        <PaperPanel examId={exam.id} onChanged={reload} onDirtyChange={setPaperDirty} />
      </section>
      {tab !== "paper" && exam.students.length === 0 && (
        <div className="card empty">
          <p className="empty-t">응시 대상 학생이 없어요</p>
          <p className="small muted">대상 정규반에 시험일 기준으로 등록된 학생이 없어요.</p>
        </div>
      )}
      {exam.students.length > 0 && tab === "entry" && <ExamEntry exam={exam} entry={entry} />}
      {exam.students.length > 0 && tab === "results" && <ExamResults exam={exam} />}

      <div className="row between wrap gap8" style={{ paddingTop: 8 }}>
        <span className="xs muted">시험을 삭제하면 입력된 학생 결과도 함께 삭제됩니다.</span>
        <button type="button" className="btn btn-d btn-sm" onClick={() => setConfirmDelete(true)}>
          시험 삭제
        </button>
      </div>
      {confirmDelete && (
        <ConfirmDialog
          title={`'${exam.name}' 시험을 삭제할까요?`}
          desc="삭제한 시험은 되돌릴 수 없어요."
          items={deleteItems.length > 0 ? deleteItems : undefined}
          confirmLabel="시험 삭제"
          busy={deleting}
          onConfirm={remove}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </div>
  );
}
