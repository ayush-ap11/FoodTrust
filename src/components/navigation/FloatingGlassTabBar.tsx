import { ClipboardCheck, Files, Home, UserRound } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';

export interface FloatingGlassTabBarProps {
  state: {
    index: number;
    routes: { key: string; name: string; params?: object }[];
  };
  descriptors: Record<
    string,
    {
      options: {
        title?: string;
        tabBarLabel?: unknown;
        tabBarAccessibilityLabel?: string;
      };
    }
  >;
  navigateToTab?: (routeKey: string) => void;
  navigation?: {
    emit: (event: {
      type: string;
      target?: string;
      canPreventDefault?: boolean;
    }) => { defaultPrevented?: boolean };
    navigate: (name: string, params?: object) => void;
  };
}

const TAB_ICONS = {
  home: Home,
  assessment: ClipboardCheck,
  documents: Files,
  profile: UserRound,
} as const;

export function FloatingGlassTabBar({
  state,
  descriptors,
  navigateToTab,
  navigation,
}: FloatingGlassTabBarProps) {
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(10, insets.bottom);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.outerWrap, { paddingBottom: bottomOffset }]}
    >
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options.title ?? route.name;
          const isFocused = state.index === index;
          const IconComponent =
            TAB_ICONS[route.name as keyof typeof TAB_ICONS] ?? Home;

          const onPress = () => {
            if (navigateToTab) {
              if (!isFocused) navigateToTab(route.key);
              return;
            }
            if (navigation) {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name, route.params);
              }
            }
          };

          const onLongPress = () => {
            navigation?.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              onPress={onPress}
              onLongPress={onLongPress}
              style={({ pressed }) => [
                styles.tabItem,
                isFocused && styles.tabItemFocused,
                pressed && styles.tabPressed,
              ]}
            >
              <IconComponent
                size={20}
                color={isFocused ? BrandPalette.emerald : Colors.textSecondary}
                strokeWidth={isFocused ? 2.3 : 1.9}
              />
              <AppText
                variant="caption"
                numberOfLines={1}
                color={isFocused ? BrandPalette.deepForest : Colors.textSecondary}
                style={[styles.label, isFocused && styles.labelFocused]}
              >
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 6,
    backgroundColor: 'transparent',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.08)',
    shadowColor: '#10271F',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 6,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 4,
    paddingVertical: 5,
  },
  tabItemFocused: {
    backgroundColor: 'rgba(16, 185, 129, 0.10)',
  },
  tabPressed: {
    transform: [{ scale: 0.96 }],
  },
  label: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  labelFocused: {
    fontFamily: FontFamily.semiBold,
  },
});
