import { useMemo } from 'react'
import { TapGestureRecognizer, Text, View } from 'nitro-ui-renderer'
import type { ViewProps } from 'nitro-ui-renderer'
import { useTestID } from '../bench/testID'

export function Button({ testID, title, onPress, layout }: {
  testID: string
  title: string
  onPress: () => void
  layout?: ViewProps['layout']
}) {
  const gestures = useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = () => onPress()
    return [tap]
  }, [onPress])
  const ref = useTestID(testID)
  return (
    <View
      ref={ref}
      gestureRecognizers={gestures}
      style={{ background: '#007aff', cornerRadius: 8 }}
      layout={{ paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', ...layout }}
    >
      <Text color="white" fontSize={15} fontWeight="semibold">{title}</Text>
    </View>
  )
}
