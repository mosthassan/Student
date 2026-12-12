import fs from 'fs';
import os from 'os';
import path from 'path';

export interface GlobalAiConfig {
  apiKey: string;
  preferredModel: string;
  updatedAt: string;
  source: 'admin_cloud' | 'admin_file' | 'env_var' | 'none';
}

interface StoredConfigPayload {
  apiKey: string;
  preferredModel: string;
  adminPasscodeHash?: string;
  updatedAt: string;
}

// In-memory hot cache for fast serverless warm invocations
let memoryCache: StoredConfigPayload | null = null;
let lastCloudFetchMs = 0;

function getLocalFilePaths(): string[] {
  const paths: string[] = [];
  try {
    paths.push(path.resolve(process.cwd(), '.shatir-admin-config.json'));
  } catch {
    // ignore
  }
  try {
    paths.push(path.join(os.tmpdir(), 'shatir-admin-config.json'));
  } catch {
    // ignore
  }
  return paths;
}

function getEnvApiKey(): string {
  const raw =
    process.env.GEMINI_API_KEY ||
    process.env.VERTEX_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    '';
  const trimmed = raw.trim();
  return trimmed && trimmed !== 'MY_GEMINI_API_KEY' ? trimmed : '';
}

function getEnvPreferredModel(): string {
  return (process.env.GEMINI_MODEL || '').trim();
}

export function getExpectedAdminPasscode(): string {
  return (process.env.ADMIN_PASSWORD || process.env.ADMIN_PIN || 'admin2026').trim();
}

// Optional Upstash / Vercel KV REST support if user ever attaches Redis/KV
function getKvCredentials(): { url: string; token: string } | null {
  const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').trim();
  const token = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (url && token) return { url, token };
  return null;
}

async function readFromKv(): Promise<StoredConfigPayload | null> {
  const kv = getKvCredentials();
  if (!kv) return null;
  try {
    const res = await fetch(`${kv.url}/get/shatir_global_ai_config`, {
      headers: { Authorization: `Bearer ${kv.token}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: string | null };
    if (!data?.result) return null;
    return JSON.parse(data.result) as StoredConfigPayload;
  } catch {
    return null;
  }
}

async function writeToKv(payload: StoredConfigPayload): Promise<boolean> {
  const kv = getKvCredentials();
  if (!kv) return false;
  try {
    const res = await fetch(`${kv.url}/set/shatir_global_ai_config`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(JSON.stringify(payload)),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// Optional Vercel API persistence: if VERCEL_ACCESS_TOKEN (or admin provides one) is present,
// writes GEMINI_API_KEY permanently to the Vercel project environment!
export async function syncKeyToVercelEnv(params: {
  vercelToken: string;
  projectIdOrName: string;
  teamId?: string;
  apiKey: string;
  preferredModel?: string;
}): Promise<{ ok: boolean; message: string }> {
  const token = params.vercelToken.trim();
  const project = params.projectIdOrName.trim();
  if (!token || !project) {
    return { ok: false, message: 'بيانات ربط Vercel غير مكتملة.' };
  }

  const teamQuery = params.teamId?.trim()
    ? `&teamId=${encodeURIComponent(params.teamId.trim())}`
    : '';
  const url = `https://api.vercel.com/v10/projects/${encodeURIComponent(project)}/env?upsert=true${teamQuery}`;

  try {
    const envVars: Array<{
      key: string;
      value: string;
      type: string;
      target: string[];
    }> = [
      {
        key: 'GEMINI_API_KEY',
        value: params.apiKey,
        type: 'encrypted',
        target: ['production', 'preview', 'development'],
      },
    ];

    if (params.preferredModel !== undefined) {
      envVars.push({
        key: 'GEMINI_MODEL',
        value: params.preferredModel || 'gemini-2.5-flash',
        type: 'plain',
        target: ['production', 'preview', 'development'],
      });
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(envVars),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        ok: false,
        message: `تعذر التحديث التلقائي في Vercel (${res.status}): ${errText.slice(0, 140)}`,
      };
    }

    // Attempt to trigger an instant redeployment of the latest deployment if VERCEL_URL / deployment exists
    try {
      const listUrl = `https://api.vercel.com/v6/deployments?projectId=${encodeURIComponent(project)}&limit=1${teamQuery}`;
      const listRes = await fetch(listUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (listRes.ok) {
        const listData = (await listRes.json()) as {
          deployments?: Array<{ uid?: string; name?: string; target?: string }>;
        };
        const latest = listData.deployments?.[0];
        if (latest?.uid && latest?.name) {
          await fetch(`https://api.vercel.com/v13/deployments?forceNew=1${teamQuery}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              name: latest.name,
              deploymentId: latest.uid,
              target: latest.target || 'production',
            }),
          });
        }
      }
    } catch {
      // Redeploy trigger is best-effort
    }

    return {
      ok: true,
      message: 'تم حفظ المفتاح بشكل دائم في إعدادات مشروع Vercel لجميع الزوار!',
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'تعذر الاتصال بواجهة Vercel.',
    };
  }
}

function readFromDisk(): StoredConfigPayload | null {
  for (const filePath of getLocalFilePaths()) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw) as StoredConfigPayload;
        if (parsed && typeof parsed.apiKey === 'string') {
          return parsed;
        }
      }
    } catch {
      // Try next candidate path
    }
  }
  return null;
}

function writeToDisk(payload: StoredConfigPayload): boolean {
  let savedAny = false;
  for (const filePath of getLocalFilePaths()) {
    try {
      fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
      savedAny = true;
      // On local dev, writing to project root is enough; on Vercel readonly root fails and falls through to /tmp
      break;
    } catch {
      // Continue to /tmp fallback
    }
  }
  return savedAny;
}

export async function getGlobalAiConfig(): Promise<GlobalAiConfig> {
  // 1. Check KV cloud store periodically (every 15s) if configured
  const now = Date.now();
  if (getKvCredentials() && (!memoryCache || now - lastCloudFetchMs > 15000)) {
    const kvData = await readFromKv();
    lastCloudFetchMs = now;
    if (kvData && kvData.apiKey) {
      memoryCache = kvData;
      return {
        apiKey: kvData.apiKey,
        preferredModel: kvData.preferredModel || getEnvPreferredModel(),
        updatedAt: kvData.updatedAt,
        source: 'admin_cloud',
      };
    }
  }

  // 2. Check in-memory cache (set by Admin Dashboard in current server/lambda instance)
  if (memoryCache && memoryCache.apiKey) {
    return {
      apiKey: memoryCache.apiKey,
      preferredModel: memoryCache.preferredModel || getEnvPreferredModel(),
      updatedAt: memoryCache.updatedAt,
      source: 'admin_file',
    };
  }

  // 3. Check local disk / /tmp file
  const diskData = readFromDisk();
  if (diskData && diskData.apiKey) {
    memoryCache = diskData;
    return {
      apiKey: diskData.apiKey,
      preferredModel: diskData.preferredModel || getEnvPreferredModel(),
      updatedAt: diskData.updatedAt,
      source: 'admin_file',
    };
  }

  // 4. Fallback to Server Environment Variable (GEMINI_API_KEY on Vercel / .env)
  const envKey = getEnvApiKey();
  if (envKey) {
    return {
      apiKey: envKey,
      preferredModel: getEnvPreferredModel(),
      updatedAt: '',
      source: 'env_var',
    };
  }

  return {
    apiKey: '',
    preferredModel: getEnvPreferredModel(),
    updatedAt: '',
    source: 'none',
  };
}

export async function saveGlobalAiConfig(params: {
  apiKey: string;
  preferredModel?: string;
}): Promise<{
  persistedToKv: boolean;
  persistedToDisk: boolean;
  isServerlessEphemeral: boolean;
}> {
  const payload: StoredConfigPayload = {
    apiKey: params.apiKey.trim(),
    preferredModel: (params.preferredModel || '').trim(),
    updatedAt: new Date().toISOString(),
  };

  // Update process.env in-place as well for immediate access across handlers
  if (payload.apiKey) {
    process.env.GEMINI_API_KEY = payload.apiKey;
  } else {
    delete process.env.GEMINI_API_KEY;
  }
  if (payload.preferredModel) {
    process.env.GEMINI_MODEL = payload.preferredModel;
  }

  memoryCache = payload;
  const persistedToKv = await writeToKv(payload);
  const persistedToDisk = writeToDisk(payload);

  const isVercel = Boolean(process.env.VERCEL);
  const isServerlessEphemeral = isVercel && !persistedToKv;

  return {
    persistedToKv,
    persistedToDisk,
    isServerlessEphemeral,
  };
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 10) return '••••••••';
  return `${trimmed.slice(0, 6)}••••••••${trimmed.slice(-4)}`;
}
