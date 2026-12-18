import Link from "next/link";
import { Icon } from "./icon";

/** 페이지 제목, 설명, 뒤로 가기, 주요 행동 — 본문 첫 줄. */
export function PageHead({
  title,
  desc,
  back,
  action,
}: {
  title: string;
  desc?: (string | null | undefined)[] | string;
  back?: { href: string; label: string };
  action?: React.ReactNode;
}) {
  const parts = (Array.isArray(desc) ? desc : [desc]).filter(Boolean);
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 pb-1 max-tablet:pb-3.5">
      <div className="min-w-0 flex-[1_1_180px]">
        {back && (
          <Link href={back.href} className="mb-3 inline-flex h-[30px] items-center gap-0.5 rounded-pill bg-surface pr-3 pl-1.5 text-caption font-semibold text-fg-2 hover:bg-hover hover:text-fg">
            <Icon name="chevL" size="s" />
            {back.label}
          </Link>
        )}
        <h1 className="flex min-h-11 items-center text-hero leading-[1.2] font-extrabold tracking-[-0.04em] wrap-anywhere max-tablet:text-[26px]">{title}</h1>
        {parts.length > 0 && (
          <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-body text-fg-2 max-tablet:mt-1 max-tablet:text-caption">
            {parts.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
