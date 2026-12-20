import type { SubTask } from "./task";

export interface RoutineItem {
  id: string;
  time: string;
  task: string;
  description: string;
  imageKey?: string;
  insertionOrder?: number;
  daysOfWeek?: number[];
  date?: string;
  duration?: number;
  subtasks?: SubTask[];
  parentId?: string;
  isSkipped?: boolean;
  completed?: boolean;
  repeatIntervalWeeks?: 1 | 2 | 3 | 4;
  repeatAnchorWeek?: number;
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
