import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronRight,
  ChevronDown,
  Search,
  BookOpen,
  Brain,
  Code,
  Cpu,
  Database,
  Network,
  Terminal,
  Activity,
  Layers,
  Star,
  ExternalLink,
  Target,
  Trophy,
  Filter,
  CheckCircle2,
  AlertTriangle,
  X,
  Sparkles,
  Rocket,
  RotateCcw,
  CalendarDays,
  Clock,
  NotebookPen,
  PlayCircle,
  BarChart3,
  Download,
  WifiOff,
} from 'lucide-react';
import { roadmapData } from './data/roadmap';
import { fetchProgress, fetchRoadmap, resetProgress as resetCloudProgress, saveProgress } from './api';
import { Semester, Subject } from './types';

type LearnerGoal = 'placements' | 'ai-ml' | 'systems' | 'research' | 'startup';
type LearnerLevel = 'beginner' | 'steady' | 'advanced';
type ProductView = 'dashboard' | 'roadmap' | 'revision' | 'projects' | 'career';

type LearnerProfile = {
  goal: LearnerGoal;
  weeklyHours: number;
  level: LearnerLevel;
};

type QuizScore = {
  correct: number;
  total: number;
  updatedAt: string;
};

type StudyPlanTask = {
  id: string;
  title: string;
  detail: string;
  minutes: number;
  subject: Subject;
  itemKey?: string;
  weakTopicKey?: string;
  kind: 'learn' | 'practice' | 'review' | 'project';
};

type QuizCard = {
  prompt: string;
  answer: string;
  topicKey?: string;
};

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

const STORAGE_PREFIX = 'iitb-cse-roadmap-v2';

const DEFAULT_PROFILE: LearnerProfile = {
  goal: 'placements',
  weeklyHours: 12,
  level: 'steady',
};

const goalLabels: Record<LearnerGoal, string> = {
  placements: 'Placements',
  'ai-ml': 'AI/ML',
  systems: 'Systems',
  research: 'Research',
  startup: 'Startup',
};

const goalKeywords: Record<LearnerGoal, string[]> = {
  placements: ['algorithms', 'data', 'programming', 'database', 'systems', 'graphs', 'dynamic'],
  'ai-ml': ['ai', 'machine', 'learning', 'probability', 'statistics', 'calculus', 'linear', 'optimization'],
  systems: ['systems', 'architecture', 'network', 'database', 'compiler', 'operating', 'memory'],
  research: ['proof', 'theory', 'logic', 'optimization', 'research', 'modeling', 'formal'],
  startup: ['project', 'software', 'product', 'database', 'ai', 'deployment', 'systems'],
};

const usePersistentState = <T,>(key: string, initialValue: T) => {
  const [value, setValue] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue;

    try {
      const stored = window.localStorage.getItem(key);
      return stored ? (JSON.parse(stored) as T) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage can be blocked in private windows; the app should still work for the session.
    }
  }, [key, value]);

  return [value, setValue] as const;
};

const normalizeText = (value: string) => value.trim().toLowerCase();

const matchesConcept = (text: string, concept: string) =>
  normalizeText(text).includes(normalizeText(concept));

const getLocalDateKey = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const getReadableToday = () =>
  new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

const createDetailItemKey = (subjectId: string, title: string, item: string) =>
  `${subjectId}::detail::${title}::${item}`;

const createSubtopicKey = (subjectId: string, chapterIndex: number, topicIndex: number, subtopic: string) =>
  `${subjectId}::subtopic::${chapterIndex}::${topicIndex}::${subtopic}`;

const createTopicKey = (subjectId: string, chapterIndex: number, topicIndex: number, topicName: string) =>
  `${subjectId}::topic::${chapterIndex}::${topicIndex}::${topicName}`;

const getSubjectLearningKeys = (subject: Subject) => {
  const detailGroups = [
    ['Before You Start', subject.prerequisites],
    ['What You Should Be Able To Do', subject.outcomes],
    ['Practice Focus', subject.practiceFocus],
    ['Why It Matters In The AI World', subject.aiWorldConnection],
    ['Project Directions', subject.projectIdeas],
    ['Common Pitfalls', subject.pitfalls],
  ] as const;

  const detailKeys = detailGroups.flatMap(([title, items]) =>
    items.map((item) => createDetailItemKey(subject.id, title, item)),
  );

  const subtopicKeys = subject.chapters.flatMap((chapter, chapterIndex) =>
    chapter.topics.flatMap((topic, topicIndex) =>
      (topic.subtopics ?? []).map((subtopic) => createSubtopicKey(subject.id, chapterIndex, topicIndex, subtopic)),
    ),
  );

  return [...detailKeys, ...subtopicKeys];
};

const getSubjectProgress = (subject: Subject, completedItems: Set<string>) => {
  const keys = getSubjectLearningKeys(subject);
  const completed = keys.filter((key) => completedItems.has(key)).length;
  const total = keys.length || 1;

  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
};

const scoreSubjectForGoal = (subject: Subject, profile: LearnerProfile, completedItems: Set<string>) => {
  const searchable = [
    subject.name,
    subject.code,
    subject.description,
    ...subject.concepts,
    ...subject.aiWorldConnection,
    ...subject.projectIdeas,
  ]
    .join(' ')
    .toLowerCase();

  const keywordScore = goalKeywords[profile.goal].filter((keyword) => searchable.includes(keyword)).length * 5;
  const priorityScore = subject.priority === 'core' ? 12 : subject.priority === 'support' ? 6 : 3;
  const difficultyScore = subject.difficulty * 1.5;
  const progress = getSubjectProgress(subject, completedItems);
  const unfinishedScore = 10 - progress.percent / 10;

  return keywordScore + priorityScore + difficultyScore + unfinishedScore;
};

const getTopicLabelFromKey = (topicKey: string) => {
  const parts = topicKey.split('::');
  return parts[4] ?? topicKey;
};

const getSubjectIdFromTopicKey = (topicKey: string) => topicKey.split('::')[0] ?? '';

const getQuizCards = (subject: Subject): QuizCard[] => {
  const topicCards = subject.chapters.flatMap((chapter, chapterIndex) =>
    chapter.topics
      .filter((topic) => topic.importance !== 'low')
      .map((topic, topicIndex) => ({
        prompt: `Recall the core ideas behind ${topic.name}.`,
        answer: [
          chapter.summary,
          topic.description,
          topic.subtopics?.length ? `Key checkpoints: ${topic.subtopics.join(', ')}.` : undefined,
        ]
          .filter(Boolean)
          .join(' '),
        topicKey: createTopicKey(subject.id, chapterIndex, topicIndex, topic.name),
      })),
  );

  const conceptCards = subject.concepts.slice(0, 5).map((concept) => ({
    prompt: `Explain ${concept} in your own words and connect it to ${subject.code}.`,
    answer: `${concept} is one of the essential ideas in ${subject.name}. Use the chapter list, practice focus, and outcomes to test whether you can apply it without looking at notes.`,
  }));

  const outcomeCards = subject.outcomes.slice(0, 3).map((outcome) => ({
    prompt: `Can you prove or demonstrate this outcome: ${outcome}`,
    answer: 'You are ready to mark this as known when you can solve a fresh problem or explain the method aloud without reading the roadmap.',
  }));

  return [...topicCards, ...conceptCards, ...outcomeCards];
};

const buildDailyPlan = (
  semester: { subjects: Subject[] } | null,
  profile: LearnerProfile,
  completedItems: Set<string>,
  weakTopicKeys: string[],
) => {
  if (!semester) return [];

  const sortedSubjects = [...semester.subjects].sort(
    (a, b) => scoreSubjectForGoal(b, profile, completedItems) - scoreSubjectForGoal(a, profile, completedItems),
  );

  const minutes = profile.weeklyHours >= 16 ? 60 : profile.weeklyHours >= 10 ? 45 : 30;
  const tasks: StudyPlanTask[] = [];

  const weakTaskSubject = sortedSubjects.find((subject) =>
    weakTopicKeys.some((topicKey) => topicKey.startsWith(`${subject.id}::topic::`)),
  );

  if (weakTaskSubject) {
    const weakTopicKey = weakTopicKeys.find((topicKey) => topicKey.startsWith(`${weakTaskSubject.id}::topic::`));
    tasks.push({
      id: `${weakTaskSubject.id}-review-${weakTopicKey}`,
      title: 'Repair one weak topic',
      detail: `Review ${getTopicLabelFromKey(weakTopicKey ?? '')} in ${weakTaskSubject.code}, then write a 5-line explanation.`,
      minutes: Math.max(20, minutes - 15),
      subject: weakTaskSubject,
      weakTopicKey,
      kind: 'review',
    });
  }

  const learningTarget = sortedSubjects
    .flatMap((subject) =>
      subject.chapters.flatMap((chapter, chapterIndex) =>
        chapter.topics.flatMap((topic, topicIndex) =>
          (topic.subtopics ?? []).map((subtopic) => ({
            subject,
            topic,
            subtopic,
            itemKey: createSubtopicKey(subject.id, chapterIndex, topicIndex, subtopic),
          })),
        ),
      ),
    )
    .find(({ itemKey }) => !completedItems.has(itemKey));

  if (learningTarget) {
    tasks.push({
      id: `${learningTarget.subject.id}-learn-${learningTarget.itemKey}`,
      title: `Master ${learningTarget.topic.name}`,
      detail: `${learningTarget.subject.code}: ${learningTarget.subtopic}`,
      minutes,
      subject: learningTarget.subject,
      itemKey: learningTarget.itemKey,
      kind: 'learn',
    });
  }

  const practiceTarget = sortedSubjects
    .flatMap((subject) =>
      subject.practiceFocus.map((practice) => ({
        subject,
        practice,
        itemKey: createDetailItemKey(subject.id, 'Practice Focus', practice),
      })),
    )
    .find(({ itemKey }) => !completedItems.has(itemKey));

  if (practiceTarget) {
    tasks.push({
      id: `${practiceTarget.subject.id}-practice-${practiceTarget.itemKey}`,
      title: 'Practice block',
      detail: `${practiceTarget.subject.code}: ${practiceTarget.practice}`,
      minutes: Math.max(30, minutes),
      subject: practiceTarget.subject,
      itemKey: practiceTarget.itemKey,
      kind: 'practice',
    });
  }

  const projectTarget = sortedSubjects
    .flatMap((subject) =>
      subject.projectIdeas.map((project) => ({
        subject,
        project,
        itemKey: createDetailItemKey(subject.id, 'Project Directions', project),
      })),
    )
    .find(({ itemKey }) => !completedItems.has(itemKey));

  if (tasks.length < 3 && projectTarget) {
    tasks.push({
      id: `${projectTarget.subject.id}-project-${projectTarget.itemKey}`,
      title: 'Builder move',
      detail: `${projectTarget.subject.code}: sketch ${projectTarget.project}`,
      minutes: Math.max(25, minutes - 10),
      subject: projectTarget.subject,
      itemKey: projectTarget.itemKey,
      kind: 'project',
    });
  }

  return tasks.slice(0, 3);
};

const getSubjectIcon = (code: string) => {
  const normalized = code.toUpperCase();

  if (
    normalized.includes('CS 101') ||
    normalized.includes('213') ||
    normalized.includes('218') ||
    normalized.includes('499')
  ) {
    return <Code className="w-5 h-5" />;
  }

  if (
    normalized.includes('347') ||
    normalized.includes('348') ||
    normalized.includes('320') ||
    normalized.includes('310')
  ) {
    return <Terminal className="w-5 h-5" />;
  }

  if (normalized.includes('224')) {
    return <Cpu className="w-5 h-5" />;
  }

  if (normalized.includes('317')) {
    return <Database className="w-5 h-5" />;
  }

  if (
    normalized.includes('711') ||
    normalized.includes('726') ||
    normalized.includes('626') ||
    normalized.includes('AI')
  ) {
    return <Brain className="w-5 h-5" />;
  }

  if (
    normalized.includes('MA') ||
    normalized.includes('155') ||
    normalized.includes('214')
  ) {
    return <Activity className="w-5 h-5" />;
  }

  if (normalized.includes('492') || normalized.includes('496')) {
    return <Target className="w-5 h-5" />;
  }

  if (normalized.includes('325')) {
    return <Filter className="w-5 h-5" />;
  }

  if (normalized.includes('107') || normalized.includes('236')) {
    return <Network className="w-5 h-5" />;
  }

  return <BookOpen className="w-5 h-5" />;
};

const PriorityBadge = ({ priority }: { priority: string }) => {
  const styles =
    {
      core: 'bg-blue-100 text-blue-700 border-blue-200',
      support: 'bg-emerald-100 text-emerald-700 border-emerald-200',
      elective: 'bg-amber-100 text-amber-700 border-amber-200',
    }[priority] || 'bg-gray-100 text-gray-700 border-gray-200';

  return (
    <span className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full border ${styles}`}>
      {priority}
    </span>
  );
};

const DetailSection = ({
  title,
  icon,
  items,
  tone = 'neutral',
  toggledItems,
  onToggleItem,
  getItemKey,
}: {
  title: string;
  icon: React.ReactNode;
  items: string[];
  tone?: 'neutral' | 'warning' | 'success';
  toggledItems?: Set<string>;
  onToggleItem?: (item: string) => void;
  getItemKey?: (item: string) => string;
}) => {
  if (!items.length) return null;

  const styles =
    tone === 'warning'
      ? 'bg-amber-50 border-amber-100 text-amber-900'
      : tone === 'success'
        ? 'bg-emerald-50 border-emerald-100 text-emerald-900'
        : 'bg-white border-gray-200 text-[#1A1A1A]';

  return (
    <div className={`p-5 rounded-2xl border ${styles}`}>
      <h4 className="text-sm font-bold uppercase tracking-widest flex items-center gap-2 mb-3">
        {icon}
        {title}
      </h4>
      <div className="space-y-2">
        {items.map((item, index) => {
          const itemKey = getItemKey?.(item) ?? `${title}-${item}`;
          const isChecked = toggledItems?.has(itemKey);

          return (
            <button
              key={`${title}-${index}`}
              type="button"
              onClick={() => onToggleItem?.(itemKey)}
              className={`w-full text-left flex items-start gap-2 text-sm leading-relaxed rounded-xl px-2 py-2 transition-colors ${
                isChecked
                  ? 'bg-white/70 ring-1 ring-emerald-300/70'
                  : 'hover:bg-white/50'
              }`}
            >
              <ChevronRight
                className={`w-3 h-3 mt-1 shrink-0 opacity-60 transition-transform ${
                  isChecked ? 'translate-x-0.5 text-emerald-600' : ''
                }`}
              />
              <span className={isChecked ? 'line-through opacity-70' : ''}>{item}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default function App() {
  const [selectedSemester, setSelectedSemester] = useState<number>(3);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [activeConcept, setActiveConcept] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<ProductView>('dashboard');
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>({});
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({});
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizRevealed, setQuizRevealed] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [roadmap, setRoadmap] = useState<Semester[]>(roadmapData);
  const [backendStatus, setBackendStatus] = useState<'connected' | 'offline' | 'error'>('offline');
  const [syncMessage, setSyncMessage] = useState('Offline mode');
  const [isSyncing, setIsSyncing] = useState(false);
  const [profile, setProfile] = usePersistentState<LearnerProfile>(`${STORAGE_PREFIX}:profile`, DEFAULT_PROFILE);
  const [completedItemIds, setCompletedItemIds] = usePersistentState<string[]>(`${STORAGE_PREFIX}:completed`, []);
  const [weakTopicIds, setWeakTopicIds] = usePersistentState<string[]>(`${STORAGE_PREFIX}:weak-topics`, []);
  const [notes, setNotes] = usePersistentState<Record<string, string>>(`${STORAGE_PREFIX}:notes`, {});
  const [quizScores, setQuizScores] = usePersistentState<Record<string, QuizScore>>(`${STORAGE_PREFIX}:quiz-scores`, {});
  const [lastSubjectId, setLastSubjectId] = usePersistentState<string | null>(`${STORAGE_PREFIX}:last-subject`, null);

  const completedItems = useMemo(() => new Set(completedItemIds), [completedItemIds]);
  const weakTopicSet = useMemo(() => new Set(weakTopicIds), [weakTopicIds]);
  const allSubjects = useMemo(() => roadmap.flatMap((semester) => semester.subjects), [roadmap]);
  const allLearningKeys = useMemo(() => allSubjects.flatMap((subject) => getSubjectLearningKeys(subject)), [allSubjects]);
  const findSubjectSemester = useCallback(
    (subjectId: string) => roadmap.find((semester) => semester.subjects.some((subject) => subject.id === subjectId)) ?? null,
    [roadmap],
  );
  const overallCompleted = allLearningKeys.filter((key) => completedItems.has(key)).length;
  const overallProgress = Math.round((overallCompleted / Math.max(allLearningKeys.length, 1)) * 100);
  const todayKey = getLocalDateKey();
  const readableToday = getReadableToday();

  const visibleSemesters = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) return roadmap;

    return roadmap
      .map((semester) => ({
        ...semester,
        subjects: semester.subjects.filter((subject) => {
          const searchableText = [
            subject.name,
            subject.code,
            subject.description,
            ...subject.concepts,
            ...subject.prerequisites,
            ...subject.outcomes,
            ...subject.practiceFocus,
            ...subject.pitfalls,
            ...subject.aiWorldConnection,
            ...subject.projectIdeas,
            ...subject.chapters.flatMap((chapter) => [
              chapter.name,
              chapter.summary ?? '',
              ...chapter.topics.flatMap((topic) => [
                topic.name,
                topic.description ?? '',
                ...(topic.subtopics ?? []),
              ]),
            ]),
          ]
            .join(' ')
            .toLowerCase();

          return searchableText.includes(query);
        }),
      }))
      .filter((semester) => semester.subjects.length > 0);
  }, [searchQuery]);

  const currentSemester =
    visibleSemesters.find((semester) => semester.id === selectedSemester) ??
    visibleSemesters[0] ??
    null;
  const selectedFullSemester =
    roadmap.find((semester) => semester.id === selectedSemester) ??
    roadmap[0] ??
    null;

  const currentSubjectCount = currentSemester?.subjects.length ?? 0;
  const todayPlan = useMemo(
    () => buildDailyPlan(selectedFullSemester, profile, completedItems, weakTopicIds),
    [selectedFullSemester, profile, completedItems, weakTopicIds],
  );
  const lastSubject = useMemo(
    () => allSubjects.find((subject) => subject.id === lastSubjectId) ?? null,
    [allSubjects, lastSubjectId],
  );
  const selectedSubjectStats = selectedSubject ? getSubjectProgress(selectedSubject, completedItems) : null;
  const quizCards = useMemo(() => (selectedSubject ? getQuizCards(selectedSubject) : []), [selectedSubject]);
  const currentQuizCard = quizCards.length ? quizCards[quizIndex % quizCards.length] : null;
  const selectedSubjectNote = selectedSubject ? notes[selectedSubject.id] ?? '' : '';
  const selectedQuizScore = selectedSubject ? quizScores[selectedSubject.id] : undefined;
  const semesterTabs = activeView === 'roadmap' && searchQuery.trim() ? visibleSemesters : roadmap;
  const activeSemesterTabId = activeView === 'roadmap' ? currentSemester?.id : selectedSemester;
  const rankedSubjects = useMemo(
    () => [...allSubjects].sort((a, b) => scoreSubjectForGoal(b, profile, completedItems) - scoreSubjectForGoal(a, profile, completedItems)),
    [allSubjects, profile, completedItems],
  );
  const weakTopicCards = useMemo(
    () =>
      weakTopicIds
        .map((topicKey) => {
          const subject = allSubjects.find((candidate) => candidate.id === getSubjectIdFromTopicKey(topicKey));
          return subject ? { topicKey, subject } : null;
        })
        .filter((item): item is { topicKey: string; subject: Subject } => Boolean(item)),
    [allSubjects, weakTopicIds],
  );
  const projectCards = useMemo(
    () =>
      allSubjects.flatMap((subject) =>
        subject.projectIdeas.map((project, index) => ({
          id: `${subject.id}-project-${index}`,
          subject,
          project,
          itemKey: createDetailItemKey(subject.id, 'Project Directions', project),
        })),
      ),
    [allSubjects],
  );
  const completedProjectCount = projectCards.filter((project) => completedItems.has(project.itemKey)).length;
  const currentSemesterProgress = selectedFullSemester
    ? Math.round(
      selectedFullSemester.subjects.reduce(
        (sum, subject) => sum + getSubjectProgress(subject, completedItems).percent,
        0,
      ) / Math.max(selectedFullSemester.subjects.length, 1),
    )
    : 0;

  useEffect(() => {
    if (!selectedSubject) {
      setActiveConcept(null);
      setExpandedChapters({});
      setExpandedTopics({});
      return;
    }

    setActiveConcept(null);
    setQuizIndex(0);
    setQuizRevealed(false);
    setExpandedChapters(
      Object.fromEntries(
        selectedSubject.chapters.map((chapter, chapterIndex) => [`${selectedSubject.id}-chapter-${chapterIndex}`, true]),
      ),
    );
    setExpandedTopics(
      Object.fromEntries(
        selectedSubject.chapters.flatMap((chapter, chapterIndex) =>
          chapter.topics.map((_, topicIndex) => [`${selectedSubject.id}-topic-${chapterIndex}-${topicIndex}`, true]),
        ),
      ),
    );
  }, [selectedSubject]);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  useEffect(() => {
    let active = true;

    const loadBackend = async () => {
      try {
        setIsSyncing(true);
        const [serverRoadmap, progress] = await Promise.all([fetchRoadmap(), fetchProgress()]);
        if (!active) return;

        setRoadmap(serverRoadmap);
        setProfile(progress.profile);
        setCompletedItemIds(progress.completedItemIds);
        setWeakTopicIds(progress.weakTopicIds);
        setNotes(progress.notes);
        setQuizScores(progress.quizScores);
        setLastSubjectId(progress.lastSubjectId);
        setBackendStatus('connected');
        setSyncMessage('Cloud sync active');
      } catch {
        setBackendStatus('offline');
        setSyncMessage('Offline mode');
      } finally {
        if (active) setIsSyncing(false);
      }
    };

    loadBackend();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (backendStatus !== 'connected') return undefined;

    const syncTimer = window.setTimeout(async () => {
      try {
        setIsSyncing(true);
        await saveProgress({
          profile,
          completedItemIds,
          weakTopicIds,
          notes,
          quizScores,
          lastSubjectId,
        });
        setSyncMessage('All changes synced');
      } catch {
        setBackendStatus('error');
        setSyncMessage('Cloud sync failed');
      } finally {
        setIsSyncing(false);
      }
    }, 1200);

    return () => window.clearTimeout(syncTimer);
  }, [backendStatus, completedItemIds, notes, profile, quizScores, weakTopicIds, lastSubjectId]);

  useEffect(() => {
    if (!selectedSubject) return undefined;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedSubject(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedSubject]);

  const toggleChecklistItem = (item: string) => {
    setCompletedItemIds((current) => {
      const next = new Set(current);
      if (next.has(item)) {
        next.delete(item);
      } else {
        next.add(item);
      }
      return Array.from(next);
    });
  };

  const markChecklistItemDone = (item: string) => {
    setCompletedItemIds((current) => (current.includes(item) ? current : [...current, item]));
  };

  const toggleWeakTopic = (topicKey: string) => {
    setWeakTopicIds((current) => {
      const next = new Set(current);
      if (next.has(topicKey)) {
        next.delete(topicKey);
      } else {
        next.add(topicKey);
      }
      return Array.from(next);
    });
  };

  const openSubject = (subject: Subject) => {
    const semester = findSubjectSemester(subject.id);
    if (semester) setSelectedSemester(semester.id);
    setLastSubjectId(subject.id);
    setSelectedSubject(subject);
  };

  const updateSubjectNote = (subjectId: string, value: string) => {
    setNotes((current) => ({
      ...current,
      [subjectId]: value,
    }));
  };

  const answerQuiz = (knewIt: boolean) => {
    if (!selectedSubject || !currentQuizCard) return;

    setQuizScores((current) => {
      const score = current[selectedSubject.id] ?? { correct: 0, total: 0, updatedAt: todayKey };
      return {
        ...current,
        [selectedSubject.id]: {
          correct: score.correct + (knewIt ? 1 : 0),
          total: score.total + 1,
          updatedAt: todayKey,
        },
      };
    });

    const topicKey = currentQuizCard.topicKey;
    if (topicKey) {
      setWeakTopicIds((current) => {
        const next = new Set(current);
        if (knewIt) {
          next.delete(topicKey);
        } else {
          next.add(topicKey);
        }
        return Array.from(next);
      });
    }

    setQuizRevealed(false);
    setQuizIndex((current) => (quizCards.length ? (current + 1) % quizCards.length : 0));
  };

  const handleInstallApp = async () => {
    if (!installPrompt) return;

    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const resetLocalLearningState = () => {
    const confirmed = window.confirm('Reset saved progress, notes, weak topics, and quiz history in this browser?');
    if (!confirmed) return;

    setCompletedItemIds([]);
    setWeakTopicIds([]);
    setNotes({});
    setQuizScores({});
    setLastSubjectId(null);

    if (backendStatus === 'connected') {
      resetCloudProgress().catch(() => {
        setSyncMessage('Cloud reset failed');
        setBackendStatus('error');
      });
    }
  };

  const toggleChapter = (key: string) => {
    setExpandedChapters((current) => ({
      ...current,
      [key]: !current[key],
    }));
  };

  const toggleTopic = (key: string) => {
    setExpandedTopics((current) => ({
      ...current,
      [key]: !current[key],
    }));
  };

  const expandAllContent = () => {
    if (!selectedSubject) return;

    setExpandedChapters(
      Object.fromEntries(
        selectedSubject.chapters.map((chapter, chapterIndex) => [`${selectedSubject.id}-chapter-${chapterIndex}`, true]),
      ),
    );
    setExpandedTopics(
      Object.fromEntries(
        selectedSubject.chapters.flatMap((chapter, chapterIndex) =>
          chapter.topics.map((_, topicIndex) => [`${selectedSubject.id}-topic-${chapterIndex}-${topicIndex}`, true]),
        ),
      ),
    );
  };

  const collapseAllContent = () => {
    if (!selectedSubject) return;

    setExpandedChapters(
      Object.fromEntries(
        selectedSubject.chapters.map((chapter, chapterIndex) => [`${selectedSubject.id}-chapter-${chapterIndex}`, false]),
      ),
    );
    setExpandedTopics(
      Object.fromEntries(
        selectedSubject.chapters.flatMap((chapter, chapterIndex) =>
          chapter.topics.map((_, topicIndex) => [`${selectedSubject.id}-topic-${chapterIndex}-${topicIndex}`, false]),
        ),
      ),
    );
  };

  const productViews: { id: ProductView; label: string; detail: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', detail: 'Today and progress', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'roadmap', label: 'Roadmap', detail: 'Semester browser', icon: <Layers className="w-4 h-4" /> },
    { id: 'revision', label: 'Revision', detail: 'Weak topics and recall', icon: <RotateCcw className="w-4 h-4" /> },
    { id: 'projects', label: 'Projects', detail: 'Portfolio lab', icon: <Rocket className="w-4 h-4" /> },
    { id: 'career', label: 'Career', detail: 'Track strategy', icon: <Trophy className="w-4 h-4" /> },
  ];

  const renderDashboardView = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: 'Overall Progress', value: `${overallProgress}%`, tone: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
          { label: 'Semester Focus', value: selectedFullSemester ? `Sem ${selectedFullSemester.id}` : 'N/A', tone: 'bg-blue-50 text-blue-700 border-blue-100' },
          { label: 'Review Queue', value: weakTopicCards.length, tone: 'bg-red-50 text-red-600 border-red-100' },
          { label: 'Portfolio Projects', value: `${completedProjectCount}/${projectCards.length}`, tone: 'bg-amber-50 text-amber-700 border-amber-100' },
        ].map((stat) => (
          <div key={stat.label} className={`rounded-2xl border p-5 ${stat.tone}`}>
            <p className="text-[10px] font-black uppercase tracking-widest opacity-70">{stat.label}</p>
            <p className="mt-2 text-3xl font-black">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Command Center</p>
              <h2 className="text-2xl font-black tracking-tight">Today's Study Plan</h2>
              <p className="text-sm text-gray-500 mt-1">{readableToday} / {goalLabels[profile.goal]} track / {profile.weeklyHours}h/week</p>
            </div>
            <CalendarDays className="w-8 h-8 text-blue-600" />
          </div>

          <div className="space-y-3">
            {todayPlan.map((task) => {
              const isDone = task.itemKey
                ? completedItems.has(task.itemKey)
                : task.weakTopicKey
                  ? !weakTopicSet.has(task.weakTopicKey)
                  : false;

              return (
                <div key={task.id} className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-black uppercase text-blue-600">{task.subject.code}</p>
                      <h3 className="font-black text-gray-900">{task.title}</h3>
                      <p className="text-sm text-gray-500 mt-1">{task.detail}</p>
                      <p className="text-[10px] font-bold uppercase text-gray-400 mt-2 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {task.minutes} minutes
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openSubject(task.subject)}
                        className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-bold uppercase text-gray-600 hover:border-blue-300 hover:text-blue-700 transition-colors"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (task.itemKey) markChecklistItemDone(task.itemKey);
                          if (task.weakTopicKey) {
                            setWeakTopicIds((current) => current.filter((topicKey) => topicKey !== task.weakTopicKey));
                          }
                        }}
                        className={`rounded-xl px-4 py-2 text-xs font-bold uppercase transition-colors ${
                          isDone ? 'bg-emerald-50 text-emerald-700' : 'bg-[#1A1A1A] text-white hover:bg-blue-600'
                        }`}
                      >
                        {isDone ? 'Done' : 'Mark Done'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Personalization</p>
                <h3 className="text-lg font-black">Learning Profile</h3>
              </div>
              <Target className="w-6 h-6 text-blue-600" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.entries(goalLabels) as [LearnerGoal, string][]).map(([goal, label]) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => setProfile((current) => ({ ...current, goal }))}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                    profile.goal === goal
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-blue-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 mt-4">
              {[6, 12, 18].map((hours) => (
                <button
                  key={hours}
                  type="button"
                  onClick={() => setProfile((current) => ({ ...current, weeklyHours: hours }))}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                    profile.weeklyHours === hours
                      ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                      : 'bg-white text-gray-500 border-gray-200 hover:border-blue-300'
                  }`}
                >
                  {hours}h
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#1A1A1A] rounded-2xl p-6 text-white overflow-hidden relative">
            <div className="relative z-10">
              <p className="text-[10px] font-black uppercase tracking-widest text-blue-300">Semester Health</p>
              <p className="text-4xl font-black mt-2">{currentSemesterProgress}%</p>
              <p className="text-sm text-gray-400 mt-2">
                {selectedFullSemester?.title ?? 'Pick a semester'} is your current execution lane.
              </p>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden mt-5">
                <div className="h-full bg-emerald-400" style={{ width: `${currentSemesterProgress}%` }} />
              </div>
            </div>
            <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-blue-600/30 blur-2xl" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {rankedSubjects.slice(0, 3).map((subject) => {
          const progress = getSubjectProgress(subject, completedItems);
          return (
            <button
              key={subject.id}
              type="button"
              onClick={() => openSubject(subject)}
              className="text-left rounded-2xl border border-gray-200 bg-white p-5 shadow-sm hover:border-blue-300 hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-mono font-bold text-gray-400">{subject.code}</p>
                  <h3 className="font-black mt-1">{subject.name}</h3>
                </div>
                {getSubjectIcon(subject.code)}
              </div>
              <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden mt-4">
                <div className="h-full bg-emerald-500" style={{ width: `${progress.percent}%` }} />
              </div>
              <p className="text-xs text-gray-500 mt-3">{progress.percent}% complete / matched to {goalLabels[profile.goal]}</p>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderRevisionView = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-red-500">Revision Mode</p>
            <h2 className="text-3xl font-black tracking-tight">Recover weak topics first</h2>
            <p className="text-sm text-gray-500 mt-2">Use this view when exams, interviews, or old concepts start feeling blurry.</p>
          </div>
          <div className="rounded-2xl bg-red-50 border border-red-100 px-5 py-3 text-red-600">
            <p className="text-2xl font-black">{weakTopicCards.length}</p>
            <p className="text-[10px] font-black uppercase">Topics in review</p>
          </div>
        </div>
      </div>

      {weakTopicCards.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {weakTopicCards.map(({ topicKey, subject }) => (
            <div key={topicKey} className="rounded-2xl border border-red-100 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-mono font-bold text-red-400">{subject.code}</p>
                  <h3 className="font-black text-gray-900 mt-1">{getTopicLabelFromKey(topicKey)}</h3>
                  <p className="text-sm text-gray-500 mt-2 line-clamp-2">{subject.description}</p>
                </div>
                <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => openSubject(subject)}
                  className="flex-1 rounded-xl bg-[#1A1A1A] px-4 py-2 text-xs font-bold uppercase text-white hover:bg-blue-600 transition-colors"
                >
                  Revise
                </button>
                <button
                  type="button"
                  onClick={() => toggleWeakTopic(topicKey)}
                  className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-2 text-xs font-bold uppercase text-emerald-700 hover:bg-emerald-100 transition-colors"
                >
                  Fixed
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-8 text-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
          <h3 className="text-xl font-black text-emerald-900">No weak topics marked yet</h3>
          <p className="text-sm text-emerald-800/80 mt-2">Open any subject, mark difficult topics as weak, and this page becomes your revision command center.</p>
        </div>
      )}

      <div>
        <h3 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A] flex items-center gap-2 mb-3">
          <Brain className="w-4 h-4" />
          Recall Decks
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {rankedSubjects.slice(0, 6).map((subject) => {
            const score = quizScores[subject.id];
            const weakCount = weakTopicIds.filter((topicKey) => topicKey.startsWith(`${subject.id}::topic::`)).length;
            return (
              <button
                key={subject.id}
                type="button"
                onClick={() => openSubject(subject)}
                className="text-left rounded-2xl border border-gray-200 bg-white p-5 shadow-sm hover:border-blue-300 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono font-bold text-gray-400">{subject.code}</p>
                    <h4 className="font-black mt-1">{subject.name}</h4>
                  </div>
                  <Brain className="w-5 h-5 text-blue-600" />
                </div>
                <div className="mt-4 flex items-center gap-2 text-[11px] font-bold uppercase">
                  <span className="rounded-full bg-blue-50 px-2 py-1 text-blue-600">
                    {score ? `${score.correct}/${score.total}` : 'New deck'}
                  </span>
                  {weakCount > 0 && (
                    <span className="rounded-full bg-red-50 px-2 py-1 text-red-600">{weakCount} weak</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderProjectLabView = () => {
    const semesterProjectCards = projectCards.filter((project) =>
      selectedFullSemester?.subjects.some((subject) => subject.id === project.subject.id),
    );

    return (
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">Project Lab</p>
              <h2 className="text-3xl font-black tracking-tight">Turn subjects into portfolio proof</h2>
              <p className="text-sm text-gray-500 mt-2">Each project card is tied back to a course, so learning turns into visible output.</p>
            </div>
            <div className="rounded-2xl bg-amber-50 border border-amber-100 px-5 py-3 text-amber-700">
              <p className="text-2xl font-black">{completedProjectCount}/{projectCards.length}</p>
              <p className="text-[10px] font-black uppercase">Projects completed</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {semesterProjectCards.map((project) => {
            const isDone = completedItems.has(project.itemKey);
            return (
              <div key={project.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono font-bold text-gray-400">{project.subject.code}</p>
                    <h3 className="font-black mt-1 leading-snug">{project.project}</h3>
                  </div>
                  <Rocket className={`w-5 h-5 shrink-0 ${isDone ? 'text-emerald-500' : 'text-amber-500'}`} />
                </div>
                <div className="mt-4 space-y-2">
                  {['Define scope', 'Build MVP', 'Write demo notes'].map((milestone, index) => (
                    <div key={milestone} className="flex items-center gap-2 text-xs text-gray-500">
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                        isDone || index === 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-100 text-gray-400'
                      }`}
                      >
                        {index + 1}
                      </span>
                      {milestone}
                    </div>
                  ))}
                </div>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => openSubject(project.subject)}
                    className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-bold uppercase text-gray-600 hover:border-blue-300 hover:text-blue-700 transition-colors"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleChecklistItem(project.itemKey)}
                    className={`rounded-xl px-3 py-2 text-xs font-bold uppercase transition-colors ${
                      isDone ? 'bg-emerald-50 text-emerald-700' : 'bg-[#1A1A1A] text-white hover:bg-blue-600'
                    }`}
                  >
                    {isDone ? 'Done' : 'Mark'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderCareerView = () => (
    <div className="space-y-6">
      <div className="bg-[#1A1A1A] rounded-2xl p-7 text-white overflow-hidden relative">
        <div className="relative z-10 max-w-3xl">
          <p className="text-[10px] font-black uppercase tracking-widest text-yellow-300">Career Track</p>
          <h2 className="text-3xl font-black tracking-tight mt-2">Choose the outcome, then study with intent</h2>
          <p className="text-sm text-gray-400 mt-3 leading-relaxed">
            This view reshapes the same CSE roadmap around placements, AI/ML, systems, research, or builder outcomes.
          </p>
        </div>
        <div className="absolute -right-10 -top-10 w-36 h-36 bg-blue-600/25 blur-3xl" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {(Object.entries(goalLabels) as [LearnerGoal, string][]).map(([goal, label]) => (
          <button
            key={goal}
            type="button"
            onClick={() => setProfile((current) => ({ ...current, goal }))}
            className={`rounded-2xl border p-4 text-left transition-all ${
              profile.goal === goal
                ? 'bg-blue-600 text-white border-blue-600 shadow-lg'
                : 'bg-white text-gray-700 border-gray-200 hover:border-blue-300'
            }`}
          >
            <Trophy className={`w-5 h-5 mb-3 ${profile.goal === goal ? 'text-yellow-300' : 'text-gray-400'}`} />
            <p className="font-black">{label}</p>
            <p className={`text-[11px] mt-1 ${profile.goal === goal ? 'text-blue-100' : 'text-gray-500'}`}>
              {goalKeywords[goal].slice(0, 3).join(' / ')}
            </p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <h3 className="text-lg font-black flex items-center gap-2">
            <Target className="w-5 h-5 text-blue-600" />
            Priority Subjects For {goalLabels[profile.goal]}
          </h3>
          <div className="mt-4 space-y-3">
            {rankedSubjects.slice(0, 5).map((subject, index) => {
              const progress = getSubjectProgress(subject, completedItems);
              return (
                <button
                  key={subject.id}
                  type="button"
                  onClick={() => openSubject(subject)}
                  className="w-full rounded-2xl border border-gray-200 bg-gray-50 p-4 text-left hover:border-blue-300 hover:bg-white transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex gap-3">
                      <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-xs font-black">
                        {index + 1}
                      </span>
                      <div>
                        <p className="text-xs font-mono font-bold text-gray-400">{subject.code}</p>
                        <h4 className="font-black">{subject.name}</h4>
                        <p className="text-xs text-gray-500 mt-1 line-clamp-1">{subject.aiWorldConnection[0]}</p>
                      </div>
                    </div>
                    <span className="text-xs font-black text-emerald-600">{progress.percent}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h3 className="text-lg font-black flex items-center gap-2">
              <Rocket className="w-5 h-5 text-amber-500" />
              Evidence To Build
            </h3>
            <div className="mt-4 space-y-3">
              {projectCards
                .filter((project) => rankedSubjects.slice(0, 6).some((subject) => subject.id === project.subject.id))
                .slice(0, 4)
                .map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => openSubject(project.subject)}
                    className="w-full text-left rounded-xl border border-gray-200 px-4 py-3 hover:border-amber-300 transition-colors"
                  >
                    <p className="text-xs font-mono font-bold text-gray-400">{project.subject.code}</p>
                    <p className="text-sm font-bold text-gray-800 mt-1">{project.project}</p>
                  </button>
                ))}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-6">
            <h3 className="font-black text-emerald-950 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              Product Signal
            </h3>
            <p className="text-sm text-emerald-900/80 mt-2 leading-relaxed">
              The app now has distinct user modes. That is the difference between a roadmap page and a learning product.
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1A1A1A] font-sans selection:bg-blue-100 selection:text-blue-900">
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-gray-200 py-4 px-6 md:px-12 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">IITB CSE Roadmap</h1>
            <p className="text-xs text-gray-400 font-mono">ADMITTED 2025 • ENHANCED MASTER TRACK</p>
          </div>
        </div>

        <div className="flex w-full md:w-auto items-center gap-2">
          <div className="relative flex-1 md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search subjects, concepts, goals, or subtopics..."
              className="w-full bg-gray-100 border-none rounded-full py-2 pl-10 pr-4 text-sm focus:ring-2 focus:ring-blue-500/20 outline-none transition-shadow"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>
          <div className={`hidden md:inline-flex items-center rounded-full border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] ${
            backendStatus === 'connected'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-100'
              : backendStatus === 'error'
                ? 'bg-amber-50 text-amber-900 border-amber-100'
                : 'bg-gray-100 text-gray-600 border-gray-200'
          }`}>
            {isSyncing ? 'Syncing...' : syncMessage}
          </div>
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallApp}
              className="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] px-4 py-2 text-xs font-bold uppercase text-white hover:bg-blue-600 transition-colors"
            >
              <Download className="w-4 h-4" />
              Install
            </button>
          )}
        </div>
      </header>

      <nav className="sticky top-[88px] md:top-[73px] z-30 bg-[#F8F9FA]/95 backdrop-blur border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 md:px-12 py-3">
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {productViews.map((view) => (
              <button
                key={view.id}
                type="button"
                onClick={() => setActiveView(view.id)}
                className={`min-w-fit rounded-2xl border px-4 py-3 text-left transition-all ${
                  activeView === view.id
                    ? 'bg-[#1A1A1A] text-white border-[#1A1A1A] shadow-lg'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300 hover:text-blue-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  {view.icon}
                  <span className="text-sm font-black">{view.label}</span>
                </div>
                <p className={`text-[10px] font-bold uppercase mt-1 ${
                  activeView === view.id ? 'text-white/55' : 'text-gray-400'
                }`}
                >
                  {view.detail}
                </p>
              </button>
            ))}
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 md:px-12 py-8">
        <div className="flex items-center gap-2 overflow-x-auto pb-4 no-scrollbar mb-8">
          {semesterTabs.map((semester) => (
            <button
              key={semester.id}
              onClick={() => setSelectedSemester(semester.id)}
              className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeSemesterTabId === semester.id
                  ? 'bg-[#1A1A1A] text-white shadow-lg'
                  : 'bg-white text-gray-500 hover:bg-gray-50 border border-gray-200'
              }`}
            >
              Sem {semester.id}
            </button>
          ))}
        </div>

        {activeView === 'dashboard' ? (
          renderDashboardView()
        ) : activeView === 'revision' ? (
          renderRevisionView()
        ) : activeView === 'projects' ? (
          renderProjectLabView()
        ) : activeView === 'career' ? (
          renderCareerView()
        ) : !currentSemester ? (
          <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-10 text-center">
            <Search className="w-10 h-10 text-gray-300 mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">No roadmap matches found</h2>
            <p className="text-sm text-gray-500 max-w-xl mx-auto">
              Try searching by subject code, chapter name, concept, or topic keyword like
              {' '}
              <span className="font-semibold text-gray-700">DP</span>
              ,
              {' '}
              <span className="font-semibold text-gray-700">pipelining</span>
              ,
              {' '}
              <span className="font-semibold text-gray-700">Bayes</span>
              , or
              {' '}
              <span className="font-semibold text-gray-700">transactions</span>
              .
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 flex flex-col gap-6">
              <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                <h2 className="text-lg font-bold mb-1 flex items-center gap-2">
                  <Target className="w-5 h-5 text-blue-600" />
                  Semester Goals
                </h2>
                <p className="text-sm text-gray-500 mb-4">{currentSemester.title}</p>

                <div className="space-y-4">
                  <div className="p-3 bg-blue-50 rounded-xl border border-blue-100">
                    <h3 className="text-xs font-bold text-blue-700 uppercase tracking-widest mb-1">Key Focus</h3>
                    <p className="text-sm text-blue-900 font-medium leading-relaxed">{currentSemester.keyFocus}</p>
                  </div>

                  <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">Overview</h3>
                    <p className="text-sm text-gray-700 leading-relaxed">{currentSemester.overview}</p>
                  </div>

                  <div>
                    <p className="text-[10px] text-gray-400 font-bold uppercase mb-2">Semester Outcomes</p>
                    <div className="space-y-2">
                      {currentSemester.outcomes.map((outcome, index) => (
                        <div key={index} className="flex items-start gap-2 text-sm text-gray-600">
                          <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-500 shrink-0" />
                          <span>{outcome}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <p className="text-[10px] text-gray-400 font-bold uppercase mb-1">Subjects to Master</p>
                      <div className="flex gap-1">
                        {currentSemester.subjects.map((subject) => (
                          <div key={subject.id} className="w-2 h-2 rounded-full bg-blue-600" />
                        ))}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-black text-gray-800">{currentSubjectCount}</p>
                      <p className="text-[10px] text-gray-400 font-bold uppercase">Total</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div>
                    <h2 className="text-lg font-bold mb-1 flex items-center gap-2">
                      <BarChart3 className="w-5 h-5 text-emerald-600" />
                      Learning Dashboard
                    </h2>
                    <p className="text-xs text-gray-400 font-mono">SAVED IN THIS BROWSER</p>
                  </div>
                  <div className="text-right">
                    <p className="text-3xl font-black text-gray-900">{overallProgress}%</p>
                    <p className="text-[10px] text-gray-400 font-bold uppercase">Done</p>
                  </div>
                </div>

                <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-2">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-700"
                    style={{ width: `${overallProgress}%` }}
                  />
                </div>
                <p className="text-xs text-gray-500 mb-5">
                  {overallCompleted} of {allLearningKeys.length} roadmap checkpoints completed.
                </p>

                <div className="space-y-4">
                  <div>
                    <p className="text-[10px] text-gray-400 font-bold uppercase mb-2">Your Goal</p>
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.entries(goalLabels) as [LearnerGoal, string][]).map(([goal, label]) => (
                        <button
                          key={goal}
                          type="button"
                          onClick={() => setProfile((current) => ({ ...current, goal }))}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                            profile.goal === goal
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-blue-300'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[10px] text-gray-400 font-bold uppercase mb-2">Weekly Time</p>
                      <div className="flex gap-1">
                        {[6, 12, 18].map((hours) => (
                          <button
                            key={hours}
                            type="button"
                            onClick={() => setProfile((current) => ({ ...current, weeklyHours: hours }))}
                            className={`flex-1 rounded-lg border px-2 py-1.5 text-[11px] font-bold transition-colors ${
                              profile.weeklyHours === hours
                                ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                                : 'bg-white text-gray-500 border-gray-200 hover:border-blue-300'
                            }`}
                          >
                            {hours}h
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 font-bold uppercase mb-2">Level</p>
                      <select
                        value={profile.level}
                        onChange={(event) =>
                          setProfile((current) => ({ ...current, level: event.target.value as LearnerLevel }))
                        }
                        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-600"
                      >
                        <option value="beginner">Beginner</option>
                        <option value="steady">Steady</option>
                        <option value="advanced">Advanced</option>
                      </select>
                    </div>
                  </div>

                  {lastSubject && (
                    <button
                      type="button"
                      onClick={() => openSubject(lastSubject)}
                      className="w-full flex items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-left hover:bg-blue-100 transition-colors"
                    >
                      <div>
                        <p className="text-[10px] font-bold uppercase text-blue-500">Continue</p>
                        <p className="text-sm font-bold text-blue-950">{lastSubject.code}: {lastSubject.name}</p>
                      </div>
                      <PlayCircle className="w-5 h-5 text-blue-600 shrink-0" />
                    </button>
                  )}

                  <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div>
                        <p className="text-[10px] text-gray-400 font-bold uppercase">Today's Plan</p>
                        <h3 className="font-black text-gray-900 flex items-center gap-2">
                          <CalendarDays className="w-4 h-4 text-blue-600" />
                          {readableToday}
                        </h3>
                      </div>
                      <span className="text-[10px] font-bold uppercase text-gray-400">{goalLabels[profile.goal]}</span>
                    </div>

                    <div className="space-y-2">
                      {todayPlan.map((task) => {
                        const isDone = task.itemKey
                          ? completedItems.has(task.itemKey)
                          : task.weakTopicKey
                            ? !weakTopicSet.has(task.weakTopicKey)
                            : false;

                        return (
                          <div key={task.id} className="rounded-xl bg-white border border-gray-200 p-3">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-xs font-black text-gray-900">{task.title}</p>
                                <p className="text-xs text-gray-500 leading-relaxed mt-1">{task.detail}</p>
                                <p className="text-[10px] font-bold uppercase text-gray-400 mt-2 flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {task.minutes} min
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => openSubject(task.subject)}
                                className="rounded-lg border border-gray-200 px-2 py-1 text-[10px] font-bold uppercase text-gray-500 hover:border-blue-300 hover:text-blue-700 transition-colors"
                              >
                                Open
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (task.itemKey) markChecklistItemDone(task.itemKey);
                                if (task.weakTopicKey) {
                                  setWeakTopicIds((current) => current.filter((topicKey) => topicKey !== task.weakTopicKey));
                                }
                              }}
                              className={`mt-3 w-full rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                                isDone
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-gray-900 text-white hover:bg-blue-600'
                              }`}
                            >
                              {isDone ? 'Completed' : 'Mark Done'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 px-3 py-2">
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <WifiOff className="w-4 h-4 text-gray-400" />
                      Offline shell ready after first visit
                    </div>
                    <button
                      type="button"
                      onClick={resetLocalLearningState}
                      className="text-[10px] font-bold uppercase text-gray-400 hover:text-red-600 transition-colors"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-[#1A1A1A] p-6 rounded-2xl text-white overflow-hidden relative">
                <div className="relative z-10">
                  <Trophy className="w-8 h-8 text-yellow-400 mb-3" />
                  <h3 className="text-lg font-bold mb-2">AI-Era Edge</h3>
                  <p className="text-sm text-gray-400 leading-relaxed mb-4">
                    This upgraded roadmap blends IIT Bombay-style CS depth with software systems, ML, AI product thinking, and research maturity so the degree feels current instead of frozen in an older syllabus.
                  </p>
                  <div className="flex items-center gap-4 text-xs font-mono text-yellow-400/80">
                    <div className="flex items-center gap-1">
                      <Activity className="w-3 h-3" />
                      CORE + AI
                    </div>
                    <div className="flex items-center gap-1">
                      <Star className="w-3 h-3" />
                      SYSTEMS READY
                    </div>
                  </div>
                </div>
                <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/20 blur-3xl -translate-y-1/2 translate-x-1/2" />
              </div>
            </div>

            <div className="lg:col-span-8 flex flex-col gap-4">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentSemester.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-4"
                >
                  {currentSemester.subjects.map((subject, index) => {
                    const subjectProgress = getSubjectProgress(subject, completedItems);
                    const weakCount = weakTopicIds.filter((topicKey) => topicKey.startsWith(`${subject.id}::topic::`)).length;

                    return (
                      <motion.button
                        key={subject.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.06 }}
                        onClick={() => openSubject(subject)}
                        className="w-full text-left bg-white p-5 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md hover:border-blue-300 transition-all group relative overflow-hidden"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex gap-4">
                            <div className="w-12 h-12 rounded-xl bg-gray-50 flex items-center justify-center text-gray-500 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                              {getSubjectIcon(subject.code)}
                            </div>
                            <div>
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <span className="text-xs font-mono font-bold text-gray-400">{subject.code}</span>
                                <PriorityBadge priority={subject.priority} />
                                <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-100">
                                  {subjectProgress.percent}% done
                                </span>
                                {weakCount > 0 && (
                                  <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full border bg-red-50 text-red-600 border-red-100">
                                    {weakCount} review
                                  </span>
                                )}
                              </div>
                              <h3 className="font-bold text-lg group-hover:text-blue-600 transition-colors">{subject.name}</h3>
                              <p className="text-sm text-gray-500 mt-1 leading-relaxed">{subject.description}</p>
                              <div className="flex flex-wrap gap-2 mt-3">
                                {subject.concepts.slice(0, 4).map((concept) => (
                                  <span
                                    key={concept}
                                    className="px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-full text-[11px] font-medium text-gray-600"
                                  >
                                    {concept}
                                  </span>
                                ))}
                              </div>
                              <div className="mt-3 flex items-center gap-2 text-[11px] font-medium text-blue-700">
                                <Sparkles className="w-3.5 h-3.5" />
                                <span className="line-clamp-1">
                                  {subject.aiWorldConnection[0]}
                                </span>
                              </div>
                            </div>
                          </div>
                          <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-blue-600 transition-colors shrink-0" />
                        </div>

                        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="flex items-center gap-3">
                            <span className="text-[10px] font-bold text-gray-400 uppercase w-16">Progress</span>
                            <div className="flex-1 bg-gray-100 h-1.5 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-emerald-500 transition-all duration-1000"
                                style={{ width: `${subjectProgress.percent}%` }}
                              />
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-[10px] font-bold text-gray-400 uppercase w-16">Intensity</span>
                            <div className="flex-1 bg-gray-100 h-1.5 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-blue-600 transition-all duration-1000"
                                style={{ width: `${(subject.difficulty / 5) * 100}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter">
                              {subject.difficulty}/5
                            </span>
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        )}
      </main>

      <AnimatePresence>
        {selectedSubject && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedSubject(null)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div
              layoutId={selectedSubject.id}
              className="relative w-full max-w-6xl max-h-[90vh] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="bg-[#1A1A1A] px-8 pt-7 pb-5 text-white relative border-b border-white/6">
                <button
                  onClick={() => setSelectedSubject(null)}
                  className="absolute top-5 right-5 p-2 rounded-full text-white/80 hover:text-white hover:bg-white/8 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2 mb-3 text-blue-400 flex-wrap pr-12">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-[0.22em]">{selectedSubject.code}</span>
                  <span className="w-1 h-1 rounded-full bg-gray-600" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/70">{selectedSubject.priority}</span>
                </div>
                <h2 className="text-[2rem] md:text-[2.35rem] leading-[1.02] font-black tracking-[-0.03em] max-w-4xl text-white/98">
                  {selectedSubject.name}
                </h2>
                <p className="text-[15px] text-gray-400 mt-3 max-w-3xl leading-7">{selectedSubject.description}</p>

                <div className="flex flex-wrap gap-3 mt-5">
                  <div className="flex items-center gap-2 bg-white/[0.04] border border-white/10 px-3 py-1.5 rounded-full">
                    <Star className="w-4 h-4 text-yellow-400" />
                    <span className="text-[11px] font-semibold tracking-tight">Priority: {selectedSubject.priority.toUpperCase()}</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white/[0.04] border border-white/10 px-3 py-1.5 rounded-full">
                    <Activity className="w-4 h-4 text-blue-400" />
                    <span className="text-[11px] font-semibold tracking-tight">Intensity: {selectedSubject.difficulty}/5</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white/[0.04] border border-white/10 px-3 py-1.5 rounded-full">
                    <BookOpen className="w-4 h-4 text-emerald-400" />
                    <span className="text-[11px] font-semibold tracking-tight">{selectedSubject.chapters.length} learning blocks</span>
                  </div>
                  {selectedSubjectStats && (
                    <div className="flex items-center gap-2 bg-white/[0.04] border border-white/10 px-3 py-1.5 rounded-full">
                      <BarChart3 className="w-4 h-4 text-emerald-400" />
                      <span className="text-[11px] font-semibold tracking-tight">
                        {selectedSubjectStats.completed}/{selectedSubjectStats.total} checkpoints
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-8 no-scrollbar bg-[#F8F9FA]">
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
                  <div className="xl:col-span-7 space-y-6 text-[#1A1A1A]">
                    <div>
                      <h3 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A] flex items-center gap-2 mb-3">
                        <Brain className="w-4 h-4" />
                        Essential Concepts
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {selectedSubject.concepts.map((concept, index) => (
                          <button
                            key={index}
                            type="button"
                            onClick={() => setActiveConcept((current) => (current === concept ? null : concept))}
                            className={`px-3 py-1.5 border rounded-lg text-xs font-medium shadow-sm transition-all ${
                              activeConcept === concept
                                ? 'bg-blue-600 text-white border-blue-600 shadow-blue-200'
                                : 'bg-white border-gray-200 text-gray-700 hover:border-blue-300 hover:text-blue-700'
                            }`}
                          >
                            {concept}
                          </button>
                        ))}
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={expandAllContent}
                          className="px-3 py-1.5 bg-white border border-gray-200 rounded-full font-semibold text-gray-600 hover:border-blue-300 hover:text-blue-700 transition-colors"
                        >
                          Expand all
                        </button>
                        <button
                          type="button"
                          onClick={collapseAllContent}
                          className="px-3 py-1.5 bg-white border border-gray-200 rounded-full font-semibold text-gray-600 hover:border-blue-300 hover:text-blue-700 transition-colors"
                        >
                          Collapse all
                        </button>
                        {activeConcept && (
                          <button
                            type="button"
                            onClick={() => setActiveConcept(null)}
                            className="px-3 py-1.5 bg-blue-50 border border-blue-100 rounded-full font-semibold text-blue-700 hover:bg-blue-100 transition-colors inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Clear focus
                          </button>
                        )}
                        {activeConcept && (
                          <span className="text-blue-700 font-medium">
                            Showing topics related to <span className="font-bold">{activeConcept}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <h3 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A] flex items-center gap-2 pt-2">
                      <Filter className="w-4 h-4" />
                      Chapter Breakdown
                    </h3>
                    <div className="space-y-4">
                      {selectedSubject.chapters.map((chapter, chapterIndex) => (
                        (() => {
                          const chapterKey = `${selectedSubject.id}-chapter-${chapterIndex}`;
                          const chapterMatches = !activeConcept ||
                            matchesConcept(chapter.name, activeConcept) ||
                            matchesConcept(chapter.summary ?? '', activeConcept) ||
                            chapter.topics.some((topic) =>
                              matchesConcept(topic.name, activeConcept) ||
                              (topic.subtopics ?? []).some((subtopic) => matchesConcept(subtopic, activeConcept)),
                            );

                          if (!chapterMatches) return null;

                          return (
                            <div key={chapterKey} className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                              <button
                                type="button"
                                onClick={() => toggleChapter(chapterKey)}
                                className="w-full p-5 text-left flex items-start justify-between gap-4 hover:bg-gray-50 transition-colors"
                              >
                                <div>
                                  <h4 className="font-bold flex items-center gap-2 mb-2">
                                    <span className="w-6 h-6 rounded bg-blue-50 text-blue-600 text-[10px] flex items-center justify-center font-mono">
                                      {chapterIndex + 1}
                                    </span>
                                    {chapter.name}
                                  </h4>
                                  {chapter.summary && (
                                    <p className="text-sm text-gray-500 leading-relaxed">{chapter.summary}</p>
                                  )}
                                </div>
                                <ChevronDown
                                  className={`w-4 h-4 text-gray-400 mt-1 shrink-0 transition-transform ${
                                    expandedChapters[chapterKey] ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>

                              {expandedChapters[chapterKey] && (
                                <div className="px-5 pb-5 space-y-3">
                                  {chapter.topics.map((topic, topicIndex) => {
                                    const topicKey = `${selectedSubject.id}-topic-${chapterIndex}-${topicIndex}`;
                                    const reviewTopicKey = createTopicKey(selectedSubject.id, chapterIndex, topicIndex, topic.name);
                                    const subtopicKeys = (topic.subtopics ?? []).map((subtopic) =>
                                      createSubtopicKey(selectedSubject.id, chapterIndex, topicIndex, subtopic),
                                    );
                                    const completedSubtopics = subtopicKeys.filter((subtopicKey) =>
                                      completedItems.has(subtopicKey),
                                    ).length;
                                    const topicMatches = !activeConcept ||
                                      matchesConcept(topic.name, activeConcept) ||
                                      (topic.subtopics ?? []).some((subtopic) => matchesConcept(subtopic, activeConcept));

                                    if (!topicMatches) return null;

                                    return (
                                      <div
                                        key={topicKey}
                                        className={`group/topic rounded-xl border transition-colors ${
                                          activeConcept === topic.name
                                            ? 'border-blue-200 bg-blue-50/60'
                                            : 'border-gray-100 bg-white'
                                        }`}
                                      >
                                        <button
                                          type="button"
                                          onClick={() => toggleTopic(topicKey)}
                                          className="w-full px-4 py-3 text-left flex items-center justify-between gap-3"
                                        >
                                          <div className="flex items-center gap-2">
                                            <div
                                              className={`w-1.5 h-1.5 rounded-full ${
                                                topic.importance === 'high'
                                                  ? 'bg-red-500'
                                                  : topic.importance === 'medium'
                                                    ? 'bg-orange-500'
                                                    : 'bg-blue-500'
                                              }`}
                                            />
                                            <span className="text-sm font-bold text-gray-800">{topic.name}</span>
                                          </div>
                                          <div className="flex items-center gap-3 shrink-0">
                                            {weakTopicSet.has(reviewTopicKey) && (
                                              <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded border bg-red-50 text-red-600 border-red-100">
                                                review
                                              </span>
                                            )}
                                            <span
                                              className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded border ${
                                                topic.importance === 'high'
                                                  ? 'bg-red-50 text-red-600 border-red-100'
                                                  : topic.importance === 'medium'
                                                    ? 'bg-orange-50 text-orange-600 border-orange-100'
                                                    : 'bg-blue-50 text-blue-600 border-blue-100'
                                              }`}
                                            >
                                              {topic.importance}
                                            </span>
                                            <ChevronDown
                                              className={`w-4 h-4 text-gray-400 transition-transform ${
                                                expandedTopics[topicKey] ? 'rotate-180' : ''
                                              }`}
                                            />
                                          </div>
                                        </button>
                                        {expandedTopics[topicKey] && (
                                          <div className="mx-4 mb-3 space-y-2">
                                            <div className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2">
                                              <span className="text-[10px] font-bold uppercase text-gray-400">
                                                {completedSubtopics}/{subtopicKeys.length || 1} checkpoints
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => toggleWeakTopic(reviewTopicKey)}
                                                className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase transition-colors ${
                                                  weakTopicSet.has(reviewTopicKey)
                                                    ? 'bg-red-50 text-red-600 border-red-100'
                                                    : 'bg-white text-gray-500 border-gray-200 hover:border-red-200 hover:text-red-600'
                                                }`}
                                              >
                                                {weakTopicSet.has(reviewTopicKey) ? 'In Review' : 'Mark Weak'}
                                              </button>
                                            </div>
                                            {topic.subtopics && topic.subtopics.length > 0 && (
                                              <div className="pl-3 border-l border-gray-100 flex flex-col gap-1">
                                                {topic.subtopics.map((subtopic, subtopicIndex) => {
                                                  const subtopicKey = createSubtopicKey(
                                                    selectedSubject.id,
                                                    chapterIndex,
                                                    topicIndex,
                                                    subtopic,
                                                  );
                                                  const isChecked = completedItems.has(subtopicKey);

                                                  return (
                                                    <button
                                                      key={subtopicIndex}
                                                      type="button"
                                                      onClick={() => toggleChecklistItem(subtopicKey)}
                                                      className={`text-left flex items-center gap-2 text-[11px] font-medium rounded-lg px-2 py-1.5 transition-colors ${
                                                        isChecked
                                                          ? 'bg-emerald-50 text-emerald-700'
                                                          : 'text-gray-500 hover:bg-gray-50'
                                                      }`}
                                                    >
                                                      <ChevronRight className="w-2 h-2 text-gray-300" />
                                                      <span className={isChecked ? 'line-through' : ''}>{subtopic}</span>
                                                    </button>
                                                  );
                                                })}
                                              </div>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })()
                      ))}
                    </div>
                  </div>

                  <div className="xl:col-span-5 space-y-6">
                    <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
                      <div className="flex items-start justify-between gap-4 mb-4">
                        <div>
                          <h3 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A] flex items-center gap-2">
                            <NotebookPen className="w-4 h-4" />
                            Learning Studio
                          </h3>
                          <p className="text-xs text-gray-500 mt-1">Notes, recall, and review queue for this subject.</p>
                        </div>
                        {selectedSubjectStats && (
                          <div className="text-right shrink-0">
                            <p className="text-2xl font-black text-emerald-600">{selectedSubjectStats.percent}%</p>
                            <p className="text-[10px] font-bold uppercase text-gray-400">Complete</p>
                          </div>
                        )}
                      </div>

                      {selectedSubjectStats && (
                        <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-4">
                          <div
                            className="h-full bg-emerald-500 transition-all duration-700"
                            style={{ width: `${selectedSubjectStats.percent}%` }}
                          />
                        </div>
                      )}

                      <label className="block">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Private Notes</span>
                        <textarea
                          value={selectedSubjectNote}
                          onChange={(event) => updateSubjectNote(selectedSubject.id, event.target.value)}
                          placeholder="Formulas, doubts, solved links, or your own explanation..."
                          className="mt-2 min-h-28 w-full resize-y rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm leading-relaxed text-gray-700 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20"
                        />
                      </label>

                      <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50 p-4">
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <h4 className="text-xs font-black uppercase tracking-widest text-blue-700 flex items-center gap-2">
                            <Brain className="w-4 h-4" />
                            Active Recall
                          </h4>
                          {selectedQuizScore && (
                            <span className="text-[10px] font-bold uppercase text-blue-500">
                              {selectedQuizScore.correct}/{selectedQuizScore.total} known
                            </span>
                          )}
                        </div>

                        {currentQuizCard ? (
                          <div>
                            <p className="text-sm font-bold text-blue-950 leading-relaxed">{currentQuizCard.prompt}</p>
                            {quizRevealed && (
                              <p className="mt-3 rounded-xl bg-white/80 p-3 text-xs leading-relaxed text-blue-900 border border-blue-100">
                                {currentQuizCard.answer || 'Use the chapter breakdown and your notes to build a precise answer.'}
                              </p>
                            )}
                            <div className="mt-3 grid grid-cols-3 gap-2">
                              <button
                                type="button"
                                onClick={() => setQuizRevealed((current) => !current)}
                                className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 transition-colors"
                              >
                                {quizRevealed ? 'Hide' : 'Reveal'}
                              </button>
                              <button
                                type="button"
                                onClick={() => answerQuiz(false)}
                                className="rounded-lg border border-red-100 bg-white px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 transition-colors"
                              >
                                Review
                              </button>
                              <button
                                type="button"
                                onClick={() => answerQuiz(true)}
                                className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
                              >
                                Knew It
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-blue-900">No recall cards are available for this subject yet.</p>
                        )}
                      </div>

                      {weakTopicIds.some((topicKey) => topicKey.startsWith(`${selectedSubject.id}::topic::`)) && (
                        <div className="mt-4">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">Review Queue</p>
                          <div className="flex flex-wrap gap-2">
                            {weakTopicIds
                              .filter((topicKey) => topicKey.startsWith(`${selectedSubject.id}::topic::`))
                              .slice(0, 6)
                              .map((topicKey) => (
                                <button
                                  key={topicKey}
                                  type="button"
                                  onClick={() => toggleWeakTopic(topicKey)}
                                  className="rounded-full border border-red-100 bg-red-50 px-3 py-1 text-[11px] font-bold text-red-600 hover:bg-white transition-colors"
                                >
                                  {getTopicLabelFromKey(topicKey)}
                                </button>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <DetailSection
                      title="Before You Start"
                      icon={<Target className="w-4 h-4" />}
                      items={selectedSubject.prerequisites}
                      toggledItems={completedItems}
                      onToggleItem={toggleChecklistItem}
                      getItemKey={(item) => createDetailItemKey(selectedSubject.id, 'Before You Start', item)}
                    />
                    <DetailSection
                      title="What You Should Be Able To Do"
                      icon={<CheckCircle2 className="w-4 h-4" />}
                      items={selectedSubject.outcomes}
                      tone="success"
                      toggledItems={completedItems}
                      onToggleItem={toggleChecklistItem}
                      getItemKey={(item) => createDetailItemKey(selectedSubject.id, 'What You Should Be Able To Do', item)}
                    />
                    <DetailSection
                      title="Practice Focus"
                      icon={<Star className="w-4 h-4" />}
                      items={selectedSubject.practiceFocus}
                      toggledItems={completedItems}
                      onToggleItem={toggleChecklistItem}
                      getItemKey={(item) => createDetailItemKey(selectedSubject.id, 'Practice Focus', item)}
                    />
                    <DetailSection
                      title="Why It Matters In The AI World"
                      icon={<Sparkles className="w-4 h-4" />}
                      items={selectedSubject.aiWorldConnection}
                      tone="success"
                      toggledItems={completedItems}
                      onToggleItem={toggleChecklistItem}
                      getItemKey={(item) => createDetailItemKey(selectedSubject.id, 'Why It Matters In The AI World', item)}
                    />
                    <DetailSection
                      title="Project Directions"
                      icon={<Rocket className="w-4 h-4" />}
                      items={selectedSubject.projectIdeas}
                      toggledItems={completedItems}
                      onToggleItem={toggleChecklistItem}
                      getItemKey={(item) => createDetailItemKey(selectedSubject.id, 'Project Directions', item)}
                    />
                    <DetailSection
                      title="Common Pitfalls"
                      icon={<AlertTriangle className="w-4 h-4" />}
                      items={selectedSubject.pitfalls}
                      tone="warning"
                      toggledItems={completedItems}
                      onToggleItem={toggleChecklistItem}
                      getItemKey={(item) => createDetailItemKey(selectedSubject.id, 'Common Pitfalls', item)}
                    />

                    <div className="space-y-3">
                      <h3 className="text-sm font-bold uppercase tracking-widest text-[#1A1A1A] flex items-center gap-2">
                        <ExternalLink className="w-4 h-4" />
                        Recommended Assets
                      </h3>
                      {selectedSubject.resources.map((resource, index) => (
                        <a
                          key={index}
                          href={resource.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between p-4 bg-white rounded-2xl border border-gray-200 hover:border-blue-400 group transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center text-gray-500 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                              {resource.type === 'book' ? (
                                <BookOpen className="w-5 h-5" />
                              ) : resource.type === 'course' ? (
                                <Network className="w-5 h-5" />
                              ) : (
                                <Code className="w-5 h-5" />
                              )}
                            </div>
                            <div>
                              <p className="text-xs font-bold text-gray-400 uppercase font-mono tracking-tighter">{resource.type}</p>
                              <p className="font-bold text-sm tracking-tight">{resource.name}</p>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                        </a>
                      ))}
                    </div>

                    <div className="bg-blue-600 p-6 rounded-2xl text-white">
                      <h4 className="font-bold flex items-center gap-2 mb-3">
                        <Star className="w-4 h-4 text-yellow-400" />
                        Study Advice
                      </h4>
                      <p className="text-sm text-blue-100 leading-relaxed">
                        Start with the prerequisites, then master the high-importance topics first, and use the practice-focus list as your weekly action plan.
                        {' '}
                        For
                        {' '}
                        <span className="font-semibold text-white">{selectedSubject.code}</span>
                        , depth will matter more than rushing through every chapter once.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-white border-t border-gray-100 text-center">
                <button
                  onClick={() => setSelectedSubject(null)}
                  className="text-xs font-bold text-gray-400 uppercase hover:text-blue-600 transition-colors"
                >
                  Back to Semester {selectedFullSemester?.id ?? findSubjectSemester(selectedSubject.id)?.id ?? selectedSemester}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
