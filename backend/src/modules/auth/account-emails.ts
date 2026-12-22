import type { MailMessage } from '../mail/mail-transport.js';

export type AccountEmailKind =
  | 'verify'
  | 'reset'
  | 'passwordChanged'
  | 'confirmNewEmail'
  | 'emailChangeRequested'
  | 'emailChanged';

interface Copy {
  body: string;
  button: string;
  note: string;
}

interface AccountEmail {
  subject: string;
  /** Page of the site the button opens. */
  path: string;
  ar: Copy;
  en: Copy;
}

/** Plain and short. No name, no address, nothing about the account's content: a message can be read over a shoulder. */
const EMAILS: Record<AccountEmailKind, AccountEmail> = {
  verify: {
    subject: 'أكّد بريدك في ذكرى',
    path: '/verify-email',
    ar: {
      body: 'اضغط الزر لتؤكّد أن هذا البريد لك، فتسترجع به حسابك إن نسيت كلمة المرور.',
      button: 'أكّد بريدي',
      note: 'الرابط صالح 3 أيام ويعمل مرة واحدة، وإن لم تنشئ حسابًا في ذكرى فأهمل هذه الرسالة.',
    },
    en: {
      body: 'Press the button to confirm this email is yours, so you can recover your account if you forget your password.',
      button: 'Confirm my email',
      note: 'The link works once, for 3 days. If you did not create a Thekra account, ignore this message.',
    },
  },
  reset: {
    subject: 'كلمة مرور جديدة لحسابك في ذكرى',
    path: '/reset-password',
    ar: {
      body: 'طُلبت كلمة مرور جديدة لحسابك، فاضغط الزر لتكتبها.',
      button: 'اكتب كلمة مرور جديدة',
      note: 'الرابط صالح ساعة واحدة ويعمل مرة واحدة، وإن لم تطلبه فأهمل هذه الرسالة، وتبقى كلمة مرورك كما هي.',
    },
    en: {
      body: 'A new password was requested for your account. Press the button to choose it.',
      button: 'Choose a new password',
      note: 'The link works once, for one hour. If you did not ask for it, ignore this message; your password stays the same.',
    },
  },
  passwordChanged: {
    subject: 'تغيّرت كلمة مرور حسابك في ذكرى',
    path: '/forgot-password',
    ar: {
      body: 'تغيّرت كلمة مرور حسابك، وخرجت منه الأجهزة الأخرى كلها.',
      button: 'استرجع حسابي',
      note: 'إن كنت أنت من غيّرها فلا يلزمك شيء، وإن لم تكن أنت فاسترجع حسابك الآن.',
    },
    en: {
      body: 'Your account password was changed, and every other device was signed out.',
      button: 'Recover my account',
      note: 'If this was you, there is nothing to do. If it was not, recover your account now.',
    },
  },
  confirmNewEmail: {
    subject: 'أكّد بريدك الجديد في ذكرى',
    path: '/verify-email',
    ar: {
      body: 'اضغط الزر ليصير هذا البريد بريد حسابك في ذكرى، ويبقى البريد القديم إلى أن تؤكّد.',
      button: 'أكّد البريد الجديد',
      note: 'الرابط صالح 24 ساعة ويعمل مرة واحدة، وإن لم تطلبه فأهمل هذه الرسالة.',
    },
    en: {
      body: 'Press the button to make this the email of your Thekra account. The old one stays until you confirm.',
      button: 'Confirm the new email',
      note: 'The link works once, for 24 hours. If you did not ask for it, ignore this message.',
    },
  },
  emailChangeRequested: {
    subject: 'طُلب تغيير بريد حسابك في ذكرى',
    path: '/not-me',
    ar: {
      body: 'طُلب تغيير بريد حسابك إلى بريد آخر، ولا يتغيّر قبل أن يُؤكَّد البريد الجديد.',
      button: 'لم أكن أنا',
      note: 'إن كنت أنت من طلبه فلا يلزمك شيء، وإن لم تكن أنت فاضغط الزر خلال 7 أيام ليبقى بريدك وتخرج كل الأجهزة وتكتب كلمة مرور جديدة.',
    },
    en: {
      body: 'A change of your account email was requested. It does not change until the new email is confirmed.',
      button: 'It was not me',
      note: 'If this was you, there is nothing to do. If it was not, press the button within 7 days to keep your email, sign out every device and choose a new password.',
    },
  },
  emailChanged: {
    subject: 'تغيّر بريد حسابك في ذكرى',
    path: '/not-me',
    ar: {
      body: 'تغيّر بريد حسابك، ولم يعد هذا البريد مرتبطًا به.',
      button: 'لم أكن أنا',
      note: 'إن كنت أنت من غيّره فلا يلزمك شيء، وإن لم تكن أنت فاضغط الزر خلال 7 أيام ليعود بريدك وتخرج كل الأجهزة وتكتب كلمة مرور جديدة.',
    },
    en: {
      body: 'Your account email was changed, and this address no longer belongs to it.',
      button: 'It was not me',
      note: 'If this was you, there is nothing to do. If it was not, press the button within 7 days to restore your email, sign out every device and choose a new password.',
    },
  },
};

/** The token sits after `#`: a browser never sends that part, so it reaches no server log and no Referer header. */
function linkTo(siteUrl: string, path: string, token: string | undefined): string {
  return `${siteUrl}${path}${token ? `#token=${token}` : ''}`;
}

const FONT = "font-family:'Segoe UI',Tahoma,Arial,sans-serif";

function block(lang: 'ar' | 'en', copy: Copy, link: string): string {
  const [dir, align] = lang === 'ar' ? ['rtl', 'right'] : ['ltr', 'left'];
  const paragraph = `margin:0 0 20px;${FONT};line-height:1.8;text-align:${align}`;
  return `<div lang="${lang}" dir="${dir}" style="direction:${dir};text-align:${align}">
<p style="${paragraph};font-size:17px;color:#1f2421">${copy.body}</p>
<p style="${paragraph}"><a href="${link}" style="display:inline-block;padding:12px 24px;border:1px solid #326c59;border-radius:12px;background:#326c59;color:#ffffff;font-size:16px;text-decoration:none">${copy.button}</a></p>
<p style="${paragraph};font-size:14px;color:#55605a">${copy.note}</p>
</div>`;
}

/** The message in Arabic, then in English (accounts do not store a language). */
export function accountEmail(kind: AccountEmailKind, to: string, siteUrl: string, token?: string): MailMessage {
  const { subject, path, ar, en } = EMAILS[kind];
  const arLink = linkTo(siteUrl, path, token);
  const enLink = linkTo(`${siteUrl}/en`, path, token);
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${subject}</title></head>
<body style="margin:0;padding:24px 16px;background:#ffffff">
<div style="max-width:520px;margin:0 auto">
${block('ar', ar, arLink)}
<hr style="border:0;border-top:1px solid #d9ded9;margin:8px 0 24px">
${block('en', en, enLink)}
</div>
</body>
</html>`;
  const text = [ar.body, `${ar.button}:`, arLink, ar.note, '—', en.body, `${en.button}:`, enLink, en.note].join('\n\n');
  return { to, subject, html, text };
}
