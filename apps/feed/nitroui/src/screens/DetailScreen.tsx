import { useLayoutEffect, useState } from 'react'
import { Image, ScrollView, ScrollViewContent, Text, useSafeAreaInsets } from 'nitro-ui-renderer'
import { markAfterNextFrame } from '../bench/markers'
import { avatarImage, feedItems } from '../data/feed'
import { Button } from '../components/Button'

export function DetailScreen({ route }: { route: { params: { index: number } } }) {
  const item = feedItems[route.params.index]
  if (item === undefined) throw new Error(`Missing feed item ${route.params.index}`)
  const [liked, setLiked] = useState(false)
  const insets = useSafeAreaInsets()

  // Layout effects run after this content has been committed to native views.
  useLayoutEffect(() => {
    markAfterNextFrame('DetailShown')
  }, [])

  const likes = item.likes + (liked ? 1 : 0)
  return (
    // Content pads for the safe area itself, so iOS must not add the insets again.
    <ScrollView contentInsetAdjustmentBehavior="never" style={{ background: 'white' }} layout={{ flex: 1 }}>
      <ScrollViewContent layout={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16, paddingHorizontal: 16, gap: 12 }}>
        <Image
          image={avatarImage(item.avatar)}
          resizeMode="cover"
          style={{ cornerRadius: 80 }}
          layout={{ width: 160, height: 160, alignSelf: 'center', overflow: 'hidden' }}
        />
        <Text fontSize={22} fontWeight="semibold">{item.title}</Text>
        <Text fontSize={16}>{item.subtitle}</Text>
        <Text fontSize={16}>{item.body}</Text>
        <Button
          testID="detail-like"
          title={`Like (${likes})`}
          onPress={() => setLiked((value) => !value)}
          layout={{ alignSelf: 'flex-start', marginTop: 8 }}
        />
      </ScrollViewContent>
    </ScrollView>
  )
}
