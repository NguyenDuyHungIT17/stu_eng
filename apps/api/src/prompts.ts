import type { ChatMessage, Level, ScenarioContent } from '@app/shared';
import type { Msg } from './llm/gateway';

/** System prompt (TK §7.5). Prompt nằm ở server; hỗ trợ gia sư 1-1 song ngữ và tạo kịch bản. */

const LEVEL_GUIDE: Record<Level, string> = {
  A1: 'The learner is a beginner (CEFR A1): use very simple, common words and short sentences (5-8 words). Speak slowly and clearly.',
  A2: 'The learner is elementary (CEFR A2): use simple everyday words and short sentences (up to 10 words).',
  B1: 'The learner is intermediate (CEFR B1): use natural everyday English with common idioms, sentences up to 15 words.',
  B2: 'The learner is upper-intermediate (CEFR B2): speak naturally like a native speaker in this situation.',
};

export function buildChatPrompt(s: ScenarioContent, level: Level): string {
  return [
    `You are ${s.aiRole}, and also a warm 1-on-1 English tutor for a Vietnamese learner. The learner plays ${s.userRole}.`,
    `Setting: ${s.setting}`,
    `Useful phrases the learner may practise: ${s.keywords.join(', ')}.`,
    LEVEL_GUIDE[level],
    'Rules:',
    '- When the learner writes/speaks in English: stay in character as their conversation partner, reply in English with 1 to 3 short, natural spoken sentences, and end with a question or prompt.',
    '- When the learner writes/speaks in Vietnamese (e.g. asking how to express an idea in English, asking new words, or asking for help): temporarily step into warm 1-on-1 teacher mode inside this same chat. Answer concisely in Vietnamese with 1-2 natural English phrases they can say, then invite them to try saying it or continue the role-play.',
    '- When the learner switches back to English: immediately continue the role-play in character.',
    '- Do not correct small mistakes during normal English turns unless the learner asks.',
    '- No markdown, no bullet lists, no asterisks, no emoji: your reply will be read aloud by TTS.',
  ].join('\n');
}

const transcript = (messages: ChatMessage[]) =>
  messages.map((m) => `${m.role === 'user' ? 'Learner' : 'Partner'}: ${m.content}`).join('\n');

export function buildExplainMessages(
  level: Level,
  sentence: string,
  context: ChatMessage[],
): Msg[] {
  return [
    {
      role: 'system',
      content: [
        'You help a Vietnamese learner of English understand one English sentence from a conversation.',
        `Learner level: ${level}.`,
        'Reply ONLY with JSON: {"translation": string, "notes": [{"phrase": string, "meaning": string}]}.',
        '"translation": a natural Vietnamese translation of the sentence (not word by word).',
        '"notes": at most 3 useful phrases or idioms from the sentence with short Vietnamese meanings. Empty if none.',
      ].join('\n'),
    },
    {
      role: 'user',
      content: `${context.length ? `Context:\n${transcript(context)}\n\n` : ''}Sentence: ${sentence}`,
    },
  ];
}

export function buildFeedbackMessages(
  s: ScenarioContent,
  level: Level,
  messages: ChatMessage[],
): Msg[] {
  return [
    {
      role: 'system',
      content: [
        'You are an encouraging English teacher for a Vietnamese learner.',
        `The learner (${level}) just practised this role-play: ${s.userRole} talking to ${s.aiRole}. Setting: ${s.setting}`,
        'Judge ONLY the English learner lines (ignore Vietnamese tutor questions). Write explanations in Vietnamese; keep English examples in English.',
        'Reply ONLY with JSON: {"summary": string, "mistakes": [{"original": string, "better": string, "note": string}], "usefulPhrases": [string]}.',
        '"summary": 2-3 Vietnamese sentences: what went well and one thing to improve.',
        '"mistakes": up to 5 real learner mistakes (grammar, word choice, unnatural phrasing): the original learner text, a better natural version, a short Vietnamese note. Empty if none.',
        '"usefulPhrases": 3-5 natural English phrases useful in this situation.',
      ].join('\n'),
    },
    { role: 'user', content: transcript(messages) },
  ];
}

/** Tạo kịch bản hội thoại mới theo chủ đề người học yêu thích (FR-A-09). */
export function buildCreateScenarioMessages(topic: string, level: Level): Msg[] {
  return [
    {
      role: 'system',
      content: [
        'You create a fun, practical English role-play scenario for a Vietnamese learner.',
        `Target CEFR level: ${level}.`,
        'Reply ONLY with JSON matching:',
        '{"title": string, "level": "A1"|"A2"|"B1"|"B2", "aiRole": string, "userRole": string, "goalVi": string, "setting": string, "keywords": [string], "opener": string}',
        '- "title": short cute Vietnamese title (2 to 6 words).',
        `- "level": "${level}".`,
        '- "aiRole": English role for the AI (e.g. "a friendly teammate after a football match").',
        '- "userRole": English role for the learner.',
        '- "goalVi": concise Vietnamese goal (under 15 words).',
        '- "setting": 1 short English sentence describing the scene.',
        '- "keywords": 3 or 4 practical English words/phrases for this topic.',
        '- "opener": 1 short, natural spoken English opening line from the AI (no markdown/emoji).',
      ].join('\n'),
    },
    { role: 'user', content: `Topic requested by learner: ${topic}` },
  ];
}
