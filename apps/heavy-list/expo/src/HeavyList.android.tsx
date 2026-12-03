// Heavy list, Expo on Android: @expo/ui's Jetpack Compose components, the Android twin of the iOS port's SwiftUI
// (HeavyList.ios.tsx). One Host, a LazyColumn with one LazyColumn.Items (data / keyExtractor / a row render
// function, recycling on), rows of Row/Column/Box with modifiers, paragraphs as one Text of nested Text spans
// (one AnnotatedString), reactions in a FlowRow. Images are expo-image views hosted with RNHostView, as on iOS.
import { Box, Column, FlowRow, Host, HorizontalDivider, LazyColumn, RNHostView, Row, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  border,
  clickable,
  clip,
  fillMaxWidth,
  height,
  padding,
  paddingAll,
  Shapes,
  size,
  testID,
  weight,
  semantics,
} from '@expo/ui/jetpack-compose/modifiers';
import { Image as ExpoImage } from 'expo-image';
import { useCallback, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFullyDrawnOnce } from './markers';
import {
  CARD_BORDER,
  CONTENT_WIDTH,
  FILL,
  HAIRLINE,
  keyExtractor,
  LABEL2,
  LINK_BLUE,
  MESSAGES,
  photoFrames,
  QUOTE_BAR,
  relativeTime,
  SECONDARY,
  TAG_PURPLE,
  type LinkCard,
  type Message,
  type Photo,
  type Quote,
  type Reaction,
  type Run,
} from './data';
import { IMAGES } from './images';

type Bumps = Readonly<Record<string, number>>;

export default function HeavyList() {
  const insets = useSafeAreaInsets();
  // Reaction taps: app state keyed by message id + emoji (added to the data's count).
  const [bumps, setBumps] = useState<Bumps>({});
  const bump = useCallback((key: string) => {
    setBumps((previous) => ({ ...previous, [key]: (previous[key] ?? 0) + 1 }));
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: Message }) => <MessageRow message={item} bumps={bumps} onBump={bump} />,
    [bumps, bump],
  );

  return (
    <Host style={{ flex: 1, backgroundColor: '#FFFFFF' }} colorScheme="light">
      <Column modifiers={[background('#FFFFFF'), padding(0, insets.top, 0, 0)]}>
        <Row verticalAlignment="center" modifiers={[fillMaxWidth(), padding(16, 10, 16, 10)]}>
          <Text style={{ fontSize: 17, fontWeight: '600' }} color="#000000" modifiers={[weight(1)]}>
            Heavy list
          </Text>
          <Text style={{ fontSize: 13 }} color={SECONDARY}>
            Live: off
          </Text>
        </Row>
        <HorizontalDivider thickness={0.5} color={HAIRLINE} />
        <LazyColumn contentPadding={{ bottom: insets.bottom }} modifiers={[testID('messages'), background('#FFFFFF')]}>
          <LazyColumn.Items data={MESSAGES} keyExtractor={keyExtractor} estimatedItemSize={160}>
            {renderItem}
          </LazyColumn.Items>
        </LazyColumn>
      </Column>
    </Host>
  );
}

function MessageRow({ message, bumps, onBump }: { message: Message; bumps: Bumps; onBump: (key: string) => void }) {
  useFullyDrawnOnce();
  const time = relativeTime(message.minutesAgo);
  return (
    <Column modifiers={[fillMaxWidth(), semantics({ contentDescription: `${message.author}, ${time}` })]}>
      <Row horizontalArrangement={{ spacedBy: 12 }} modifiers={[fillMaxWidth(), padding(16, 12, 16, 12)]}>
        <BundleImage name={message.avatar} width={40} height={40} shape={Shapes.Circle} />
        <Column modifiers={[weight(1)]}>
          {/* Gap: Compose Row alignment has no baseline option here; bottom alignment is used. */}
          <Row horizontalArrangement={{ spacedBy: 6 }} verticalAlignment="bottom">
            <Text style={{ fontSize: 15, fontWeight: '600' }} color="#000000" maxLines={1} overflow="ellipsis">
              {message.author}
            </Text>
            <Text style={{ fontSize: 13 }} color={SECONDARY} maxLines={1}>
              {time}
            </Text>
          </Row>
          {message.quote && <QuoteBox quote={message.quote} />}
          <Column verticalArrangement={{ spacedBy: 8 }} modifiers={[padding(0, 6, 0, 0)]}>
            {message.paragraphs.map((runs, i) => (
              <Paragraph key={i} runs={runs} />
            ))}
          </Column>
          {message.photos && message.photos.length > 0 && <PhotoGrid photos={message.photos} />}
          {message.link && <LinkCardView link={message.link} />}
          {message.reactions && message.reactions.length > 0 && (
            <Reactions id={message.id} reactions={message.reactions} bumps={bumps} onBump={onBump} />
          )}
        </Column>
      </Row>
      <HorizontalDivider thickness={0.5} color={HAIRLINE} modifiers={[padding(68, 0, 0, 0)]} />
    </Column>
  );
}

/** One paragraph as one Text whose nested Texts are its runs: Compose builds one AnnotatedString. */
function Paragraph({ runs }: { runs: Run[] }) {
  return (
    <Text style={{ fontSize: 16 }} color="#000000" modifiers={[fillMaxWidth()]}>
      {runs.map((run, i) => {
        switch (run.s) {
          case 'bold':
            return <Text key={i} style={{ fontWeight: '600' }}>{run.t}</Text>;
          case 'italic':
            return <Text key={i} style={{ fontStyle: 'italic' }}>{run.t}</Text>;
          case 'code':
            return <Text key={i} style={{ fontFamily: 'monospace', fontSize: 15, background: FILL }}>{run.t}</Text>;
          case 'link':
            return <Text key={i} color={LINK_BLUE} style={{ textDecoration: 'underline' }}>{run.t}</Text>;
          case 'mention':
            return <Text key={i} color={LINK_BLUE} style={{ fontWeight: '600' }}>{run.t}</Text>;
          case 'tag':
            return <Text key={i} color={TAG_PURPLE}>{run.t}</Text>;
          default:
            return <Text key={i}>{run.t}</Text>;
        }
      })}
    </Text>
  );
}

function QuoteBox({ quote }: { quote: Quote }) {
  // The 3-dp bar: the bar colour fills the clipped box, and the content's #F2F2F7 starts 3 dp in.
  return (
    <Column
      modifiers={[
        padding(0, 6, 0, 0),
        fillMaxWidth(),
        clip(Shapes.RoundedCorner(8)),
        background(QUOTE_BAR),
        padding(3, 0, 0, 0),
        background(FILL),
        paddingAll(8),
      ]}>
      <Text style={{ fontSize: 13, fontWeight: '600' }} color={LABEL2}>
        {quote.author}
      </Text>
      <Text style={{ fontSize: 13 }} color={LABEL2} maxLines={2} overflow="ellipsis">
        {quote.excerpt}
      </Text>
    </Column>
  );
}

function PhotoGrid({ photos }: { photos: Photo[] }) {
  const f = photoFrames(photos);
  let grid;
  if (f.kind === 1) {
    grid = <BundleImage name={photos[0].src} width={f.w} height={f.h} />;
  } else if (f.kind === 3) {
    grid = (
      <Row horizontalArrangement={{ spacedBy: 4 }}>
        <BundleImage name={photos[0].src} width={f.big} height={f.big} />
        <Column verticalArrangement={{ spacedBy: 4 }}>
          <BundleImage name={photos[1].src} width={f.small} height={f.smallH} />
          <BundleImage name={photos[2].src} width={f.small} height={f.smallH} />
        </Column>
      </Row>
    );
  } else {
    grid = (
      <Column verticalArrangement={{ spacedBy: 4 }}>
        <Row horizontalArrangement={{ spacedBy: 4 }}>
          <BundleImage name={photos[0].src} width={f.s} height={f.s} />
          <BundleImage name={photos[1].src} width={f.s} height={f.s} />
        </Row>
        {f.kind === 4 && (
          <Row horizontalArrangement={{ spacedBy: 4 }}>
            <BundleImage name={photos[2].src} width={f.s} height={f.s} />
            <BundleImage name={photos[3].src} width={f.s} height={f.s} />
          </Row>
        )}
      </Column>
    );
  }
  return <Box modifiers={[padding(0, 8, 0, 0), clip(Shapes.RoundedCorner(12))]}>{grid}</Box>;
}

function LinkCardView({ link }: { link: LinkCard }) {
  return (
    <Column
      modifiers={[
        padding(0, 8, 0, 0),
        fillMaxWidth(),
        clip(Shapes.RoundedCorner(12)),
        // Gap: Compose's border modifier here takes no shape, so the 0.5 border is a rectangle clipped at the corners.
        border(0.5, CARD_BORDER),
      ]}>
      <BundleImage name={link.thumb} width={CONTENT_WIDTH} height={140} />
      <Column modifiers={[fillMaxWidth(), paddingAll(10)]}>
        <Text style={{ fontSize: 12 }} color={SECONDARY}>
          {link.site.toUpperCase()}
        </Text>
        <Text style={{ fontSize: 15, fontWeight: '600' }} color="#000000" maxLines={2} overflow="ellipsis">
          {link.title}
        </Text>
        <Text style={{ fontSize: 13 }} color={LABEL2} maxLines={2} overflow="ellipsis">
          {link.description}
        </Text>
      </Column>
    </Column>
  );
}

function Reactions({ id, reactions, bumps, onBump }: { id: string; reactions: Reaction[]; bumps: Bumps; onBump: (key: string) => void }) {
  return (
    <FlowRow
      horizontalArrangement={{ spacedBy: 6 }}
      verticalArrangement={{ spacedBy: 6 }}
      modifiers={[padding(0, 8, 0, 0)]}>
      {reactions.map((r) => {
        const key = `${id}|${r.emoji}`;
        return (
          <Row
            key={key}
            horizontalArrangement={{ spacedBy: 4 }}
            verticalAlignment="center"
            modifiers={[
              height(28),
              clip(Shapes.RoundedCorner(14)),
              background(FILL),
              clickable(() => onBump(key)),
              padding(10, 0, 10, 0),
            ]}>
            <Text style={{ fontSize: 14 }}>{r.emoji}</Text>
            <Text style={{ fontSize: 13, fontWeight: '600' }} color={LABEL2}>
              {String(r.count + (bumps[key] ?? 0))}
            </Text>
          </Row>
        );
      })}
    </FlowRow>
  );
}

// expo-image (downsampled to the view's size, decoded off the main thread, cached) hosted in the Compose row
// through RNHostView. The #E5E5EA background shows until the decode lands.
function BundleImage({ name, width, height: h, shape }: { name: string; width: number; height: number; shape?: ReturnType<typeof Shapes.RoundedCorner> }) {
  return (
    <Box modifiers={[size(width, h), ...(shape ? [clip(shape)] : [])]}>
      <RNHostView>
        <ExpoImage
          source={IMAGES[name]}
          recyclingKey={name}
          contentFit="cover"
          transition={null}
          style={{ width, height: h, backgroundColor: HAIRLINE }}
        />
      </RNHostView>
    </Box>
  );
}
