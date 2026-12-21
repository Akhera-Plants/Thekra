'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { ListChecks, LockKeyhole, Plus } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { cleanOwnSinName, OWN_SIN_NAME_MAX } from '@thekra/practice-core';
import { DirectionalArrow } from '@/components/shared/DirectionalArrow';
import { ActionPair } from '@/components/shared/kit/action-pair';
import { Button } from '@/components/shared/kit/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useRouter } from '@/i18n/navigation';
import { formatDigits } from '@/lib/format/digits';
import { setPendingOwnSin } from '@/lib/practice/local-store';
import { z } from '@/lib/zod';

const LEAVE_SIN = '/practice/leave-sin';

interface OwnSinStartProps {
  /** The button's text; «ذنب آخر» when absent («إضافة أخرى» inside the chooser, as in «العادة»). */
  label?: string;
  /** Takes the name instead of opening «تخفَّف» (the chooser already on that page). */
  onName?: (name: string) => void;
  /** The field's text when the dialog opens. */
  initialName?: string;
  /** The list's sin under the typed name (spelling folded), if any (owner, round 8: S1). */
  findListed?: (name: string) => { slug: string; name: string } | null;
  /** Picks that listed sin instead of starting a private program under the same name. */
  onPick?: (slug: string) => void;
}

/**
 * «ذنب آخر» (owner 2026-12-11, as in the app), opposite the title of «تخفَّف من ذنب»: a dialog where the member names a
 * sin that is not in the list (1–40 characters) and starts a private program for it. The name goes to «تخفَّف» in memory
 * (`setPendingOwnSin`), never in the URL, a title or storage; from there the flow is the catalog one (a guest signs in
 * first, the privacy code opens or is created, «هل فيها حقٌّ لأحد من الناس؟»). The name is then kept only inside the
 * program, sealed on this device and in the account's vault.
 *
 * Inside «تخفَّف»'s own chooser (owner 2026-12-19) `onName` takes the name in place, and `initialName` (the search
 * text) fills the field. With `findListed` and `onPick` (round 8: S1) a name the list already has is shown as that sin,
 * and the main button picks it from the list instead of starting a private program.
 */
export function OwnSinStart({ label, onName, initialName = '', findListed, onPick }: OwnSinStartProps) {
  const t = useTranslations('sins.own');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const schema = useMemo(
    () => z.object({ name: z.string().refine((value) => cleanOwnSinName(value) !== null, { message: t('required') }) }),
    [t],
  );
  const form = useForm<{ name: string }>({ resolver: zodResolver(schema), defaultValues: { name: '' } });
  const typed = useWatch({ control: form.control, name: 'name' });
  const listed = onPick && findListed ? findListed(typed) : null;

  function handleOpenChange(next: boolean) {
    setOpen(next);
    form.reset({ name: next ? (cleanOwnSinName(initialName) ?? '') : '' });
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.stopPropagation();
    void form.handleSubmit(handleSubmit)(event);
  }

  function handleSubmit({ name }: { name: string }) {
    const cleaned = cleanOwnSinName(name);
    if (!cleaned) return;
    handleOpenChange(false);
    if (listed && onPick) {
      onPick(listed.slug);
      return;
    }
    if (onName) {
      onName(cleaned);
      return;
    }
    setPendingOwnSin(cleaned);
    router.push(LEAVE_SIN);
  }

  return (
    <>
      <Button variant="outline" icon={<Plus aria-hidden />} onClick={() => handleOpenChange(true)}>
        {label ?? t('button')}
      </Button>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-8">
            <DialogTitle className="leading-8">{t('title')}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            {/* React bubbles a portal's submit to the chooser's own form around this button: stop it here. */}
            <form onSubmit={handleFormSubmit} className="flex flex-col gap-4" noValidate>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="leading-7">{t('nameLabel')}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        dir="auto"
                        maxLength={OWN_SIN_NAME_MAX}
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck={false}
                        className="h-11"
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">{t('limit', { max: formatDigits(OWN_SIN_NAME_MAX) })}</p>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {listed ? (
                <p className="next-step !mt-0 flex items-start gap-2" role="status">
                  <ListChecks aria-hidden className="mt-1.5 size-4 shrink-0 text-primary-text" />
                  <span>{t('listed', { name: listed.name })}</span>
                </p>
              ) : (
                <p className="flex items-start gap-2 text-sm leading-7 text-muted-foreground">
                  <LockKeyhole aria-hidden className="mt-1.5 size-4 shrink-0 text-primary-text" />
                  <span>{t('privacy')}</span>
                </p>
              )}
              <ActionPair>
                <Button type="submit">
                  {listed ? t('pickListed') : t('start')} <DirectionalArrow />
                </Button>
                <Button variant="outline" tone="neutral" onClick={() => handleOpenChange(false)}>
                  {t('cancel')}
                </Button>
              </ActionPair>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
