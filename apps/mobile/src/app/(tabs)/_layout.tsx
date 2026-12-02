import { Tabs, useSegments } from 'expo-router';
import { Text, View } from 'react-native';
import { QuickNoteBubble } from '@/components/quick-note-bubble';
import { useColors } from '@/components/theme';

/** Icon tab bằng emoji: nhẹ, thân thiện, không cần thư viện icon. */
function TabIcon({ glyph, focused }: { glyph: string; focused: boolean }) {
  return <Text style={{ fontSize: 20, lineHeight: 26, opacity: focused ? 1 : 0.45 }}>{glyph}</Text>;
}

const TABS = [
  { name: 'index', title: 'Hội thoại', glyph: '🏡' },
  { name: 'vocab', title: 'Từ vựng', glyph: '📖' },
  { name: 'chat', title: 'Nói AI', glyph: '💬' },
  { name: 'notes', title: 'Sổ tay', glyph: '📒' },
  { name: 'settings', title: 'Hồ sơ', glyph: '✨' },
] as const;

export default function TabsLayout() {
  const c = useColors();
  const segments = useSegments();
  const onNotesTab = segments[segments.length - 1] === 'notes';

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: c.primary,
          tabBarInactiveTintColor: c.muted,
          tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
          tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.border, borderTopWidth: 2 },
        }}
      >
        {TABS.map((t) => (
          <Tabs.Screen
            key={t.name}
            name={t.name}
            options={{
              title: t.title,
              tabBarIcon: ({ focused }) => <TabIcon glyph={t.glyph} focused={focused} />,
            }}
          />
        ))}
      </Tabs>
      {!onNotesTab ? <QuickNoteBubble bottom={76} /> : null}
    </View>
  );
}
