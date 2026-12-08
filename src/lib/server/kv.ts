// Upstash Redis over its REST API, shared by the stores that need it (machines, rooms). One fetch
// per pipeline of commands. Null when the two variables are not set: the stores then keep their
// data in this server process's memory and say so.
export type Run = (cmds: (string | number)[][]) => Promise<unknown[]>;

let cached: Run | null | undefined;
export function upstashRun(): Run | null {
  if (cached !== undefined) return cached;
  const url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return (cached = null);
  cached = async (cmds) => {
    const res = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(cmds), cache: 'no-store',
    });
    if (!res.ok) throw new Error(`upstash ${res.status}`);
    const out = (await res.json()) as { result?: unknown; error?: string }[];
    const bad = out.find((r) => r.error);
    if (bad) throw new Error(`upstash: ${bad.error}`);
    return out.map((r) => r.result);
  };
  return cached;
}
export const storageMode = (): 'memory' | 'upstash' => (upstashRun() ? 'upstash' : 'memory');
