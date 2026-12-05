"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BRAND_ICON_NAMES, BrandIcon, type BrandIconName } from "@/shared/ui/BrandIcon";
import { BrandLogo } from "@/shared/ui/BrandLogo";
import { Dropdown, Seg } from "@/shared/ui/controls";
import { Modal } from "@/shared/ui/Modal";
import { PageHead } from "@/shared/ui/PageHead";
import styles from "./preview.module.css";

const brandColors = [
  { label: "Primary", token: "--brand-primary", hex: "#FF7900" },
  { label: "Deep Orange", token: "--brand-deep-orange", hex: "#FF5900" },
  { label: "Soft Orange", token: "--brand-soft-orange", hex: "#FFAD42" },
  { label: "Light Orange", token: "--brand-light-orange", hex: "#FFD18A" },
  { label: "Orange Mist", token: "--brand-orange-mist", hex: "#FFF5E9" },
];

const placements: Record<BrandIconName, { label: string; detail: string }> = {
  dashboard: { label: "대시보드", detail: "홈 메뉴" },
  analytics: { label: "성적 분석", detail: "시험 상세의 학생별 결과 · 학생 상세의 시험 기록" },
  test: { label: "시험 관리", detail: "시험 관리 메뉴 · 홈의 최근 시험 · 정규반 상세의 시험" },
  math: { label: "수학 문항", detail: "시험 상세의 성적 입력" },
  attendance: { label: "출결 관리", detail: "출결 관리 메뉴 · 정규반 및 학생 상세의 출결" },
  students: { label: "학생 관리", detail: "학생 관리 메뉴 · 정규반 상세의 학생 명단" },
  classes: { label: "정규반 관리", detail: "정규반 관리 메뉴 · 홈의 오늘 수업" },
  growth: { label: "성장 분석", detail: "학생 상세의 직전 시험 대비" },
  target: { label: "취약 문항", detail: "시험 상세의 틀린 문항 선택" },
  trophy: { label: "성취도 및 순위", detail: "시험 상세의 학생별 순위" },
};

const colors = [
  { label: "배경", token: "--c-bg" },
  { label: "표면", token: "--c-surface" },
  { label: "사이드바", token: "--c-sidebar" },
  { label: "본문", token: "--c-text" },
  { label: "성공", token: "--c-success" },
  { label: "주의", token: "--c-warning" },
  { label: "오류", token: "--c-error" },
];

const grades = [{ value: "all", label: "학년 전체" }, { value: "middle", label: "중등" }, { value: "high", label: "고등" }];
const views = [{ value: "list", label: "목록" }, { value: "card", label: "카드" }];

export default function DesignSystemPage() {
  const [grade, setGrade] = useState("all");
  const [view, setView] = useState("list");
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div className="page stack gap20">
      <PageHead title="디자인 시스템" back={{ href: "/settings", label: "설정" }} />
      <section className="card card-pad stack gap16" aria-labelledby="brand-logos">
        <h2 id="brand-logos" className="card-t">Math 로고</h2>
        <div className={styles.logoGrid}>
          <div className={styles.logoSample}><BrandLogo label="" /><span>메인 로고</span></div>
          <div className={`${styles.logoSample} ${styles.loginSample}`}><BrandLogo variant="login" label="" /><span>로그인용</span></div>
          <div className={styles.logoSample}><BrandLogo variant="sidebar" label="" /><span>사이드바</span></div>
          <div className={styles.logoSample}><BrandLogo variant="compact" label="" /><span>소형 화면 · SVG</span></div>
        </div>
        <p className="small muted">원본 비율과 투명 여백을 유지합니다. 넓은 영역에는 3D 로고를, 좁은 상단바에는 평면 SVG를 사용합니다.</p>
        <div className="row wrap gap16">
          <div className="row gap8 small">
            <Image src="/math-brand/app-icons/app-icon-180.png" alt="" width={48} height={48} unoptimized />
            앱 아이콘
          </div>
          <div className="row gap8 small">
            {[16, 32, 48].map((size) => (
              <Image key={size} src={`/math-brand/favicons/favicon-${size}.png`} alt={`${size}px`} width={size} height={size} unoptimized />
            ))}
            파비콘
          </div>
        </div>
      </section>
      <section className="card card-pad stack gap16" aria-labelledby="brand-palette">
        <h2 id="brand-palette" className="card-t">브랜드 팔레트</h2>
        <ul className={styles.palette}>
          {brandColors.map(({ label, token, hex }) => (
            <li key={token} className="stack gap4">
              <span className={styles.swatch} style={{ backgroundColor: `var(${token})` }} />
              <span className="b">{label}</span>
              <code className="small muted">{hex}</code>
            </li>
          ))}
        </ul>
      </section>
      <section className="card card-pad stack gap16" aria-labelledby="brand-icons">
        <h2 id="brand-icons" className="card-t">3D 아이콘 라이브러리</h2>
        <ul className={styles.iconLibrary}>
          {BRAND_ICON_NAMES.map((name) => (
            <li className="row gap8" key={name}>
              <BrandIcon name={name} size={48} />
              <div className="stack">
                <span className="b">{placements[name].label}</span>
                <span className="small muted">{placements[name].detail}</span>
              </div>
            </li>
          ))}
        </ul>
        <div className="row wrap gap16">
          {([16, 18, 24, 48] as const).map((size) => (
            <div className="row gap6 small" key={size}>
              <BrandIcon name="analytics" size={size} />{size}px
            </div>
          ))}
        </div>
        <div className={styles.example}>
          <Link href="/" className="nav"><BrandIcon name="dashboard" size={18} />홈으로 이동</Link>
          <div className="tabs">
            <span className="tab on"><BrandIcon name="analytics" />활성</span>
            <button type="button" className="tab" disabled><BrandIcon name="analytics" />비활성</button>
          </div>
        </div>
      </section>
      <section className="card card-pad stack gap16" aria-labelledby="colors">
        <h2 id="colors" className="card-t">색상</h2>
        <ul className={styles.palette}>
          {colors.map(({ label, token }) => (
            <li key={token} className="stack gap4">
              <span className={styles.swatch} style={{ backgroundColor: `var(${token})` }} />
              <span className="b">{label}</span>
              <code className="small muted">{token}</code>
            </li>
          ))}
        </ul>
      </section>
      <section className="card card-pad stack gap16" aria-labelledby="controls">
        <h2 id="controls" className="card-t">버튼과 선택 컨트롤</h2>
        <div className={styles.controlExamples}>
          <button type="button" className="btn btn-p" onClick={() => setDialogOpen(true)}>다이얼로그 열기</button>
          <button type="button" className="btn btn-s" disabled>저장</button>
          <Dropdown label="학년 필터" value={grade} options={grades} onChange={setGrade} />
          <Seg value={view} options={views} onChange={setView} />
        </div>
      </section>
      <section className="card card-pad stack gap16" aria-labelledby="states">
        <h2 id="states" className="card-t">상태 표시</h2>
        <div className="row wrap gap16">
          <span className="bdg t-ok">입력 완료</span>
          <span className="bdg t-warn">입력 중</span>
          <span className="bdg t-err">저장 실패</span>
          <span className="bdg tag">문항 유형</span>
        </div>
      </section>
      {dialogOpen && (
        <Modal
          title="다이얼로그 미리보기"
          onClose={() => setDialogOpen(false)}
          footer={<button type="button" className="btn btn-s" onClick={() => setDialogOpen(false)}>닫기</button>}
        >
          <p>Esc 키나 바깥 영역을 눌러 닫을 수 있습니다.</p>
        </Modal>
      )}
    </div>
  );
}
