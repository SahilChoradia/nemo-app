import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useQueryClient } from '@tanstack/react-query';
import { apiFetch, uploadOnboardingVoiceAudio } from '../api/client';
import {
  AGE_RANGES,
  CHALLENGE_CHIPS,
  EMPLOYMENT_OPTIONS,
  EXPENSE_CATEGORIES,
  GOAL_CHIPS,
  PAY_FREQUENCIES,
} from '../constants/config';
import { useVoiceCapture } from '../hooks/useVoiceRecorder';
import { Nemo } from '../components/Nemo';
import { StatementUploadCard } from '../components/StatementUploadCard';
import { AppText, Button, Card, Chip, Input } from '../components/UI';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../theme/useTheme';

export function OnboardingScreen() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);
  const logout = useAuthStore((s) => s.logout);

  const [step, setStep] = useState(() => Math.min(Math.max(profile?.onboarding_step || 1, 1), 4));
  const [inputMode, setInputMode] = useState('manual');
  const [spendingMode, setSpendingMode] = useState('manual');

  const [name, setName] = useState(profile?.name || '');
  const [ageRange, setAgeRange] = useState(profile?.age_range || '25-34');
  const [employment, setEmployment] = useState(profile?.employment || 'Full-time');
  const [occupation, setOccupation] = useState(profile?.occupation || '');

  const [monthlyIncome, setMonthlyIncome] = useState(
    profile?.monthly_income ? String(profile.monthly_income) : ''
  );
  const [incomeSource, setIncomeSource] = useState(profile?.income_source || 'Salary');
  const [payFrequency, setPayFrequency] = useState(profile?.pay_frequency || 'Monthly');
  const [extraIncome, setExtraIncome] = useState(
    profile?.extra_income ? String(profile.extra_income) : '0'
  );

  const [catBudgets, setCatBudgets] = useState(() => {
    const init = {};
    EXPENSE_CATEGORIES.forEach((c) => {
      init[c] = '';
    });
    return init;
  });
  const [savings, setSavings] = useState(profile?.savings ? String(profile.savings) : '');
  const [debt, setDebt] = useState(profile?.debt ? String(profile.debt) : '');
  const [monthlyDebtPayment, setMonthlyDebtPayment] = useState(
    profile?.monthly_debt_payment ? String(profile.monthly_debt_payment) : ''
  );

  const [goals, setGoals] = useState(profile?.goals || []);
  const [challenges, setChallenges] = useState(profile?.challenges || []);

  // Voice mode state
  const [transcript, setTranscript] = useState('');
  const [voiceParsing, setVoiceParsing] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const applyVoiceFields = useCallback(
    (f = {}) => {
      if (step === 1) {
        if (f.name) setName(f.name);
        if (f.age_range) setAgeRange(f.age_range);
        if (f.employment) setEmployment(f.employment);
        if (f.occupation) setOccupation(f.occupation);
      } else if (step === 2) {
        if (f.monthly_income !== undefined) setMonthlyIncome(String(f.monthly_income));
        if (f.income_source) setIncomeSource(f.income_source);
        if (f.pay_frequency) setPayFrequency(f.pay_frequency);
        if (f.extra_income !== undefined) setExtraIncome(String(f.extra_income));
      } else if (step === 3) {
        if (f.budgets) {
          setCatBudgets((prev) => {
            const next = { ...prev };
            Object.entries(f.budgets).forEach(([k, v]) => {
              if (k in next) next[k] = String(v);
            });
            return next;
          });
        }
        if (f.savings !== undefined) setSavings(String(f.savings));
        if (f.debt !== undefined) setDebt(String(f.debt));
        if (f.monthly_debt_payment !== undefined) {
          setMonthlyDebtPayment(String(f.monthly_debt_payment));
        }
      } else if (step === 4) {
        if (Array.isArray(f.goals) && f.goals.length) setGoals(f.goals);
        if (Array.isArray(f.challenges) && f.challenges.length) setChallenges(f.challenges);
      }
    },
    [step]
  );

  const handleRecordedAudio = useCallback(
    async (uri) => {
      setVoiceParsing(true);
      setVoiceStatus('Transcribing and extracting fields...');
      try {
        const res = await uploadOnboardingVoiceAudio(uri, step);
        if (res.transcript) setTranscript(res.transcript);
        applyVoiceFields(res.fields || {});
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setVoiceStatus('Fields filled from your voice! Review and edit below.');
      } catch (e) {
        setVoiceStatus(e.message || 'Could not process voice recording.');
      } finally {
        setVoiceParsing(false);
      }
    },
    [step, applyVoiceFields]
  );

  const voice = useVoiceCapture({
    onTranscript: setTranscript,
    onRecordedAudio: handleRecordedAudio,
  });

  useEffect(() => {
    apiFetch('/budgets')
      .then((res) => {
        if (Array.isArray(res.budgets) && res.budgets.length > 0) {
          setCatBudgets((prev) => {
            const next = { ...prev };
            res.budgets.forEach((b) => {
              if (b.category in next) next[b.category] = String(b.monthly_limit);
            });
            return next;
          });
        }
      })
      .catch(() => {});
  }, []);

  const toggleVoiceMic = async () => {
    setVoiceStatus('');
    if (voice.isListening) {
      await voice.stop();
      return;
    }
    setTranscript('');
    await voice.start();
  };

  const parseVoiceTranscript = async () => {
    if (!transcript.trim()) {
      setVoiceStatus('Speak or type what you want Nemo to fill first.');
      return;
    }
    setVoiceParsing(true);
    setVoiceStatus('');
    try {
      const res = await apiFetch('/onboarding/voice-parse', {
        method: 'POST',
        body: JSON.stringify({ step, transcript }),
      });
      applyVoiceFields(res.fields || {});
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setVoiceStatus('Fields filled! Review and edit below before continuing.');
    } catch (e) {
      setVoiceStatus(e.message || 'Could not parse transcript.');
    } finally {
      setVoiceParsing(false);
    }
  };

  const toggleChip = (list, setList, value) => {
    setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const saveStep = async (nextStep, finish = false) => {
    setError('');
    setSaving(true);
    try {
      const payload = { onboarding_step: nextStep, onboarding_done: finish };

      if (step === 1) {
        if (!name.trim()) {
          setError('Please enter your name.');
          setSaving(false);
          return;
        }
        Object.assign(payload, {
          name: name.trim(),
          age_range: ageRange,
          employment,
          occupation: occupation.trim(),
        });
      } else if (step === 2) {
        Object.assign(payload, {
          monthly_income: Number(monthlyIncome) || 0,
          income_source: incomeSource.trim(),
          pay_frequency: payFrequency,
          extra_income: Number(extraIncome) || 0,
        });
      } else if (step === 3) {
        const budgetsObj = {};
        EXPENSE_CATEGORIES.forEach((cat) => {
          const val = Number(catBudgets[cat]);
          if (val > 0) budgetsObj[cat] = val;
        });
        Object.assign(payload, {
          budgets: budgetsObj,
          savings: Number(savings) || 0,
          debt: Number(debt) || 0,
          monthly_debt_payment: Number(monthlyDebtPayment) || 0,
        });
      } else if (step === 4) {
        Object.assign(payload, { goals, challenges });
      }

      const updated = await apiFetch('/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setProfile(updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['budgets'] }),
      ]);
      Haptics.selectionAsync().catch(() => {});
      if (!finish) {
        setStep(nextStep);
      }
    } catch (e) {
      setError(e.message || 'Could not save this step.');
    } finally {
      setSaving(false);
    }
  };

  const nemoMood = voice.isListening ? 'listening' : voiceParsing || saving ? 'thinking' : 'idle';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.progressTrack}>
          {[1, 2, 3, 4].map((idx) => (
            <View
              key={idx}
              style={[
                styles.progressSeg,
                { backgroundColor: idx <= step ? colors.mint : colors.border },
              ]}
            />
          ))}
        </View>

        <View style={styles.topBar}>
          <AppText weight="extraBold" style={{ fontSize: 13, color: colors.muted }}>
            STEP {step} OF 4
          </AppText>
          <View style={styles.modeSwitch}>
            <Chip
              label="Manual"
              icon="create-outline"
              selected={inputMode === 'manual'}
              onPress={() => setInputMode('manual')}
            />
            <Chip
              label="Voice"
              icon="mic-outline"
              selected={inputMode === 'voice'}
              onPress={() => setInputMode('voice')}
            />
          </View>
        </View>

        <View style={{ alignItems: 'center', marginBottom: 14 }}>
          <Nemo mood={nemoMood} size={92} />
          <AppText weight="extraBold" style={styles.stepTitle}>
            {step === 1 && 'Tell Nemo about you'}
            {step === 2 && 'Monthly income & pay'}
            {step === 3 && 'Spending & balances'}
            {step === 4 && 'Financial goals & focus'}
          </AppText>
        </View>

        {inputMode === 'voice' ? (
          <Card>
            <AppText weight="bold" style={{ marginBottom: 6 }}>
              Voice assistant for Step {step}
            </AppText>
            <AppText style={{ color: colors.muted, fontSize: 13, marginBottom: 10 }}>
              Speak naturally (e.g. "I earn 65,000 monthly from my software job and 5,000 from freelancing").
            </AppText>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <Button
                title={voice.isListening ? `Stop (${voice.durationSec}s)` : 'Start mic'}
                icon={voice.isListening ? 'stop-circle-outline' : 'mic-outline'}
                onPress={toggleVoiceMic}
                variant={voice.isListening ? 'danger' : 'primary'}
                style={{ flex: 1 }}
              />
              <Button
                title="Fill fields"
                icon="sparkles-outline"
                onPress={parseVoiceTranscript}
                loading={voiceParsing}
                variant="secondary"
                style={{ flex: 1 }}
              />
            </View>
            <Input
              label="Transcript (review or edit)"
              placeholder="Your spoken answer appears here..."
              value={transcript}
              onChangeText={setTranscript}
              multiline
            />
            {voiceStatus || voice.statusMessage ? (
              <AppText style={{ color: colors.muted, fontSize: 13 }}>
                {voiceStatus || voice.statusMessage}
              </AppText>
            ) : null}
          </Card>
        ) : null}

        {step === 1 ? (
          <Card>
            <Input label="First name" value={name} onChangeText={setName} placeholder="e.g. Aarav" />
            <AppText weight="semiBold" style={{ color: colors.muted, fontSize: 12, marginBottom: 6 }}>
              Age range
            </AppText>
            <View style={styles.chipWrap}>
              {AGE_RANGES.map((r) => (
                <Chip key={r} label={r} selected={ageRange === r} onPress={() => setAgeRange(r)} />
              ))}
            </View>
            <AppText weight="semiBold" style={{ color: colors.muted, fontSize: 12, marginBottom: 6 }}>
              Employment
            </AppText>
            <View style={styles.chipWrap}>
              {EMPLOYMENT_OPTIONS.map((emp) => (
                <Chip
                  key={emp}
                  label={emp}
                  selected={employment === emp}
                  onPress={() => setEmployment(emp)}
                />
              ))}
            </View>
            <Input
              label="Occupation"
              value={occupation}
              onChangeText={setOccupation}
              placeholder="e.g. Product Designer, Engineer"
            />
          </Card>
        ) : null}

        {step === 2 ? (
          <Card>
            <Input
              label="Monthly income"
              prefix="₹"
              value={monthlyIncome}
              onChangeText={setMonthlyIncome}
              keyboardType="decimal-pad"
              placeholder="e.g. 60000"
            />
            <Input
              label="Primary income source"
              value={incomeSource}
              onChangeText={setIncomeSource}
              placeholder="e.g. Salary, Business, Freelance"
            />
            <AppText weight="semiBold" style={{ color: colors.muted, fontSize: 12, marginBottom: 6 }}>
              Pay frequency
            </AppText>
            <View style={styles.chipWrap}>
              {PAY_FREQUENCIES.map((freq) => (
                <Chip
                  key={freq}
                  label={freq}
                  selected={payFrequency === freq}
                  onPress={() => setPayFrequency(freq)}
                />
              ))}
            </View>
            <Input
              label="Monthly extra income (side gigs, dividends)"
              prefix="₹"
              value={extraIncome}
              onChangeText={setExtraIncome}
              keyboardType="decimal-pad"
              placeholder="0"
            />
          </Card>
        ) : null}

        {step === 3 ? (
          <>
            <View style={{ flexDirection: 'row', marginBottom: 10 }}>
              <Chip
                label="Enter manually"
                icon="create-outline"
                selected={spendingMode === 'manual'}
                onPress={() => setSpendingMode('manual')}
              />
              <Chip
                label="Upload statement"
                icon="document-text-outline"
                selected={spendingMode === 'statement'}
                onPress={() => setSpendingMode('statement')}
              />
            </View>

            {spendingMode === 'statement' ? (
              <StatementUploadCard
                onConfirmed={() => {
                  setSpendingMode('manual');
                  saveStep(4, false);
                }}
                onSkip={() => setSpendingMode('manual')}
              />
            ) : (
              <Card>
                <AppText weight="extraBold" style={{ marginBottom: 10, fontSize: 16 }}>
                  Monthly category budgets (₹)
                </AppText>
                {EXPENSE_CATEGORIES.map((cat) => (
                  <Input
                    key={cat}
                    label={cat}
                    prefix="₹"
                    value={catBudgets[cat]}
                    onChangeText={(val) =>
                      setCatBudgets((prev) => ({ ...prev, [cat]: val }))
                    }
                    keyboardType="decimal-pad"
                    placeholder="0"
                  />
                ))}
                <Input
                  label="Current savings"
                  prefix="₹"
                  value={savings}
                  onChangeText={setSavings}
                  keyboardType="decimal-pad"
                  placeholder="0"
                />
                <Input
                  label="Total debt / loans"
                  prefix="₹"
                  value={debt}
                  onChangeText={setDebt}
                  keyboardType="decimal-pad"
                  placeholder="0"
                />
                <Input
                  label="Monthly EMI / debt repayment"
                  prefix="₹"
                  value={monthlyDebtPayment}
                  onChangeText={setMonthlyDebtPayment}
                  keyboardType="decimal-pad"
                  placeholder="0"
                />
              </Card>
            )}
          </>
        ) : null}

        {step === 4 ? (
          <Card>
            <AppText weight="extraBold" style={{ marginBottom: 8, fontSize: 16 }}>
              What are your main goals?
            </AppText>
            <View style={styles.chipWrap}>
              {GOAL_CHIPS.map((g) => (
                <Chip
                  key={g}
                  label={g}
                  selected={goals.includes(g)}
                  onPress={() => toggleChip(goals, setGoals, g)}
                />
              ))}
            </View>

            <AppText weight="extraBold" style={{ marginTop: 12, marginBottom: 8, fontSize: 16 }}>
              What feels hardest right now?
            </AppText>
            <View style={styles.chipWrap}>
              {CHALLENGE_CHIPS.map((c) => (
                <Chip
                  key={c}
                  label={c}
                  selected={challenges.includes(c)}
                  onPress={() => toggleChip(challenges, setChallenges, c)}
                />
              ))}
            </View>
          </Card>
        ) : null}

        {error ? (
          <AppText weight="semiBold" style={{ color: colors.danger, marginBottom: 10 }}>
            {error}
          </AppText>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          {step > 1 ? (
            <Button
              title="Back"
              variant="secondary"
              onPress={() => setStep((s) => Math.max(1, s - 1))}
              style={{ flex: 1 }}
            />
          ) : (
            <Button
              title="Log out"
              variant="secondary"
              onPress={logout}
              style={{ flex: 1 }}
            />
          )}

          {step < 4 ? (
            <Button
              title="Continue"
              icon="arrow-forward"
              onPress={() => saveStep(step + 1, false)}
              loading={saving}
              style={{ flex: 2 }}
            />
          ) : (
            <Button
              title="Finish setup"
              icon="checkmark-circle-outline"
              onPress={() => saveStep(4, true)}
              loading={saving}
              style={{ flex: 2 }}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 20,
    paddingBottom: 40,
  },
  progressTrack: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 14,
  },
  progressSeg: {
    flex: 1,
    height: 5,
    borderRadius: 99,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modeSwitch: {
    flexDirection: 'row',
  },
  stepTitle: {
    fontSize: 23,
    marginTop: 6,
    textAlign: 'center',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
});
