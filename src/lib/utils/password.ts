export function generatePassword(length = 10) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export function generateBulkPasswords(count: number, length = 10) {
  return Array.from({ length: count }, () => generatePassword(length));
}

/**
 * Two-phase participant password model:
 * - rehearsal: Branch Pastor's Name (normalized) is the password.
 * - quiz_day: Admin-generated unique password.
 */
export function resolveParticipantPassword(phase: 'rehearsal' | 'quiz_day', opts: { branchPastorName?: string; generated?: string }) {
  if (phase === 'rehearsal') {
    const base = (opts.branchPastorName || '').trim();
    return base.length ? base : generatePassword(10);
  }
  return opts.generated?.trim() || generatePassword(12);
}

export function buildCredentialRoster(rows: Array<{ fullName: string; branchChurch: string; password: string; phase: 'rehearsal' | 'quiz_day' }>) {
  const header = ['Full Name', 'Branch Church', 'Password', 'Phase'];
  const escape = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [header.join(','), ...rows.map(r => [r.fullName, r.branchChurch, r.password, r.phase].map(escape).join(','))];
  return lines.join('\n');
}
