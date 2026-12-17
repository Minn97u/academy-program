"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { SettingsProvider } from "@/shared/lib/settings";
import { BrandLogo } from "@/shared/ui/BrandLogo";
import { Icon, type IconName } from "@/shared/ui/Icon";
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

type NavLinkProps = { href: string; title: string; tone: Tone; onClick: () => void; children: React.ReactNode };

function ActiveLink({ href, tone, ...rest }: NavLinkProps) {
  const pathname = usePathname();
  const on = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  return <Link href={href} className={`nav tone-${tone}${on ? " on" : ""}`} aria-current={on ? "page" : undefined} {...rest} />;
}

/** usePathname은 런타임 값이라 Suspense로 감싸 셸 프리렌더를 막지 않게 한다. */
function NavLink(props: NavLinkProps) {
  const { tone, ...link } = props;
  return (
    <Suspense fallback={<Link className={`nav tone-${tone}`} {...link} />}>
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
      <div className="app" onKeyDown={(event) => {
        if (mobileOpen && event.key === "Escape") closeMobileMenu();
      }}>
        <a className="skip-link" href="#main">본문으로 건너뛰기</a>
        {mobileOpen && <button type="button" className="scrim" onClick={closeMobileMenu} tabIndex={-1} aria-label="메뉴 닫기" />}
        <aside ref={sidebar} id="app-sidebar" className={`sb${collapsed ? " collapsed" : ""}${mobileOpen ? " mopen" : ""}`}>
          <Link href="/" className="brand" onClick={() => setMobileOpen(false)} aria-label={BRAND}>
            <span className="brand-mark"><BrandLogo variant="sidebar" label="" /></span>
            <span className="brand-name ell">{BRAND}</span>
          </Link>
          <nav className="primary-nav" id="primary-nav" aria-label="주 메뉴">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.href} href={item.href} title={item.label} tone={item.tone} onClick={() => setMobileOpen(false)}>
                <span className="nav-ic"><Icon name={item.icon} /></span>
                <span className="lbl">{item.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="sb-foot">
            <NavLink href="/settings" title="설정" tone="neutral" onClick={() => setMobileOpen(false)}>
              <span className="nav-ic"><Icon name="settings" /></span>
              <span className="lbl">설정</span>
            </NavLink>
            <button type="button" className="nav tone-neutral hide-m" aria-expanded={!collapsed} aria-controls="primary-nav" onClick={() => setCollapsed(!collapsed)} title={collapsed ? "사이드바 펼치기" : "사이드바 접기"}>
              <span className="nav-ic"><Icon name="panel" /></span>
              <span className="lbl">{collapsed ? "사이드바 펼치기" : "사이드바 접기"}</span>
            </button>
          </div>
        </aside>

        <div className="main">
          <header className="hdr">
            <button ref={menuTrigger} type="button" className="btn btn-s btn-icon" onClick={() => mobileOpen ? closeMobileMenu() : setMobileOpen(true)} aria-label={mobileOpen ? "메뉴 닫기" : "메뉴 열기"} aria-expanded={mobileOpen} aria-controls="app-sidebar">
              <Icon name="menu" />
            </button>
            <span className="brand-name ell">{BRAND}</span>
          </header>
          <main id="main" tabIndex={-1} className="content" onFocus={() => { if (mobileOpen) setMobileOpen(false); }}>{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}
