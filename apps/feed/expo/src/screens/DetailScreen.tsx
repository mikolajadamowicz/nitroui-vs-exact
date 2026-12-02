import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Button, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { mark } from 'marker-expo';

import { AVATARS, ITEMS } from '../data';
import type { FeedStackParamList } from '../navigation';

type Props = NativeStackScreenProps<FeedStackParamList, 'Detail'>;

export default function DetailScreen({ navigation, route }: Props) {
  const item = ITEMS[route.params.index];
  const [liked, setLiked] = useState(false);
  const shown = useRef(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: item.title });
  }, [navigation, item.title]);

  // onLayout of the content root fires once Fabric has laid out and mounted the detail content;
  // the extra frame aligns the marker with the content being on screen (not the end of the push animation).
  const onLayout = useCallback(() => {
    if (shown.current) return;
    shown.current = true;
    requestAnimationFrame(() => mark('DetailShown'));
  }, []);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <View onLayout={onLayout} style={styles.inner}>
        <Image source={AVATARS[item.avatar]} style={styles.avatar} />
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.subtitle}>{item.subtitle}</Text>
        <Text style={styles.body}>{item.body}</Text>
        <Button
          testID="detail-like"
          title={`Like (${item.likes + (liked ? 1 : 0)})`}
          onPress={() => setLiked((v) => !v)}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16 },
  inner: { gap: 12 },
  avatar: { width: 160, height: 160, borderRadius: 80, alignSelf: 'center' },
  title: { fontSize: 22, fontWeight: '600', color: '#000' },
  subtitle: { fontSize: 16, color: '#333' },
  body: { fontSize: 16, fontWeight: '400', color: '#000' },
});
