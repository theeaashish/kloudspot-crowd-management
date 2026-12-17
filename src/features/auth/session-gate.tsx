"use client";

import { useSessionStatus } from "./hooks";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, type ReactNode } from "react";

export function SessionGate({
  route,
  children,
}: {
  route: "root" | "login" | "protected";
  children?: ReactNode;
}) {
  const session = useSessionStatus();
  const router = useRouter();
  const signedIn = typeof session === "number";
  const redirect =
    route === "root" || (route === "login" ? signedIn : !signedIn);

  useEffect(() => {
    if (session !== undefined && redirect) {
      router.replace(signedIn ? "/overview" : "/login");
    }
  }, [router, session, redirect, signedIn]);

  if (session === undefined || redirect) return null;
  return <Fragment key={session}>{children}</Fragment>;
}
