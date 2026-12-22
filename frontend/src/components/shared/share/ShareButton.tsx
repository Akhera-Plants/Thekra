'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { AtSign, Check, Copy, Globe, ImageDown, ImageUp, Link2, MessageCircle, Send, Share2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/shared/kit/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { env } from '@/lib/env';
import { canonicalUrl } from '@/lib/seo';
import { prepareShareImage, type PreparedShareImage } from '@/lib/share/render-image';
import { shareIntents, shareText, type SharePayload } from '@/lib/share/share-text';
import { cn } from '@/lib/utils';

export interface ShareButtonProps {
  payload: SharePayload;
  /** Canonical page of the text, without the locale prefix (e.g. `/quotes/<id>`). */
  path: string;
  /** Download name without extension. */
  fileName: string;
  /** `kit`: quiet icon button of the quote cards. `site`: the home page's `.icon-button`. */
  appearance?: 'kit' | 'site';
  className?: string;
}

const noSubscription = () => () => {};

function subscribeCoarsePointer(onChange: () => void) {
  const query = window.matchMedia('(pointer: coarse)');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** `navigator.share` exists (false during SSR and hydration). */
function useCanNativeShare(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    () => false,
  );
}

/** The system sheet takes a PNG file (most phones; not every desktop browser). */
function useCanShareFiles(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => {
      if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function') return false;
      try {
        return navigator.canShare({ files: [new File([''], 'thekra.png', { type: 'image/png' })] });
      } catch {
        return false;
      }
    },
    () => false,
  );
}

/** Touch-first device: the menu keeps only the text and the image, without the sites and the link. */
function useCoarsePointer(): boolean {
  return useSyncExternalStore(
    subscribeCoarsePointer,
    () => window.matchMedia('(pointer: coarse)').matches,
    () => false,
  );
}

function shareOrigin(): string {
  return env.PUBLIC_SITE_ORIGIN ?? window.location.origin;
}

type ImageState = 'pending' | 'fits' | 'too-long' | 'error';

/**
 * Share action for one public text. The menu opens on the two choices first (owner round 7: «as text or as image»):
 * the text through the system sheet (or copied, where there is none) and the image, shared through the sheet where it
 * takes files, or downloaded (owner, 2026-12-22). Touch devices with the sheet stop there; elsewhere WhatsApp, Telegram, X, Facebook and copy link follow. The image
 * choice shows unless the whole text is known not to fit the image at a readable size.
 */
export function ShareButton({
  payload,
  path,
  fileName,
  appearance = 'kit',
  className,
}: ShareButtonProps) {
  const t = useTranslations('share');
  const uiLocale = useLocale() === 'en' ? 'en' : 'ar';
  const canNative = useCanNativeShare();
  const canShareFiles = useCanShareFiles();
  const coarse = useCoarsePointer();
  const nativeFirst = canNative && coarse;

  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [copied, setCopied] = useState(false);
  const [image, setImage] = useState<{ key: string; state: ImageState } | null>(null);
  const prepared = useRef<{ key: string; promise: Promise<PreparedShareImage> } | null>(null);
  const drawn = useRef<{ key: string; promise: Promise<Blob> } | null>(null);
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const imageKey = useMemo(
    () => [uiLocale, payload.bodyFace, payload.heading, payload.body, ...payload.attribution].join('\n'),
    [uiLocale, payload],
  );

  useEffect(
    () => () => {
      if (statusTimer.current) clearTimeout(statusTimer.current);
    },
    [],
  );

  const announce = useCallback((message: string, success = false) => {
    if (statusTimer.current) clearTimeout(statusTimer.current);
    setStatus(message);
    setCopied(success);
    statusTimer.current = setTimeout(() => {
      setStatus('');
      setCopied(false);
    }, 2500);
  }, []);

  const urlNow = useCallback(() => canonicalUrl(uiLocale, path, shareOrigin()), [uiLocale, path]);

  const prepareImage = useCallback((): Promise<PreparedShareImage> => {
    if (prepared.current?.key === imageKey) return prepared.current.promise;
    const host = new URL(shareOrigin()).host;
    const promise = prepareShareImage(payload, { uiLocale, siteName: payload.title, host });
    prepared.current = { key: imageKey, promise };
    setImage({ key: imageKey, state: 'pending' });
    promise.then(
      (result) => setImage({ key: imageKey, state: result.layout.fits ? 'fits' : 'too-long' }),
      () => setImage({ key: imageKey, state: 'error' }),
    );
    return promise;
  }, [imageKey, payload, uiLocale]);

  const warmImage = useCallback(() => {
    void prepareImage().catch(() => undefined);
  }, [prepareImage]);

  /** The PNG, drawn once per text. Drawn when the menu opens, so the sheet can open while the tap still counts. */
  const imageBlob = useCallback((): Promise<Blob> => {
    if (drawn.current?.key === imageKey) return drawn.current.promise;
    const promise = prepareImage().then((ready) => {
      if (!ready.layout.fits) throw new Error('text too long for the image');
      return ready.draw();
    });
    drawn.current = { key: imageKey, promise };
    return promise;
  }, [imageKey, prepareImage]);

  const shareNative = useCallback(async () => {
    try {
      await navigator.share({ title: payload.title, text: shareText(payload), url: urlNow() });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      // The sheet failed (no permission, unsupported data): the text is copied instead.
      try {
        if (!navigator.clipboard) throw new Error('clipboard unavailable');
        await navigator.clipboard.writeText(shareText(payload, urlNow()));
        announce(t('textCopied'), true);
      } catch {
        announce(t('copyFailed'));
      }
    }
  }, [announce, payload, t, urlNow]);

  const copy = useCallback(
    async (value: string, done: string) => {
      try {
        if (!navigator.clipboard) throw new Error('clipboard unavailable');
        await navigator.clipboard.writeText(value);
        announce(done, true);
      } catch {
        announce(t('copyFailed'));
      }
    },
    [announce, t],
  );

  /** The PNG, or null once the failure has been said. */
  const readyImage = useCallback(async (): Promise<Blob | null> => {
    try {
      return await imageBlob();
    } catch {
      toast.error(t('imageFailed'));
      return null;
    }
  }, [imageBlob, t]);

  const saveImage = useCallback((blob: Blob) => {
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = `${fileName}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    toast.success(t('imageSaved'));
  }, [fileName, t]);

  const downloadImage = useCallback(async () => {
    const blob = await readyImage();
    if (blob) saveImage(blob);
  }, [readyImage, saveImage]);

  /** The image through the system sheet; a refused sheet downloads it instead. */
  const shareImage = useCallback(async () => {
    const blob = await readyImage();
    if (!blob) return;
    try {
      await navigator.share({ files: [new File([blob], `${fileName}.png`, { type: 'image/png' })], title: payload.title });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      saveImage(blob);
    }
  }, [fileName, payload.title, readyImage, saveImage]);

  const onOpenChange = useCallback(
    (next: boolean) => {
      if (next) void imageBlob().catch(() => undefined);
      setOpen(next);
    },
    [imageBlob],
  );

  const TriggerIcon = copied ? Check : Share2;
  // Offered until the text is known not to fit (or the drawing failed); a tap while it is measured waits for it.
  const imageState = image?.key === imageKey ? image.state : 'pending';
  const imageOffered = imageState === 'fits' || imageState === 'pending';
  // Links are built only while the menu is open (client only, after a user action).
  const url = open ? urlNow() : '';
  const intents = open ? shareIntents(payload, url) : null;
  const itemClass = 'min-h-10 gap-2.5 px-2.5 text-[0.9375rem]';

  return (
    <>
      <DropdownMenu open={open} onOpenChange={onOpenChange}>
        <DropdownMenuTrigger asChild onPointerEnter={warmImage} onFocus={warmImage}>
          {appearance === 'site' ? (
            <button
              type="button"
              className={cn('icon-button save-button', className)}
              aria-label={t('button')}
              title={t('button')}
            >
              <TriggerIcon className="size-[19px]" aria-hidden />
            </button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              icon={<TriggerIcon aria-hidden />}
              aria-label={t('button')}
              title={t('button')}
              className={cn(
                'size-11 text-muted-foreground hover:text-foreground md:size-11',
                className,
              )}
            />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-52">
          {intents ? (
            <>
              {canNative ? (
                <DropdownMenuItem className={itemClass} onSelect={() => void shareNative()}>
                  <Share2 aria-hidden />
                  {t('shareText')}
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  className={itemClass}
                  onSelect={() => void copy(shareText(payload, url), t('textCopied'))}
                >
                  <Copy aria-hidden />
                  {t('copyText')}
                </DropdownMenuItem>
              )}
              {imageOffered && canShareFiles ? (
                <DropdownMenuItem className={itemClass} onSelect={() => void shareImage()}>
                  <ImageUp aria-hidden />
                  {t('shareImage')}
                </DropdownMenuItem>
              ) : null}
              {imageOffered ? (
                <DropdownMenuItem className={itemClass} onSelect={() => void downloadImage()}>
                  <ImageDown aria-hidden />
                  {t('downloadImage')}
                </DropdownMenuItem>
              ) : null}
              {nativeFirst ? null : (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className={itemClass}>
                    <a href={intents.whatsapp} target="_blank" rel="noopener noreferrer">
                      <MessageCircle aria-hidden />
                      {t('whatsapp')}
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className={itemClass}>
                    <a href={intents.telegram} target="_blank" rel="noopener noreferrer">
                      <Send aria-hidden />
                      {t('telegram')}
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className={itemClass}>
                    <a href={intents.x} target="_blank" rel="noopener noreferrer">
                      <AtSign aria-hidden />
                      {t('x')}
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className={itemClass}>
                    <a href={intents.facebook} target="_blank" rel="noopener noreferrer">
                      <Globe aria-hidden />
                      {t('facebook')}
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className={itemClass} onSelect={() => void copy(url, t('linkCopied'))}>
                    <Link2 aria-hidden />
                    {t('copyLink')}
                  </DropdownMenuItem>
                  {canNative ? (
                    <DropdownMenuItem
                      className={itemClass}
                      onSelect={() => void copy(shareText(payload, url), t('textCopied'))}
                    >
                      <Copy aria-hidden />
                      {t('copyText')}
                    </DropdownMenuItem>
                  ) : null}
                </>
              )}
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <span role="status" aria-live="polite" className="sr-only">
        {status}
      </span>
    </>
  );
}
