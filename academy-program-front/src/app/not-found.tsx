import Link from "next/link";
import { Card } from "@/shared/ui/card";
import { Empty } from "@/shared/ui/controls";
import { buttonVariants } from "@/shared/ui/kit/button";

/** 없는 주소이거나 주소의 번호가 올바르지 않을 때 보여준다. 모든 페이지에 함께 실리므로 서버 컴포넌트로 둔다. */
export default function NotFound() {
  return (
    <Card>
      <Empty
        title="페이지를 찾을 수 없어요"
        desc="주소가 정확한지 확인해 주세요. 주소 뒤에 다른 글자가 붙어 있으면 열리지 않아요."
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link href="/" className={buttonVariants()}>
              홈으로
            </Link>
            <Link href="/exams" className={buttonVariants({ variant: "ghost" })}>
              시험 관리
            </Link>
          </div>
        }
      />
    </Card>
  );
}
