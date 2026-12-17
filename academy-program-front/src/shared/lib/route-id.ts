import { notFound } from "next/navigation";

/** URL의 id 구간을 양의 정수로 바꾼다. 숫자가 아니면(주소 뒤에 다른 글자가 붙은 경우 등) not-found 화면으로 보낸다. */
export function routeId(value: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) notFound();
  return n;
}
