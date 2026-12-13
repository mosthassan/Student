import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Lesson } from '../src/types.js';
import type { ApiRequestLike, ApiResponseLike } from './generate-lesson.js';

let memorySharedLessons: Lesson[] | null = null;

function getSharedLessonsPaths(): string[] {
  const paths: string[] = [];
  try {
    paths.push(path.resolve(process.cwd(), '.shatir-shared-lessons.json'));
  } catch {
    // ignore
  }
  try {
    paths.push(path.join(os.tmpdir(), 'shatir-shared-lessons.json'));
  } catch {
    // ignore
  }
  return paths;
}

function getKvCredentials(): { url: string; token: string } | null {
  const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').trim();
  const token = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (url && token) return { url, token };
  return null;
}

async function readSharedFromKv(): Promise<Lesson[] | null> {
  const kv = getKvCredentials();
  if (!kv) return null;
  try {
    const res = await fetch(`${kv.url}/get/shatir_shared_lessons_v1`, {
      headers: { Authorization: `Bearer ${kv.token}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: string | null };
    if (!data?.result) return null;
    const parsed = JSON.parse(data.result) as Lesson[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function writeSharedToKv(lessons: Lesson[]): Promise<boolean> {
  const kv = getKvCredentials();
  if (!kv) return false;
  try {
    const res = await fetch(`${kv.url}/set/shatir_shared_lessons_v1`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(JSON.stringify(lessons.slice(0, 60))),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function readSharedFromDisk(): Lesson[] {
  for (const p of getSharedLessonsPaths()) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf8');
        const parsed = JSON.parse(raw) as Lesson[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // continue
    }
  }
  return [];
}

function writeSharedToDisk(lessons: Lesson[]): void {
  const trimmed = lessons.slice(0, 60);
  for (const p of getSharedLessonsPaths()) {
    try {
      fs.writeFileSync(p, JSON.stringify(trimmed, null, 2), 'utf8');
      break;
    } catch {
      // fallback to /tmp
    }
  }
}

export async function getSharedLessons(): Promise<Lesson[]> {
  const kvLessons = await readSharedFromKv();
  if (kvLessons) {
    memorySharedLessons = kvLessons;
    return kvLessons;
  }
  if (memorySharedLessons) {
    return memorySharedLessons;
  }
  const disk = readSharedFromDisk();
  memorySharedLessons = disk;
  return disk;
}

export async function upsertSharedLesson(lesson: Lesson): Promise<Lesson[]> {
  const current = await getSharedLessons();
  const next = [lesson, ...current.filter((l) => l.id !== lesson.id)].slice(0, 60);
  memorySharedLessons = next;
  await writeSharedToKv(next);
  writeSharedToDisk(next);
  return next;
}

export async function removeSharedLesson(lessonId: string): Promise<Lesson[]> {
  const current = await getSharedLessons();
  const next = current.filter((l) => l.id !== lessonId);
  memorySharedLessons = next;
  await writeSharedToKv(next);
  writeSharedToDisk(next);
  return next;
}

function parseBody(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return raw as Record<string, unknown>;
}

export async function handleSharedLessons(
  req: ApiRequestLike,
  res: ApiResponseLike,
): Promise<void> {
  res.setHeader?.('Access-Control-Allow-Origin', '*');
  res.setHeader?.('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader?.('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end?.();
    return;
  }

  if (!req.method || req.method === 'GET') {
    const lessons = await getSharedLessons();
    res.status(200).json({ ok: true, lessons });
    return;
  }

  if (req.method === 'POST') {
    const body = parseBody(req.body);
    const action = String(body.action || 'upsert');

    if (action === 'delete' && typeof body.lessonId === 'string') {
      const lessons = await removeSharedLesson(body.lessonId);
      res.status(200).json({ ok: true, lessons });
      return;
    }

    if (action === 'sync_bulk' && Array.isArray(body.lessons)) {
      const current = await getSharedLessons();
      const map = new Map<string, Lesson>();
      for (const item of [...(body.lessons as Lesson[]), ...current]) {
        if (item && item.id && !item.isDemo && !map.has(item.id)) {
          map.set(item.id, item);
        }
      }
      const merged = Array.from(map.values()).slice(0, 60);
      memorySharedLessons = merged;
      await writeSharedToKv(merged);
      writeSharedToDisk(merged);
      res.status(200).json({ ok: true, lessons: merged });
      return;
    }

    const lesson = body.lesson as Lesson | undefined;
    if (lesson && lesson.id && Array.isArray(lesson.stages)) {
      const lessons = await upsertSharedLesson(lesson);
      res.status(200).json({ ok: true, lessons });
      return;
    }

    res.status(400).json({ ok: false, error: 'بيانات الدرس غير صالحة.' });
    return;
  }

  res.status(405).json({ ok: false, error: 'Method Not Allowed' });
}

export default async function handler(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  await handleSharedLessons(req, res);
}
