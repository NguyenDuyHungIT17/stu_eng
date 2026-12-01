import type { Msg } from './gateway';

/**
 * Nhà cung cấp giả (chỉ khi không phải prod và chưa có API key): trả lời cố định để
 * phát triển và thử app trước khi có khóa LLM. Không gọi mạng.
 */

const REPLIES = [
  'That sounds great! Could you tell me a little more about that?',
  'I see. And how do you feel about it so far?',
  'Interesting! What would you like to do next?',
  'Got it. Is there anything else I can help you with?',
];

const HAS_VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

export async function* mockReply(messages: Msg[]): AsyncGenerator<string> {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const turns = messages.filter((m) => m.role === 'user').length;
  const reply = HAS_VI.test(lastUser)
    ? '(demo) Để nói ý đó tự nhiên hơn, bạn có thể dùng "Let\'s talk about that!". Bạn thử nói lại câu đó nhé?'
    : `(demo) ${REPLIES[turns % REPLIES.length]}`;
  for (const word of reply.split(/(?= )/)) {
    await new Promise((r) => setTimeout(r, 40));
    yield word;
  }
}

export function mockJson(kind: 'explain' | 'feedback' | 'scenario', messages: Msg[]): unknown {
  if (kind === 'explain') {
    return {
      translation: '(bản demo) Câu này có nghĩa là: bạn có thể kể thêm một chút không?',
      notes: [{ phrase: 'tell me more', meaning: 'kể thêm cho tôi nghe' }],
    };
  }
  if (kind === 'scenario') {
    const raw = messages.find((m) => m.role === 'user')?.content ?? '';
    const topic = raw.replace(/^Topic requested by learner:\s*/i, '').trim() || 'Chủ đề tự chọn';
    return {
      title: topic.slice(0, 40),
      level: 'A2',
      aiRole: 'a friendly English partner talking about this topic',
      userRole: 'an enthusiastic learner sharing their thoughts',
      goalVi: `Trò chuyện tự nhiên về ${topic.slice(0, 40)}`,
      setting: `A relaxed casual chat about ${topic.slice(0, 80)}.`,
      keywords: ['favorite', 'how often', 'sounds fun'],
      opener: `Hey! I heard you enjoy ${topic.slice(0, 40)}. What do you like most about it?`,
    };
  }
  // Prompt tổng kết gửi transcript dạng "Learner: …" / "Partner: …" trong lượt user.
  const transcript = messages.find((m) => m.role === 'user')?.content ?? '';
  const userTurns = transcript
    .split('\n')
    .filter((l) => l.startsWith('Learner: '))
    .map((l) => ({ content: l.slice('Learner: '.length) }));
  return {
    summary: `(bản demo) Bạn đã nói ${userTurns.length} lượt. Hãy giữ câu ngắn, rõ ràng và hỏi lại người kia.`,
    mistakes: userTurns.length
      ? [{ original: userTurns[0]?.content ?? '', better: 'Could you…?', note: 'Ví dụ minh họa.' }]
      : [],
    usefulPhrases: ['Could you tell me more about that?', 'That sounds great!'],
  };
}
