import { useCallback, useRef, useState } from 'react'
import { Text, TextInput, useKeyboardInset, useSafeAreaInsets, View } from 'nitro-ui-renderer'
import type { TextInputRef } from 'nitro-ui-renderer'
import { Button } from '../components/Button'
import { useTestID } from '../bench/testID'

const inputStyle = { background: '#f2f2f7', cornerRadius: 8 }

function useInput(testID: string) {
  const native = useRef<TextInputRef | null>(null)
  const setID = useTestID<TextInputRef>(testID)
  const ref = useCallback((view: TextInputRef | null) => {
    native.current = view
    setID(view)
  }, [setID])
  return { native, ref }
}

export function FormScreen() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const insets = useSafeAreaInsets()
  const keyboardInset = useKeyboardInset()
  const nameInput = useInput('form-name')
  const emailInput = useInput('form-email')
  const messageInput = useInput('form-message')
  const previewRef = useTestID('form-preview')

  const total = name.length + email.length + message.length
  const preview = `${name} ${email}: ${message} (${total} chars)`

  const submit = () => {
    // setText bypasses edit events, so the state is cleared alongside it.
    nameInput.native.current?.setText('')
    emailInput.native.current?.setText('')
    messageInput.native.current?.setText('')
    setName('')
    setEmail('')
    setMessage('')
  }

  return (
    <View
      style={{ background: 'white' }}
      layout={{ flex: 1, gap: 12, paddingHorizontal: 16, paddingTop: insets.top + 16, paddingBottom: insets.bottom + keyboardInset + 16 }}
    >
      <TextInput
        ref={nameInput.ref}
        placeholder="Name"
        onTextChanged={(change) => setName(change.text)}
        style={inputStyle}
        layout={{ paddingHorizontal: 12 }}
      />
      <TextInput
        ref={emailInput.ref}
        placeholder="Email"
        onTextChanged={(change) => setEmail(change.text)}
        style={inputStyle}
        layout={{ paddingHorizontal: 12 }}
      />
      <TextInput
        ref={messageInput.ref}
        multiline
        placeholder="Message"
        onTextChanged={(change) => setMessage(change.text)}
        style={inputStyle}
        layout={{ padding: 12 }}
      />
      <Text ref={previewRef} fontSize={15} color="#333333">{preview}</Text>
      <Button testID="form-submit" title="Submit" onPress={submit} layout={{ alignSelf: 'flex-start' }} />
    </View>
  )
}
