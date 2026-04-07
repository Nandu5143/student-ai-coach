import { Suspense } from "react";
import LoginForm from "./LoginForm";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <section className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <p className="text-sm text-zinc-500">Loading…</p>
        </section>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
