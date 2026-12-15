import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useFresh, useMyApplications } from '@/api/hooks';
import { TextButton } from '@/components/Buttons';
import { CompanyMark } from '@/components/CompanyMark';
import { Empty } from '@/components/Empty';
import { ListState, SignInFirst, usePull } from '@/components/ListState';
import { Press } from '@/components/Press';
import { StatusLine } from '@/components/StatusLine';
import { Screen, SheetEdge, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { STATUS_ORDER, STATUSES } from '@/data/dictionaries';
import type { MyApplication, Status } from '@/data/types';
import { ago, plural } from '@/lib/format';
import { useAuth } from '@/store/auth';
import { color, radius, space, TAB_BAR_SPACE } from '@/theme';

const TRACK = 168;
const MIN = 56;

const renderItem = ({ item }: { item: MyApplication }) => <Row application={item} />;
const keyExtractor = (a: MyApplication) => a.id;

export default function Applications() {
  const signedIn = useAuth((s) => !!s.user);
  const query = useMyApplications();
  useFresh(query, signedIn);
  const pull = usePull(query.refetch, signedIn);
  const applications = query.items;
  const [picked, setPicked] = useState<Status | null>(null);

  const counts = useMemo(() => {
    const out: Record<Status, number> = { sent: 0, viewed: 0, interview: 0, rejected: 0 };
    for (const a of applications) out[a.status]++;
    return out;
  }, [applications]);
  const max = Math.max(1, ...Object.values(counts));
  const list = useMemo(
    () => (picked ? applications.filter((a) => a.status === picked) : applications),
    [applications, picked],
  );
  const total = applications.length;

  const header = (
    <View>
      <SkyTop>
        <View style={styles.pad}>
          <View accessible accessibilityRole="header">
            <Txt v="display">{total}</Txt>
            <Txt v="strong">{plural(total, 'отклик', 'отклика', 'откликов')} отправлено</Txt>
          </View>
          <View style={styles.columns}>
            {STATUS_ORDER.map((s) => {
              const on = picked === s;
              const n = counts[s];
              return (
                <Press
                  key={s}
                  outer={{ flex: 1 }}
                  accessibilityLabel={`${STATUSES[s]}: ${n}`}
                  accessibilityState={{ selected: on }}
                  accessibilityHint={on ? 'Показать все отклики' : 'Показать только эти отклики'}
                  onPress={() => setPicked(on ? null : s)}
                >
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.column,
                        { height: n ? MIN + (n / max) * (TRACK - MIN) : MIN },
                        !n && styles.zero,
                        on && { backgroundColor: color.ink },
                      ]}
                    >
                      <Txt v="number" c={on ? 'white' : 'ink'}>{n}</Txt>
                    </View>
                  </View>
                  <Txt v="small" center numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={styles.caption}>
                    {STATUSES[s]}
                  </Txt>
                </Press>
              );
            })}
          </View>
        </View>
      </SkyTop>
      <SheetEdge />
      {total > 0 && (
        <View style={styles.listHead}>
          <Txt v="heading" c="white">{picked ? STATUSES[picked] : 'Все отклики'}</Txt>
          {picked && <TextButton label="Показать все" c="sky" onPress={() => setPicked(null)} />}
        </View>
      )}
    </View>
  );

  return (
    <Screen>
      <FlashList
        data={list}
        refreshControl={pull}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={header}
        ListEmptyComponent={
          !signedIn ? (
            <SignInFirst text="Отклики хранятся в аккаунте. Войдите, чтобы видеть ответы работодателей." />
          ) : query.data === undefined ? (
            <ListState query={query} />
          ) : total ? (
            <Empty title="Здесь пусто" text="Откликов с таким статусом пока нет." />
          ) : (
            <Empty
              title="Вы ещё не откликались"
              text="Найдите вакансию и отправьте резюме. Статус ответа появится здесь."
              action={{ label: 'Найти вакансию', icon: 'search', onPress: () => router.navigate('/search') }}
            />
          )
        }
        maintainVisibleContentPosition={{ disabled: true }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + 24 }}
      />
    </Screen>
  );
}

const Row = memo(function Row({ application }: { application: MyApplication }) {
  const { vacancy } = application;
  return (
    <Press
      style={styles.row}
      accessibilityHint="Открыть вакансию"
      onPress={() => router.push({ pathname: '/vacancy/[id]', params: { id: vacancy.id } })}
    >
      <CompanyMark company={vacancy.company} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt v="strong" c="white" numberOfLines={2}>{vacancy.title}</Txt>
        <Txt v="small" c="inkText" numberOfLines={1}>{vacancy.company.name}{vacancy.closed && ', вакансия закрыта'}</Txt>
        <StatusLine status={application.status} note={ago(application.at).toLowerCase()} />
      </View>
    </Press>
  );
});

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.gutter },
  columns: { flexDirection: 'row', gap: 6, marginTop: space.xl },
  track: { height: TRACK, borderRadius: radius.field, backgroundColor: color.whiteDim, justifyContent: 'flex-end' },
  column: { borderRadius: radius.field, backgroundColor: color.white, paddingHorizontal: space.m, paddingTop: 6 },
  zero: { backgroundColor: 'transparent' },
  caption: { marginTop: 6 },
  listHead: {
    minHeight: 40, marginBottom: 4, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: space.gutter,
  },
  row: { flexDirection: 'row', gap: space.l, paddingHorizontal: space.gutter, paddingVertical: space.m, alignItems: 'center' },
});
