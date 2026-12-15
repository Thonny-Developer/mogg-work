import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/components/TabBar';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, animation: 'none', lazy: true, freezeOnBlur: true }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="applications" />
      <Tabs.Screen name="resume" />
      <Tabs.Screen name="employer" />
      <Tabs.Screen name="search" />
    </Tabs>
  );
}
