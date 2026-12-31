# academy-program-front

Next.js 16 (App Router) + React 19 + Tailwind CSS 4. 스타일은 모두 Tailwind 유틸리티로 쓴다. CSS 모듈이나 전역 클래스는 두지 않는다. 디자인 토큰은 `src/app/tokens.css`의 `@theme`에 있고, 그대로 유틸리티가 된다(`bg-brand`, `text-fg-2`, `rounded-card`, `max-tablet:`…). 다이얼로그·셀렉트·달력 같은 기본 컴포넌트는 shadcn/ui(Base UI) 기반의 `src/shared/ui/kit`을 쓴다.

## 실행

```bash
pnpm install
pnpm dev     # http://localhost:3000
```

개발 중 `/api/*` 요청은 `next.config.ts`의 rewrite로 `http://localhost:4200`(백엔드)에 프록시된다. 배포 시에는 `API_BASE_URL` 환경 변수로 지정한다.

## 구조

```
src/
  app/                 라우트만 둔다. page.tsx는 `@/features/<도메인>`의 페이지 컴포넌트를 렌더한다
    globals.css        Tailwind·shadcn 불러오기, 폰트, base 층
    tokens.css         디자인 토큰(@theme)
  features/<도메인>/    home · classes · students · exams · attendance · settings
    index.ts           밖으로 내보내는 것(페이지, 다른 도메인이 쓰는 컴포넌트). 다른 곳은 이 파일로만 가져온다
    ui/                React 컴포넌트
    lib/               React에 의존하지 않는 도메인 로직
  shared/
    api/               request(), api.* 엔드포인트
    hooks/             useQuery, useToday, useSettings
    lib/               date, format, route-id, cn
    layout/            AppShell(사이드바·헤더)
    types/             백엔드 응답 모델
    ui/                Card, Badge, Input, Field, Notice, Meta, Icon, Modal, ConfirmDialog, PageHead, DataTable, DatePicker, controls, toast
      kit/             shadcn/ui 컴포넌트 (button, dialog, select, popover, calendar, tabs…)
```

규칙: 파일 이름은 kebab-case. 같은 폴더는 `./`, 그 밖은 `@/` 경로로 가져온다. 조건부 클래스는 `cn()`으로 합친다.

## 스크립트

| 명령 | 설명 |
| --- | --- |
| `pnpm dev` | 개발 서버 |
| `pnpm build` / `pnpm start` | 프로덕션 빌드 / 실행 |
| `pnpm lint` | ESLint |
