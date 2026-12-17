// 백엔드 호출 공통. Nest 전역 인터셉터가 { success, data } / { success:false, message }로 감싸므로 여기서 풀어준다.
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** 사용자에게 보여줄 오류 문구. 서버가 보낸 메시지가 없으면 fallback을 쓴다. */
export const errorMessage = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export function request<T>(method: Method, path: string, body?: unknown, authorization?: string): Promise<T> {
  return send<T>(path, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(authorization ? { Authorization: authorization } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/** 파일 업로드(multipart). Content-Type은 브라우저가 boundary와 함께 붙이므로 직접 넣지 않는다. */
export function upload<T>(path: string, form: FormData): Promise<T> {
  return send<T>(path, { method: "POST", body: form });
}

async function send<T>(path: string, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, init);
  } catch {
    throw new ApiError(0, "서버에 연결할 수 없어요");
  }
  const json = (await res.json().catch(() => null)) as
    | { success: true; data: T }
    | { success: false; message: string }
    | null;
  if (!json) throw new ApiError(res.status || 500, "서버 응답을 읽을 수 없어요");
  if (!json.success) throw new ApiError(res.status, json.message);
  return json.data;
}

export function qs(params: Record<string, string | number | undefined | null>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}
