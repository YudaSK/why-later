export type EmotionId =
  | "overwhelmed"
  | "blank"
  | "bored"
  | "anxious"
  | "exhausted";

export type TonePreference = "calm" | "direct" | "manglish";

export interface WhenThenRule {
  id: string;
  trigger: string;
  action: string;
  createdAt: string;
}

export interface AdaptiveProfile {
  archetype: string;
  insight: string;
  scrollBreakerSeconds: 5 | 10;
  defaultEmotion: EmotionId;
  tone: TonePreference;
  microStepStyle: string;
  starterIntention: { trigger: string; action: string };
}

export interface MicroStepResponse {
  microStep: string;
  rationale: string;
  reframe: string;
  estimatedMinutes: number;
}

export interface SoloWinRecord {
  id: string;
  note: string;
  minutesSaved: number;
  emotion?: EmotionId;
  taskLabel?: string;
  createdAt: string;
}

export type RoomSprintStatus = "active" | "completed" | "extended";

export interface RoomSprint {
  id: string;
  room_code: string;
  nickname: string;
  emotion: EmotionId;
  task_label: string;
  micro_step: string;
  duration_sec: number;
  status: RoomSprintStatus;
  started_at: string;
  completed_at: string | null;
}

export interface RoomWin {
  id: string;
  room_code: string;
  nickname: string;
  concrete_note: string;
  minutes_saved: number;
  created_at: string;
}

export interface RoomNudge {
  id: string;
  room_code: string;
  from_nickname: string;
  to_nickname: string | null;
  message: string;
  created_at: string;
}
