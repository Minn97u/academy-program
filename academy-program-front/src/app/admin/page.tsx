"use client";

import { useState } from "react";
import { ClassFormModal } from "@/features/classes/ClassFormModal";
import { PageHead } from "@/shared/ui/PageHead";
import { useToast } from "@/shared/ui/toast";

export default function AdminPage() {
  const [creating, setCreating] = useState(false);
  const toast = useToast();

  return (
    <div className="page stack gap20">
      <PageHead
        title="관리자"
        back={{ href: "/settings", label: "설정" }}
        action={<button type="button" className="btn btn-p" onClick={() => setCreating(true)}>정규반 등록</button>}
      />
      {creating && <ClassFormModal onClose={() => setCreating(false)} onSaved={(room) => {
        setCreating(false);
        toast(`'${room.name}' 반을 등록했어요`);
      }} />}
    </div>
  );
}
