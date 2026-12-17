# academy-program-front

Next.js 16 (App Router) + React 19 + Tailwind CSS 4. 디자인 토큰(`src/app/tokens.css`)과 디자인 시스템 CSS(`src/app/globals.css`)를 쓰고, 다이얼로그·셀렉트·달력 같은 기본 컴포넌트는 shadcn/ui(Base UI) 기반의 `src/shared/ui/kit`을 쓴다.

## 실행

```bash
pnpm install
pnpm dev     # http://localhost:3000
```

개발 중 `/api/*` 요청은 `next.config.ts`의 rewrite로 `http://localhost:4200`(백엔드)에 프록시된다. 배포 시에는 `API_BASE_URL` 환경 변수로 지정한다.

## 구조

```
src/
  app/                 라우트 (page.tsx는 features의 페이지 컴포넌트를 렌더만 한다)
  features/
    shell/             AppShell(사이드바·헤더)
    home/ classes/ students/ exams/ attendance/ settings/
  shared/
    api/               request(), api.* 엔드포인트
    lib/               date, format, useQuery, useToday
    types/             백엔드 응답 모델
    ui/                Icon, Modal, ConfirmDialog, PageHead, Field, DataTable, DatePicker, controls(Dropdown·Seg·Tabs·Chips·Empty…), toast
      kit/             shadcn/ui 컴포넌트 (dialog, select, popover, calendar, tabs…)
```

## 스크립트

| 명령 | 설명 |
| --- | --- |
| `pnpm dev` | 개발 서버 |
| `pnpm build` / `pnpm start` | 프로덕션 빌드 / 실행 |
| `pnpm lint` | ESLint |
