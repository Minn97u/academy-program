"use client";

import { useState } from "react";
import { Chips, Dropdown, Seg, Tabs } from "@/shared/ui/controls";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { Modal } from "@/shared/ui/Modal";
import { PageHead } from "@/shared/ui/PageHead";
import { useToast } from "@/shared/ui/toast";
import styles from "./preview.module.css";

type Swatch = { label: string; token: string; use: string };

const keyColors: Swatch[] = [
  { label: "주황", token: "--c-primary", use: "주 버튼, 선택, 브랜드" },
  { label: "옅은 주황", token: "--c-primary-subtle", use: "선택된 항목 배경" },
  { label: "주황 글자", token: "--c-primary-ink", use: "흰 바탕 위 링크" },
  { label: "크림", token: "--c-cream", use: "주황 옆의 옅은 면" },
];

const menuColors: (Swatch & { tone: string; icon: IconName })[] = [
  { label: "출결", token: "--c-green", use: "출석, 완료", tone: "green", icon: "calcheck" },
  { label: "정규반", token: "--c-sky", use: "안내", tone: "sky", icon: "layers" },
  { label: "학생", token: "--c-lilac", use: "학생 정보", tone: "lilac", icon: "users" },
  { label: "시험", token: "--c-yellow", use: "지각, 주의", tone: "yellow", icon: "file" },
];

const neutrals: Swatch[] = [
  { label: "바탕", token: "--c-bg", use: "화면 전체" },
  { label: "카드", token: "--c-surface", use: "내용이 놓이는 면" },
  { label: "누름", token: "--c-hover", use: "호버, 중립 배지" },
  { label: "선", token: "--c-border", use: "입력란 테두리" },
  { label: "보조 글자", token: "--c-text-3", use: "표 머리, 설명" },
  { label: "본문 글자", token: "--c-text-2", use: "보조 본문" },
  { label: "잉크", token: "--c-ink", use: "제목, 선택된 탭" },
  { label: "빨강", token: "--c-red", use: "결석, 오류, 삭제" },
];

const typeScale = [
  { token: "--fs-2xl", name: "페이지 제목", weight: 800, sample: "오늘의 운영" },
  { token: "--fs-xl", name: "큰 숫자", weight: 800, sample: "92.5점" },
  { token: "--fs-lg", name: "카드 제목", weight: 800, sample: "오늘 수업 3" },
  { token: "--fs-md", name: "강조 본문", weight: 700, sample: "중2 심화반" },
  { token: "--fs-base", name: "본문", weight: 400, sample: "학생 12명이 이 반에 있습니다." },
  { token: "--fs-sm", name: "보조", weight: 400, sample: "김민지 선생님 | 월 수 금" },
  { token: "--fs-xs", name: "배지, 달력", weight: 700, sample: "입력 완료" },
];

const radii = [
  { token: "--radius-chip", name: "태그" },
  { token: "--radius-control", name: "입력란" },
  { token: "--radius-card", name: "작은 카드" },
  { token: "--radius-panel", name: "카드" },
  { token: "--radius-pill", name: "버튼, 칩" },
];

const grades = [{ value: "all", label: "학년 전체" }, { value: "middle", label: "중등" }, { value: "high", label: "고등" }];
const views = [{ value: "list", label: "목록" }, { value: "card", label: "카드" }];
const tabs = [{ value: "records", label: "시험 기록" }, { value: "attendance", label: "출결 기록" }, { value: "notes", label: "상담 및 메모" }];
const days = ["월", "화", "수", "목", "금"].map((day) => ({ value: day, label: day }));
const attendance = [
  { value: "present", label: "출석" },
  { value: "late", label: "지각" },
  { value: "absent", label: "결석" },
] as const;

function Palette({ items }: { items: Swatch[] }) {
  return (
    <ul className={styles.palette}>
      {items.map(({ label, token, use }) => (
        <li key={token} className={styles.color}>
          <span className={styles.swatch} style={{ backgroundColor: `var(${token})` }} />
          <span className="b">{label}</span>
          <span className="small muted">{use}</span>
          <code className={styles.code}>{token}</code>
        </li>
      ))}
    </ul>
  );
}

export default function DesignSystemPage() {
  const toast = useToast();
  const [grade, setGrade] = useState("all");
  const [view, setView] = useState("list");
  const [tab, setTab] = useState("records");
  const [selectedDays, setSelectedDays] = useState(["월", "수"]);
  const [status, setStatus] = useState<string>("present");
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div className="page stack gap20">
      <PageHead title="디자인 시스템" back={{ href: "/settings", label: "설정" }} />

      <section className={styles.hero} aria-labelledby="principle">
        <h2 id="principle" className={styles.heroTitle}>주황은 누를 수 있는 것에만 씁니다</h2>
        <p className={styles.heroText}>나머지 색은 메뉴와 상태를 구분하는 작은 면으로 쓰고, 표와 본문은 무채색으로 둡니다.</p>
      </section>

      <section className="card card-pad stack gap20" aria-labelledby="colors">
        <h2 id="colors" className="card-t">색상</h2>
        <div className="stack gap12">
          <h3 className={styles.group}>키컬러</h3>
          <Palette items={keyColors} />
        </div>
        <div className="stack gap12">
          <h3 className={styles.group}>메뉴와 상태</h3>
          <ul className={styles.palette}>
            {menuColors.map(({ label, token, use, tone, icon }) => (
              <li key={token} className={`${styles.color} tone-${tone}`}>
                <span className={styles.toneRow}>
                  <span className={styles.toneFill}><Icon name={icon} /></span>
                  <span className={styles.toneSoft}>옅은 면</span>
                </span>
                <span className="b">{label}</span>
                <span className="small muted">{use}</span>
                <code className={styles.code}>{token}</code>
              </li>
            ))}
          </ul>
        </div>
        <div className="stack gap12">
          <h3 className={styles.group}>무채색과 경고</h3>
          <Palette items={neutrals} />
        </div>
      </section>

      <section className="card card-pad stack gap16" aria-labelledby="type">
        <h2 id="type" className="card-t">글자</h2>
        <dl className={styles.type}>
          {typeScale.map(({ token, name, weight, sample }) => (
            <div key={token} className={styles.typeRow}>
              <dt className="small muted">{name}</dt>
              <dd style={{ fontSize: `var(${token})`, fontWeight: weight }}>{sample}</dd>
              <code className={styles.code}>{token}</code>
            </div>
          ))}
        </dl>
      </section>

      <section className="card card-pad stack gap16" aria-labelledby="radius">
        <h2 id="radius" className="card-t">모서리</h2>
        <ul className={styles.radii}>
          {radii.map(({ token, name }) => (
            <li key={token} className={styles.color}>
              <span className={styles.radius} style={{ borderRadius: `var(${token})` }} />
              <span className="b">{name}</span>
              <code className={styles.code}>{token}</code>
            </li>
          ))}
        </ul>
      </section>

      <section className="card card-pad stack gap20" aria-labelledby="controls">
        <h2 id="controls" className="card-t">버튼과 선택 컨트롤</h2>
        <div className="row wrap gap12">
          <button type="button" className="btn btn-p" onClick={() => toast("저장했어요")}>
            <Icon name="plus" size="s" />
            시험 등록
          </button>
          <button type="button" className="btn btn-s" onClick={() => setDialogOpen(true)}>다이얼로그 열기</button>
          <button type="button" className="btn btn-g">취소</button>
          <button type="button" className="btn btn-d">
            <Icon name="trash" size="s" />
            삭제
          </button>
          <button type="button" className="btn btn-s" disabled>저장</button>
          <button type="button" className="btn btn-s btn-sm">출석 체크</button>
          <button type="button" className="btn btn-s btn-icon" aria-label="수정"><Icon name="edit" size="s" /></button>
        </div>
        <Tabs value={tab} options={tabs} onChange={setTab} />
        <div className="row wrap gap12">
          <Dropdown label="학년 필터" value={grade} options={grades} onChange={setGrade} />
          <Seg value={view} options={views} onChange={setView} />
          <Chips
            value={selectedDays}
            options={days}
            onChange={(day) => setSelectedDays(selectedDays.includes(day) ? selectedDays.filter((d) => d !== day) : [...selectedDays, day])}
          />
        </div>
        <div className={styles.fields}>
          <label className="field">
            <span className="lab">학생 이름</span>
            <input className="inp" placeholder="예: 김하늘" />
          </label>
          <label className="field">
            <span className="lab">보호자 연락처</span>
            <input className="inp" defaultValue="010-1234" aria-invalid="true" aria-describedby="phone-error" />
            <span id="phone-error" className="err-t">전화번호 11자리를 모두 입력하세요.</span>
          </label>
        </div>
      </section>

      <section className="card card-pad stack gap16" aria-labelledby="states">
        <h2 id="states" className="card-t">상태 표시</h2>
        <div className="row wrap gap8">
          <span className="bdg t-ok">입력 완료</span>
          <span className="bdg t-warn">입력 중</span>
          <span className="bdg t-err">저장 실패</span>
          <span className="bdg">미응시</span>
          <span className="bdg tag">문항 유형</span>
        </div>
        <div className="row wrap gap12">
          <span className="small muted">출석 체크</span>
          <div className="att-seg">
            {attendance.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={`att-b${status === value ? ` ${value}` : ""}`}
                aria-pressed={status === value}
                onClick={() => setStatus(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="notice n-info">
          <Icon name="info" />
          <span>시험을 등록하면 이 반 학생 12명이 응시 대상으로 들어갑니다.</span>
        </div>
      </section>

      {dialogOpen && (
        <Modal
          title="다이얼로그 미리보기"
          desc="Esc 키나 바깥 영역을 눌러 닫을 수 있습니다."
          onClose={() => setDialogOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-g" onClick={() => setDialogOpen(false)}>취소</button>
              <button type="button" className="btn btn-p" onClick={() => setDialogOpen(false)}>닫기</button>
            </>
          }
        >
          <label className="field">
            <span className="lab">메모</span>
            <textarea className="inp" placeholder="상담 내용을 적어 두세요" />
          </label>
        </Modal>
      )}
    </div>
  );
}
