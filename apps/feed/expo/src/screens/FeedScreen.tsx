import { memo, useCallback, useRef } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { mark } from 'marker-expo';

import { AVATARS, ITEMS, type Item } from '../data';
import type { FeedStackParamList } from '../navigation';

type Props = NativeStackScreenProps<FeedStackParamList, 'FeedHome'>;

const Row = memo(function Row({ item, onPress }: { item: Item; onPress: (index: number) => void }) {
  return (
    <Pressable testID={`row-${item.index}`} style={styles.row} onPress={() => onPress(item.index)}>
      <Image source={AVATARS[item.avatar]} style={styles.avatar} />
      <View style={styles.col}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={2}>
          {item.subtitle}
        </Text>
      </View>
      <Text style={styles.likes}>♥ {item.likes}</Text>
    </Pressable>
  );
});

const Separator = () => <View style={styles.separator} />;
const keyExtractor = (item: Item) => item.id;

export default function FeedScreen({ navigation }: Props) {
  const fullyDrawn = useRef(false);

  const onPress = useCallback(
    (index: number) => navigation.navigate('Detail', { index }),
    [navigation],
  );

  // FlashList v2 onLoad: fires (after a requestAnimationFrame) once the first layout with real items has been
  // committed. ITEMS is non-empty and synchronous, so these are data rows, never a placeholder.
  const onLoad = useCallback(() => {
    if (fullyDrawn.current || ITEMS.length === 0) return;
    fullyDrawn.current = true;
    mark('FullyDrawn');
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: Item }) => <Row item={item} onPress={onPress} />,
    [onPress],
  );

  return (
    <FlashList
      testID="feed-list"
      style={styles.list}
      data={ITEMS}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      ItemSeparatorComponent={Separator}
      onLoad={onLoad}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: '#fff' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 12,
    backgroundColor: '#fff',
  },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  col: { flex: 1 },
  title: { fontSize: 16, fontWeight: '600', color: '#000' },
  subtitle: { fontSize: 14, fontWeight: '400', color: '#666' },
  likes: { fontSize: 13, fontWeight: '400', color: '#666' },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: '#ccc' },
});
