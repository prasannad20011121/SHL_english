export type ReportReason = 'wrong_answer' | 'unclear' | 'typo' | 'other';

export interface PracticeStats {
  answeredToday: number;
  dailyGoal: number;
  streakDays: number;
  /** Monday → Sunday of the current week. */
  week: boolean[];
  totalAnswered: number;
  averageScore: number | null;
  testsTaken: number;
  bestTest: number | null;
}
