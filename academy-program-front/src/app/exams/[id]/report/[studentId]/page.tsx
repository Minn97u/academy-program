import { Suspense } from "react";
import { ExamReportPage } from "@/features/exams/ExamReportPage";
import { routeId } from "@/shared/lib/route-id";
import { Loading } from "@/shared/ui/controls";

type Params = Promise<{ id: string; studentId: string }>;

async function Report({ params }: { params: Params }) {
  const { id, studentId } = await params;
  return <ExamReportPage examId={routeId(id)} studentId={routeId(studentId)} />;
}

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Loading />}>
      <Report params={params} />
    </Suspense>
  );
}
