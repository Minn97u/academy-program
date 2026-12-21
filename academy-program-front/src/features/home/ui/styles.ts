// 홈 카드들이 함께 쓰는 모양. 카드끼리 머리·행 높이와 여백이 같아야 구분선이 나란히 맞는다.

/** 홈 카드. 카드 폭이 좁아질 때를 container query로 알아야 해서 `@container`다. */
export const SECTION = "flex flex-col overflow-hidden @container";
/** 카드 머리. 좌우 여백은 아래 행과 같게 둔다. */
export const SECTION_HEAD = "gap-3 border-b border-line px-5 py-4 max-phone:gap-x-2 max-phone:px-3";
/** 글자만 있는 버튼은 안쪽 여백(sm 13px)만큼 당겨, 화살표가 아래 행의 오른쪽 끝과 한 줄에 오게 한다. */
export const HEAD_BUTTON = "-mr-[13px]";
export const ROW = "grid min-h-[77px] items-center gap-3 px-5 py-4 [&+&]:border-t [&+&]:border-line max-phone:gap-x-2 max-phone:px-3";
export const ITEM_TITLE = "font-semibold wrap-anywhere";
export const ITEM_META = "text-caption text-fg-2";
export const META_GROUP = "flex flex-wrap gap-x-3";
