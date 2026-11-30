import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/core/api/client';
import { en, t } from '@/core/i18n/en';
import { theme } from '@/core/theme';
import { fetchPermissions, permissionsKey, savePermissions } from './api';
import type { Effect } from './schemas';

type Choice = Effect | null;
const CHOICES: Choice[] = [null, 'ALLOW', 'DENY'];
const label = (c: Choice) => (c === 'ALLOW' ? en.admin.permissionAllow : c === 'DENY' ? en.admin.permissionDeny : en.admin.permissionDefault);

const message = (e: unknown) => (e instanceof ApiError ? e.message : en.admin.failed);

export function PermissionsPanel({ userId, name, onClose }: { userId: string; name: string; onClose: () => void }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<Record<string, Choice> | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const query = useQuery({ queryKey: permissionsKey(userId), queryFn: () => fetchPermissions(userId) });
  const save = useMutation({
    mutationFn: (overrides: Record<string, Choice>) => savePermissions(userId, overrides),
    onMutate: () => {
      setError(null);
      setNotice(null);
    },
    onError: (e) => setError(message(e)),
    onSuccess: () => {
      setDraft(null);
      setNotice(en.admin.permissionsSaved);
      void client.invalidateQueries({ queryKey: permissionsKey(userId) });
    },
  });

  if (query.isPending) return <ActivityIndicator />;
  if (query.isError) return <Text style={styles.error}>{message(query.error)}</Text>;

  const { catalog, rolePermissions, overrides, effective } = query.data;
  const saved: Record<string, Choice> = Object.fromEntries(overrides.map((o) => [o.permissionCode, o.effect]));
  const current = draft ?? saved;
  const pick = (code: string, c: Choice) => {
    setNotice(null);
    setDraft({ ...current, [code]: c });
  };
  const resolved = (code: string) => {
    const c = current[code] ?? null;
    if (c === 'ALLOW') return true;
    if (c === 'DENY') return false;
    return rolePermissions.includes(code);
  };

  return (
    <View style={styles.panel}>
      <Text style={styles.title}>{t(en.admin.permissionsFor, { name })}</Text>
      {catalog.map((p) => (
        <View key={p.code} style={styles.item}>
          <Text style={styles.text}>{p.name}</Text>
          <Text style={styles.muted}>{p.description}</Text>
          <Text style={styles.muted}>{draft ? (resolved(p.code) ? en.admin.permissionOn : en.admin.permissionOff) : effective.includes(p.code) ? en.admin.permissionOn : en.admin.permissionOff}</Text>
          <View style={styles.row}>
            {CHOICES.map((c) => (
              <Pressable
                key={String(c)}
                accessibilityRole="button"
                accessibilityLabel={`${p.name} ${label(c)}`}
                accessibilityState={{ selected: (current[p.code] ?? null) === c }}
                style={[styles.chip, (current[p.code] ?? null) === c && styles.chipOn]}
                onPress={() => pick(p.code, c)}
              >
                <Text style={styles.text}>{label(c)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notice ? <Text style={styles.muted}>{notice}</Text> : null}
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          disabled={!draft || save.isPending}
          style={[styles.chip, (!draft || save.isPending) && styles.dim]}
          onPress={() => draft && save.mutate(draft)}
        >
          <Text style={styles.text}>{en.admin.savePermissions}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.chip} onPress={onClose}>
          <Text style={styles.text}>{en.admin.closePermissions}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: theme.spacing.sm, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: theme.spacing.sm },
  item: { gap: 2, paddingBottom: theme.spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  title: { color: theme.colors.text, fontSize: 16, fontWeight: '600' },
  text: { color: theme.colors.text },
  muted: { color: theme.colors.muted },
  error: { color: theme.colors.error },
  chip: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius, paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.md },
  chipOn: { backgroundColor: theme.colors.border },
  dim: { opacity: 0.5 },
});
