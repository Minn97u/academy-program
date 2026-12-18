"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Icon } from "./icon";
import { Loading } from "./controls";
import { cn } from "@/shared/lib/utils";
import { inputClass } from "./input";

export interface Column<T> {
  key: string;
  /** 머리글 글자. 폰 카드에서는 값 위의 라벨로도 쓰인다. */
  header: string;
  cell: (row: T) => React.ReactNode;
  /** CSS grid 트랙. 기본 `minmax(0, 1fr)`. */
  width?: string;
  /** 폰 카드에서의 역할. 기본 `meta`. `wide`는 라벨을 단 채 한 줄을 다 쓴다(버튼 묶음 등). */
  card?: "title" | "meta" | "wide" | "trail" | "hide";
  /** 있으면 머리글이 정렬 버튼이 된다. */
  sortValue?: (row: T) => string | number | null;
  align?: "start" | "end" | "center";
}

/** 셀 안의 따로 눌리는 요소는 늘어난 링크 위로 올린다. */
const RAISED =
  "[&_:is(a,button,input,select,textarea,label,[role=button]):not([data-stretch])]:relative [&_:is(a,button,input,select,textarea,label,[role=button]):not([data-stretch])]:z-1";

/** 머리줄·행이 같은 열 격자와 좌우 여백을 쓴다. */
const GRID = "grid w-full grid-cols-(--cols) items-center gap-3 px-5 text-left max-tablet:px-3.5";

const ALIGN = { start: "text-left", end: "text-right max-mobile:text-left", center: "text-center max-mobile:text-left" } as const;

/** 행 전체가 하나의 링크/버튼. 늘어난 ::after가 행을 덮고, 포커스 링은 행 둘레에 그린다. */
const STRETCH =
  "block w-full min-w-0 cursor-pointer p-0 text-left [font:inherit] [color:inherit] [text-align:inherit] after:absolute after:inset-0 after:content-[''] focus-visible:outline-none";

type SortState = { key: string; dir: "asc" | "desc" } | null;

function compare(a: string | number | null, b: string | number | null, dir: "asc" | "desc") {
  // 비어 있는 값은 방향과 상관없이 맨 뒤.
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  const result = typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "ko");
  return dir === "asc" ? result : -result;
}

/** 목록 표. 넓은 화면에서는 표, 폰에서는 행마다 카드로 쌓인다. 화면 지식은 갖지 않는다. */
export function DataTable<T>({
  label,
  columns,
  rows,
  rowKey,
  rowHref,
  onRowSelect,
  selectedKey,
  minWidth,
  defaultSort,
  loading,
  empty,
}: {
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  rowHref?: (row: T) => string;
  onRowSelect?: (row: T) => void;
  selectedKey?: string | number;
  minWidth?: number;
  defaultSort?: { key: string; dir: "asc" | "desc" };
  loading?: boolean;
  empty?: React.ReactNode;
}) {
  const [sort, setSort] = useState<SortState>(defaultSort ?? null);
  const sortId = useId();

  const sorted = useMemo(() => {
    const col = sort && columns.find((c) => c.key === sort.key);
    if (!sort || !col?.sortValue) return rows;
    const value = col.sortValue;
    return [...rows].sort((a, b) => compare(value(a), value(b), sort.dir));
  }, [rows, columns, sort]);

  const titleCol = columns.find((c) => c.card === "title") ?? columns[0];
  const cardOf = (c: Column<T>) => (c === titleCol ? "title" : (c.card ?? "meta"));
  const hasTrail = columns.some((c) => c !== titleCol && c.card === "trail");
  const sortable = columns.filter((c) => c.sortValue);
  const interactive = Boolean(rowHref || onRowSelect);

  const cols = columns.map((c) => c.width ?? "minmax(0, 1fr)").join(" ");
  const tableStyle = { "--cols": cols, "--table-min": minWidth ? `${minWidth}px` : undefined } as React.CSSProperties;

  const toggle = (key: string) =>
    setSort((cur) => (cur?.key === key && cur.dir === "asc" ? { key, dir: "desc" } : { key, dir: "asc" }));

  const sortSelectValue = sort ? `${sort.key}:${sort.dir}` : "";

  return (
    <div>
      {sortable.length > 0 && (
        <div className="hidden items-center gap-2.5 border-b border-line px-3.5 py-2.5 max-mobile:flex">
          <label htmlFor={sortId} className="flex-none text-caption font-semibold text-fg-2">정렬</label>
          <select
            id={sortId}
            className={cn(inputClass, "h-9 min-w-0 flex-1")}
            value={sortSelectValue}
            onChange={(e) => {
              const [key, dir] = e.target.value.split(":");
              setSort(key ? { key, dir: dir as "asc" | "desc" } : null);
            }}
          >
            <option value="">기본 순서</option>
            {sortable.flatMap((c) => [
              <option key={`${c.key}:asc`} value={`${c.key}:asc`}>
                {c.header} 오름차순
              </option>,
              <option key={`${c.key}:desc`} value={`${c.key}:desc`}>
                {c.header} 내림차순
              </option>,
            ])}
          </select>
        </div>
      )}
      <div
        className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        {...(minWidth ? { role: "region", "aria-label": `${label} 표 영역`, tabIndex: 0 } : {})}
      >
        <div role="table" aria-label={label} className="w-full min-w-[var(--table-min,0)] max-mobile:min-w-0" style={tableStyle}>
          <div role="rowgroup">
            <div role="row" className={cn(GRID, "h-11 border-b border-line text-caption font-semibold text-fg-3 max-mobile:hidden")}>
              {columns.map((c) => {
                const active = sort?.key === c.key ? sort.dir : null;
                return (
                  <div
                    key={c.key}
                    role="columnheader"
                    className={cn("min-w-0", ALIGN[c.align ?? "start"])}
                    aria-sort={c.sortValue ? (active === "asc" ? "ascending" : active === "desc" ? "descending" : "none") : undefined}
                  >
                    {c.sortValue ? (
                      <button type="button" className={cn(
                          "group inline-flex max-w-full cursor-pointer items-center gap-1 p-0 transition-colors duration-(--motion-fast) [font:inherit] [color:inherit] hover:text-fg",
                          // 오른쪽 정렬 열은 화살표를 글자 왼쪽에 둬서, 머리글이 아래 값과 같은 끝선에 닿게 한다.
                          c.align === "end" && "flex-row-reverse",
                          active !== null && "text-fg",
                        )}
                        data-active={active !== null} onClick={() => toggle(c.key)}>
                        <span className="min-w-0 truncate">{c.header}</span>
                        <span
                          className={cn(
                            "inline-flex transition-[opacity,transform] duration-(--motion-fast) motion-reduce:transition-none",
                            active !== null ? "opacity-100" : "opacity-0 group-hover:opacity-45 group-focus-visible:opacity-45",
                            active !== "desc" && "rotate-180",
                          )}
                        >
                          <Icon name="chevD" size="s" />
                        </span>
                      </button>
                    ) : (
                      <span className="block truncate">
                        {c.header}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {!loading && sorted.length > 0 && (
            <div role="rowgroup" className="[&>[role=row]:last-child]:border-b-0">
              {sorted.map((row) => {
                const key = rowKey(row);
                const selected = onRowSelect !== undefined && selectedKey !== undefined && selectedKey === key;
                return (
                  <div
                    key={key}
                    role="row"
                    className={cn(
                      GRID,
                      "relative min-h-14 border-b border-line text-body transition-colors duration-(--motion-fast) has-[[data-stretch]:focus-visible]:outline-2 has-[[data-stretch]:focus-visible]:-outline-offset-2 has-[[data-stretch]:focus-visible]:outline-focus",
                      // 폰: 가로 스크롤 없이 행마다 카드처럼 쌓는다.
                      "max-mobile:grid-cols-6 max-mobile:gap-x-3 max-mobile:gap-y-2.5 max-mobile:px-3.5 max-mobile:py-3",
                      interactive && "hover:bg-hover",
                      selected && "bg-brand-subtle hover:bg-brand-subtle",
                    )}
                    data-trail={hasTrail}
                  >
                    {columns.map((c) => {
                      const card = cardOf(c);
                      const content = c.cell(row);
                      let inner: React.ReactNode = content;
                      if (c === titleCol && rowHref) {
                        inner = (
                          <Link href={rowHref(row)} className={STRETCH} data-stretch="">
                            {content}
                          </Link>
                        );
                      } else if (c === titleCol && onRowSelect) {
                        inner = (
                          <button type="button" className={STRETCH} data-stretch="" aria-pressed={selected} onClick={() => onRowSelect(row)}>
                            {content}
                          </button>
                        );
                      }
                      return (
                        <div
                          key={c.key}
                          role="cell"
                          data-card={card}
                          className={cn(
                            "min-w-0",
                            RAISED,
                            card === "trail" ? cn(ALIGN[c.align ?? "start"].split(" ")[0], "max-mobile:text-right") : ALIGN[c.align ?? "start"],
                            card === "hide" && "max-mobile:hidden",
                            card === "title" && cn("max-mobile:row-1 max-mobile:font-semibold", hasTrail ? "max-mobile:col-[1/span_4]" : "max-mobile:col-[1/-1]"),
                            card === "trail" && "max-mobile:col-[5/-1] max-mobile:row-1 max-mobile:justify-self-end",
                            card === "meta" && "max-mobile:col-span-3",
                            card === "wide" && "max-mobile:col-span-full",
                          )}
                        >
                          {(card === "meta" || card === "wide" || card === "trail") && (
                            <span
                              className={cn(
                                "hidden text-caption text-fg-2",
                                // 라벨은 값 위에 작게. 제목 옆 값은 자리가 좁아 보이지 않게 두되, 머리줄이 없으므로 낭독에는 남긴다.
                                card !== "trail" ? "max-mobile:mb-0.5 max-mobile:block" : "max-mobile:sr-only max-mobile:block",
                              )}
                            >
                              {c.header}
                            </span>
                          )}
                          {inner}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {loading && (
          <div className="[&>[role=status]>:first-child]:hidden">
            <Loading shape="list" />
          </div>
        )}
        {!loading && sorted.length === 0 && empty}
      </div>
    </div>
  );
}
