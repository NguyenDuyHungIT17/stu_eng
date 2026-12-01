import { z } from 'zod';
import { ScenarioContent } from './content';
import { Level } from './levels';

export const MAX_MESSAGE_CHARS = 1000;
export const MAX_CHAT_MESSAGES = 24;

export const CustomScenarioPayload = ScenarioContent.omit({ id: true }).extend({
  title: z.string().min(1).max(120),
  aiRole: z.string().min(1).max(200),
  userRole: z.string().min(1).max(200),
  goalVi: z.string().min(1).max(240),
  setting: z.string().min(1).max(300),
  keywords: z.array(z.string().min(1).max(80)).min(1).max(6),
  opener: z.string().min(1).max(300),
});
export type CustomScenarioPayload = z.infer<typeof CustomScenarioPayload>;

export const ChatMessage = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(MAX_MESSAGE_CHARS),
});
export type ChatMessage = z.infer<typeof ChatMessage>;

export const ChatRequest = z.object({
  scenarioId: z.string().min(1).max(64),
  level: Level,
  messages: z.array(ChatMessage).min(1).max(MAX_CHAT_MESSAGES),
  customScenario: CustomScenarioPayload.optional(),
});
export type ChatRequest = z.infer<typeof ChatRequest>;

export const CreateScenarioRequest = z.object({
  topic: z.string().trim().min(2).max(200),
  level: Level,
});
export type CreateScenarioRequest = z.infer<typeof CreateScenarioRequest>;

export const CreateScenarioResponse = z.object({
  scenario: ScenarioContent,
});
export type CreateScenarioResponse = z.infer<typeof CreateScenarioResponse>;

/** Một sự kiện SSE dữ liệu của /chat: `data: {"t":"..."}`. */
export const ChatStreamChunk = z.object({ t: z.string() });
export type ChatStreamChunk = z.infer<typeof ChatStreamChunk>;

export const ExplainRequest = z.object({
  level: Level,
  sentence: z.string().min(1).max(MAX_MESSAGE_CHARS),
  context: z.array(ChatMessage).max(4),
});
export type ExplainRequest = z.infer<typeof ExplainRequest>;

export const ExplainResponse = z.object({
  translation: z.string(),
  notes: z.array(z.object({ phrase: z.string(), meaning: z.string() })).max(5),
});
export type ExplainResponse = z.infer<typeof ExplainResponse>;

export const FeedbackRequest = z.object({
  scenarioId: z.string().min(1).max(64),
  level: Level,
  messages: z.array(ChatMessage).min(2).max(60),
  customScenario: CustomScenarioPayload.optional(),
});
export type FeedbackRequest = z.infer<typeof FeedbackRequest>;

export const FeedbackResponse = z.object({
  summary: z.string(),
  mistakes: z.array(z.object({ original: z.string(), better: z.string(), note: z.string() })),
  usefulPhrases: z.array(z.string()),
});
export type FeedbackResponse = z.infer<typeof FeedbackResponse>;

/** Mã lỗi API trả về trong body `{ error: ApiErrorCode }`. */
export const API_ERROR_CODES = [
  'invalid_request',
  'missing_device_id',
  'unknown_scenario',
  'quota_device',
  'quota_ip',
  'global_budget',
  'upstream_failed',
  'internal',
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];
