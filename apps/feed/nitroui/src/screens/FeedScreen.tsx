import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { useNavigation } from 'nitro-ui-navigation'
import type { StackNavigationProp } from 'nitro-ui-navigation'
import {
  createListDataSource,
  Image,
  List,
  TapGestureRecognizer,
  Text,
  useSafeAreaInsets,
  View,
  type ListRenderers,
} from 'nitro-ui-renderer'
import type { View as NativeView } from 'nitro-ui-renderer/hybrids'
import { markFullyDrawnOnce } from '../bench/markers'
import { applyTabBarTestIDs, useTestID } from '../bench/testID'
import { avatarImage, feedItems, type FeedItem } from '../data/feed'
import type { FeedStackRoutes } from './routes'

type FeedTypes = { item: FeedItem }

function createFeedSource() {
  const source = createListDataSource<FeedTypes>({
    // Items are immutable fixtures; identical data never needs rebinding.
    isContentEqualByType: { item: (a, b) => a.data === b.data },
  })
  source.replaceData(feedItems.map((item) => ({ key: item.id, type: 'item' as const, data: item })))
  return source
}

function FeedRow({ item }: { item: FeedItem }) {
  const navigation = useNavigation<StackNavigationProp<FeedStackRoutes>>()
  const gestures = useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = () => navigation.push('Detail', { index: item.index })
    return [tap]
  }, [navigation, item.index])
  const ref = useTestID(`row-${item.index}`)

  // The first bound row means the list is rendering real data (not a placeholder).
  useLayoutEffect(() => {
    markFullyDrawnOnce()
  }, [])

  return (
    <View ref={ref} gestureRecognizers={gestures}>
      <View layout={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 }}>
        <Image
          image={avatarImage(item.avatar)}
          recyclingKey={item.avatar}
          resizeMode="cover"
          style={{ cornerRadius: 24 }}
          layout={{ width: 48, height: 48, overflow: 'hidden' }}
        />
        <View layout={{ flex: 1, flexShrink: 1 }}>
          <Text fontSize={16} fontWeight="semibold" numberOfLines={1}>{item.title}</Text>
          <Text fontSize={14} color="#666666" numberOfLines={2}>{item.subtitle}</Text>
        </View>
        <Text fontSize={13} color="#666666">{`♥ ${item.likes}`}</Text>
      </View>
      {/* Hairline separator. */}
      <View style={{ background: '#c6c6c8' }} layout={{ height: 0.5, marginLeft: 16 }} />
    </View>
  )
}

const renderers: ListRenderers<FeedTypes> = {
  item: ({ item }) => <FeedRow item={item.data} />,
}

const tabTestIDs = ['tab-feed', 'tab-form', 'tab-stress']

export function FeedScreen() {
  const [source] = useState(createFeedSource)
  const insets = useSafeAreaInsets()
  const listRef = useTestID('feed-list')
  const containerRef = useCallback((view: NativeView | null) => {
    if (view === null) return
    listRef(view)
    // The Feed tab is always mounted first, so it also labels the native tab bar buttons.
    applyTabBarTestIDs(view, tabTestIDs)
  }, [listRef])
  return (
    // List has no ref prop in NitroUI 0.2.1, so `feed-list` is set on its full-size container.
    <View ref={containerRef} style={{ background: 'white' }} layout={{ flex: 1 }}>
      <List
        dataSource={source}
        renderers={renderers}
        estimatedItemSize={73}
        contentPadding={{ top: insets.top, bottom: insets.bottom }}
        layout={{ flex: 1 }}
      />
    </View>
  )
}
