import { useEffect, useRef, useState } from 'react';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';

let SpeechRecognitionModule = null;
try {
  SpeechRecognitionModule = require('expo-speech-recognition')?.ExpoSpeechRecognitionModule || null;
} catch {
  SpeechRecognitionModule = null;
}

/**
 * Unified voice hook:
 * - Uses native speech recognition when running in a dev build / APK.
 * - Falls back seamlessly to expo-audio recording + backend transcription in Expo Go.
 */
export function useVoiceCapture({ onTranscript, onRecordedAudio }) {
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder);

  const [speechListening, setSpeechListening] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const usingNativeSpeech = useRef(false);

  useEffect(() => {
    if (!SpeechRecognitionModule?.addListener) return;

    const resultSub = SpeechRecognitionModule.addListener('result', (event) => {
      const text = event?.results?.[0]?.transcript;
      if (text) onTranscript?.(text);
    });
    const endSub = SpeechRecognitionModule.addListener('end', () => {
      setSpeechListening(false);
    });
    const errSub = SpeechRecognitionModule.addListener('error', (e) => {
      setSpeechListening(false);
      setStatusMessage(e?.message || 'Speech recognition stopped.');
    });

    return () => {
      resultSub?.remove?.();
      endSub?.remove?.();
      errSub?.remove?.();
    };
  }, [onTranscript]);

  const isListening = speechListening || Boolean(recorderState?.isRecording);
  const durationSec = Math.floor((recorderState?.durationMillis || 0) / 1000);

  const start = async () => {
    setStatusMessage('');

    const nativeAvailable = Boolean(SpeechRecognitionModule?.isRecognitionAvailable?.());
    if (SpeechRecognitionModule && nativeAvailable) {
      try {
        const perm = await SpeechRecognitionModule.requestPermissionsAsync();
        if (!perm?.granted) {
          setStatusMessage('Microphone permission was denied.');
          return false;
        }
        usingNativeSpeech.current = true;
        setSpeechListening(true);
        SpeechRecognitionModule.start({ lang: 'en-US', interimResults: true });
        return true;
      } catch {
        usingNativeSpeech.current = false;
        setSpeechListening(false);
      }
    }

    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm?.granted) {
        setStatusMessage('Microphone permission is required to record voice.');
        return false;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await audioRecorder.prepareToRecordAsync();
      usingNativeSpeech.current = false;
      audioRecorder.record();
      return true;
    } catch (e) {
      setStatusMessage(e?.message || 'Could not start microphone recording.');
      return false;
    }
  };

  const stop = async () => {
    if (usingNativeSpeech.current) {
      try {
        SpeechRecognitionModule?.stop?.();
      } catch {}
      setSpeechListening(false);
      return null;
    }

    try {
      await audioRecorder.stop();
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      const uri = audioRecorder.uri;
      if (uri && onRecordedAudio) {
        await onRecordedAudio(uri);
      }
      return uri || null;
    } catch (e) {
      setStatusMessage(e?.message || 'Could not stop microphone recording.');
      return null;
    }
  };

  return {
    isListening,
    durationSec,
    statusMessage,
    setStatusMessage,
    start,
    stop,
  };
}
