import express, { type Request, type Response } from 'express';
import path from 'path';
import { promises as fs } from 'fs';
import { roadmapData } from './src/data/roadmap';
import type { Semester } from './src/types';

const app = express();
const port = process.env.PORT ? Number(process.env.PORT) : 4000;
const dbFile = path.resolve(process.cwd(), 'server-db.json');

export type QuizScorePayload = {
  correct: number;
  total: number;
  updatedAt: string;
};

export type UserProgressPayload = {
  profile: {
    goal: 'placements' | 'ai-ml' | 'systems' | 'research' | 'startup';
    weeklyHours: number;
    level: 'beginner' | 'steady' | 'advanced';
  };
  completedItemIds: string[];
  weakTopicIds: string[];
  notes: Record<string, string>;
  quizScores: Record<string, QuizScorePayload>;
  lastSubjectId: string | null;
};

const defaultProgress: UserProgressPayload = {
  profile: {
    goal: 'placements',
    weeklyHours: 12,
    level: 'steady',
  },
  completedItemIds: [],
  weakTopicIds: [],
  notes: {},
  quizScores: {},
  lastSubjectId: null,
};

const loadProgress = async (): Promise<UserProgressPayload> => {
  try {
    const file = await fs.readFile(dbFile, 'utf-8');
    return JSON.parse(file) as UserProgressPayload;
  } catch {
    return defaultProgress;
  }
};

const saveProgress = async (payload: UserProgressPayload): Promise<void> => {
  await fs.writeFile(dbFile, JSON.stringify(payload, null, 2), 'utf-8');
};

app.use(express.json());
app.use((req: Request, res: Response, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

app.get('/api/status', async (_, res) => {
  const progress = await loadProgress();
  res.json({ status: 'ok', saved: progress !== null, timestamp: new Date().toISOString() });
});

app.get('/api/roadmap', async (_, res) => {
  res.json(roadmapData as Semester[]);
});

app.get('/api/subjects/:id', async (req, res) => {
  const subjectId = String(req.params.id);
  const subject = roadmapData
    .flatMap((semester) => semester.subjects)
    .find((item) => item.id === subjectId);

  if (!subject) {
    return res.status(404).json({ error: 'Subject not found' });
  }

  return res.json(subject);
});

app.get('/api/progress', async (_, res) => {
  const progress = await loadProgress();
  res.json(progress);
});

app.post('/api/progress', async (req, res) => {
  const body = req.body as UserProgressPayload;

  if (!body || typeof body !== 'object') {
    return res.status(400).json({ error: 'Invalid payload' });
  }

  const nextProgress: UserProgressPayload = {
    profile: body.profile ?? defaultProgress.profile,
    completedItemIds: Array.isArray(body.completedItemIds) ? body.completedItemIds : [],
    weakTopicIds: Array.isArray(body.weakTopicIds) ? body.weakTopicIds : [],
    notes: typeof body.notes === 'object' && body.notes ? body.notes : {},
    quizScores: typeof body.quizScores === 'object' && body.quizScores ? body.quizScores : {},
    lastSubjectId: body.lastSubjectId ?? null,
  };

  await saveProgress(nextProgress);
  res.json(nextProgress);
});

app.post('/api/reset', async (_, res) => {
  await saveProgress(defaultProgress);
  res.json(defaultProgress);
});

if (process.env.NODE_ENV === 'production') {
  const clientPath = path.resolve(process.cwd(), 'dist');
  app.use(express.static(clientPath));
  app.get('*', (_, res) => res.sendFile(path.join(clientPath, 'index.html')));
}

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Backend server running at http://localhost:${port}`);
});
