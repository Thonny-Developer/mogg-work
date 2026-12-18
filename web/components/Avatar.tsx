const COLORS = ['#FF5C8A', '#FFB02E', '#35C46A', '#7C6BFF', '#3FA9FF', '#FF7A45', '#F2D33C', '#2FD0C2'];

function initials(name: string): string {
  // Для почты берём только имя до @: у seeker@moggwork иначе вышло бы «SM»
  const parts = (name.includes('@') ? name.split('@')[0]!.slice(0, 1) : name).trim().split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

/** Фото или кружок с инициалами. Цвет зависит от имени, поэтому у человека он всегда один. */
export function Avatar({ src, name, size = 48 }: { src: string | null | undefined; name: string; size?: number }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };
  if (src) return <img className="avatar" src={src} alt="" width={size} height={size} style={style} loading="lazy" decoding="async" />;
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return <span className="avatar" style={{ ...style, background: COLORS[h % COLORS.length] }} aria-hidden>{initials(name)}</span>;
}
