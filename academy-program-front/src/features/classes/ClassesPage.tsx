"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHead } from "@/shared/ui/PageHead";
import { api } from "@/shared/api";
import { DOW, scheduleLabel } from "@/shared/lib/date";
import { useQuery } from "@/shared/lib/use-query";
import { Empty, ErrorBox, Loading, Seg } from "@/shared/ui/controls";
import { Icon } from "@/shared/ui/Icon";
import styles from "./ClassesPage.module.css";

export function ClassesPage() {
  const { data, loading, error } = useQuery(() => api.classes.list(), []);
  const [view, setView] = useState<"card" | "table">("card");
  const items = data ?? [];

  return (
    <div className="page stack gap16">
      <PageHead title="내 정규반" />
      <div className={`row between wrap gap12 ${view === "table" ? styles.tableWidth : ""}`}>
        <div className="row gap8">
          <span className="b">정규반 {items.length}개</span>
        </div>
        <div className="row gap8">
          <Seg
            value={view}
            options={[
              { value: "card", label: "카드" },
              { value: "table", label: "표" },
            ]}
            onChange={setView}
          />
        </div>
      </div>
      {error && <ErrorBox message={error} />}
      {loading && <Loading />}
      {data && items.length === 0 && (
        <div className="card">
          <Empty title="아직 담당 정규반이 없어요" />
        </div>
      )}

      {view === "card" && items.length > 0 && (
        <div className={styles.cards}>
          {items.map((room) => (
            <article key={room.id} className={`card ${styles.card}`}>
              <div className={styles.cardHeading}>
                <h2 className={styles.name}>
                  <Link href={`/classes/${room.id}`}>{room.name}</Link>
                </h2>
                <span className={styles.grade}>{room.grade}</span>
              </div>
              <div className={styles.schedule}>
                <Icon name="clock" size="s" />
                <span className="num">{scheduleLabel(room)}</span>
              </div>
              <dl className={styles.metrics}>
                <div><dt>학생</dt><dd className="num">{room.studentCount}명</dd></div>
                <div><dt>등록 시험</dt><dd className="num">{room.examCount}회</dd></div>
              </dl>
              {room.description && <p className={styles.description}>{room.description}</p>}
              <div className={styles.actions}>
                <Link href={`/attendance?classId=${room.id}`} className={`btn btn-sm ${styles.attendance}`}>
                  출석 체크
                </Link>
                <Link href={`/exams/new?classId=${room.id}`} className="btn btn-s btn-sm">
                  시험 등록
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {view === "table" && items.length > 0 && (
        <section className={`card ${styles.tableScroll} ${styles.tableWidth}`} aria-label="정규반 목록" tabIndex={0}>
          <table className={styles.table}>
            <colgroup>
              <col />
              <col className={styles.gradeColumn} />
              <col className={styles.scheduleColumn} />
              <col className={styles.countColumn} />
              <col className={styles.countColumn} />
              <col className={styles.actionColumn} />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">반 이름</th>
                <th scope="col">학년</th>
                <th scope="col">수업 일정</th>
                <th scope="col" className={styles.number}>학생 수</th>
                <th scope="col" className={styles.number}>등록 시험</th>
                <th scope="col" className={styles.tableAction}>출결 관리</th>
              </tr>
            </thead>
            <tbody>
              {items.map((room) => (
                <tr key={room.id}>
                  <th scope="row" className={styles.tableName}>
                    <Link href={`/classes/${room.id}`}>{room.name}</Link>
                  </th>
                  <td><span className={styles.grade}>{room.grade}</span></td>
                  <td>
                    <div className={styles.tableSchedule}>
                      <span>{room.days.map((day) => DOW[day]).join("·")}</span>
                      <span className="num">{room.startTime}–{room.endTime}</span>
                    </div>
                  </td>
                  <td className={`num ${styles.number}`}>{room.studentCount}명</td>
                  <td className={`num ${styles.number}`}>{room.examCount}회</td>
                  <td className={styles.tableAction}>
                    <Link href={`/attendance?classId=${room.id}`} className={`btn btn-sm ${styles.attendance}`} aria-label={`${room.name} 출석 체크`}>
                      출석 체크
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
