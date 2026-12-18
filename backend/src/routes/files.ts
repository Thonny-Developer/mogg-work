import type { FastifyInstance } from 'fastify';

import { requireUser } from '../auth.ts';
import type { Sql } from '../db.ts';
import { ApiError, notFound, parse } from '../errors.ts';
import { Uuid } from '../schemas.ts';

const KB = 1024;
export const AVATAR_MAX = 512 * KB;
export const CERTIFICATE_MAX = 3 * KB * KB;
const MAX_CERTIFICATES = 20;

const writes = { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } };

/** Тип файла определяем по первым байтам, а не по заголовку: подделать заголовок проще */
export function sniff(b: Buffer): string | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (b.length > 5 && b.toString('latin1', 0, 5) === '%PDF-') return 'application/pdf';
  return null;
}

function readBody(body: unknown, max: number, allowed: string[]): { data: Buffer; mime: string } {
  if (!Buffer.isBuffer(body) || !body.length) throw new ApiError(400, 'no_file', 'Файл не пришёл. Выберите его ещё раз.');
  if (body.length > max) throw new ApiError(413, 'too_big', `Файл больше ${max >= KB * KB ? `${max / KB / KB} МБ` : `${max / KB} КБ`}`);
  const mime = sniff(body);
  if (!mime || !allowed.includes(mime)) throw new ApiError(415, 'bad_type', allowed.includes('application/pdf') ? 'Подойдёт PDF, JPEG, PNG или WebP' : 'Подойдёт JPEG, PNG или WebP');
  return { data: body, mime };
}

export function fileRoutes(app: FastifyInstance, sql: Sql) {
  const IMAGES = ['image/jpeg', 'image/png', 'image/webp'];
  // Файл приходит телом запроса целиком: так проще, чем multipart, и хватает для одного файла
  app.addContentTypeParser([...IMAGES, 'application/pdf'], { parseAs: 'buffer', bodyLimit: CERTIFICATE_MAX }, (_, body, done) =>
    done(null, body),
  );

  app.put('/me/avatar', { ...writes, bodyLimit: CERTIFICATE_MAX }, async (req) => {
    const user = await requireUser(sql, req);
    const { data, mime } = readBody(req.body, AVATAR_MAX, IMAGES);
    const id = await sql.begin(async (tx) => {
      const [old] = await tx<{ avatar_id: string | null }[]>`select avatar_id from users where id = ${user.id} for update`;
      const [file] = await tx<{ id: string }[]>`
        insert into files (owner_id, kind, mime, size, data) values (${user.id}, 'avatar', ${mime}, ${data.length}, ${data}) returning id`;
      await tx`update users set avatar_id = ${file!.id} where id = ${user.id}`;
      if (old?.avatar_id) await tx`delete from files where id = ${old.avatar_id}`;
      return file!.id;
    });
    return { avatar: `/api/files/${id}` };
  });

  app.delete('/me/avatar', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    await sql`delete from files where owner_id = ${user.id} and kind = 'avatar'`;
    return reply.code(204).send();
  });

  /** Файл сертификата. В резюме он попадает, когда его id сохранят в списке сертификатов. */
  app.post('/me/certificates/files', { ...writes, bodyLimit: CERTIFICATE_MAX }, async (req, reply) => {
    const user = await requireUser(sql, req);
    const { data, mime } = readBody(req.body, CERTIFICATE_MAX, [...IMAGES, 'application/pdf']);
    // Файлы, которых нет ни в резюме, ни в отправленных откликах, больше не нужны. Сутки ждём: файл могли загрузить, но ещё не сохранить.
    await sql`
      delete from files f where f.owner_id = ${user.id} and f.kind = 'certificate' and f.created_at < now() - interval '1 day'
        and not exists (select 1 from resumes r where r.user_id = ${user.id}
          and coalesce(r.data->'certificates', '[]') @> jsonb_build_array(jsonb_build_object('file', f.id::text)))
        and not exists (select 1 from applications a where a.user_id = ${user.id}
          and coalesce(a.resume->'certificates', '[]') @> jsonb_build_array(jsonb_build_object('file', f.id::text)))`;
    const [{ n } = { n: 0 }] = await sql<{ n: number }[]>`
      select count(*)::int as n from files where owner_id = ${user.id} and kind = 'certificate'`;
    if (n >= MAX_CERTIFICATES) throw new ApiError(409, 'too_many', `Файлов сертификатов может быть до ${MAX_CERTIFICATES}. Удалите ненужные.`);
    const [file] = await sql<{ id: string }[]>`
      insert into files (owner_id, kind, mime, size, data) values (${user.id}, 'certificate', ${mime}, ${data.length}, ${data}) returning id`;
    return reply.code(201).send({ id: file!.id, url: `/api/files/${file!.id}`, mime });
  });

  /** Логотип компании. Хранится как файл, на сайте заменяет цветной знак. */
  app.put<{ Params: { id: string } }>('/me/companies/:id/logo', { ...writes, bodyLimit: CERTIFICATE_MAX }, async (req) => {
    const user = await requireUser(sql, req);
    const id = parse(Uuid, req.params.id);
    const { data, mime } = readBody(req.body, AVATAR_MAX, IMAGES);
    const logo = await sql.begin(async (tx) => {
      const [company] = await tx<{ logo_id: string | null }[]>`select logo_id from companies where id = ${id} and owner_id = ${user.id} for update`;
      if (!company) return null;
      const [file] = await tx<{ id: string }[]>`
        insert into files (owner_id, kind, mime, size, data) values (${user.id}, 'logo', ${mime}, ${data.length}, ${data}) returning id`;
      await tx`update companies set logo_id = ${file!.id} where id = ${id}`;
      if (company.logo_id) await tx`delete from files where id = ${company.logo_id}`;
      return `/api/files/${file!.id}`;
    });
    if (!logo) throw notFound('Среди ваших компаний такой нет');
    return { logo };
  });

  app.delete<{ Params: { id: string } }>('/me/companies/:id/logo', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    await sql`
      delete from files f using companies c
      where c.id = ${parse(Uuid, req.params.id)} and c.owner_id = ${user.id} and f.id = c.logo_id`;
    return reply.code(204).send();
  });

  /** Адрес файла случайный и не меняется, поэтому его можно долго держать в кэше */
  app.get<{ Params: { id: string } }>('/files/:id', async (req, reply) => {
    const [file] = await sql<{ mime: string; data: Buffer }[]>`select mime, data from files where id = ${parse(Uuid, req.params.id)}`;
    if (!file) throw notFound('Файла нет');
    return reply
      .header('content-type', file.mime)
      .header('cache-control', 'public, max-age=31536000, immutable')
      .header('content-disposition', file.mime === 'application/pdf' ? 'inline; filename="certificate.pdf"' : 'inline')
      .send(file.data);
  });
}
