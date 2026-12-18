export type Member = { id: string; username: string; displayName: string };
export type MemberCredentials = Member & { passwordHash: string; recoveryHash: string };
export type SessionInput = { tokenHash: string; expiresAt: number; createdAt: number };
export type GroupInput = { title: string; topic: string; goal: string; description: string; level: string; capacity: number; weeklyHours: number; availability: string };
export type Group = GroupInput & { id: string; ownerId: string; createdAt: number; memberCount: number; isMember: boolean; isOwner: boolean };

const MEMBER_COLUMNS = "id, username, display_name AS displayName, password_hash AS passwordHash, recovery_hash AS recoveryHash";
const GROUP_COLUMNS = "g.id, g.owner_id AS ownerId, g.title, g.topic, g.goal, g.description, g.level, g.capacity, g.weekly_hours AS weeklyHours, g.availability, g.created_at AS createdAt, (SELECT COUNT(*) FROM group_memberships WHERE group_id = g.id) AS memberCount, EXISTS(SELECT 1 FROM group_memberships WHERE group_id = g.id AND member_id = ?) AS isMember, g.owner_id = ? AS isOwner";
const normalizeGroup = (row: Omit<Group, "isMember" | "isOwner"> & { isMember: number; isOwner: number }): Group => ({ ...row, isMember: Boolean(row.isMember), isOwner: Boolean(row.isOwner) });

// All durable operations live here so ownership and atomic writes can be tested
// against SQLite with the same statements used by D1 in production.
export class MemberStore {
  constructor(private db: D1Database) {}

  credentials(username: string) {
    return this.db.prepare(`SELECT ${MEMBER_COLUMNS} FROM members WHERE username = ?`).bind(username).first<MemberCredentials>();
  }

  async createMember(member: MemberCredentials, session: SessionInput): Promise<void> {
    await this.db.batch([
      this.db.prepare("INSERT INTO members (id, username, display_name, password_hash, recovery_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(member.id, member.username, member.displayName, member.passwordHash, member.recoveryHash, session.createdAt),
      this.db.prepare("INSERT INTO member_sessions (token_hash, member_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
        .bind(session.tokenHash, member.id, session.expiresAt, session.createdAt),
    ]);
  }

  async createSession(member: MemberCredentials, session: SessionInput): Promise<boolean> {
    // A concurrent password recovery must not let an old password create a new session.
    const result = await this.db.prepare("INSERT INTO member_sessions (token_hash, member_id, expires_at, created_at) SELECT ?, id, ?, ? FROM members WHERE id = ? AND password_hash = ?")
      .bind(session.tokenHash, session.expiresAt, session.createdAt, member.id, member.passwordHash).run();
    return result.meta.changes === 1;
  }

  sessionMember(tokenHash: string, now: number) {
    return this.db.prepare("SELECT m.id, m.username, m.display_name AS displayName FROM member_sessions s JOIN members m ON m.id = s.member_id WHERE s.token_hash = ? AND s.expires_at > ?")
      .bind(tokenHash, now).first<Member>();
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.db.prepare("DELETE FROM member_sessions WHERE token_hash = ?").bind(tokenHash).run();
  }

  async recover(member: MemberCredentials, passwordHash: string, recoveryHash: string, session: SessionInput): Promise<boolean> {
    const results = await this.db.batch([
      this.db.prepare("UPDATE members SET password_hash = ?, recovery_hash = ? WHERE id = ? AND recovery_hash = ?")
        .bind(passwordHash, recoveryHash, member.id, member.recoveryHash),
      this.db.prepare("DELETE FROM member_sessions WHERE member_id = ? AND EXISTS (SELECT 1 FROM members WHERE id = ? AND recovery_hash = ?)")
        .bind(member.id, member.id, recoveryHash),
      this.db.prepare("INSERT INTO member_sessions (token_hash, member_id, expires_at, created_at) SELECT ?, id, ?, ? FROM members WHERE id = ? AND recovery_hash = ?")
        .bind(session.tokenHash, session.expiresAt, session.createdAt, member.id, recoveryHash),
    ]);
    return results[0].meta.changes === 1;
  }

  async incrementLimit(key: string, now: number, windowMs: number): Promise<number> {
    const start = Math.floor(now / windowMs) * windowMs;
    const result = await this.db.prepare("INSERT INTO request_limits (key, window_start, count) VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET window_start = excluded.window_start, count = CASE WHEN request_limits.window_start = excluded.window_start THEN request_limits.count + 1 ELSE 1 END RETURNING count")
      .bind(key, start).first<{ count: number }>();
    if (!result) throw new Error("Counter unavailable");
    return result.count;
  }

  async groups(memberId: string): Promise<Group[]> {
    const rows = await this.db.prepare(`SELECT ${GROUP_COLUMNS} FROM learning_groups g ORDER BY g.created_at DESC, g.id LIMIT 200`).bind(memberId, memberId).all();
    return (rows.results as Parameters<typeof normalizeGroup>[0][]).map(normalizeGroup);
  }

  async group(id: string, memberId: string): Promise<Group | null> {
    const row = await this.db.prepare(`SELECT ${GROUP_COLUMNS} FROM learning_groups g WHERE g.id = ?`).bind(memberId, memberId, id).first<Parameters<typeof normalizeGroup>[0]>();
    return row ? normalizeGroup(row) : null;
  }

  async createGroup(id: string, memberId: string, input: GroupInput, now: number): Promise<Group | null> {
    const results = await this.db.batch([
      this.db.prepare("INSERT INTO learning_groups (id, owner_id, title, topic, goal, description, level, capacity, weekly_hours, availability, created_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM learning_groups WHERE owner_id = ?) < 20")
        .bind(id, memberId, input.title, input.topic, input.goal, input.description, input.level, input.capacity, input.weeklyHours, input.availability, now, memberId),
      this.db.prepare("INSERT INTO group_memberships (group_id, member_id, joined_at) SELECT id, owner_id, ? FROM learning_groups WHERE id = ? AND owner_id = ?").bind(now, id, memberId),
    ]);
    return results[0].meta.changes === 1 ? this.group(id, memberId) : null;
  }

  async joinGroup(id: string, memberId: string, now: number): Promise<Group | null> {
    // Capacity and insertion are one statement, so concurrent joins cannot overfill.
    await this.db.prepare("INSERT INTO group_memberships (group_id, member_id, joined_at) SELECT id, ?, ? FROM learning_groups WHERE id = ? AND (SELECT COUNT(*) FROM group_memberships WHERE group_id = ?) < capacity ON CONFLICT(group_id, member_id) DO NOTHING")
      .bind(memberId, now, id, id).run();
    return this.group(id, memberId);
  }

  async leaveGroup(id: string, memberId: string): Promise<Group | null> {
    await this.db.prepare("DELETE FROM group_memberships WHERE group_id = ? AND member_id = ? AND EXISTS (SELECT 1 FROM learning_groups WHERE id = ? AND owner_id <> ?)")
      .bind(id, memberId, id, memberId).run();
    return this.group(id, memberId);
  }

  async deleteGroup(id: string, ownerId: string): Promise<boolean> {
    // D1 change counts include cascaded memberships. The returned parent row is authoritative.
    const deleted = await this.db.prepare("DELETE FROM learning_groups WHERE id = ? AND owner_id = ? RETURNING id").bind(id, ownerId).first<{id:string}>();
    return deleted?.id === id;
  }
}
