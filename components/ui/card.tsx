"use client";
import { type ReactNode } from "react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5 ${className}`}
    >
      {children}
    </div>
  );
}
