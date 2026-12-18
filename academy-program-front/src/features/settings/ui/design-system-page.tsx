"use client";

import { useState } from "react";
import { Chips, Dropdown, Seg, Tabs } from "@/shared/ui/controls";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Card, CardTitle } from "@/shared/ui/card";
import { errorTextClass, labelClass } from "@/shared/ui/field";
import { Icon, type IconName } from "@/shared/ui/icon";
import { Input, Textarea } from "@/shared/ui/input";
import { Button } from "@/shared/ui/kit/button";
import { Modal } from "@/shared/ui/modal";
import { Notice } from "@/shared/ui/notice";
import { PageHead } from "@/shared/ui/page-head";
import { useToast } from "@/shared/ui/toast";

type Swatch = { label: string; token: string; use: string };

const keyColors: Swatch[] = [
  { label: "주황", token: "--color-brand", use: "주 버튼, 선택, 브랜드" },
  { label: "옅은 주황", token: "--color-brand-subtle", use: "선택된 항목 배경" },
  { label: "주황 글자", token: "--color-brand-ink", use: "흰 바탕 위 링크" },
  { label: "크림", token: "--color-cream", use: "주황 옆의 옅은 면" },
];

const menuColors: (Swatch & { tone: string; icon: IconName })[] = [
  { label: "출결", token: "--color-green", use: "출석, 완료", tone: "green", icon: "calcheck" },
  { label: "정규반", token: "--color-sky", use: "안내", tone: "sky", icon: "layers" },
  { label: "학생", token: "--color-lilac", use: "학생 정보", tone: "lilac", icon: "users" },
  { label: "시험", token: "--color-yellow", use: "지각, 주의", tone: "yellow", icon: "file" },
];

const neutrals: Swatch[] = [
  { label: "바탕", token: "--color-canvas", use: "화면 전체" },
  { label: "카드", token: "--color-surface", use: "내용이 놓이는 면" },
  { label: "누름", token: "--color-hover", use: "호버, 중립 배지" },
  { label: "선", token: "--color-edge", use: "입력란 테두리" },
  { label: "보조 글자", token: "--color-fg-3", use: "표 머리, 설명" },
  { label: "본문 글자", token: "--color-fg-2", use: "보조 본문" },
  { label: "잉크", token: "--color-ink", use: "제목, 선택된 탭" },
  { label: "빨강", token: "--color-red", use: "결석, 오류, 삭제" },
];

const typeScale = [
  { token: "--text-hero", name: "페이지 제목", weight: 800, sample: "오늘의 운영" },
  { token: "--text-display", name: "큰 숫자", weight: 800, sample: "92.5점" },
  { token: "--text-title", name: "카드 제목", weight: 800, sample: "오늘 수업 3" },
  { token: "--text-md", name: "강조 본문", weight: 700, sample: "중2 심화반" },
  { token: "--text-body", name: "본문", weight: 400, sample: "학생 12명이 이 반에 있습니다." },
  { token: "--text-caption", name: "보조, 배지, 달력", weight: 400, sample: "김민지 선생님 | 월 수 금" },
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

/** 토큰 이름(--color-brand)에서 쓰는 유틸리티 이름(bg-brand)을 만든다. */
const utility = (token: string) => `bg-${token.replace("--color-", "")}`;

const PALETTE = "m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(150px,100%),1fr))] gap-x-4 gap-y-5 p-0";
const COLOR = "flex min-w-0 flex-col gap-0.5";
const GROUP = "text-caption font-bold text-fg-3";
const CODE = "text-caption wrap-anywhere text-fg-3";
const NOTE = "text-caption text-fg-2";
const SECTION = "flex flex-col gap-5";
/** 출석 체크 버튼. 눌린 버튼은 상태 색으로 채우고 튕기며 나타난다. */
const ATT_BUTTON =
  "h-11 rounded-pill border border-edge bg-surface px-2.5 text-caption font-semibold text-fg-2 transition-[background-color,border-color,color,transform] duration-(--motion-fast) ease-spring hover:border-edge-hover active:not-disabled:scale-[.94] motion-reduce:active:transform-none max-phone:px-2 aria-pressed:animate-in aria-pressed:font-extrabold aria-pressed:text-ink aria-pressed:duration-(--motion-dialog) aria-pressed:zoom-in-82 motion-reduce:aria-pressed:animate-none";
const ATT_PRESSED = {
  present: "aria-pressed:border-green aria-pressed:bg-green",
  late: "aria-pressed:border-yellow aria-pressed:bg-yellow",
  absent: "aria-pressed:border-red aria-pressed:bg-red aria-pressed:text-on-ink",
} as const;

function Palette({ items }: { items: Swatch[] }) {
  return (
    <ul className={PALETTE}>
      {items.map(({ label, token, use }) => (
        <li key={token} className={COLOR}>
          <span className="mb-2 block h-16 rounded-card shadow-[inset_0_0_0_1px_rgb(17_20_24/8%)]" style={{ backgroundColor: `var(${token})` }} />
          <span className="font-semibold">{label}</span>
          <span className={NOTE}>{use}</span>
          <code className={CODE}>{token}</code>
          <code className={CODE}>{utility(token)}</code>
        </li>
      ))}
    </ul>
  );
}

export function DesignSystemPage() {
  const toast = useToast();
  const [grade, setGrade] = useState("all");
  const [view, setView] = useState("list");
  const [tab, setTab] = useState("records");
  const [selectedDays, setSelectedDays] = useState(["월", "수"]);
  const [status, setStatus] = useState<string>("present");
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      <PageHead title="디자인 시스템" back={{ href: "/settings", label: "설정" }} />

      <section className="rounded-panel bg-brand px-7 pt-7 pb-[30px] text-on-brand" aria-labelledby="principle">
        <h2 id="principle" className="text-display leading-[1.3] font-extrabold tracking-[-0.03em]">주황은 누를 수 있는 것에만 씁니다</h2>
        <p className="mt-1.5 max-w-[52ch] text-md font-medium">나머지 색은 메뉴와 상태를 구분하는 작은 면으로 쓰고, 표와 본문은 무채색으로 둡니다.</p>
      </section>

      <Card as="section" pad className={SECTION} aria-labelledby="colors">
        <CardTitle id="colors">색상</CardTitle>
        <div className="flex flex-col gap-3">
          <h3 className={GROUP}>키컬러</h3>
          <Palette items={keyColors} />
        </div>
        <div className="flex flex-col gap-3">
          <h3 className={GROUP}>메뉴와 상태</h3>
          <ul className={PALETTE}>
            {menuColors.map(({ label, token, use, tone, icon }) => (
              <li key={token} className={cn(COLOR, `tone-${tone}`)}>
                <span className="mb-2 grid h-16 grid-cols-[64px_1fr] gap-1.5 rounded-card">
                  <span className="grid place-items-center rounded-card bg-tone text-ink"><Icon name={icon} /></span>
                  <span className="grid place-items-center rounded-card bg-tone-soft text-caption font-bold text-tone-ink">옅은 면</span>
                </span>
                <span className="font-semibold">{label}</span>
                <span className={NOTE}>{use}</span>
                <code className={CODE}>{token}</code>
                <code className={CODE}>{utility(token)}</code>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-3">
          <h3 className={GROUP}>무채색과 경고</h3>
          <Palette items={neutrals} />
        </div>
      </Card>

      <Card as="section" pad className="flex flex-col gap-4" aria-labelledby="type">
        <CardTitle id="type">글자</CardTitle>
        <dl className="m-0">
          {typeScale.map(({ token, name, weight, sample }) => (
            <div key={token} className="grid grid-cols-[110px_minmax(0,1fr)_auto] items-baseline gap-4 py-3 not-first:border-t not-first:border-line max-[560px]:grid-cols-[minmax(0,1fr)] max-[560px]:gap-0.5">
              <dt className={NOTE}>{name}</dt>
              <dd className="m-0 leading-[1.3] tracking-[-0.02em] wrap-anywhere" style={{ fontSize: `var(${token})`, fontWeight: weight }}>{sample}</dd>
              <code className={CODE}>{token}</code>
            </div>
          ))}
        </dl>
      </Card>

      <Card as="section" pad className="flex flex-col gap-4" aria-labelledby="radius">
        <CardTitle id="radius">모서리</CardTitle>
        <ul className={PALETTE}>
          {radii.map(({ token, name }) => (
            <li key={token} className={COLOR}>
              <span className="mb-2 block h-16 bg-cream" style={{ borderRadius: `var(${token})` }} />
              <span className="font-semibold">{name}</span>
              <code className={CODE}>{token}</code>
            </li>
          ))}
        </ul>
      </Card>

      <Card as="section" pad className={SECTION} aria-labelledby="controls">
        <CardTitle id="controls">버튼과 선택 컨트롤</CardTitle>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => toast("저장했어요")}>
            <Icon name="plus" size="s" />
            시험 등록
          </Button>
          <Button variant="outline" onClick={() => setDialogOpen(true)}>다이얼로그 열기</Button>
          <Button variant="ghost">취소</Button>
          <Button variant="destructive">
            <Icon name="trash" size="s" />
            삭제
          </Button>
          <Button variant="outline" disabled>저장</Button>
          <Button variant="outline" size="sm">출석 체크</Button>
          <Button variant="outline" size="icon" aria-label="수정"><Icon name="edit" size="s" /></Button>
        </div>
        <Tabs value={tab} options={tabs} onChange={setTab} />
        <div className="flex flex-wrap items-center gap-3">
          <Dropdown label="학년 필터" value={grade} options={grades} onChange={setGrade} />
          <Seg value={view} options={views} onChange={setView} />
          <Chips
            value={selectedDays}
            options={days}
            onChange={(day) => setSelectedDays(selectedDays.includes(day) ? selectedDays.filter((d) => d !== day) : [...selectedDays, day])}
          />
        </div>
        <div className="grid max-w-[640px] grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-4">
          <label className="flex min-w-0 flex-col">
            <span className={labelClass}>학생 이름</span>
            <Input placeholder="예: 김하늘" />
          </label>
          <label className="flex min-w-0 flex-col">
            <span className={labelClass}>보호자 연락처</span>
            <Input defaultValue="010-1234" aria-invalid="true" aria-describedby="phone-error" />
            <span id="phone-error" className={errorTextClass}>전화번호 11자리를 모두 입력하세요.</span>
          </label>
        </div>
      </Card>

      <Card as="section" pad className="flex flex-col gap-4" aria-labelledby="states">
        <CardTitle id="states">상태 표시</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="ok">입력 완료</Badge>
          <Badge tone="warn">입력 중</Badge>
          <Badge tone="err">저장 실패</Badge>
          <Badge>미응시</Badge>
          <Badge shape="tag">문항 유형</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className={NOTE}>출석 체크</span>
          <div className="inline-flex gap-2">
            {attendance.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={cn(ATT_BUTTON, ATT_PRESSED[value])}
                aria-pressed={status === value}
                onClick={() => setStatus(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <Notice>
          <Icon name="info" />
          <span>시험을 등록하면 이 반 학생 12명이 응시 대상으로 들어갑니다.</span>
        </Notice>
      </Card>

      {dialogOpen && (
        <Modal
          title="다이얼로그 미리보기"
          desc="Esc 키나 바깥 영역을 눌러 닫을 수 있습니다."
          onClose={() => setDialogOpen(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setDialogOpen(false)}>취소</Button>
              <Button onClick={() => setDialogOpen(false)}>닫기</Button>
            </>
          }
        >
          <label className="flex min-w-0 flex-col">
            <span className={labelClass}>메모</span>
            <Textarea placeholder="상담 내용을 적어 두세요" />
          </label>
        </Modal>
      )}
    </div>
  );
}
