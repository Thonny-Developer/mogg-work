import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Resume } from '@/data/types';
import { groupDigits } from '@/lib/format';
import { color, radius, space } from '@/theme';

import { SkillTag } from './Chip';
import { Txt } from './Txt';

/** Резюме в том виде, в котором его получает работодатель */
export function ResumeSheet({ resume: r }: { resume: Resume }) {
  const jobs = r.experience.filter((e) => e.role || e.company);
  const blank = !r.name && !r.position && !r.skills.length && !jobs.length;

  if (blank) {
    return (
      <View style={styles.sheet}>
        <Txt v="heading">Лист пока пуст</Txt>
        <Txt c="skyText">Начните с имени и должности в редакторе, они сразу появятся здесь.</Txt>
      </View>
    );
  }

  return (
    <View style={styles.sheet}>
      <View style={{ gap: 4 }}>
        <Txt v="title">{r.name || 'Имя не указано'}</Txt>
        {!!r.position && <Txt v="strong">{r.position}</Txt>}
        {!!r.salary && <Txt v="strong">от {groupDigits(Number(r.salary) * 1000)} ₸</Txt>}
        <Txt v="small" c="skyText">{[r.city, r.contact].filter(Boolean).join(', ')}</Txt>
      </View>
      {r.skills.length > 0 && (
        <View style={styles.tags}>{r.skills.map((s) => <SkillTag key={s} label={s} matched={false} />)}</View>
      )}
      {!!r.about && <Part title="О себе"><Txt>{r.about}</Txt></Part>}
      {jobs.length > 0 && (
        <Part title="Опыт">
          {jobs.map((e) => (
            <View key={e.id} style={{ gap: 2 }}>
              <Txt v="strong">{e.role || 'Должность не указана'}</Txt>
              <Txt v="small" c="skyText">{[e.company, e.period].filter(Boolean).join(', ')}</Txt>
              {!!e.details && <Txt>{e.details}</Txt>}
            </View>
          ))}
        </Part>
      )}
      {!!r.education && <Part title="Образование"><Txt>{r.education}</Txt></Part>}
    </View>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.part}>
      <Txt v="heading" accessibilityRole="header">{title}</Txt>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: color.white, borderRadius: radius.card, padding: space.gutter, gap: space.xl },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  part: { gap: space.m },
});
