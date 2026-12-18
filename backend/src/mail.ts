import nodemailer from 'nodemailer';

import { config } from './config.ts';

export type Attachment = { filename: string; content: string; contentType: string };
export type Letter = { subject: string; text: string; html: string; unsubscribe?: string; attachments?: Attachment[] };
export type Mailer = (to: string, letter: Letter) => Promise<void>;

/** null, если SMTP не настроен: тогда код пишется в журнал сервера */
export function smtpMailer(): Mailer | null {
  const { host, port, user, password, from } = config.smtp;
  if (!host) return null;
  const transport = nodemailer.createTransport({
    host, port, secure: port === 465, requireTLS: port !== 465, auth: { user, pass: password },
    // Человек ждёт ответа на экране, минутные ожидания по умолчанию не годятся
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12_000,
  });
  return async (to, { unsubscribe, ...letter }) => {
    await transport.sendMail({
      from, to, ...letter,
      headers: {
        'Auto-Submitted': 'auto-generated',
        // Почтовые программы показывают кнопку «Отписаться» и шлют POST сами
        ...(unsubscribe && { 'List-Unsubscribe': `<${unsubscribe}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }),
      },
    });
  };
}

export const CODE_MINUTES = 10;

// Почтовые программы понимают только таблицы и стили внутри тегов, а своих шрифтов в них нет
const FONT = "font-family:Onest,'Helvetica Neue',Helvetica,Arial,sans-serif";

export function codeLetter(code: string, purpose: 'signup' | 'reset' = 'signup'): Letter {
  const reset = purpose === 'reset';
  return {
    subject: reset ? `${code} — код для нового пароля Mogg Work` : `${code} — код подтверждения Mogg Work`,
    text: [
      `Ваш код: ${code}`, '',
      `Введите его на странице ${reset ? 'восстановления пароля' : 'регистрации'} Mogg Work. Код действует ${CODE_MINUTES} минут.`, '',
      `Никому не сообщайте код. Если вы не ${reset ? 'меняли пароль' : 'создавали аккаунт'}, просто удалите это письмо: без кода ничего не произойдёт.`,
    ].join('\n'),
    html: `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<meta name="format-detection" content="telephone=no">
<title>Код для Mogg Work</title>
</head>
<body style="margin:0;padding:0;background-color:#9BE3EB;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Действует ${CODE_MINUTES} минут. Никому его не сообщайте.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#9BE3EB">
<tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;border-collapse:separate;">
    <tr><td bgcolor="#B2F7FE" style="padding:28px 28px 36px;border-radius:28px 28px 0 0;background-color:#B2F7FE;${FONT};color:#000000;">
      <p style="margin:0 0 44px;font-size:20px;line-height:24px;font-weight:800;letter-spacing:-0.8px;">Mogg Work</p>
      <h1 style="margin:0 0 24px;font-size:38px;line-height:40px;font-weight:800;letter-spacing:-1.4px;">${reset ? 'Новый пароль' : 'Подтвердите почту'}</h1>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
        <tr><td align="center" bgcolor="#FFFFFF" style="padding:22px 8px;border-radius:20px;background-color:#FFFFFF;${FONT};font-size:46px;line-height:52px;font-weight:800;letter-spacing:6px;color:#000000;">${code}</td></tr>
      </table>
      <p style="margin:20px 0 0;font-size:16px;line-height:24px;font-weight:500;">Введите код на странице ${reset ? 'восстановления пароля' : 'регистрации'}. Он действует ${CODE_MINUTES}&nbsp;минут.</p>
    </td></tr>
    <tr><td bgcolor="#000000" style="padding:28px 28px 32px;border-radius:0 0 28px 28px;background-color:#000000;${FONT};font-size:15px;line-height:22px;color:#FFFFFF;">
      <p style="margin:0 0 10px;font-weight:600;">Никому не сообщайте код, даже если просят от имени Mogg Work.</p>
      <p style="margin:0;color:#93A7AA;">${reset ? 'Не меняли пароль? Удалите это письмо, пароль останется прежним.' : 'Не создавали аккаунт? Удалите это письмо. Без кода ничего не произойдёт.'}</p>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`,
  };
}

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export type Notice = {
  subject: string;
  title: string;
  /** Короткая строка под заголовком, она же видна в списке писем */
  lead: string;
  /** Текст в белой карточке: сообщение работодателя или список вакансий */
  quote?: string;
  items?: { title: string; note: string; url: string }[];
  action: { label: string; url: string };
  footer: string;
  /** Страница отписки для ссылки в письме и адрес API для заголовка List-Unsubscribe */
  unsubscribe?: { page: string; api: string };
  attachments?: Attachment[];
};

/** Уведомление в том же виде, что письмо с кодом */
export function noticeLetter(n: Notice): Letter {
  const items = n.items ?? [];
  const text = [
    n.title, '', n.lead,
    ...(n.quote ? ['', n.quote] : []),
    ...items.flatMap((i) => ['', `${i.title}. ${i.note}`, i.url]),
    '', `${n.action.label}: ${n.action.url}`, '', n.footer,
    ...(n.unsubscribe ? ['', `Отписаться от таких писем: ${n.unsubscribe.page}`] : []),
  ].join('\n');

  const card = (inner: string) => `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;margin-top:20px;">
        <tr><td bgcolor="#FFFFFF" style="padding:18px 20px;border-radius:20px;background-color:#FFFFFF;${FONT};font-size:16px;line-height:24px;color:#000000;">${inner}</td></tr>
      </table>`;
  const quote = n.quote ? card(escape(n.quote).replace(/\n/g, '<br>')) : '';
  const list = items
    .map((i) => card(`<a href="${escape(i.url)}" style="color:#000000;text-decoration:none;"><strong style="font-size:18px;">${escape(i.title)}</strong><br><span style="color:#35636A;">${escape(i.note)}</span></a>`))
    .join('');

  const unsubscribe = n.unsubscribe
    ? `<br><a href="${escape(n.unsubscribe.page)}" style="color:#93A7AA;text-decoration:underline;">Отписаться от таких писем</a>`
    : '';
  return {
    subject: n.subject,
    text,
    unsubscribe: n.unsubscribe?.api,
    ...(n.attachments && { attachments: n.attachments }),
    html: `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<meta name="format-detection" content="telephone=no">
<title>${escape(n.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#9BE3EB;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escape(n.lead)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#9BE3EB">
<tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;border-collapse:separate;">
    <tr><td bgcolor="#B2F7FE" style="padding:28px 28px 32px;border-radius:28px 28px 0 0;background-color:#B2F7FE;${FONT};color:#000000;">
      <p style="margin:0 0 36px;font-size:20px;line-height:24px;font-weight:800;letter-spacing:-0.8px;">Mogg Work</p>
      <h1 style="margin:0 0 12px;font-size:32px;line-height:36px;font-weight:800;letter-spacing:-1.2px;">${escape(n.title)}</h1>
      <p style="margin:0;font-size:16px;line-height:24px;font-weight:500;">${escape(n.lead)}</p>${quote}${list}
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;margin-top:24px;">
        <tr><td bgcolor="#000000" style="border-radius:99px;background-color:#000000;"><a href="${escape(n.action.url)}" style="display:inline-block;padding:16px 28px;${FONT};font-size:16px;line-height:20px;font-weight:600;color:#FFFFFF;text-decoration:none;">${escape(n.action.label)}</a></td></tr>
      </table>
    </td></tr>
    <tr><td bgcolor="#000000" style="padding:24px 28px 28px;border-radius:0 0 28px 28px;background-color:#000000;${FONT};font-size:14px;line-height:21px;color:#93A7AA;">${escape(n.footer)}${unsubscribe}</td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`,
  };
}
