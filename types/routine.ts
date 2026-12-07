import type { SubTask } from "./task";

export interface RoutineItem {
  id: string;
  time: string;
  task: string;
  description: string;
  imageKey?: string;
  insertionOrder?: number;
  daysOfWeek?: number[]; // [0,1,2,3,4,5,6] (0 = Sunday)
  date?: string; // "YYYY-MM-DD"
  duration?: number;
  subtasks?: SubTask[];
  parentId?: string; // ID of recurring parent for one-off modifications
  isSkipped?: boolean; // Deleted one-off occurrence of a recurring task
  completed?: boolean;
  repeatIntervalWeeks?: 1 | 2 | 3 | 4; // Multi-week cadence (default 1 = every week)
  repeatAnchorWeek?: number; // Anchor week index (0 .. repeatIntervalWeeks - 1)
}

export interface RoutineFormData {
  time: string;
  task: string;
  description: string;
  imageKey?: string;
  daysOfWeek: number[];
  date?: string;
  duration?: number;
  subtasks?: SubTask[];
}
