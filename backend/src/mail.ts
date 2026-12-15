import nodemailer from 'nodemailer';

import { config } from './config.ts';

export type Letter = { subject: string; text: string; html: string };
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
  return async (to, letter) => {
    await transport.sendMail({ from, to, ...letter, headers: { 'Auto-Submitted': 'auto-generated' } });
  };
}

export const CODE_MINUTES = 10;

// Почтовые программы понимают только таблицы и стили внутри тегов, а своих шрифтов в них нет
const FONT = "font-family:Onest,'Helvetica Neue',Helvetica,Arial,sans-serif";

export function codeLetter(code: string): Letter {
  return {
    subject: `${code} — код подтверждения Mogg Work`,
    text: [
      `Ваш код: ${code}`, '',
      `Введите его на странице регистрации Mogg Work. Код действует ${CODE_MINUTES} минут.`, '',
      'Никому не сообщайте код. Если вы не создавали аккаунт, просто удалите это письмо: без кода ничего не произойдёт.',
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
      <h1 style="margin:0 0 24px;font-size:38px;line-height:40px;font-weight:800;letter-spacing:-1.4px;">Подтвердите почту</h1>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
        <tr><td align="center" bgcolor="#FFFFFF" style="padding:22px 8px;border-radius:20px;background-color:#FFFFFF;${FONT};font-size:46px;line-height:52px;font-weight:800;letter-spacing:6px;color:#000000;">${code}</td></tr>
      </table>
      <p style="margin:20px 0 0;font-size:16px;line-height:24px;font-weight:500;">Введите код на странице регистрации. Он действует ${CODE_MINUTES}&nbsp;минут.</p>
    </td></tr>
    <tr><td bgcolor="#000000" style="padding:28px 28px 32px;border-radius:0 0 28px 28px;background-color:#000000;${FONT};font-size:15px;line-height:22px;color:#FFFFFF;">
      <p style="margin:0 0 10px;font-weight:600;">Никому не сообщайте код, даже если просят от имени Mogg Work.</p>
      <p style="margin:0;color:#93A7AA;">Не создавали аккаунт? Удалите это письмо. Без кода ничего не произойдёт.</p>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`,
  };
}
