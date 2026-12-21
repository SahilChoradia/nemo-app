import React, { useCallback, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, uploadVoiceTranscriptAudio } from '../api/client';
import { CHAT_SUGGESTIONS } from '../constants/config';
import { useVoiceCapture } from '../hooks/useVoiceRecorder';
import { Nemo } from '../components/Nemo';
import { AppText, Button, Card, Chip, Input, StateView } from '../components/UI';
import { useTheme } from '../theme/useTheme';

function formatPlainLanguage(text) {
  return String(text || '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function ChatScreen() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();

  const [activeId, setActiveId] = useState(null);
  const [draft, setDraft] = useState('');
  const [localMessages, setLocalMessages] = useState([]);
  const [chatError, setChatError] = useState('');
  const [transcribing, setTranscribing] = useState(false);

  const handleVoiceAudio = useCallback(async (uri) => {
    setTranscribing(true);
    setChatError('');
    try {
      const res = await uploadVoiceTranscriptAudio(uri);
      if (res.transcript) {
        setDraft((prev) => (prev ? `${prev} ${res.transcript}` : res.transcript));
        Haptics.selectionAsync().catch(() => {});
      }
    } catch (e) {
      setChatError(e.message || 'Could not transcribe voice message.');
    } finally {
      setTranscribing(false);
    }
  }, []);

  const voice = useVoiceCapture({
    onTranscript: setDraft,
    onRecordedAudio: handleVoiceAudio,
  });

  const convsQuery = useQuery({
    queryKey: ['conversations'],
    queryFn: () => apiFetch('/conversations'),
  });

  const msgsQuery = useQuery({
    queryKey: ['conversation-messages', activeId],
    queryFn: () => apiFetch(`/conversations/${activeId}`),
    enabled: Boolean(activeId),
  });

  const sendMutation = useMutation({
    mutationFn: (text) =>
      apiFetch('/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          ...(activeId ? { conversation_id: activeId } : {}),
        }),
      }),
    onSuccess: async (res, text) => {
      setChatError('');
      if (!activeId) {
        setActiveId(res.conversation_id);
      }
      setLocalMessages((prev) => [
        ...prev.filter((m) => !m.pending),
        { id: `u-${Date.now()}`, role: 'user', content: text },
        { id: `a-${Date.now() + 1}`, role: 'assistant', content: res.reply },
      ]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['conversations'] }),
        queryClient.invalidateQueries({ queryKey: ['conversation-messages', res.conversation_id] }),
      ]);
    },
    onError: (err) => {
      setLocalMessages((prev) => prev.filter((m) => !m.pending));
      setChatError(err.message || 'Nemo could not reply right now.');
    },
  });

  const deleteConvMutation = useMutation({
    mutationFn: (id) => apiFetch(`/conversations/${id}`, { method: 'DELETE' }),
    onSuccess: async (_, id) => {
      if (activeId === id) {
        setActiveId(null);
        setLocalMessages([]);
      }
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  const displayedMessages = activeId ? msgsQuery.data || localMessages : localMessages;

  const sendMessage = (text) => {
    const clean = (text ?? draft).trim();
    if (!clean || sendMutation.isPending) return;
    setDraft('');
    setChatError('');
    setLocalMessages((prev) => [
      ...prev,
      { id: `pending-${Date.now()}`, role: 'user', content: clean, pending: true },
    ]);
    sendMutation.mutate(clean);
  };

  const startNew = () => {
    setActiveId(null);
    setLocalMessages([]);
    setChatError('');
  };

  const conversations = convsQuery.data || [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Nemo
              mood={
                voice.isListening
                  ? 'listening'
                  : sendMutation.isPending || transcribing
                    ? 'thinking'
                    : 'idle'
              }
              size={50}
            />
            <View>
              <AppText weight="extraBold" style={{ fontSize: 19 }}>
                Ask Nemo
              </AppText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: voice.isListening ? colors.danger : colors.mint },
                  ]}
                />
                <AppText style={{ color: colors.muted, fontSize: 12 }}>
                  {voice.isListening
                    ? `Listening (${voice.durationSec}s)...`
                    : transcribing
                      ? 'Transcribing voice...'
                      : sendMutation.isPending
                        ? 'Analyzing your finances...'
                        : 'Grounded in your ₹ data'}
                </AppText>
              </View>
            </View>
          </View>
          <Button
            title="New"
            icon="add-outline"
            variant="secondary"
            onPress={startNew}
            style={{ paddingVertical: 8, paddingHorizontal: 12 }}
          />
        </View>

        {conversations.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ maxHeight: 50, paddingHorizontal: 14, paddingTop: 8 }}
          >
            {conversations.map((c) => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', marginRight: 6 }}>
                <Chip
                  label={c.title || 'Chat'}
                  selected={activeId === c.id}
                  onPress={() => {
                    setActiveId(c.id);
                    setLocalMessages([]);
                  }}
                />
                {activeId === c.id ? (
                  <TouchableOpacity
                    onPress={() => deleteConvMutation.mutate(c.id)}
                    style={{ marginLeft: -2, marginBottom: 8, paddingHorizontal: 4 }}
                  >
                    <Ionicons name="close-circle" size={18} color={colors.danger} />
                  </TouchableOpacity>
                ) : null}
              </View>
            ))}
          </ScrollView>
        ) : null}

        {activeId && msgsQuery.isLoading ? (
          <StateView loading />
        ) : activeId && msgsQuery.error ? (
          <StateView error={msgsQuery.error.message} onRetry={msgsQuery.refetch} />
        ) : (
          <FlatList
            data={displayedMessages}
            keyExtractor={(item, idx) => String(item.id || idx)}
            contentContainerStyle={{ padding: 14, flexGrow: 1 }}
            ListEmptyComponent={
              <Card style={{ marginTop: 10 }}>
                <AppText weight="extraBold" style={{ fontSize: 16, marginBottom: 4 }}>
                  Ask anything about your money
                </AppText>
                <AppText style={{ color: colors.muted, fontSize: 13, marginBottom: 12 }}>
                  Nemo answers strictly from your stored rupee transactions, budgets, and goals.
                </AppText>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {CHAT_SUGGESTIONS.map((prompt) => (
                    <Chip
                      key={prompt}
                      label={prompt}
                      selected={false}
                      onPress={() => sendMessage(prompt)}
                    />
                  ))}
                </View>
              </Card>
            }
            renderItem={({ item }) => {
              const isUser = item.role === 'user';
              return (
                <View
                  style={[
                    styles.bubble,
                    {
                      alignSelf: isUser ? 'flex-end' : 'flex-start',
                      backgroundColor: isUser ? colors.heroBg : colors.card,
                      borderColor: colors.border,
                      borderWidth: isUser ? 0 : 1,
                    },
                  ]}
                >
                  <AppText
                    style={{
                      color: isUser ? colors.heroText : colors.ink,
                      lineHeight: 21,
                    }}
                  >
                    {isUser ? item.content : formatPlainLanguage(item.content)}
                  </AppText>
                </View>
              );
            }}
          />
        )}

        {chatError || voice.statusMessage ? (
          <AppText weight="semiBold" style={{ color: colors.danger, paddingHorizontal: 16 }}>
            {chatError || voice.statusMessage}
          </AppText>
        ) : null}

        <View style={[styles.composer, { borderTopColor: colors.border, backgroundColor: colors.bg }]}>
          <TouchableOpacity
            onPress={() => (voice.isListening ? voice.stop() : voice.start())}
            disabled={transcribing || sendMutation.isPending}
            style={[
              styles.micBtn,
              {
                backgroundColor: voice.isListening ? colors.danger : colors.inputBg,
                borderColor: voice.isListening ? colors.danger : colors.border,
              },
            ]}
          >
            <Ionicons
              name={voice.isListening ? 'stop' : 'mic-outline'}
              size={20}
              color={voice.isListening ? '#FFFFFF' : colors.ink}
            />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Input
              placeholder="Ask Nemo about your spending..."
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={() => sendMessage()}
              containerStyle={{ marginBottom: 10 }}
            />
          </View>
          <Button
            title="Send"
            icon="send"
            onPress={() => sendMessage()}
            loading={sendMutation.isPending || transcribing}
            style={{ marginBottom: 10, paddingHorizontal: 14 }}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 99,
  },
  bubble: {
    padding: 14,
    borderRadius: 18,
    marginBottom: 10,
    maxWidth: '88%',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  micBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
});
