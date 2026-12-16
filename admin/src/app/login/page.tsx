import type { Metadata } from "next";
import { Suspense } from "react";
import { FullScreen } from "@/components/shell";
import { Loading } from "@/components/states";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Нэвтрэх" };

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <FullScreen>
          <Loading />
        </FullScreen>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
