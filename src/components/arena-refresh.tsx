"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function ArenaRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 10000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
