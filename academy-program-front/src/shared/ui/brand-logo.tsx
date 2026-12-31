import Image from "next/image";

const logos = {
  main: { file: "logo.webp", width: 216, height: 155 },
  login: { file: "logo.webp", width: 144, height: 103 },
  sidebar: { file: "logo-sidebar.webp", width: 22, height: 16 },
  compact: { file: "logo-flat.svg", width: 20, height: 14 },
};

export function BrandLogo({ variant = "main", label = "Math", className }: {
  variant?: keyof typeof logos;
  label?: string;
  className?: string;
}) {
  const { file, width, height } = logos[variant];

  return (
    <Image
      className={className}
      src={`/math-brand/brand/${file}`}
      alt={label}
      width={width}
      height={height}
      loading={variant === "sidebar" || variant === "compact" ? "eager" : undefined}
      unoptimized
    />
  );
}
