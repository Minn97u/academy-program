"use client";

import { useState } from "react";
import { Dropdown, Seg } from "@/shared/ui/controls";
import { Modal } from "@/shared/ui/Modal";
import { PageHead } from "@/shared/ui/PageHead";
import styles from "./preview.module.css";

const colors = [
  { label: "브랜드", token: "--c-primary" },
  { label: "선택 배경", token: "--c-primary-subtle" },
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
        <div className="row wrap gap12">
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
