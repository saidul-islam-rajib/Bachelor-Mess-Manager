import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/core/api/client';
import { en, t } from '@/core/i18n/en';
import { useAuth } from '@/core/providers/auth';
import { theme } from '@/core/theme';
import {
  ADMIN_LIMITS_KEY,
  ADMIN_REQUESTS_KEY,
  ADMIN_USERS_KEY,
  decideRequest,
  fetchLimits,
  fetchPendingRequests,
  fetchUsers,
  patchUser,
  setGroupCap,
} from './api';
import { PermissionsPanel } from './PermissionsPanel';
import type { AdminUser, LimitGroup, Role, UserStatus } from './schemas';

type Section = 'requests' | 'users' | 'limits';
const SECTIONS: Section[] = ['requests', 'users', 'limits'];

const message = (e: unknown) => (e instanceof ApiError ? e.message : en.admin.failed);

function Button({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} style={[styles.button, disabled && styles.dim]} onPress={onPress}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

function Requests({ onError }: { onError: (m: string | null) => void }) {
  const client = useQueryClient();
  const list = useQuery({ queryKey: ADMIN_REQUESTS_KEY, queryFn: fetchPendingRequests });
  const decide = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) => decideRequest(id, approve),
    onMutate: () => onError(null),
    onError: (e) => onError(message(e)),
    onSuccess: () => void client.invalidateQueries({ queryKey: ADMIN_REQUESTS_KEY }),
  });
  if (list.isPending) return <ActivityIndicator />;
  if (list.isError) return <Text style={styles.error}>{message(list.error)}</Text>;
  if (list.data.requests.length === 0) return <Text style={styles.muted}>{en.admin.noRequests}</Text>;
  return (
    <>
      {list.data.requests.map((r) => (
        <View key={r.id} style={styles.card}>
          <Text style={styles.title}>{t(en.admin.requestLine, { name: r.user.name, role: r.requestedRole })}</Text>
          <Text style={styles.muted}>{r.user.email}</Text>
          {r.reason ? <Text style={styles.text}>{t(en.admin.reason, { reason: r.reason })}</Text> : null}
          <View style={styles.row}>
            <Button label={en.admin.approve} disabled={decide.isPending} onPress={() => decide.mutate({ id: r.id, approve: true })} />
            <Button label={en.admin.reject} disabled={decide.isPending} onPress={() => decide.mutate({ id: r.id, approve: false })} />
          </View>
        </View>
      ))}
    </>
  );
}

function UserCard({ u, self, onChange, busy }: { u: AdminUser; self: boolean; onChange: (b: { role?: Role; status?: UserStatus }) => void; busy: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{u.name}</Text>
      <Text style={styles.muted}>{t(en.admin.userLine, { email: u.email, role: u.role, status: u.status })}</Text>
      {self || u.role === 'ADMIN' ? null : (
        <View style={styles.row}>
          {u.status === 'PENDING' ? (
            <>
              <Button label={en.admin.approveUser} disabled={busy} onPress={() => onChange({ status: 'APPROVED' })} />
              <Button label={en.admin.rejectUser} disabled={busy} onPress={() => onChange({ status: 'REJECTED' })} />
            </>
          ) : null}
          {u.status === 'APPROVED' && u.role === 'MEMBER' ? (
            <Button label={en.admin.makeSupervisor} disabled={busy} onPress={() => onChange({ role: 'SUPERVISOR' })} />
          ) : null}
          {u.status === 'APPROVED' && u.role === 'SUPERVISOR' ? (
            <Button label={en.admin.makeMember} disabled={busy} onPress={() => onChange({ role: 'MEMBER' })} />
          ) : null}
        </View>
      )}
      {self || u.status !== 'APPROVED' ? null : (
        <View style={styles.row}>
          <Button label={en.admin.permissions} onPress={() => setOpen(!open)} />
        </View>
      )}
      {open ? <PermissionsPanel userId={u.id} name={u.name} onClose={() => setOpen(false)} /> : null}
    </View>
  );
}

function Users({ onError }: { onError: (m: string | null) => void }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const [search, setSearch] = useState('');
  const list = useQuery({ queryKey: [...ADMIN_USERS_KEY, search], queryFn: () => fetchUsers(search) });
  const change = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { role?: Role; status?: UserStatus } }) => patchUser(id, body),
    onMutate: () => onError(null),
    onError: (e) => onError(message(e)),
    onSuccess: () => void client.invalidateQueries({ queryKey: ADMIN_USERS_KEY }),
  });
  return (
    <>
      <TextInput
        accessibilityLabel={en.admin.search}
        placeholder={en.admin.search}
        placeholderTextColor={theme.colors.muted}
        style={styles.input}
        value={search}
        onChangeText={setSearch}
        autoCapitalize="none"
      />
      {list.isPending ? <ActivityIndicator /> : null}
      {list.isError ? <Text style={styles.error}>{message(list.error)}</Text> : null}
      {list.data && list.data.users.length === 0 ? <Text style={styles.muted}>{en.admin.noUsers}</Text> : null}
      {list.data?.users.map((u) => (
        <UserCard key={u.id} u={u} self={u.id === user?.id} busy={change.isPending} onChange={(body) => change.mutate({ id: u.id, body })} />
      ))}
    </>
  );
}

function LimitCard({ g, onError }: { g: LimitGroup; onError: (m: string | null) => void }) {
  const client = useQueryClient();
  const [cap, setCap] = useState(g.maxSupervisors === null ? '' : String(g.maxSupervisors));
  const save = useMutation({
    mutationFn: (value: number | null) => setGroupCap(g.id, value),
    onMutate: () => onError(null),
    onError: (e) => onError(message(e)),
    onSuccess: () => void client.invalidateQueries({ queryKey: ADMIN_LIMITS_KEY }),
  });
  const submit = () => {
    const n = Number(cap);
    if (!Number.isInteger(n) || n < 1) {
      onError(en.admin.capInvalid);
      return;
    }
    save.mutate(n);
  };
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{g.name}</Text>
      <Text style={styles.muted}>{t(en.admin.groupLine, { used: String(g.used), max: String(g.effectiveMax) })}</Text>
      <Text style={styles.text}>{g.supervisors.map((s) => s.name).join(', ')}</Text>
      <TextInput
        accessibilityLabel={`${en.admin.capLabel} ${g.name}`}
        placeholder={en.admin.capLabel}
        placeholderTextColor={theme.colors.muted}
        keyboardType="number-pad"
        style={styles.input}
        value={cap}
        onChangeText={setCap}
      />
      <View style={styles.row}>
        <Button label={en.admin.saveCap} disabled={save.isPending} onPress={submit} />
        {g.overridden ? (
          <Button
            label={en.admin.clearCap}
            disabled={save.isPending}
            onPress={() => {
              setCap('');
              save.mutate(null);
            }}
          />
        ) : null}
      </View>
    </View>
  );
}

function Limits({ onError }: { onError: (m: string | null) => void }) {
  const list = useQuery({ queryKey: ADMIN_LIMITS_KEY, queryFn: fetchLimits });
  if (list.isPending) return <ActivityIndicator />;
  if (list.isError) return <Text style={styles.error}>{message(list.error)}</Text>;
  return (
    <>
      <Text style={styles.text}>{t(en.admin.siteMax, { n: String(list.data.siteMax) })}</Text>
      <Text style={styles.muted}>{t(en.admin.exceptions, { n: String(list.data.exceptions) })}</Text>
      {list.data.groups.map((g) => (
        <LimitCard key={`${g.id}:${g.maxSupervisors}`} g={g} onError={onError} />
      ))}
    </>
  );
}

export function AdminScreen() {
  const { user } = useAuth();
  const [section, setSection] = useState<Section>('requests');
  const [error, setError] = useState<string | null>(null);
  if (user?.role !== 'ADMIN') {
    return (
      <View style={styles.screen}>
        <Text style={styles.muted}>{en.admin.adminOnly}</Text>
      </View>
    );
  }
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.row}>
        {SECTIONS.map((s) => (
          <Pressable
            key={s}
            accessibilityRole="button"
            accessibilityState={{ selected: section === s }}
            style={[styles.tab, section === s && styles.tabOn]}
            onPress={() => {
              setError(null);
              setSection(s);
            }}
          >
            <Text style={styles.buttonText}>{en.admin[s]}</Text>
          </Pressable>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {section === 'requests' ? <Requests onError={setError} /> : null}
      {section === 'users' ? <Users onError={setError} /> : null}
      {section === 'limits' ? <Limits onError={setError} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: theme.spacing.lg, gap: theme.spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  card: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius, padding: theme.spacing.md, gap: theme.spacing.sm },
  title: { color: theme.colors.text, fontSize: 16, fontWeight: '600' },
  text: { color: theme.colors.text },
  muted: { color: theme.colors.muted },
  error: { color: theme.colors.error },
  input: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius, padding: theme.spacing.sm, color: theme.colors.text },
  button: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius, paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.md },
  buttonText: { color: theme.colors.text },
  tab: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius, paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.md },
  tabOn: { backgroundColor: theme.colors.border },
  dim: { opacity: 0.5 },
});
