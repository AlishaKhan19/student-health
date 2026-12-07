export type Role = 'student' | 'admin';

export interface Profile {
  id: string;
  full_name: string;
  student_id: string;
  university_email: string;
  role: Role;
  avatar_url: string | null;
  date_of_birth: string | null;
  height_cm: number | null;
  status: 'active' | 'suspended';
  created_at: string;
  updated_at: string;
}

export interface BmiInfo {
  value: number;
  category: string;
  height_cm: number | null;
  weight_kg: number | null;
  measured_on: string | null;
}

export interface Measurement {
  id: string;
  user_id: string;
  height_cm: number;
  weight_kg: number;
  bmi: number;
  measured_on: string;
  created_at: string;
}

export interface Goal {
  id: string;
  user_id: string;
  title: string;
  metric: 'water' | 'exercise' | 'weight' | 'habit';
  target_value: number;
  frequency: 'daily' | 'weekly' | 'once';
  deadline: string | null;
  status: 'active' | 'completed' | 'archived';
  created_at: string;
  progress: number;
  currentValue: number;
  targetValue: number;
  unit: string;
  streak: number;
  metToday: boolean;
  periodLabel: string;
  daysCompleted: number;
  daysTarget: number;
}

export interface GoalCheckin {
  goal_id: string;
  completed_on: string;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  metric: 'water' | 'exercise' | 'habit' | 'logging';
  threshold_value: number | null;
  duration_days: number;
  start_date: string;
  end_date: string;
  status: 'draft' | 'published' | 'inactive';
  created_by?: string | null;
  created_at: string;
  updated_at?: string;
  joined?: boolean;
  participation?: { id: string; status: string; progress_value: number; joined_at: string; completed_at: string | null } | null;
  progress: number;
  targetDays: number;
  windowDays: number;
  completed: boolean;
  statusLabel?: string;
  canJoin?: boolean;
  participants?: number;
  completions?: number;
}

export interface DashboardData {
  date: string;
  profile: Profile;
  today: {
    water: { totalMl: number; goalMl: number; progress: number };
    exercise: { minutes: number; goalMinutes: number; sessions: number; progress: number };
    nutrition: { meals: number; estimatedCalories: number };
    habits: { completed: number; total: number };
    score: number;
  };
  bmi: {
    value: number;
    category: string;
    weight_kg: number;
    height_cm: number;
    measured_on: string | null;
  } | null;
  weekly: { date: string; waterMl: number; exerciseMinutes: number; checkins: number }[];
  goals: Goal[];
  recent: { type: string; label: string; detail: string; at: string }[];
  unreadNotifications: number;
  activeChallenges: number;
  scoreBreakdown: { hydration: number; movement: number; habits: number; logging: number };
}

export interface AnalyticsData {
  range: { from: string; to: string; days: number };
  series: {
    date: string;
    waterMl: number;
    exerciseMinutes: number;
    habits: number;
    weightKg: number | null;
    bmi: number | null;
  }[];
  summaries: {
    waterTotalMl: number;
    waterDailyAvgMl: number;
    waterDaysMet: number;
    waterGoalMl: number;
    exerciseTotalMinutes: number;
    exerciseActiveDays: number;
    exerciseAvgMinutes: number;
    exerciseGoalMinutes: number;
    mealsLogged: number;
    habitCheckins: number;
    habitCompletionRate: number | null;
    completedGoals: number;
    totalGoals: number;
    goalAchievementRate: number | null;
    trackingDays: number;
    weightChangeKg: number | null;
    latestWeightKg: number | null;
    latestBmi: number | null;
    latestBmiCategory: string | null;
  };
  insights: string[];
  empty: boolean;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export interface Preferences {
  user_id: string;
  water_reminders: boolean;
  exercise_reminders: boolean;
  daily_log_reminders: boolean;
  goal_deadlines: boolean;
  challenge_updates: boolean;
  announcements: boolean;
}

export interface Achievement {
  id: string;
  code: string;
  name: string;
  description: string;
  icon: string;
  earned: boolean;
  earned_at: string | null;
}

export interface AssistantModel {
  id: string;
  label: string;
  category: string;
  description: string;
}

export interface AssistantModelsResponse {
  enabled: boolean;
  provider: string;
  defaultModel: string;
  models: AssistantModel[];
}

export interface AssistantTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantReply {
  reply: string;
  model: string;
  disclaimer: string;
}

export interface StudentRow {
  id: string;
  full_name: string;
  student_id: string;
  university_email: string;
  avatar_url: string | null;
  status: 'active' | 'suspended';
  created_at: string;
}

export interface AdminOverview {
  totalStudents: number;
  activeStudents: number;
  challengeParticipants: number;
  monthlyLogs: number;
  waterTotalMl: number;
  exerciseMinutes: number;
  goalsTotal: number;
  goalsCompleted: number;
  totalChallenges: number;
  publishedChallenges: number;
  registrations: { day: string; count: number }[];
  challenges: {
    id: string;
    title: string;
    status: string;
    participants: number;
    completions: number;
  }[];
}

export interface AdminReport {
  from: string;
  to: string;
  waterMl: number;
  waterEntries: number;
  exerciseMinutes: number;
  exerciseEntries: number;
  mealEntries: number;
  challengeJoins: number;
  challengeCompletions: number;
  goalsCompleted: number;
  activeUsers: number;
  dailyActiveUsers: { date: string; count: number }[];
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  status: 'draft' | 'published';
  author_id: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}
