import { memo, useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { mark } from 'marker-expo';

import { buildRows, swapRows, updateEvery10th, type StressRow } from '../stress';

type State = { rows: StressRow[]; op: number };

const StressRowView = memo(function StressRowView({ row, index }: { row: StressRow; index: number }) {
  return (
    <View testID={`stress-row-${index}`} style={styles.row}>
      <Text style={styles.label}>{row.label}</Text>
    </View>
  );
});

const renderItem = ({ item, index }: { item: StressRow; index: number }) => (
  <StressRowView row={item} index={index} />
);
const keyExtractor = (item: StressRow) => String(item.id);

function OpButton({ id, label, onPress }: { id: string; label: string; onPress: () => void }) {
  return (
    <Pressable testID={id} onPress={onPress} style={styles.button}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

export default function StressScreen() {
  const [state, setState] = useState<State>({ rows: [], op: 0 });

  const apply = useCallback((fn: (rows: StressRow[]) => StressRow[]) => {
    setState((s) => ({ rows: fn(s.rows), op: s.op + 1 }));
  }, []);
  // Rows are generated outside the state updater so nextId advances exactly once per tap.
  const replace = useCallback((rows: StressRow[]) => apply(() => rows), [apply]);

  // StressDone: passive effect after the commit that carries the new data, then one frame so the
  // mounted native views (and FlashList's synchronous layout corrections) are on screen.
  useEffect(() => {
    if (state.op === 0) return;
    requestAnimationFrame(() => mark('StressDone'));
  }, [state.op]);

  return (
    <View style={styles.container}>
      <View style={styles.buttons}>
        <OpButton id="stress-create-1k" label="Create 1,000" onPress={() => replace(buildRows(1000))} />
        <OpButton id="stress-create-10k" label="Create 10,000" onPress={() => replace(buildRows(10000))} />
        <OpButton id="stress-update" label="Update every 10th" onPress={() => apply(updateEvery10th)} />
        <OpButton id="stress-swap" label="Swap rows" onPress={() => apply(swapRows)} />
        <OpButton id="stress-clear" label="Clear" onPress={() => replace([])} />
      </View>
      <FlashList
        testID="stress-list"
        style={styles.list}
        data={state.rows}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 8 },
  button: { backgroundColor: '#1f6feb', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 8 },
  buttonText: { color: '#fff', fontSize: 14 },
  list: { flex: 1 },
  row: { height: 44, paddingHorizontal: 16, justifyContent: 'center' },
  label: { fontSize: 16, fontWeight: '400', color: '#000' },
});
