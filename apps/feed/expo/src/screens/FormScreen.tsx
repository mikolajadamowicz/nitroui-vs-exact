import { useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, TextInput } from 'react-native';

export default function FormScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const total = name.length + email.length + message.length;
  const preview = `${name} ${email}: ${message} (${total} chars)`;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <TextInput testID="form-name" placeholder="Name" value={name} onChangeText={setName} style={styles.input} />
      <TextInput
        testID="form-email"
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        style={styles.input}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <TextInput
        testID="form-message"
        placeholder="Message"
        value={message}
        onChangeText={setMessage}
        style={[styles.input, styles.multiline]}
        multiline
      />
      <Text testID="form-preview" style={styles.preview}>
        {preview}
      </Text>
      <Button
        testID="form-submit"
        title="Submit"
        onPress={() => {
          setName('');
          setEmail('');
          setMessage('');
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16, gap: 12 },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#999',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    color: '#000',
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  preview: { fontSize: 14, color: '#333' },
});
