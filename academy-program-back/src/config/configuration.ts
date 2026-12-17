/**
 * 환경 변수(.env)를 앱 설정 객체로 매핑한다. `ConfigService.get('cors.origin')`처럼 꺼내 쓴다.
 */
export default () => ({
  port: Number(process.env.PORT ?? 4200),
  database: { url: process.env.DATABASE_URL ?? '' },
  cors: {
    origin: (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
  },
  // 시험지 문항 분석·리포트 코멘트 초안에 쓰는 OpenAI. 키가 비어 있으면 분석 요청이 안내 문구와 함께 실패한다.
  openai: {
    apiKey: process.env.OPENAI_API_KEY ?? '',
    model: process.env.OPENAI_MODEL ?? 'gpt-6.2-sol',
  },
  // 시험지 원본 파일을 두는 디렉터리(실행 위치 기준 상대 경로 가능).
  upload: { dir: process.env.UPLOAD_DIR ?? 'uploads' },
});
