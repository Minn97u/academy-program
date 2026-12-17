"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

/** 검정 알약 토스트. 색은 tokens.css의 잉크 색을 쓴다. */
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4 text-(--c-green)" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4 text-(--c-yellow)" />,
        error: <OctagonXIcon className="size-4 text-(--c-red)" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--c-ink)",
          "--normal-text": "var(--c-on-ink)",
          "--normal-border": "var(--c-ink)",
          "--border-radius": "var(--radius-pill)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast font-sans !w-fit !max-w-[calc(100vw-3rem)] !px-5 !shadow-(--shadow-overlay) ml-auto max-[600px]:mr-8",
          title: "!text-sm !font-bold",
          actionButton: "!rounded-full !bg-(--c-on-ink) !text-(--c-ink) !font-bold",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
