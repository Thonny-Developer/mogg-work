import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Company } from '@/data/types';
import { color } from '@/theme';

// Знаки вымышленных компаний на сетке 24×24
const MARKS = [
  'M5 7h14v3H5zM5 14h9v3H5z',
  'M4 17 12 5l8 12h-5l-3-5-3 5z',
  'M12 20C6 17 5 10 12 4c7 6 6 13 0 16zm-1-9v7h2v-7z',
  'M9 4h6v6l4 9H5l4-9z',
  'M12 4a8 8 0 1 0 8 8h-4a4 4 0 1 1-4-4zM16 4h4v4h-4z',
  'M4 9h16l-2 10H6zM9 4h6v3H9z',
  'M5 19 15 5l4 3L9 19zM14 16h5v3h-5z',
  'M3 10q4.500-5 9 0t9 0v4q-4.500 5-9 0t-9 0z',
];

type Props = { company: Pick<Company, 'color' | 'mark'> | undefined; size?: number; onSky?: boolean };

export const CompanyMark = memo(function CompanyMark({ company, size = 52, onSky }: Props) {
  const disc = size * 0.64;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.tile, { width: size, height: size, borderRadius: size * 0.31 }, onSky && { backgroundColor: color.ink }]}
    >
      <View style={[styles.disc, { width: disc, height: disc, borderRadius: disc / 2, backgroundColor: company?.color ?? color.white }]}>
        <Svg width={disc * 0.62} height={disc * 0.62} viewBox="0 0 24 24">
          <Path d={MARKS[(company?.mark ?? 0) % MARKS.length]} fill={color.ink} />
        </Svg>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', backgroundColor: color.raised },
  disc: { alignItems: 'center', justifyContent: 'center' },
});
