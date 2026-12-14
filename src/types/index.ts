export type DiplomaLevel =
  | "школьный"
  | "муниципальный"
  | "региональный"
  | "всероссийский"
  | "международный";

export type DiplomaPlace = number | "participant";

export interface Diploma {
  id: string;
  title: string;
  place: DiplomaPlace;
  subject: string;
  image: string | null;
  olympiad: string;
  level: DiplomaLevel;
  year: number;
  date: string;
  comment: string;
  isDraft?: boolean;
  createdAt: number;
}

export interface ChecklistSub {
  id: string;
  text: string;
  done: boolean;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  subs: ChecklistSub[];
}

export type NoteType = "note" | "task" | "goal" | "mock" | "plan" | "olympiad";

export interface NoteItem {
  id: string;
  type: NoteType;
  title: string;
  text: string;
  subject: string;
  tags: string[];
  checklist: ChecklistItem[];
  createdAt: number;
  updatedAt: number;
  dueDate: string | null;
  done: boolean;
  archived: boolean;
  // mock fields
  mockScore?: number | null;
  mockMax?: number | null;
  mockTarget?: number | null;
  mockKind?: string;
  mockErrors?: string;
  fileName?: string | null;
  // links
  linkedUniId?: string | null;
  linkedDiplomaId?: string | null;
  repeat?: "none" | "daily" | "weekly";
  isWeekGoal?: boolean;
}

export interface ProfileSubject {
  subject: string;
  score: number | null;
}

export interface UniProfile {
  direction: string;
  subjects: ProfileSubject[];
  cities: string;
  allowPaid: boolean;
  dormImportant: boolean;
  studyForm: string;
  olympInterest: boolean;
  desiredUnis: string;
  updatedAt: number;
}

export interface UniProgram {
  name: string;
  score: number;
  year: number;
  places: number;
  cost: number;
  exams: string[];
}

export interface University {
  id: string;
  name: string;
  short: string;
  city: string;
  kind: string;
  description: string;
  image: string;
  directions: string[];
  passingScore: number;
  passingYear: number;
  budgetScore: number;
  budgetYear: number;
  budgetPlaces: number;
  cost: number;
  forms: string[];
  dorm: boolean;
  programsCount: number;
  programs: UniProgram[];
  scoreHistory: { year: number; score: number }[];
  contest: number;
  budgetShare: number;
  dormInfo: string;
  scholarship: string;
  sport: string;
  international: string;
  reviews: { author: string; text: string }[];
  site: string;
  admission: string;
  address: string;
  phone: string;
  dates: string;
}

export type Chance = "high" | "mid" | "low" | "nodata";

export interface ResumeState {
  fullName: string;
  grade: string;
  school: string;
  city: string;
  contact: string;
  goal: string;
  skills: string;
  updatedAt: number;
}
