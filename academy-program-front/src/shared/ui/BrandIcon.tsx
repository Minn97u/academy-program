import Image from "next/image";

export const BRAND_ICON_NAMES = [
  "dashboard", "analytics", "test", "math", "attendance",
  "students", "classes", "growth", "target", "trophy",
] as const;
export type BrandIconName = (typeof BRAND_ICON_NAMES)[number];

export function BrandIcon({ name, size = 16, label = "" }: {
  name: BrandIconName;
  size?: 16 | 18 | 24 | 48;
  label?: string;
}) {
  return (
    <Image
      className="brand-icon"
      src={`/math-brand/icons/${name}.webp`}
      alt={label}
      width={size}
      height={size}
      unoptimized
    />
  );
}
