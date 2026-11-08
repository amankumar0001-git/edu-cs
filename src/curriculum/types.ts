export type ResourceType = 'book' | 'course' | 'practice' | 'video';

export type CurriculumResource = {
  id: number;
  name: string;
  url?: string | null;
  type: ResourceType;
};

export type Subtopic = {
  id: number;
  title: string;
  notes?: string | null;
};

export type CurriculumTopic = {
  id: number;
  title: string;
  importance: 'high' | 'medium' | 'low';
  notes?: string | null;
  subtopics: Subtopic[];
  resources: CurriculumResource[];
};

export type CurriculumChapter = {
  id: number;
  title: string;
  summary?: string | null;
  topics: CurriculumTopic[];
};

export type SubjectSummary = {
  id: number;
  slug: string;
  code?: string | null;
  title: string;
  description?: string | null;
  trackId: number;
  trackSlug?: string | null;
  difficulty: number;
  estHours?: number | null;
  position: number;
  contentVersion: number;
  textbooks: string[];
  concepts: string[];
  outcomes: string[];
  prerequisites: string[]; // slugs
  topicCount: number;
  topicIds: number[];
};

export type SubjectDetail = SubjectSummary & {
  prerequisitesNote: string[];
  practiceFocus: string[];
  pitfalls: string[];
  projectIdeas: string[];
  aiWorldConnection: string[];
  chapters: CurriculumChapter[];
  resources: CurriculumResource[];
};

export type TrackKind = 'foundation' | 'core' | 'ai_ml' | 'robotics';

export type Track = {
  id: number;
  slug: string;
  title: string;
  description?: string | null;
  kind: TrackKind;
  position: number;
  subjects: SubjectSummary[];
};

export type GraphNode = {
  slug: string;
  title: string;
  trackSlug: string;
  kind: string;
};

export type GraphEdge = {
  fromSlug: string;
  toSlug: string;
};

export type CurriculumGraph = {
  nodes: GraphNode[];
  edges: GraphEdge[];
};
