import { useRef, useState } from 'react'
import { createListDataSource, List, Text, useSafeAreaInsets, View, type ListRenderers } from 'nitro-ui-renderer'
import { Button } from '../components/Button'
import { markAfterNextFrame } from '../bench/markers'
import { useTestID } from '../bench/testID'
import { buildRows, type StressRow } from '../data/stressRows'

type StressTypes = { row: StressRow }

function StressRowView({ row, index }: { row: StressRow; index: number }) {
  const ref = useTestID(`stress-row-${index}`)
  return (
    <View ref={ref} layout={{ height: 44, paddingHorizontal: 16, justifyContent: 'center' }}>
      <Text fontSize={16} numberOfLines={1}>{row.label}</Text>
    </View>
  )
}

const renderers: ListRenderers<StressTypes> = {
  row: ({ item, index }) => <StressRowView row={item.data} index={index} />,
}

function toItems(rows: readonly StressRow[]) {
  return rows.map((row) => ({ key: String(row.id), type: 'row' as const, data: row, height: 44 }))
}

export function StressScreen() {
  const [source] = useState(() => createListDataSource<StressTypes>({
    // Rows are immutable; only rows whose label changed are rebound.
    isContentEqualByType: { row: (a, b) => a.data.label === b.data.label },
  }))
  const rows = useRef<StressRow[]>([])
  const insets = useSafeAreaInsets()
  const listRef = useTestID('stress-list')

  // Each operation replaces the data source contents in one change set, then marks the frame after.
  const apply = (next: StressRow[]) => {
    rows.current = next
    source.replaceData(toItems(next))
    markAfterNextFrame('StressDone')
  }
  const create1k = () => apply(buildRows(1000))
  const create10k = () => apply(buildRows(10000))
  const update = () => {
    const next = rows.current.slice()
    for (let i = 0; i < next.length; i += 10) {
      const row = next[i]!
      next[i] = { id: row.id, label: `${row.label} !!!` }
    }
    apply(next)
  }
  const swap = () => {
    const next = rows.current.slice()
    if (next.length >= 999) {
      const a = next[1]!
      next[1] = next[998]!
      next[998] = a
    }
    apply(next)
  }
  const clear = () => apply([])

  return (
    <View style={{ background: 'white' }} layout={{ flex: 1, paddingTop: insets.top }}>
      <View layout={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 8 }}>
        <Button testID="stress-create-1k" title="Create 1,000" onPress={create1k} />
        <Button testID="stress-create-10k" title="Create 10,000" onPress={create10k} />
        <Button testID="stress-update" title="Update every 10th" onPress={update} />
        <Button testID="stress-swap" title="Swap rows" onPress={swap} />
        <Button testID="stress-clear" title="Clear" onPress={clear} />
      </View>
      {/* List has no ref prop in NitroUI 0.2.1, so `stress-list` is set on its full-size container. */}
      <View ref={listRef} layout={{ flex: 1 }}>
        <List
          dataSource={source}
          renderers={renderers}
          estimatedItemSize={44}
          contentPadding={{ bottom: insets.bottom }}
          layout={{ flex: 1 }}
        />
      </View>
    </View>
  )
}
