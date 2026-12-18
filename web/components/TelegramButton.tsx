import { FaTelegram } from 'react-icons/fa6';

/** Открывает чат с человеком в Telegram. Имя подтверждено ботом, а не вписано вручную. */
export function TelegramButton({ username, label = 'Написать в Telegram' }: { username: string; label?: string }) {
  return (
    <a href={`https://t.me/${username}`} target="_blank" rel="noopener noreferrer" className="tg-btn" title={`@${username}, подтверждён через бота Mogg Work`}>
      <FaTelegram aria-hidden /> {label}
    </a>
  );
}
