"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { SettingsProvider, useSettings } from "@/shared/lib/settings";
import { BrandIcon, type BrandIconName } from "@/shared/ui/BrandIcon";
import { BrandLogo } from "@/shared/ui/BrandLogo";
import { Icon } from "@/shared/ui/Icon";
import { ToastProvider } from "@/shared/ui/toast";

const NAV_ITEMS: { href: string; label: string; icon: BrandIconName }[] = [
  { href: "/", label: "홈", icon: "dashboard" },
  { href: "/attendance", label: "출결 관리", icon: "attendance" },
  { href: "/classes", label: "정규반 관리", icon: "classes" },
  { href: "/students", label: "학생 관리", icon: "students" },
  { href: "/exams", label: "시험 관리", icon: "test" },
];

type NavLinkProps = { href: string; title: string; onClick: () => void; children: React.ReactNode };

function ActiveLink({ href, ...rest }: NavLinkProps) {
  const pathname = usePathname();
  const on = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  return <Link href={href} className={`nav${on ? " on" : ""}`} aria-current={on ? "page" : undefined} {...rest} />;
}

/** usePathname은 런타임 값이라 Suspense로 감싸 셸 프리렌더를 막지 않게 한다. */
function NavLink(props: NavLinkProps) {
  return (
    <Suspense fallback={<Link className="nav" {...props} />}>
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

  const { data: settings } = useSettings();
  const academy = settings?.academyName || "학원 관리";

  return (
    <ToastProvider>
      <div className="app" onKeyDown={(event) => {
        if (mobileOpen && event.key === "Escape") closeMobileMenu();
      }}>
        {mobileOpen && <button type="button" className="scrim" onClick={closeMobileMenu} tabIndex={-1} aria-label="메뉴 닫기" />}
        <aside ref={sidebar} id="app-sidebar" className={`sb${collapsed ? " collapsed" : ""}${mobileOpen ? " mopen" : ""}`}>
          <Link href="/" className="brand" onClick={() => setMobileOpen(false)} aria-label={academy}>
            <BrandLogo variant="sidebar" label="" />
            <span className="brand-name ell">{academy}</span>
          </Link>
          <nav className="primary-nav" id="primary-nav" aria-label="주 메뉴">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.href} href={item.href} title={item.label} onClick={() => setMobileOpen(false)}>
                <BrandIcon name={item.icon} size={18} />
                <span className="lbl">{item.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="sb-foot">
            <NavLink href="/settings" title="설정" onClick={() => setMobileOpen(false)}>
              <Icon name="settings" />
              <span className="lbl">설정</span>
            </NavLink>
            <button type="button" className="nav hide-m" aria-expanded={!collapsed} aria-controls="primary-nav" onClick={() => setCollapsed(!collapsed)} title={collapsed ? "사이드바 펼치기" : "사이드바 접기"}>
              <Icon name="panel" />
              <span className="lbl">{collapsed ? "사이드바 펼치기" : "사이드바 접기"}</span>
            </button>
          </div>
        </aside>

        <div className="main">
          <header className="hdr">
            <button ref={menuTrigger} type="button" className="btn btn-s btn-icon" onClick={() => mobileOpen ? closeMobileMenu() : setMobileOpen(true)} aria-label={mobileOpen ? "메뉴 닫기" : "메뉴 열기"} aria-expanded={mobileOpen} aria-controls="app-sidebar">
              <Icon name="menu" />
            </button>
            <Link href="/" className="row gap8 header-brand">
              <BrandLogo variant="compact" label="" />
              <span className="brand-name ell">{academy}</span>
            </Link>
          </header>
          <main className="content" onFocus={() => { if (mobileOpen) setMobileOpen(false); }}>{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}
