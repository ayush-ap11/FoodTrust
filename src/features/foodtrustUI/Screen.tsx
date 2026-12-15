import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  T,
  css as s,
  Art,
  Entrance,
  Choices,
  Link,
  Segment,
  Select,
  accent,
  rule,
} from "./ui";
import { type Locale, strings, languages } from "./copy";
import {
  type Owner,
  type Stage,
  issues,
  roleIds,
  periods,
  answers,
  digits,
} from "./model";

export type Props = {
  stage: Stage;
  locale: Locale;
  setLocale: (l: Locale) => void;
  chooseLanguage: () => void;
  phone: string;
  setPhone: (n: string) => void;
  owner: Owner;
  patch: (patch: Partial<Owner>) => void;
  back: () => void;
  changeNumber: () => void;
  resend: () => Promise<void>;
  seconds: number;
  next: (code: string) => Promise<void>;
  error?: string;
  demoCode?: string;
  stepLabel?: string;
};
const locales = Object.keys(languages) as Locale[];
export default function Screen(props: Props) {
  return <Panel key={props.stage} {...props} />;
}
function Panel(p: Props) {
  const { stage, locale, owner: o, patch } = p,
    c = strings[locale];
  const [otp, update] = useState(""),
    [tried, check] = useState(false),
    [busy, lock] = useState(false),
    [message, set] = useState("");
  const [broken, fail] = useState(false);
  const { width, height } = useWindowDimensions();
  const isOwner = stage === "contact" || stage === "work";
  const field = useRef<React.ComponentRef<typeof TextInput>>(null);
  const running = useRef(false);
  const errors = issues(stage, o, p.phone, otp);
  const error = (key: keyof typeof errors) => {
    const k = errors[key];
    return tried && k ? (
      <T accessibilityRole="alert" style={s.error}>
        {c[k]}
      </T>
    ) : null;
  };
  const label = {
    language: c.next,
    phone: p.demoCode ? c.get : c.next,
    code: c.verify,
    contact: c.next,
    work: c.save,
  }[stage];
  const title = {
    language: c.language,
    phone: c.phone,
    code: c.code,
    contact: c.owner,
    work: c.work,
  }[stage];
  const [focused, focus] = useState("");
  const input = (key: string) => ({
    onFocus: () => focus(key),
    onBlur: () => focus(""),
    style: [
      s.field,
      focused === key && { borderColor: accent, borderWidth: 1.5 },
    ],
  });
  async function act(resend = false) {
    if (running.current) return;
    set("");
    if (!resend) {
      check(true);
      if (Object.keys(errors).length) return;
    }
    Keyboard.dismiss();
    running.current = true;
    lock(true);
    try {
      if (resend) {
        await p.resend();
        update("");
        check(false);
      } else await p.next(otp);
    } catch {
      set(c.fail);
    } finally {
      running.current = false;
      lock(false);
    }
  }
  const hero = Math.min(width - 44, 342, height * 0.33);
  const choose = { pick: c.pick, close: c.close };
  return (
    <SafeAreaView style={s.page}>
      <KeyboardAvoidingView
        style={s.page}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={[s.wrap, s.between, { minHeight: 56, alignContent: "center" }]}
        >
          {stage === "language" ? (
            <View style={s.row}>
              <Art name="mark" w={33} />
              <T style={[s.bold, { fontSize: 20, letterSpacing: -0.65 }]}>
                FoodTrust
              </T>
            </View>
          ) : (
            <>
              <Link label={"‹  " + c.back} press={p.back} disabled={busy} />
              <Link
                label={languages[locale] + "  ⌄"}
                press={p.chooseLanguage}
                disabled={busy}
              />
            </>
          )}
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            s.wrap,
            { paddingBottom: 24, paddingTop: stage === "language" ? 10 : 18 },
          ]}
          automaticallyAdjustKeyboardInsets={false}
        >
          <View pointerEvents={busy ? "none" : "auto"}>
            <Entrance>
              {stage === "language" && !broken && (
                <Image
                  accessible={false}
                  source={require("./assets/vendor.png")}
                  onError={() => fail(true)}
                  resizeMode="contain"
                  style={{
                    alignSelf: "center",
                    width: hero,
                    height: (hero * 2) / 3,
                  }}
                />
              )}
              {stage === "language" && broken && <Art name="mark" w={60} />}
              {isOwner && (
                <T style={[s.bold, s.green, { fontSize: 13 }]}>
                  {p.stepLabel ?? c.step} ·{" "}
                  {stage === "contact" ? c.contact : c.more}
                </T>
              )}
              {(stage === "phone" || stage === "code") && (
                <Art name={stage} w={height < 650 ? 84 : 118} />
              )}
              <T
                accessibilityRole="header"
                style={[
                  s.title,
                  stage === "language" && { textAlign: "center", fontSize: 24 },
                ]}
              >
                {title}
              </T>
              {stage === "language" && (
                <Choices
                  label={title}
                  list={Object.values(languages)}
                  selected={locales.indexOf(locale)}
                  onSelect={(i) => p.setLocale(locales[i])}
                />
              )}
              {stage === "phone" && (
                <>
                  <View
                    style={[
                      s.row,
                      s.field,
                      focused === "mobile" && { borderColor: accent },
                      { paddingVertical: 0 },
                    ]}
                  >
                    <T style={s.bold}>+91</T>
                    <View
                      style={{ height: 22, width: 1, backgroundColor: rule }}
                    />
                    <TextInput
                      accessibilityLabel={c.phone}
                      keyboardType="phone-pad"
                      onFocus={() => focus("mobile")}
                      onBlur={() => focus("")}
                      style={[
                        s.body,
                        {
                          flex: 1,
                          fontSize: 19,
                          minHeight: 56,
                          letterSpacing: 1,
                        },
                      ]}
                      value={p.phone}
                      onChangeText={(v) => {
                        const n = digits(v);
                        p.setPhone(
                          (n.length === 12 && n.startsWith("91")
                            ? n.slice(2)
                            : n
                          ).slice(0, 10),
                        );
                      }}
                      onSubmitEditing={() => act()}
                    />
                  </View>
                  {error("phone")}
                  {p.demoCode && <T style={s.note}>{c.demo}</T>}
                </>
              )}
              {stage === "code" && (
                <>
                  <View style={s.between}>
                    <T>+91 {p.phone}</T>
                    <Link label={c.change} press={p.changeNumber} />
                  </View>
                  <TextInput
                    {...input("code")}
                    accessibilityLabel={c.code}
                    keyboardType="number-pad"
                    autoComplete="one-time-code"
                    value={otp}
                    onChangeText={(v) => {
                      update(digits(v).slice(0, 6));
                      set("");
                    }}
                    style={[
                      ...input("code").style,
                      { fontSize: 23, textAlign: "center", letterSpacing: 6 },
                    ]}
                    placeholder="••••••"
                    onSubmitEditing={() => act()}
                  />
                  {error("code")}
                  {p.demoCode && (
                    <T style={s.note}>
                      {c.sample} · {p.demoCode}
                    </T>
                  )}
                  {p.seconds > 0 ? (
                    <T style={s.note}>
                      {c.resend} · {p.seconds}s
                    </T>
                  ) : (
                    <Link label={c.resend} press={() => act(true)} />
                  )}
                </>
              )}
              {stage === "contact" && (
                <>
                  <T style={s.note}>
                    {p.demoCode
                      ? locale === "en"
                        ? "Demo  ·  "
                        : "डेमो  ·  "
                      : ""}
                    +91 {p.phone}
                  </T>
                  <View style={{ gap: 7 }}>
                    <T style={s.bold}>{c.name}</T>
                    <TextInput
                      {...input("name")}
                      accessibilityLabel={c.name}
                      autoComplete="name"
                      value={o.name}
                      autoCapitalize="words"
                      onChangeText={(name) => patch({ name })}
                      returnKeyType="next"
                      onSubmitEditing={() => field.current?.focus()}
                    />
                    {error("name")}
                  </View>
                  <View style={{ gap: 7 }}>
                    <T style={s.bold}>{c.mail}</T>
                    <TextInput
                      {...input("email")}
                      ref={field}
                      accessibilityLabel={c.mail}
                      autoCapitalize="none"
                      autoComplete="email"
                      keyboardType="email-address"
                      value={o.email}
                      onChangeText={(email) => patch({ email })}
                    />
                    {error("email")}
                  </View>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: o.adult }}
                    onPress={() => patch({ adult: !o.adult })}
                    style={[s.row, { minHeight: 48 }]}
                  >
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 7,
                        backgroundColor: o.adult ? accent : "white",
                        borderColor: accent,
                        borderWidth: 1.4,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {o.adult && <T style={{ color: "white" }}>✓</T>}
                    </View>
                    <T style={{ flex: 1 }}>{c.age}</T>
                  </Pressable>
                  {error("adult")}
                </>
              )}
              {stage === "work" && (
                <>
                  <Select
                    {...choose}
                    list={c.roles}
                    label={c.role}
                    selected={roleIds.findIndex((k) => k === o.role)}
                    onSelect={(i) => patch({ role: roleIds[i] })}
                  />
                  {error("role")}
                  <Select
                    {...choose}
                    list={c.periods}
                    label={c.years}
                    selected={periods.findIndex((k) => k === o.years)}
                    onSelect={(i) => patch({ years: periods[i] })}
                  />
                  {error("years")}
                  {(["training", "fostac"] as const).map((key) => (
                    <View key={key}>
                      <Segment
                        list={c.answers}
                        label={c[key]}
                        selected={answers.findIndex((k) => k === o[key])}
                        onSelect={(i) => patch({ [key]: answers[i] })}
                      />
                      {error(key)}
                    </View>
                  ))}
                </>
              )}
              {!!(message || p.error) && (
                <T accessibilityRole="alert" style={s.error}>
                  {message || p.error}
                </T>
              )}
            </Entrance>
          </View>
        </ScrollView>
        <View style={[s.wrap, { paddingVertical: 12 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            disabled={busy}
            onPress={() => act()}
            style={({ pressed }) => [
              s.action,
              { opacity: pressed || busy ? 0.8 : 1 },
            ]}
          >
            {busy ? (
              <ActivityIndicator color="white" />
            ) : (
              <T style={[s.bold, { color: "white", fontSize: 16 }]}>{label}</T>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
