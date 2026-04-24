import { openDB, type IDBPDatabase } from "idb";
import type { ZeitgeberEntry } from "./zeitgeber-model";
import type { ChronotypeQuestionnaireAnswers } from "./chronotype-model";

const DB_NAME = "chronofield";
const DB_VERSION = 1;

export interface JournalEntry {
  id: string;
  timestamp: number;
  date: string; // YYYY-MM-DD
  hour: number;
  content: string;
  mood: number; // 1-10
  energy: number; // 1-10
  cognitiveClarity: number; // 1-10
  tags: string[];
  circadianPhase?: number;
  alertnessScore?: number;
}

export interface UserProfile {
  wakeTime: number;
  sleepTime: number;
  chronotype: number;
  previousSleepDuration: number;
  questionnaireAnswers?: ChronotypeQuestionnaireAnswers;
  createdAt: number;
  updatedAt: number;
}

interface ChronofieldDB {
  journal: {
    key: string;
    value: JournalEntry;
    indexes: { "by-date": string; "by-timestamp": number };
  };
  zeitgebers: {
    key: string;
    value: ZeitgeberEntry;
    indexes: { "by-date": string; "by-type": string };
  };
  profile: {
    key: string;
    value: UserProfile;
  };
}

let dbPromise: Promise<IDBPDatabase<ChronofieldDB>> | null = null;

function getDB(): Promise<IDBPDatabase<ChronofieldDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ChronofieldDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const journalStore = db.createObjectStore("journal", { keyPath: "id" });
        journalStore.createIndex("by-date", "date");
        journalStore.createIndex("by-timestamp", "timestamp");

        const zeitgeberStore = db.createObjectStore("zeitgebers", { keyPath: "id" });
        zeitgeberStore.createIndex("by-date", "date");
        zeitgeberStore.createIndex("by-type", "type");

        db.createObjectStore("profile", { keyPath: "id" });
      },
    });
  }
  return dbPromise;
}

export async function saveJournalEntry(entry: JournalEntry): Promise<void> {
  const db = await getDB();
  await db.put("journal", entry);
}

export async function getJournalEntries(date?: string): Promise<JournalEntry[]> {
  const db = await getDB();
  if (date) {
    return db.getAllFromIndex("journal", "by-date", date);
  }
  return db.getAll("journal");
}

export async function deleteJournalEntry(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("journal", id);
}

export async function saveZeitgeberEntry(entry: ZeitgeberEntry): Promise<void> {
  const db = await getDB();
  const entryWithDate = { ...entry, date: new Date(entry.timestamp).toISOString().split("T")[0] };
  await db.put("zeitgebers", entryWithDate as ZeitgeberEntry & { date: string });
}

export async function getZeitgeberEntries(date?: string): Promise<ZeitgeberEntry[]> {
  const db = await getDB();
  if (date) {
    return db.getAllFromIndex("zeitgebers", "by-date", date);
  }
  return db.getAll("zeitgebers");
}

export async function deleteZeitgeberEntry(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("zeitgebers", id);
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  const db = await getDB();
  await db.put("profile", { ...profile, id: "default" } as UserProfile & { id: string });
}

export async function getProfile(): Promise<UserProfile | null> {
  const db = await getDB();
  const profile = await db.get("profile", "default");
  return profile ?? null;
}

export function getDefaultProfile(): UserProfile {
  return {
    wakeTime: 7,
    sleepTime: 23,
    chronotype: 0,
    previousSleepDuration: 7.5,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export async function getJournalStats(days: number = 30): Promise<{
  totalEntries: number;
  avgMood: number;
  avgEnergy: number;
  avgClarity: number;
  moodByHour: { hour: number; avg: number }[];
  energyByHour: { hour: number; avg: number }[];
}> {
  const db = await getDB();
  const entries = await db.getAll("journal");

  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const recent = entries.filter((e) => e.timestamp >= cutoff);

  if (recent.length === 0) {
    return {
      totalEntries: 0,
      avgMood: 0,
      avgEnergy: 0,
      avgClarity: 0,
      moodByHour: [],
      energyByHour: [],
    };
  }

  const avgMood = recent.reduce((s, e) => s + e.mood, 0) / recent.length;
  const avgEnergy = recent.reduce((s, e) => s + e.energy, 0) / recent.length;
  const avgClarity = recent.reduce((s, e) => s + e.cognitiveClarity, 0) / recent.length;

  const hourBuckets: Record<number, { moods: number[]; energies: number[] }> = {};
  for (const entry of recent) {
    const h = Math.floor(entry.hour);
    if (!hourBuckets[h]) hourBuckets[h] = { moods: [], energies: [] };
    hourBuckets[h].moods.push(entry.mood);
    hourBuckets[h].energies.push(entry.energy);
  }

  const moodByHour = Object.entries(hourBuckets).map(([h, v]) => ({
    hour: parseInt(h),
    avg: v.moods.reduce((s, m) => s + m, 0) / v.moods.length,
  }));

  const energyByHour = Object.entries(hourBuckets).map(([h, v]) => ({
    hour: parseInt(h),
    avg: v.energies.reduce((s, m) => s + m, 0) / v.energies.length,
  }));

  return { totalEntries: recent.length, avgMood, avgEnergy, avgClarity, moodByHour, energyByHour };
}
