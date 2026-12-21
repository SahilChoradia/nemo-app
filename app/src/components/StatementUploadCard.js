import React, { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { apiFetch, uploadStatementPdf } from '../api/client';
import { ALL_CATEGORIES } from '../constants/config';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../theme/useTheme';
import { AppText, Button, Card, CategoryBadge, Chip } from './UI';
import { Nemo } from './Nemo';

const STAGES = ['Uploading', 'Reading', 'Extracting', 'Categorising'];

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function StatementUploadCard({ onConfirmed, onSkip }) {
  const { colors, fonts } = useTheme();
  const queryClient = useQueryClient();
  const setProfile = useAuthStore((s) => s.setProfile);

  const [selectedFile, setSelectedFile] = useState(null);
  const [stageIndex, setStageIndex] = useState(-1);
  const [error, setError] = useState('');
  const [statementId, setStatementId] = useState(null);
  const [rows, setRows] = useState([]);
  const [confirming, setConfirming] = useState(false);

  const pickAndUpload = async () => {
    setError('');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const file = result.assets[0];

      if (file.size && file.size > 5 * 1024 * 1024) {
        setError('PDF must be 5 MB or smaller.');
        return;
      }

      setSelectedFile(file);
      setRows([]);
      setStageIndex(0);

      const timer1 = setTimeout(() => setStageIndex(1), 500);
      const timer2 = setTimeout(() => setStageIndex(2), 1100);
      const timer3 = setTimeout(() => setStageIndex(3), 1800);

      try {
        const preview = await uploadStatementPdf(file);
        clearTimeout(timer1);
        clearTimeout(timer2);
        clearTimeout(timer3);
        setStageIndex(-1);
        setStatementId(preview.statement_id);
        setRows(preview.rows || []);
        if (!preview.rows?.length) {
          setError('No transactions were found in this statement. Try another PDF or enter manually.');
        }
      } catch (uploadErr) {
        clearTimeout(timer1);
        clearTimeout(timer2);
        clearTimeout(timer3);
        setStageIndex(-1);
        setError(
          uploadErr.message ||
            "I couldn't read this PDF. Upload a text-based statement or enter your details manually."
        );
      }
    } catch (e) {
      setStageIndex(-1);
      setError(e.message || 'Could not select PDF.');
    }
  };

  const updateRow = (index, patch) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  };

  const removeRow = (index) => {
    Haptics.selectionAsync().catch(() => {});
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const confirmRows = async () => {
    if (!rows.length) return;
    setConfirming(true);
    setError('');
    try {
      const cleaned = rows.map((r) => ({
        date: r.date,
        description: r.description,
        amount: Math.max(0.01, Number(r.amount) || 0.01),
        type: r.type,
        category: r.category,
      }));
      const res = await apiFetch('/statements/confirm', {
        method: 'POST',
        body: JSON.stringify({ statement_id: statementId, rows: cleaned }),
      });
      if (res.profile) setProfile(res.profile);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['budgets'] }),
      ]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onConfirmed?.(res);
    } catch (e) {
      setError(e.message || 'Failed to save statement transactions.');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <Card>
      <AppText weight="extraBold" style={{ fontSize: 17, marginBottom: 4 }}>
        Import Bank Statement (PDF)
      </AppText>
      <AppText style={{ color: colors.muted, fontSize: 13, marginBottom: 12 }}>
        Max 5 MB text-based PDF. Review every rupee amount and category before saving.
      </AppText>

      <Button
        title={stageIndex >= 0 ? 'Processing PDF...' : 'Choose PDF statement'}
        icon="document-attach-outline"
        onPress={pickAndUpload}
        loading={stageIndex >= 0}
      />

      {selectedFile ? (
        <View style={[styles.fileBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Ionicons name="document-text-outline" size={18} color={colors.mintDeep} />
            <AppText weight="semiBold" numberOfLines={1} style={{ flex: 1 }}>
              {selectedFile.name}
            </AppText>
          </View>
          <AppText style={{ color: colors.muted, fontSize: 12 }}>
            {formatBytes(selectedFile.size)}
          </AppText>
        </View>
      ) : null}

      {stageIndex >= 0 ? (
        <View style={{ marginTop: 12, alignItems: 'center' }}>
          <Nemo mood="thinking" size={76} />
          <View style={styles.stageRow}>
            {STAGES.map((label, idx) => (
              <View
                key={label}
                style={[
                  styles.stagePill,
                  {
                    backgroundColor: idx <= stageIndex ? colors.mint : colors.inputBg,
                  },
                ]}
              >
                <AppText
                  weight="bold"
                  style={{
                    fontSize: 11,
                    color: idx <= stageIndex ? '#12332B' : colors.muted,
                  }}
                >
                  {label}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {error ? (
        <AppText weight="semiBold" style={{ color: colors.danger, marginTop: 10 }}>
          {error}
        </AppText>
      ) : null}

      {rows.length > 0 ? (
        <View style={{ marginTop: 14 }}>
          <AppText weight="bold" style={{ marginBottom: 8 }}>
            Review extracted rows ({rows.length})
          </AppText>
          {rows.map((row, index) => (
            <View
              key={`${row.date}-${index}`}
              style={[
                styles.rowCard,
                { backgroundColor: colors.inputBg, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowHeader}>
                <CategoryBadge category={row.category} size={34} />
                <View style={{ flex: 1, marginHorizontal: 10 }}>
                  <AppText weight="bold" numberOfLines={1}>
                    {row.description}
                  </AppText>
                  <AppText style={{ color: colors.muted, fontSize: 12 }}>
                    {row.date} · {row.type.toUpperCase()}
                  </AppText>
                </View>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: colors.card,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: colors.border,
                    paddingHorizontal: 8,
                  }}
                >
                  <AppText weight="bold" style={{ color: colors.muted, marginRight: 2 }}>
                    ₹
                  </AppText>
                  <TextInput
                    keyboardType="decimal-pad"
                    value={String(row.amount)}
                    onChangeText={(val) => updateRow(index, { amount: val.replace(/[^0-9.]/g, '') })}
                    style={{
                      color: colors.ink,
                      fontFamily: fonts.bold,
                      paddingVertical: 6,
                      minWidth: 64,
                      textAlign: 'right',
                    }}
                  />
                </View>
                <TouchableOpacity onPress={() => removeRow(index)} style={{ marginLeft: 8, padding: 4 }}>
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                </TouchableOpacity>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                {ALL_CATEGORIES.map((cat) => (
                  <Chip
                    key={cat}
                    label={cat}
                    selected={row.category === cat}
                    onPress={() => updateRow(index, { category: cat })}
                  />
                ))}
              </ScrollView>
            </View>
          ))}

          <Button
            title={`Confirm & Save ${rows.length} entries`}
            icon="checkmark-circle-outline"
            onPress={confirmRows}
            loading={confirming}
            style={{ marginTop: 6 }}
          />
        </View>
      ) : null}

      {onSkip ? (
        <Button
          title="Skip upload & enter manually"
          variant="secondary"
          onPress={onSkip}
          style={{ marginTop: 10 }}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  fileBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  stageRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  stagePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  rowCard: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
