import { Suspense } from "react";
import { ExamNewPage } from "@/features/exams/ExamNewPage";
import { Loading } from "@/shared/ui/controls";

type SearchParams = Promise<{ classId?: string | string[]; exam?: string | string[]; done?: string | string[] }>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const positiveInt = (v: string | string[] | undefined) => {
  const n = Number(first(v));
  return Number.isInteger(n) && n > 0 ? n : undefined;
};

async function New({ searchParams }: { searchParams: SearchParams }) {
  const { classId, exam, done } = await searchParams;
  return <ExamNewPage classId={positiveInt(classId)} examId={positiveInt(exam)} done={first(done) === "1"} />;
}

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<Loading />}>
      <New searchParams={searchParams} />
    </Suspense>
  );
}
