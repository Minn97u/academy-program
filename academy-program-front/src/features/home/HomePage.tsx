"use client";

import Link from "next/link";
import { api } from "@/shared/api";
import { dayOfWeek, dot, fullDate } from "@/shared/lib/date";
import { examStatus } from "@/shared/lib/format";
import { useQuery } from "@/shared/lib/use-query";
import { useToday } from "@/shared/lib/use-today";
import { Empty, ErrorBox, Loading } from "@/shared/ui/controls";
import { Icon } from "@/shared/ui/Icon";
import { PageHead } from "@/shared/ui/PageHead";

export function HomePage() {
  const today = useToday();
  return today ? <Dashboard today={today} /> : <HomeSkeleton />;
}

/** 홈의 두 구역(오늘 수업 · 최근 시험) 모양을 미리 잡아 두는 뼈대. */
function HomeSkeleton() {
  return (
    <div className="page stack gap16" aria-busy="true">
      <PageHead title="오늘의 운영" />
      <div className="home-grid">
        <section className="card home-section" aria-label="오늘 수업 불러오는 중">
          <Loading shape="list" />
        </section>
        <section className="card home-section" aria-label="최근 시험 불러오는 중">
          <Loading shape="list" />
        </section>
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
    <div className="page stack gap16">
      <PageHead
        title="오늘의 운영"
        desc={fullDate(today)}
        action={
          <Link href="/exams/new" className="btn btn-p">
            <Icon name="plus" size="s" />
            시험 등록
          </Link>
        }
      />

      <div className="home-grid">
        <section className="card home-section" aria-labelledby="today-classes">
          <div className="card-h card-hp">
            <h2 id="today-classes" className="card-t">
              오늘 수업 {classes.data && <span className="home-count num">{todayClasses.length}</span>}
            </h2>
            <Link href="/attendance" className="btn btn-g btn-sm">
              출결 관리 <Icon name="chevR" size="s" />
            </Link>
          </div>
          {classes.error && <ErrorBox message={classes.error} onRetry={classes.reload} />}
          {attendance.error && <ErrorBox message="출결 상태를 불러오지 못했어요." onRetry={attendance.reload} />}
          {classes.loading && <Loading shape="list" />}
          {classes.data && todayClasses.length === 0 && <Empty title="오늘 예정된 수업이 없습니다." />}
          {todayClasses.map((room) => {
            const students = sheets.get(room.id);
            const remaining = students?.filter((student) => student.status === null).length;
            return (
              <div key={room.id} className="home-class">
                <div className="home-time num">
                  <strong>{room.startTime}</strong>
                  <span>{room.endTime}</span>
                </div>
                <div className="home-class-info">
                  <h3 className="home-item-title"><Link href={`/classes/${room.id}`} className="link">{room.name}</Link></h3>
                  <span className="home-item-meta home-meta-group">
                    <span>{room.teacher.name} 선생님</span>
                    <span>학생 {room.studentCount}명</span>
                  </span>
                </div>
                {students && students.length > 0 && (
                  <span className={`bdg home-class-status ${remaining === 0 ? "t-ok" : "t-warn"}`}>
                    {remaining === 0 ? "출결 완료" : `미체크 ${remaining}명`}
                  </span>
                )}
                <Link
                  href={`/attendance?classId=${room.id}`}
                  className="btn btn-s btn-sm"
                  aria-label={`${room.name} ${remaining === 0 ? "출결 기록" : "출석 체크"}`}
                >
                  {remaining === 0 ? "출결 기록" : "출석 체크"}
                </Link>
              </div>
            );
          })}
        </section>

        <section className="card home-section" aria-labelledby="recent-exams">
          <div className="card-h card-hp">
            <h2 id="recent-exams" className="card-t">최근 시험</h2>
            <Link href="/exams" className="btn btn-g btn-sm">
              시험 목록 <Icon name="chevR" size="s" />
            </Link>
          </div>
          {exams.error && <ErrorBox message={exams.error} onRetry={exams.reload} />}
          {(classes.loading || exams.loading) && <Loading shape="list" />}
          {classes.data && exams.data && recentExams.length === 0 && <Empty title="등록된 시험이 없습니다." />}
          {recentExams.map((exam) => {
            const status = examStatus(exam);
            return (
              <Link key={exam.id} href={`/exams/${exam.id}`} className="home-exam">
                <span className="home-exam-info">
                  <span role="heading" aria-level={3} className="home-item-title">{exam.name}</span>
                  <span className="home-item-meta home-meta-group">
                    <span>{exam.className}</span>
                    <time className="num" dateTime={exam.date}>{dot(exam.date)}</time>
                  </span>
                </span>
                <span className="home-exam-status">
                  <span className={`bdg ${status.tone}`}>{status.label}</span>
                  <span className="home-item-meta num">{exam.enteredCount}/{exam.participantCount}명 입력</span>
                </span>
                <Icon name="chevR" size="s" />
              </Link>
            );
          })}
        </section>
      </div>
    </div>
  );
}
