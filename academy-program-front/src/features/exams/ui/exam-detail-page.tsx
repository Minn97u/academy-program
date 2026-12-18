"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHead } from "@/shared/ui/page-head";
import { api, errorMessage } from "@/shared/api";
import { dot } from "@/shared/lib/date";
import { EXAM_TYPES, examStatus, score } from "@/shared/lib/format";
import { useQuery } from "@/shared/hooks/use-query";
import type { ExamDetail } from "@/shared/types/models";
import { Empty, ErrorBox, Loading, Tabs } from "@/shared/ui/controls";
import { Badge, type BadgeTone } from "@/shared/ui/badge";
import { Card } from "@/shared/ui/card";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { Button } from "@/shared/ui/kit/button";
import { Meta, MetaGrid, MetaUnit } from "@/shared/ui/meta";
import { linkClass } from "@/shared/ui/text-link";
import { useToast } from "@/shared/ui/toast";
import { ExamEntry, useExamEntry } from "./exam-entry";
import { ExamResults } from "./exam-results";
import { PaperPanel } from "./paper-panel";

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
  const paperBadge: { tone: BadgeTone; label: string } | null =
    exam.paperStatus === "ANALYZING"
      ? { tone: "warn", label: "시험지 분석 중" }
      : exam.questions.length > 0
        ? { tone: "ok", label: `문항 분석 ${exam.questions.length}문항` }
        : exam.paperStatus === "FAILED"
          ? { tone: "err", label: "분석 실패" }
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
    <div className="flex flex-col gap-5">
      <PageHead title={exam.name} back={{ href: "/exams", label: "시험 관리" }} />
      <Card as="section" pad>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{EXAM_TYPES[exam.type].label}</Badge>
              <Badge tone={st.tone}>{st.label}</Badge>
              {paperBadge && <Badge tone={paperBadge.tone}>{paperBadge.label}</Badge>}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-caption text-fg-2">
              <Link href={`/classes/${exam.classId}`} className={linkClass}>
                {exam.className}
              </Link>
              <span>{dot(exam.date)}</span>
              <span>총점 {exam.total}점</span>
              <span>{exam.questionCount}문항</span>
            </div>
          </div>
        </div>
        <MetaGrid>
          <Meta label="입력 현황">
            {exam.enteredCount}/{exam.participantCount}
            <MetaUnit>명</MetaUnit>
          </Meta>
          <Meta label="평균 점수">{score(exam.avgScore)}</Meta>
          <Meta label="최고 점수">{score(exam.maxScore)}</Meta>
          <Meta label="최저 점수">{score(exam.minScore)}</Meta>
        </MetaGrid>
      </Card>

      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "entry", label: unsaved > 0 ? `성적 입력 · 미저장 ${unsaved}명` : "성적 입력" },
          { value: "results", label: "학생별 결과" },
          { value: "paper", label: paperDirty ? "문항 분석 · 수정 중" : "문항 분석" },
        ]}
      />

      <Card as="section" pad hidden={tab !== "paper"}>
        <PaperPanel examId={exam.id} onChanged={reload} onDirtyChange={setPaperDirty} />
      </Card>
      {tab !== "paper" && exam.students.length === 0 && (
        <Card>
          <Empty title="응시 대상 학생이 없어요" desc="대상 정규반에 시험일 기준으로 등록된 학생이 없어요." />
        </Card>
      )}
      {exam.students.length > 0 && tab === "entry" && <ExamEntry exam={exam} entry={entry} />}
      {exam.students.length > 0 && tab === "results" && <ExamResults exam={exam} />}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <span className="text-caption text-fg-2">시험을 삭제하면 입력된 학생 결과도 함께 삭제됩니다.</span>
        <Button type="button" variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
          시험 삭제
        </Button>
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
