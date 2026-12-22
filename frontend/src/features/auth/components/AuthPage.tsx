import type { ReactNode } from 'react';

/** The narrow page of an account form or link: its heading, an optional line, then the form. */
export function AuthPage({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-8 px-4 py-12">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {lead ? <p className="text-sm leading-6 text-muted-foreground">{lead}</p> : null}
      </div>
      {children}
    </div>
  );
}
