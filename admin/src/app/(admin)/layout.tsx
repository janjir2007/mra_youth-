import { Suspense } from "react";
import { FullScreen, Shell } from "@/components/shell";
import { Loading } from "@/components/states";

// Shell renders only in the browser (the token is in localStorage); pages read filters from the URL.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <FullScreen>
          <Loading />
        </FullScreen>
      }
    >
      <Shell>
        <Suspense fallback={<Loading />}>{children}</Suspense>
      </Shell>
    </Suspense>
  );
}
