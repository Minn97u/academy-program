import { createCn } from "cn/config";

/**
 * 클래스 합치기(clsx + tailwind-merge 방식). tokens.css에서 새로 만든 글자 크기·모서리·그림자 이름을 알려 줘야
 * `text-caption text-fg-2`를 색끼리 충돌로 보고 앞의 것을 지우는 일이 없다. tokens.css를 바꾸면 여기도 맞춘다.
 */
export const cn = createCn({
  extend: {
    theme: {
      text: ["caption", "body", "md", "title", "display", "hero"],
      radius: ["chip", "control", "card", "panel", "pill"],
      shadow: ["overlay"],
      ease: ["out", "drawer", "spring"],
    },
  },
});
