import { useLayoutEffect, useMemo, useState } from 'react'
import { Image, TapGestureRecognizer, Text, View } from 'nitro-ui-renderer'
import { markFullyDrawnOnce } from './bench/markers'
import { image, relativeTime, type LinkCard, type Message, type Photo, type Quote, type Reaction, type Run } from './data/messages'

const HAIRLINE = '#E5E5EA'
const SECONDARY = '#8E8E93'
const QUOTE_BAR = '#C7C7CC'
const FILL = '#F2F2F7'
const LABEL2 = '#3C3C43'
const CARD_BORDER = '#D1D1D6'

// Reaction taps: app state keyed by message id + emoji, added to the data's count. Module state, not
// row state, because List recycles row components across messages.
const bumps = new Map<string, number>()

export function MessageRow({ message }: { message: Message }) {
  // The first bound row means the list is rendering real data (not a placeholder).
  useLayoutEffect(() => {
    markFullyDrawnOnce()
  }, [])

  return (
    <View style={{ background: 'white' }}>
      <View layout={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, paddingHorizontal: 16 }}>
        <Image
          image={image(message.avatar)}
          recyclingKey={message.avatar}
          resizeMode="cover"
          style={{ cornerRadius: 20, background: HAIRLINE }}
          layout={{ width: 40, height: 40, flexShrink: 0, overflow: 'hidden' }}
        />
        <View layout={{ flex: 1, minWidth: 0 }}>
          <View layout={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Text fontSize={15} fontWeight="semibold" numberOfLines={1}>{message.author}</Text>
            <Text fontSize={13} color={SECONDARY} numberOfLines={1} layout={{ flexShrink: 0 }}>{relativeTime(message.minutesAgo)}</Text>
          </View>
          {message.quote && <QuoteBox quote={message.quote} />}
          <View layout={{ marginTop: 6, gap: 8 }}>
            {message.paragraphs.map((runs, i) => <Paragraph key={i} runs={runs} />)}
          </View>
          {message.photos && message.photos.length > 0 && <PhotoGrid photos={message.photos} />}
          {message.link && <LinkCardView link={message.link} />}
          {message.reactions && message.reactions.length > 0 && <Reactions id={message.id} reactions={message.reactions} />}
        </View>
      </View>
      {/* Hairline separator, inset 68 from the left. */}
      <View style={{ background: HAIRLINE }} layout={{ height: 0.5, marginLeft: 68 }} />
    </View>
  )
}

/**
 * Gap: NitroUI 0.2.1's Text sets one style on a whole label (no nested Text, no attributed string,
 * no italic, underline, monospaced system font or inline background). A paragraph is therefore one
 * Text with its runs joined, in the paragraph's base style (16 regular #000). See SPEC.md.
 */
function Paragraph({ runs }: { runs: Run[] }) {
  return <Text fontSize={16}>{runs.map((r) => r.t).join('')}</Text>
}

function QuoteBox({ quote }: { quote: Quote }) {
  // The 3-pt bar is a View beside the content: NitroUI has no per-side border.
  return (
    <View style={{ background: FILL, cornerRadius: 8 }} layout={{ marginTop: 6, flexDirection: 'row', overflow: 'hidden' }}>
      <View style={{ background: QUOTE_BAR }} layout={{ width: 3 }} />
      <View layout={{ flex: 1, padding: 8 }}>
        <Text fontSize={13} fontWeight="semibold" color={LABEL2}>{quote.author}</Text>
        <Text fontSize={13} color={LABEL2} numberOfLines={2}>{quote.excerpt}</Text>
      </View>
    </View>
  )
}

// The frame is a clipping View around the Image: on Android, NitroUI 0.2.1's Image draws a cover-scaled bitmap
// past its own bounds (overflow on the Image alone does not clip it), so a photo spilled over its neighbour.
function Photo({ photo, layout }: { photo: Photo; layout: object }) {
  return (
    <View style={{ background: HAIRLINE }} layout={{ overflow: 'hidden', ...layout }}>
      <Image
        image={image(photo.src)}
        recyclingKey={photo.src}
        resizeMode="cover"
        layout={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
      />
    </View>
  )
}

// Sized by flex layout and aspectRatio (as the Exact port's CSS), not from the window width.
function PhotoGrid({ photos }: { photos: Photo[] }) {
  let grid
  if (photos.length === 1) {
    const p = photos[0]!
    grid = <Photo photo={p} layout={{ width: '100%', aspectRatio: p.w / p.h, maxHeight: 320 }} />
  } else if (photos.length === 3) {
    grid = (
      <View layout={{ flexDirection: 'row', gap: 4 }}>
        <Photo photo={photos[0]!} layout={{ flex: 2, aspectRatio: 1 }} />
        <View layout={{ flex: 1, gap: 4 }}>
          <Photo photo={photos[1]!} layout={{ flex: 1 }} />
          <Photo photo={photos[2]!} layout={{ flex: 1 }} />
        </View>
      </View>
    )
  } else {
    const square = { flex: 1, aspectRatio: 1 }
    grid = (
      <View layout={{ gap: 4 }}>
        <View layout={{ flexDirection: 'row', gap: 4 }}>
          <Photo photo={photos[0]!} layout={square} />
          <Photo photo={photos[1]!} layout={square} />
        </View>
        {photos.length === 4 && (
          <View layout={{ flexDirection: 'row', gap: 4 }}>
            <Photo photo={photos[2]!} layout={square} />
            <Photo photo={photos[3]!} layout={square} />
          </View>
        )}
      </View>
    )
  }
  return <View style={{ cornerRadius: 12 }} layout={{ marginTop: 8, overflow: 'hidden' }}>{grid}</View>
}

function LinkCardView({ link }: { link: LinkCard }) {
  return (
    <View style={{ cornerRadius: 12, borderColor: CARD_BORDER }} layout={{ marginTop: 8, borderWidth: 0.5, overflow: 'hidden' }}>
      <Image
        image={image(link.thumb)}
        recyclingKey={link.thumb}
        resizeMode="cover"
        style={{ background: HAIRLINE }}
        layout={{ width: '100%', height: 140, overflow: 'hidden' }}
      />
      <View layout={{ padding: 10 }}>
        <Text fontSize={12} color={SECONDARY}>{link.site.toUpperCase()}</Text>
        <Text fontSize={15} fontWeight="semibold" numberOfLines={2}>{link.title}</Text>
        <Text fontSize={13} color={LABEL2} numberOfLines={2}>{link.description}</Text>
      </View>
    </View>
  )
}

function Reactions({ id, reactions }: { id: string; reactions: Reaction[] }) {
  return (
    <View layout={{ marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {reactions.map((r) => <Chip key={r.emoji} id={id} reaction={r} />)}
    </View>
  )
}

function Chip({ id, reaction }: { id: string; reaction: Reaction }) {
  const key = `${id}|${reaction.emoji}`
  const [, setTaps] = useState(0)
  const gestures = useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = () => {
      bumps.set(key, (bumps.get(key) ?? 0) + 1)
      setTaps((n) => n + 1)
    }
    return [tap]
  }, [key])
  const count = reaction.count + (bumps.get(key) ?? 0)
  return (
    <View
      gestureRecognizers={gestures}
      style={{ background: FILL, cornerRadius: 14 }}
      layout={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: 10 }}>
      <Text fontSize={14}>{reaction.emoji}</Text>
      <Text fontSize={13} fontWeight="semibold" color={LABEL2}>{String(count)}</Text>
    </View>
  )
}
