import { getApiBaseUrl } from '../config/api';
import type { CurriculumGraph, SubjectDetail, Track } from './types';

const apiUrl = getApiBaseUrl();

const parse = async <T>(res: Response): Promise<T> => {
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  return res.json();
};

// Curriculum reads are public (no auth required).
export const fetchTracks = (): Promise<Track[]> =>
  fetch(`${apiUrl}/curriculum/tracks`).then((r) => parse<Track[]>(r));

export const fetchSubjectDetail = (slug: string): Promise<SubjectDetail> =>
  fetch(`${apiUrl}/curriculum/subjects/${slug}`).then((r) => parse<SubjectDetail>(r));

export const fetchGraph = (): Promise<CurriculumGraph> =>
  fetch(`${apiUrl}/curriculum/graph`).then((r) => parse<CurriculumGraph>(r));
