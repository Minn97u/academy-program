import { Suspense } from "react";
import { ExamDetailPage } from "@/features/exams/ExamDetailPage";
import { routeId } from "@/shared/lib/route-id";
import { Loading } from "@/shared/ui/controls";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ tab?: string | string[] }>;

async function Detail({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  const value = Array.isArray(tab) ? tab[0] : tab;
  return <ExamDetailPage id={routeId(id)} initialTab={value === "paper" || value === "results" ? value : "entry"} />;
}

export default function Page({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <Suspense fallback={<Loading />}>
      <Detail params={params} searchParams={searchParams} />
    </Suspense>
  );
}
