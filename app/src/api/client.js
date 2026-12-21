import { API_URL } from '../constants/config';
import { useAuthStore } from '../store/useAuthStore';

export async function apiFetch(path, options = {}) {
  const token = useAuthStore.getState().token;
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) return {};

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (res.status === 401 && token) {
    await useAuthStore.getState().logout();
  }

  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

function xhrUpload(path, form, fallbackError = 'Upload failed.') {
  const token = useAuthStore.getState().token;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}${path}`);
    xhr.timeout = 35_000;

    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.onload = async () => {
      let data = {};
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch {
        data = {};
      }

      if (xhr.status === 401 && token) {
        await useAuthStore.getState().logout();
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        reject(new Error(data.error || fallbackError));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network request failed during upload.'));
    };

    xhr.ontimeout = () => {
      reject(new Error('Upload timed out. Please try again.'));
    };

    xhr.send(form);
  });
}

export function uploadStatementPdf(file) {
  const form = new FormData();
  form.append('statement', {
    uri: file.uri,
    name: file.name || 'statement.pdf',
    type: file.mimeType || 'application/pdf',
  });
  return xhrUpload('/statements/upload', form, 'Could not process this PDF.');
}

export function uploadOnboardingVoiceAudio(uri, step) {
  const form = new FormData();
  form.append('step', String(step));
  form.append('audio', {
    uri,
    name: 'voice.m4a',
    type: 'audio/m4a',
  });
  return xhrUpload('/onboarding/voice-transcribe', form, 'Could not transcribe voice answer.');
}

export function uploadVoiceTranscriptAudio(uri) {
  const form = new FormData();
  form.append('audio', {
    uri,
    name: 'voice.m4a',
    type: 'audio/m4a',
  });
  return xhrUpload('/voice/transcribe', form, 'Could not transcribe voice message.');
}
