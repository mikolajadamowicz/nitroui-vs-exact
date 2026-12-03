// Heavy list (apps/heavy-list/SPEC.md) on NitroUI: a top bar above one List of the 10,000 messages.
// Built like apps/feed/nitroui: a ListDataSource filled before the first render, one row renderer,
// bundled images through ImageLoaders, the test id on a View around the List.
import { useState } from 'react'
import { createListDataSource, List, Text, useSafeAreaInsets, View, type ListRenderers } from 'nitro-ui-renderer'
import { useTestID } from './bench/testID'
import { MESSAGES, type Message } from './data/messages'
import { MessageRow } from './MessageRow'

type Types = { message: Message }

function createSource() {
  const source = createListDataSource<Types>({
    // Messages are immutable fixtures; identical data never needs rebinding.
    isContentEqualByType: { message: (a, b) => a.data === b.data },
  })
  source.replaceData(MESSAGES.map((m) => ({ key: m.id, type: 'message' as const, data: m })))
  return source
}

const renderers: ListRenderers<Types> = {
  message: ({ item }) => <MessageRow message={item.data} />,
}

export function App() {
  const [source] = useState(createSource)
  const insets = useSafeAreaInsets()
  const listRef = useTestID('messages')
  return (
    <View style={{ background: 'white' }} layout={{ flex: 1 }}>
      <View layout={{ paddingTop: insets.top }}>
        <View layout={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 }}>
          <Text fontSize={17} fontWeight="semibold" layout={{ flex: 1 }}>Heavy list</Text>
          <Text fontSize={13} color="#8E8E93">Live: off</Text>
        </View>
        <View style={{ background: '#E5E5EA' }} layout={{ height: 0.5 }} />
      </View>
      {/* List has no ref prop in NitroUI 0.2.1, so `messages` is set on its full-size container. */}
      <View ref={listRef} layout={{ flex: 1 }}>
        <List
          dataSource={source}
          renderers={renderers}
          estimatedItemSize={160}
          contentPadding={{ bottom: insets.bottom }}
          layout={{ flex: 1 }}
        />
      </View>
    </View>
  )
}
