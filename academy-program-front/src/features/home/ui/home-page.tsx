"use client";

import Link from "next/link";
import { api } from "@/shared/api";
import { dayOfWeek, dot, fullDate } from "@/shared/lib/date";
import { examStatus } from "@/shared/lib/format";
import { useQuery } from "@/shared/hooks/use-query";
import { useToday } from "@/shared/hooks/use-today";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Card, CardHeader, CardTitle } from "@/shared/ui/card";
import { Empty, ErrorBox, Loading } from "@/shared/ui/controls";
import { Icon } from "@/shared/ui/icon";
import { buttonVariants } from "@/shared/ui/kit/button";
import { PageHead } from "@/shared/ui/page-head";
import { linkClass } from "@/shared/ui/text-link";
import { classTone, TodayClock } from "./today-clock";

/** 홈 두 구역의 카드. 카드 폭이 좁아질 때를 container query로 알아야 해서 `@container`다. */
const SECTION = "flex flex-col overflow-hidden @container";
/** 두 카드는 폭과 높이가 같고, 행 높이도 같아 구분선이 좌우로 이어진다. */
const GRID = "grid grid-cols-2 gap-5 tablet:max-laptop:grid-cols-1 max-mobile:grid-cols-1";
/** 카드 머리. 좌우 여백은 아래 행과 같게 둔다. */
const SECTION_HEAD = "gap-3 border-b border-line px-5 py-4 max-phone:gap-x-2 max-phone:px-3";
/** 글자만 있는 버튼은 안쪽 여백(sm 13px)만큼 당겨, 화살표가 아래 행의 오른쪽 끝과 한 줄에 오게 한다. */
const HEAD_BUTTON = "-mr-[13px]";
const ROW = "grid min-h-[77px] items-center gap-3 px-5 py-4 [&+&]:border-t [&+&]:border-line max-phone:gap-x-2 max-phone:px-3";
const ITEM_TITLE = "font-semibold wrap-anywhere";
const ITEM_META = "text-caption text-fg-2";
const META_GROUP = "flex flex-wrap gap-x-3";

export function HomePage() {
  const today = useToday();
  return today ? <Dashboard today={today} /> : <HomeSkeleton />;
}

/** 홈의 두 구역(오늘 수업 · 최근 시험) 모양을 미리 잡아 두는 뼈대. */
function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <PageHead title="오늘의 운영" />
      <div className={GRID}>
        <Card as="section" className={SECTION} aria-label="오늘 수업 불러오는 중">
          <Loading shape="list" />
        </Card>
        <Card as="section" className={SECTION} aria-label="최근 시험 불러오는 중">
          <Loading shape="list" />
        </Card>
      </div>
    </div>
  );
}

function Dashboard({ today }: { today: string }) {
  const classes = useQuery(() => api.classes.list(), []);
  const exams = useQuery(() => api.exams.list(), []);
  const attendance = useQuery(() => api.attendance.byDate(today), [today]);

  const todayClasses = (classes.data ?? [])
    .filter((room) => room.days.includes(dayOfWeek(today)))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const sheets = new Map(attendance.data?.map((sheet) => [sheet.classId, sheet.students]));
  const myClassIds = new Set(classes.data?.map((room) => room.id));
  const recentExams = (exams.data ?? []).filter((exam) => myClassIds.has(exam.classId))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    .slice(0, 5);

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        title="오늘의 운영"
        desc={fullDate(today)}
        action={
          <Link href="/exams/new" className={buttonVariants()}>
            <Icon name="plus" size="s" />
            시험 등록
          </Link>
        }
      />

      <div className={GRID}>
        <Card as="section" className={SECTION} aria-labelledby="today-classes">
          <CardHeader inset className={SECTION_HEAD}>
            <CardTitle id="today-classes" className="flex items-baseline gap-2">
              오늘 수업 {classes.data && <span className="text-caption text-fg-2 tabular-nums">{todayClasses.length}</span>}
            </CardTitle>
            <Link href="/attendance" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), HEAD_BUTTON)}>
              출결 관리 <Icon name="chevR" size="s" />
            </Link>
          </CardHeader>
          {classes.error && <ErrorBox message={classes.error} onRetry={classes.reload} />}
          {attendance.error && <ErrorBox message="출결 상태를 불러오지 못했어요." onRetry={attendance.reload} />}
          {classes.loading && <Loading shape="list" />}
          {classes.data && (
            <div className="border-b border-line">
              <TodayClock classes={todayClasses} />
            </div>
          )}
          {todayClasses.map((room, index) => {
            const students = sheets.get(room.id);
            const remaining = students?.filter((student) => student.status === null).length;
            return (
              <div
                key={room.id}
                className={cn(
                  ROW,
                  // 카드가 좁으면 출결 상태를 반 이름 아래로 내린다. 시간 칸 너비(--time-w)는 ≤480px에서 줄어든다.
                  "[--time-w:64px] grid-cols-[var(--time-w)_minmax(0,1fr)_auto_auto] [grid-template-areas:'time_info_status_action'] max-phone:[--time-w:56px] max-phone:grid-cols-[var(--time-w)_minmax(0,1fr)_auto] @max-[420px]:grid-cols-[var(--time-w)_minmax(0,1fr)_auto] @max-[420px]:gap-y-1 @max-[420px]:[grid-template-areas:'time_info_action'_'time_status_action']",
                )}
              >
                <div className={cn("flex min-w-0 flex-col [grid-area:time] tabular-nums", ITEM_META)}>
                  <span className="flex items-center gap-1.5">
                    <span className={cn(classTone(index), "size-2 flex-none rounded-full bg-tone")} aria-hidden="true" />
                    <strong className="text-md font-bold text-fg">{room.startTime}</strong>
                  </span>
                  <span className="pl-3.5">{room.endTime}</span>
                </div>
                <div className="flex min-w-0 flex-col [grid-area:info]">
                  <h3 className={ITEM_TITLE}><Link href={`/classes/${room.id}`} className={linkClass}>{room.name}</Link></h3>
                  <span className={cn(ITEM_META, META_GROUP)}>
                    <span>{room.teacher.name} 선생님</span>
                    <span>학생 {room.studentCount}명</span>
                  </span>
                </div>
                {students && students.length > 0 && (
                  <Badge tone={remaining === 0 ? "ok" : "warn"} className="[grid-area:status]">
                    {remaining === 0 ? "출결 완료" : `미체크 ${remaining}명`}
                  </Badge>
                )}
                <Link
                  href={`/attendance?classId=${room.id}`}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "[grid-area:action] max-phone:min-h-[38px]")}
                  aria-label={`${room.name} ${remaining === 0 ? "출결 기록" : "출석 체크"}`}
                >
                  {remaining === 0 ? "출결 기록" : "출석 체크"}
                </Link>
              </div>
            );
          })}
        </Card>

        <Card as="section" className={SECTION} aria-labelledby="recent-exams">
          <CardHeader inset className={SECTION_HEAD}>
            <CardTitle id="recent-exams" className="flex items-baseline gap-2">최근 시험</CardTitle>
            <Link href="/exams" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), HEAD_BUTTON)}>
              시험 목록 <Icon name="chevR" size="s" />
            </Link>
          </CardHeader>
          {exams.error && <ErrorBox message={exams.error} onRetry={exams.reload} />}
          {(classes.loading || exams.loading) && <Loading shape="list" />}
          {classes.data && exams.data && recentExams.length === 0 && <Empty className="flex-1 justify-center" title="등록된 시험이 없습니다." />}
          {recentExams.map((exam) => {
            const status = examStatus(exam);
            return (
              <Link key={exam.id} href={`/exams/${exam.id}`} className={cn(
                  ROW,
                  "grid-cols-[minmax(0,1fr)_auto_auto] hover:bg-hover focus-visible:-outline-offset-2 max-phone:grid-cols-[minmax(0,1fr)_auto]",
                )}
              >
                <span className="flex min-w-0 flex-col">
                  <span role="heading" aria-level={3} className={ITEM_TITLE}>{exam.name}</span>
                  <span className={cn(ITEM_META, META_GROUP)}>
                    <span>{exam.className}</span>
                    <time className="tabular-nums" dateTime={exam.date}>{dot(exam.date)}</time>
                  </span>
                </span>
                <span className="flex min-w-0 flex-col items-end">
                  <Badge tone={status.tone}>{status.label}</Badge>
                  <span className={cn(ITEM_META, "tabular-nums")}>{exam.enteredCount}/{exam.participantCount}명 입력</span>
                </span>
                <Icon name="chevR" size="s" className="text-fg-2 max-phone:hidden" />
              </Link>
            );
          })}
        </Card>
      </div>
    </div>
  );
}
