const COLORS = ['#FF5C8A', '#FFB02E', '#35C46A', '#7C6BFF', '#3FA9FF', '#FF7A45', '#F2D33C', '#2FD0C2'];

/** Цвет и знак новой компании: зависят только от названия */
export function companyLook(name: string) {
  let h = 7;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return { color: COLORS[h % COLORS.length]!, mark: (h >>> 5) % 8 };
}
