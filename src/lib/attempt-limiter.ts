import { createHmac } from "node:crypto";
import { database, hasDatabase } from "@/lib/database";
export type AttemptEntry = { count: number; reset: number };

/** A bounded per-process limiter. A full map rejects new keys instead of failing open. */
export function consumeAttempt(
  attempts: Map<string, AttemptEntry>,
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now()
) {
  for (const [existingKey, entry] of attempts) if (entry.reset <= now) attempts.delete(existingKey);
  let entry = attempts.get(key);
  if (!entry && attempts.size >= 10_000) return { allowed: false, reset: now + windowMs };
  entry ||= { count: 0, reset: now + windowMs };
  if (entry.count >= limit) return { allowed: false, reset: entry.reset };
  entry.count++;
  attempts.set(key, entry);
  return { allowed: true, reset: entry.reset };
}

export async function checkAttempt(action: string, attempts: Map<string, AttemptEntry>, key: string, limit: number, windowMs: number) {
  if (!hasDatabase()) return consumeAttempt(attempts, key, limit, windowMs);
  const secret = process.env.RATE_LIMIT_KEY;
  if (!secret || secret.length < 32) throw new Error("Configure RATE_LIMIT_KEY");
  const subject = createHmac("sha256", secret).update(action+"\0"+key).digest("hex");
  const result = await database().query(`
    INSERT INTO rate_windows(action,subject,attempts,expires) VALUES ($1,$2,1,now()+$3*interval '1 millisecond')
    ON CONFLICT(action,subject) DO UPDATE SET
      attempts=CASE WHEN rate_windows.expires<=now() THEN 1 ELSE least(rate_windows.attempts+1,$4::integer+1) END,
      expires=CASE WHEN rate_windows.expires<=now() THEN excluded.expires ELSE rate_windows.expires END
    RETURNING attempts,expires`,[action,subject,windowMs,limit]);
  if (Math.random() < 0.01) await database().query("DELETE FROM rate_windows WHERE ctid IN (SELECT ctid FROM rate_windows WHERE expires<now() LIMIT 500 FOR UPDATE SKIP LOCKED)");
  return {allowed: result.rows[0].attempts <= limit, reset: result.rows[0].expires.getTime()};
}
