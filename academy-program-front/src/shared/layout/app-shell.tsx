"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { SettingsProvider } from "@/shared/hooks/use-settings";
import { cn } from "@/shared/lib/utils";
import { BrandLogo } from "@/shared/ui/brand-logo";
import { Icon, type IconName } from "@/shared/ui/icon";
import { Button } from "@/shared/ui/kit/button";
import { ToastProvider } from "@/shared/ui/toast";

/** 서비스 이름. 사이드바와 모바일 상단바에 보인다. */
const BRAND = "Oreum";

type Tone = "orange" | "green" | "sky" | "lilac" | "yellow" | "neutral";

/** 메뉴마다 고유 색을 준다. 색 값은 tokens.css의 .tone-* 에 있다. */
const NAV_ITEMS: { href: string; label: string; icon: IconName; tone: Tone }[] = [
  { href: "/", label: "홈", icon: "home", tone: "orange" },
  { href: "/attendance", label: "출결 관리", icon: "calcheck", tone: "green" },
  { href: "/classes", label: "내 정규반", icon: "layers", tone: "sky" },
  { href: "/students", label: "학생 관리", icon: "users", tone: "lilac" },
  { href: "/exams", label: "시험 관리", icon: "file", tone: "yellow" },
];

/** 메뉴 한 줄. 접힌 사이드바(데스크톱·태블릿 폭)에서는 아이콘만 가운데로 남는다. 모바일 드로어는 접힘 상태를 무시한다. */
const navClass = (on: boolean) =>
  cn(
    "group/nav flex min-h-12 w-full items-center gap-3 rounded-card px-1.5 transition-[background-color] duration-(--motion-fast) tablet:group-data-[collapsed=true]/sb:justify-center tablet:group-data-[collapsed=true]/sb:p-0",
    on ? "bg-tone-soft font-extrabold text-fg" : "font-semibold text-fg-2 hover:bg-hover hover:text-fg",
  );

const NAV_IC =
  "grid size-9 flex-none place-items-center rounded-control bg-tone-soft text-tone-ink [transition:transform_var(--motion-press)_var(--ease-spring),background-color_var(--motion-fast),color_var(--motion-fast)] group-aria-[current=page]/nav:bg-tone group-aria-[current=page]/nav:text-ink group-active/nav:scale-88 motion-reduce:group-active/nav:scale-100";

const LBL = "tablet:group-data-[collapsed=true]/sb:hidden";

const BRAND_NAME = "truncate text-title font-extrabold tracking-[-0.03em]";

type NavLinkProps = { href: string; title: string; tone: Tone; onClick: () => void; children: React.ReactNode };

function ActiveLink({ href, tone, ...rest }: NavLinkProps) {
  const pathname = usePathname();
  const on = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  return <Link href={href} className={cn(navClass(on), `tone-${tone}`)} aria-current={on ? "page" : undefined} {...rest} />;
}

/** usePathname은 런타임 값이라 Suspense로 감싸 셸 프리렌더를 막지 않게 한다. */
function NavLink(props: NavLinkProps) {
  const { tone, ...link } = props;
  return (
    <Suspense fallback={<Link className={cn(navClass(false), `tone-${tone}`)} {...link} />}>
      <ActiveLink {...props} />
    </Suspense>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <SettingsProvider>
      <Shell>{children}</Shell>
    </SettingsProvider>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const activeLink = sidebar.current?.querySelector<HTMLElement>("nav a[aria-current]");
    (activeLink ?? sidebar.current?.querySelector<HTMLElement>("nav a"))?.focus();
  }, [mobileOpen]);

  function closeMobileMenu() {
    setMobileOpen(false);
    menuTrigger.current?.focus();
  }

  return (
    <ToastProvider>
      <div className="isolate flex min-h-screen print:block print:bg-white" onKeyDown={(event) => {
        if (mobileOpen && event.key === "Escape") closeMobileMenu();
      }}>
        <a className="fixed top-2 left-2 z-100 -translate-y-[200%] rounded-pill bg-ink px-4 py-2.5 font-bold text-on-ink focus-visible:translate-y-0" href="#main">본문으로 건너뛰기</a>
        {mobileOpen && <button type="button" className="fixed inset-0 z-29 bg-scrim print:hidden" onClick={closeMobileMenu} tabIndex={-1} aria-label="메뉴 닫기" />}
        <aside ref={sidebar} id="app-sidebar" data-collapsed={collapsed}
          className={cn(
            "group/sb print:hidden sticky top-(--shell-gap) z-30 my-(--shell-gap) ml-(--shell-gap) flex h-[calc(100dvh-var(--shell-gap)*2)] w-(--sb-w) flex-none basis-(--sb-w) flex-col overflow-y-auto rounded-panel bg-surface px-3 pt-5 pb-3 tablet:data-[collapsed=true]:w-[68px] tablet:data-[collapsed=true]:basis-[68px]",
            // 태블릿 이하: 왼쪽에서 밀려 나오는 드로어. 닫힌 동안은 포커스도 받지 않게 visibility도 함께 전환한다.
            "max-tablet:fixed max-tablet:inset-y-0 max-tablet:left-0 max-tablet:m-0 max-tablet:h-auto max-tablet:w-[264px] max-tablet:basis-auto max-tablet:rounded-l-none max-tablet:transition-[transform,visibility] max-tablet:duration-(--motion-dialog) max-tablet:ease-drawer",
            mobileOpen ? "max-tablet:visible max-tablet:translate-x-0" : "max-tablet:invisible max-tablet:-translate-x-full",
          )}>
          <Link href="/" className="mb-7 flex items-center gap-2.5 px-1.5 tablet:group-data-[collapsed=true]/sb:justify-center tablet:group-data-[collapsed=true]/sb:px-0" onClick={() => setMobileOpen(false)} aria-label={BRAND}>
            <span className="grid size-9 flex-none place-items-center"><BrandLogo variant="sidebar" label="" className="block h-auto w-full" /></span>
            <span className={cn(BRAND_NAME, LBL)}>{BRAND}</span>
          </Link>
          <nav className="grid gap-1" id="primary-nav" aria-label="주 메뉴">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.href} href={item.href} title={item.label} tone={item.tone} onClick={() => setMobileOpen(false)}>
                <span className={NAV_IC}><Icon name={item.icon} /></span>
                <span className={LBL}>{item.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-1 pt-3">
            <NavLink href="/settings" title="설정" tone="neutral" onClick={() => setMobileOpen(false)}>
              <span className={NAV_IC}><Icon name="settings" /></span>
              <span className={LBL}>설정</span>
            </NavLink>
            <button type="button" className={cn(navClass(false), "tone-neutral max-tablet:hidden")} aria-expanded={!collapsed} aria-controls="primary-nav" onClick={() => setCollapsed(!collapsed)} title={collapsed ? "사이드바 펼치기" : "사이드바 접기"}>
              <span className={NAV_IC}><Icon name="panel" /></span>
              <span className={LBL}>{collapsed ? "사이드바 펼치기" : "사이드바 접기"}</span>
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-auto flex-col print:block">
          <header className="hidden print:hidden max-tablet:sticky max-tablet:top-0 max-tablet:z-20 max-tablet:flex max-tablet:min-h-14 max-tablet:items-center max-tablet:gap-3 max-tablet:bg-canvas max-tablet:px-(--content-x)">
            <Button ref={menuTrigger} type="button" variant="outline" size="icon" onClick={() => mobileOpen ? closeMobileMenu() : setMobileOpen(true)} aria-label={mobileOpen ? "메뉴 닫기" : "메뉴 열기"} aria-expanded={mobileOpen} aria-controls="app-sidebar">
              <Icon name="menu" />
            </Button>
            <span className={BRAND_NAME}>{BRAND}</span>
          </header>
          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1600px] px-(--content-x) pt-9 pb-16 outline-none max-tablet:pt-3 max-tablet:pb-12 print:m-0 print:max-w-none print:p-0" onFocus={() => { if (mobileOpen) setMobileOpen(false); }}>{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}
