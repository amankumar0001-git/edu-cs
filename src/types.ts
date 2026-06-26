export interface Resource {
  name: string;
  url: string;
  type: 'book' | 'course' | 'practice' | 'video';
}

export interface Topic {
  name: string;
  importance: 'high' | 'medium' | 'low';
  description?: string;
  subtopics?: string[];
}

export interface Chapter {
  name: string;
  summary?: string;
  topics: Topic[];
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  description: string;
  chapters: Chapter[];
  resources: Resource[];
  priority: 'core' | 'support' | 'elective';
  concepts: string[];
  prerequisites: string[];
  outcomes: string[];
  practiceFocus: string[];
  pitfalls: string[];
  aiWorldConnection: string[];
  projectIdeas: string[];
}

export interface Semester {
  id: number;
  title: string;
  overview: string;
  keyFocus: string;
  outcomes: string[];
  subjects: Subject[];
}
