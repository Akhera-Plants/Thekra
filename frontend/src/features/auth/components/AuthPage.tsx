import type { ReactNode } from 'react';

/** The narrow page of an account form or link: its heading, then the form. */
export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-8 px-4 py-12">
      <h1 className="text-center text-2xl font-semibold">{title}</h1>
      {children}
    </div>
  );
}
