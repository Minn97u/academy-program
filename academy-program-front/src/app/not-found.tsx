import Link from "next/link";

/** 없는 주소이거나 주소의 번호가 올바르지 않을 때 보여준다. 모든 페이지에 함께 실리므로 서버 컴포넌트로 둔다. */
export default function NotFound() {
  return (
    <div className="page">
      <div className="card empty">
        <p className="empty-t">페이지를 찾을 수 없어요</p>
        <p className="small muted">주소가 정확한지 확인해 주세요. 주소 뒤에 다른 글자가 붙어 있으면 열리지 않아요.</p>
        <div className="row gap8 wrap" style={{ justifyContent: "center" }}>
          <Link href="/" className="btn btn-p">
            홈으로
          </Link>
          <Link href="/exams" className="btn btn-g">
            시험 관리
          </Link>
        </div>
      </div>
    </div>
  );
}
