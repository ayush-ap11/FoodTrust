import React, { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type TextProps,
} from "react-native";
import { SvgXml } from "react-native-svg";
import { art } from "./art";
export const ink = "#152621",
  accent = "#00684D",
  muted = "#53655F",
  rule = "#DBE3E0";
export const css = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#fff" },
  wrap: {
    width: "100%",
    alignSelf: "center",
    maxWidth: 500,
    paddingHorizontal: 22,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  title: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 26,
    letterSpacing: -0.8,
    color: ink,
  },
  body: { fontFamily: "Poppins_400Regular", fontSize: 15, color: ink },
  bold: { fontFamily: "Poppins_600SemiBold", fontSize: 15, color: ink },
  note: { fontSize: 14, color: muted },
  action: {
    backgroundColor: accent,
    borderRadius: 17,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    padding: 13,
  },
  link: { minHeight: 48, justifyContent: "center", alignSelf: "flex-start" },
  green: { color: accent },
  field: {
    fontFamily: "Poppins_400Regular",
    fontSize: 16,
    color: ink,
    paddingHorizontal: 15,
    paddingVertical: 12,
    minHeight: 55,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#B8C8C1",
  },
  error: { color: "#A23220", fontSize: 14 },
  group: {
    borderRadius: 19,
    borderColor: rule,
    borderWidth: 1,
    overflow: "hidden",
  },
  choice: {
    minHeight: 57,
    paddingHorizontal: 17,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  sheet: {
    maxHeight: "84%",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: "#fff",
    padding: 22,
    paddingBottom: 40,
  },
});
export function T({ style, ...p }: TextProps) {
  return <Text {...p} style={[css.body, style]} />;
}
export function Art({ name, w }: { name: keyof typeof art; w: number }) {
  return (
    <SvgXml
      xml={art[name]}
      width={w}
      height={name === "mark" ? w : (w * 110) / 144}
    />
  );
}
export function Link({
  label,
  press,
  disabled = false,
}: {
  label: string;
  press: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={press}
      style={css.link}
    >
      <T style={[css.bold, css.green]}>{label}</T>
    </Pressable>
  );
}
export function Entrance({ children }: { children: React.ReactNode }) {
  const [x] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      ?.then((reduced) => {
        if (!alive || reduced) return;
        x.setValue(7);
        Animated.timing(x, {
          toValue: 0,
          duration: 195,
          useNativeDriver: true,
        }).start();
      })
      .catch(() => {});
    return () => {
      alive = false;
      x.stopAnimation();
    };
  }, [x]);
  return (
    <Animated.View style={{ gap: 18, transform: [{ translateY: x }] }}>
      {children}
    </Animated.View>
  );
}
type Options = {
  list: string[];
  selected: number;
  onSelect: (n: number) => void;
  label: string;
};
export function Choices({ list, selected, onSelect, label }: Options) {
  return (
    <View
      style={css.group}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {list.map((name, i) => (
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ checked: selected === i }}
          key={name}
          onPress={() => onSelect(i)}
          style={({ pressed }) => [
            css.choice,
            {
              backgroundColor: pressed ? "#EDF5F1" : "white",
              borderTopWidth: i ? StyleSheet.hairlineWidth : 0,
              borderTopColor: rule,
            },
          ]}
        >
          <T
            style={[
              { flex: 1, fontSize: 17 },
              i === selected && {
                color: accent,
                fontFamily: "Poppins_600SemiBold",
              },
            ]}
          >
            {name}
          </T>
          {i === selected && (
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                backgroundColor: accent,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 11,
                  height: 6,
                  marginBottom: 3,
                  borderLeftWidth: 2,
                  borderBottomWidth: 2,
                  borderColor: "white",
                  transform: [{ rotate: "-45deg" }],
                }}
              />
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );
}
export function Select(p: Options & { pick: string; close: string }) {
  const [open, set] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T style={css.bold}>{p.label}</T>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={p.label + ", " + (p.list[p.selected] ?? p.pick)}
        style={[css.field, css.row]}
        onPress={() => set(true)}
      >
        <T style={{ flex: 1, color: p.selected < 0 ? muted : ink }}>
          {p.list[p.selected] ?? p.pick}
        </T>
        <T style={css.green}>⌄</T>
      </Pressable>
      <Modal
        transparent
        animationType="none"
        visible={open}
        onRequestClose={() => set(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "flex-end",
            backgroundColor: "#081C1866",
          }}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => set(false)}
            accessibilityLabel={p.close}
          />
          <View accessibilityViewIsModal style={css.sheet}>
            <View style={css.between}>
              <T style={css.bold}>{p.label}</T>
              <Link label={p.close} press={() => set(false)} />
            </View>
            <ScrollView>
              <Choices
                {...p}
                onSelect={(i) => {
                  p.onSelect(i);
                  set(false);
                }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
export function Segment(p: Options) {
  const { fontScale, width } = useWindowDimensions();
  const [size, setSize] = useState(0);
  const [at] = useState(() => new Animated.Value(Math.max(0, p.selected)));
  const [reduce, setReduce] = useState(true);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      ?.then((v) => {
        if (live) setReduce(v);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (p.selected < 0 || reduce) at.setValue(Math.max(0, p.selected));
    else
      Animated.timing(at, {
        toValue: p.selected,
        duration: 190,
        useNativeDriver: true,
      }).start();
    return () => at.stopAnimation();
  }, [at, p.selected, reduce]);
  const cell = Math.max(0, (size - 6) / p.list.length);
  return (
    <View style={{ gap: 8 }}>
      <T style={css.bold}>{p.label}</T>
      {width < 320 || fontScale > 1.12 || (width < 350 && fontScale > 1.02) ? (
        <Choices {...p} />
      ) : (
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={p.label}
          onLayout={(e) => setSize(e.nativeEvent.layout.width)}
          style={{
            backgroundColor: "#EFF2F0",
            borderRadius: 16,
            padding: 3,
            flexDirection: "row",
          }}
        >
          {p.selected >= 0 && size > 0 && (
            <Animated.View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: 3,
                top: 3,
                bottom: 3,
                width: cell,
                backgroundColor: accent,
                borderRadius: 13,
                transform: [{ translateX: Animated.multiply(at, cell) }],
              }}
            />
          )}
          {p.list.map((item, i) => (
            <Pressable
              key={item}
              accessibilityRole="radio"
              accessibilityState={{ checked: i === p.selected }}
              onPress={() => p.onSelect(i)}
              style={{ flex: 1, minHeight: 48, justifyContent: "center" }}
            >
              <T
                style={{
                  fontFamily: "Poppins_500Medium",
                  textAlign: "center",
                  fontSize: 14,
                  color: i === p.selected && size ? "white" : ink,
                }}
              >
                {item}
              </T>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
