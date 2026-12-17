"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Icon } from "./Icon";
import { Loading } from "./controls";
import styles from "./DataTable.module.css";

export interface Column<T> {
  key: string;
  /** 머리글 글자. 폰 카드에서는 값 위의 라벨로도 쓰인다. */
  header: string;
  cell: (row: T) => React.ReactNode;
  /** CSS grid 트랙. 기본 `minmax(0, 1fr)`. */
  width?: string;
  /** 폰 카드에서의 역할. 기본 `meta`. */
  card?: "title" | "meta" | "trail" | "hide";
  /** 있으면 머리글이 정렬 버튼이 된다. */
  sortValue?: (row: T) => string | number | null;
  align?: "start" | "end" | "center";
}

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
        <div className={styles.sortBar}>
          <label htmlFor={sortId}>정렬</label>
          <select
            id={sortId}
            className="inp"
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
        className={styles.scroll}
        {...(minWidth ? { role: "region", "aria-label": `${label} 표 영역`, tabIndex: 0 } : {})}
      >
        <div role="table" aria-label={label} className={styles.table} style={tableStyle}>
          <div role="rowgroup">
            <div role="row" className={styles.head}>
              {columns.map((c) => {
                const active = sort?.key === c.key ? sort.dir : null;
                return (
                  <div
                    key={c.key}
                    role="columnheader"
                    className={`${styles.hcell} ${styles[c.align ?? "start"]}`}
                    aria-sort={c.sortValue ? (active === "asc" ? "ascending" : active === "desc" ? "descending" : "none") : undefined}
                  >
                    {c.sortValue ? (
                      <button type="button" className={styles.sortBtn} data-active={active !== null} onClick={() => toggle(c.key)}>
                        <span className={styles.sortLabel}>{c.header}</span>
                        <span className={styles.chev} data-dir={active ?? "asc"}>
                          <Icon name="chevD" size="s" />
                        </span>
                      </button>
                    ) : (
                      <span className="ell" style={{ display: "block" }}>
                        {c.header}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {!loading && sorted.length > 0 && (
            <div role="rowgroup" className={styles.body}>
              {sorted.map((row) => {
                const key = rowKey(row);
                const selected = onRowSelect !== undefined && selectedKey !== undefined && selectedKey === key;
                return (
                  <div
                    key={key}
                    role="row"
                    className={`${styles.row} ${interactive ? styles.interactive : ""} ${selected ? styles.selected : ""}`}
                    data-trail={hasTrail}
                  >
                    {columns.map((c) => {
                      const card = cardOf(c);
                      const content = c.cell(row);
                      let inner: React.ReactNode = content;
                      if (c === titleCol && rowHref) {
                        inner = (
                          <Link href={rowHref(row)} className={styles.stretch}>
                            {content}
                          </Link>
                        );
                      } else if (c === titleCol && onRowSelect) {
                        inner = (
                          <button type="button" className={styles.stretch} aria-pressed={selected} onClick={() => onRowSelect(row)}>
                            {content}
                          </button>
                        );
                      }
                      return (
                        <div key={c.key} role="cell" data-card={card} className={`${styles.cell} ${styles[c.align ?? "start"]}`}>
                          {(card === "meta" || card === "trail") && (
                            <span className={`${styles.mlabel} small muted`}>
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
          <div className={styles.loading}>
            <Loading shape="list" />
          </div>
        )}
        {!loading && sorted.length === 0 && empty}
      </div>
    </div>
  );
}
