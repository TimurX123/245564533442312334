import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Fraction } from '@/components/ui';
import { courses } from '@/content';
import { HandwritingPad } from '@/ink/HandwritingPad';
import type { RecognitionResult } from '@/recognition';
import { useProgress, type PenMode } from '@/state/progress';
import { dayKey, displayStreak, plural } from '@/state/streak';
import { accents, colors, fonts, radius } from '@/theme';

const PEN_MODES: { key: PenMode; label: string; hint: string }[] = [
  { key: 'auto', label: 'Авто', hint: 'Как только приложение заметит стилус, пальцы перестанут рисовать — ладонь можно класть на экран.' },
  { key: 'penOnly', label: 'Только стилус', hint: 'Рисует только стилус. Пальцем можно листать и нажимать кнопки.' },
  { key: 'any', label: 'Палец тоже', hint: 'Рисовать можно и пальцем, и стилусом.' },
];

export default function Profile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, updateSettings, reset, penOnly } = useProgress();
  const [result, setResult] = useState<RecognitionResult>({ kind: 'empty' });
  const [fractionPad, setFractionPad] = useState(false);
  const streak = displayStreak(state.streak, dayKey(new Date()));
  const totalLessons = courses.reduce((n, c) => n + c.lessons.length, 0);
  const done = Object.keys(state.completed).length;

  const confirmReset = () => {
    const doReset = () => reset();
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.('Сбросить весь прогресс?')) doReset();
      return;
    }
    Alert.alert('Сбросить прогресс?', 'Опыт, серия и пройденные уроки будут удалены.', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Сбросить', style: 'destructive', onPress: doReset },
    ]);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }]}>
      <View style={styles.page}>
        <View style={styles.header}>
          <Pressable accessibilityLabel="Назад" onPress={() => router.back()} style={styles.back} hitSlop={10}>
            <Text style={styles.backText}>←</Text>
          </Pressable>
          <Text style={styles.title}>Профиль</Text>
        </View>

        <View style={styles.stats}>
          <Stat value={`⚡ ${state.xp}`} label="опыта" />
          <Stat value={`🔥 ${streak}`} label={`${plural(streak, ['день', 'дня', 'дней'])} подряд · рекорд ${state.streak.best}`} />
          <Stat value={`📚 ${done}/${totalLessons}`} label="уроков" />
        </View>

        <Text style={styles.section}>Стилус и рукописный ввод</Text>
        <View style={styles.card}>
          <Text style={styles.label}>Кто рисует</Text>
          <View style={styles.segment}>
            {PEN_MODES.map((m) => (
              <Pressable
                key={m.key}
                accessibilityRole="radio"
                accessibilityState={{ selected: state.settings.penMode === m.key }}
                onPress={() => updateSettings({ penMode: m.key })}
                style={[styles.segmentItem, state.settings.penMode === m.key && styles.segmentActive]}
              >
                <Text style={[styles.segmentText, state.settings.penMode === m.key && { color: colors.ink }]}>{m.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.help}>{PEN_MODES.find((m) => m.key === state.settings.penMode)?.hint}</Text>
          <Text style={styles.status}>
            {state.stylusSeen ? '🖊 Стилус обнаружен' : 'Стилус пока не обнаружен'} · сейчас {penOnly ? 'рисует только стилус' : 'рисует и палец'}
          </Text>
          <Row label="Сразу открывать рукописный ввод" value={state.settings.preferHandwriting} onChange={(v) => updateSettings({ preferHandwriting: v })} />
          <Row label="Вибрация при ответе" value={state.settings.haptics} onChange={(v) => updateSettings({ haptics: v })} />
        </View>

        <Text style={styles.section}>Проверь распознавание</Text>
        <View style={styles.card}>
          <Text style={styles.help}>
            Напиши число — например 125, −7 или 3,5. Дробь пиши столбиком: числитель, горизонтальная черта, знаменатель.
          </Text>
          <View style={styles.segment}>
            {[false, true].map((f) => (
              <Pressable key={String(f)} onPress={() => {
                  setFractionPad(f);
                  setResult({ kind: 'empty' });
                }} style={[styles.segmentItem, fractionPad === f && styles.segmentActive]}>
                <Text style={[styles.segmentText, fractionPad === f && { color: colors.ink }]}>{f ? 'Дробь' : 'Число'}</Text>
              </Pressable>
            ))}
          </View>
          <HandwritingPad key={String(fractionPad)} onResult={setResult} fraction={fractionPad} accent={accents.blue.main} height={180} testID="playground-pad" />
          <View style={styles.result} testID="playground-result">
            {result.kind === 'empty' ? (
              <Text style={styles.resultMuted}>Здесь появится распознанное</Text>
            ) : result.kind === 'fraction' ? (
              <View style={styles.resultRow}>
                {result.value < 0 ? <Text style={styles.resultText}>−</Text> : null}
                <Fraction numerator={result.numerator.replace('-', '')} denominator={result.denominator} size={26} />
                <Text style={styles.conf}>уверенность {Math.round(result.confidence * 100)}%</Text>
              </View>
            ) : (
              <View style={styles.resultRow}>
                <Text style={styles.resultText}>{result.text.replace('-', '−')}</Text>
                <Text style={styles.conf}>
                  {result.kind === 'unknown' ? 'не похоже на число' : `уверенность ${Math.round(result.confidence * 100)}%`}
                </Text>
              </View>
            )}
          </View>
        </View>

        <Button variant="secondary" title="Сбросить прогресс" onPress={confirmReset} style={{ marginTop: 12 }} />
        <Text style={styles.footer}>Смекалка · математика, которую понимаешь руками</Text>
      </View>
    </ScrollView>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Row({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: accents.blue.main, false: colors.border }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 18 },
  page: { width: '100%', maxWidth: 760, alignSelf: 'center', gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 22, fontFamily: fonts.black, color: colors.ink },
  title: { fontFamily: fonts.black, fontSize: 28, color: colors.ink },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 12, alignItems: 'center' },
  statValue: { fontFamily: fonts.black, fontSize: 19, color: colors.ink },
  statLabel: { fontFamily: fonts.bold, fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 2 },
  section: { fontFamily: fonts.black, fontSize: 20, color: colors.ink, marginTop: 8 },
  card: { borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.lg, padding: 16, gap: 12 },
  label: { fontFamily: fonts.heavy, fontSize: 15, color: colors.ink },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, padding: 4, gap: 4 },
  segmentItem: { flex: 1, paddingVertical: 9, borderRadius: 12, alignItems: 'center' },
  segmentActive: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.border },
  segmentText: { fontFamily: fonts.heavy, fontSize: 14, color: colors.muted },
  help: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  status: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink, flex: 1 },
  result: { minHeight: 64, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: 8 },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  resultText: { fontFamily: fonts.black, fontSize: 30, color: colors.ink },
  resultMuted: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted },
  conf: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
  footer: { fontFamily: fonts.bold, fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 12 },
});
