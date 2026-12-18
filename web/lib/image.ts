/**
 * Уменьшает картинку в браузере, чтобы на сервер шли килобайты, а не мегабайты фото с телефона.
 * square: обрезать по центру в квадрат (для аватарки).
 */
export async function shrinkImage(file: File, max: number, square = false): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Не получилось открыть картинку. Подойдёт JPEG, PNG или WebP.');
  });
  const side = Math.min(bitmap.width, bitmap.height);
  const [sx, sy, sw, sh] = square
    ? [(bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side]
    : [0, 0, bitmap.width, bitmap.height];
  const scale = Math.min(1, max / Math.max(sw, sh));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext('2d')!;
  // У PNG может быть прозрачность, а в JPEG её нет: подложим белый
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Не получилось сжать картинку'))), 'image/jpeg', 0.85),
  );
}
