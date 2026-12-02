// Validates and normalises the body of POST /api/claude.
// Returns { error } for invalid input, otherwise { value } with safe, bounded data.

const MAX_QUESTION_CHARS = 4000;
const MAX_LAW_IDS = 20;
const MAX_LAW_ID_CHARS = 300;
const MAX_HISTORY_MESSAGES = 4;
const MAX_HISTORY_MESSAGE_CHARS = 4000;
const ALLOWED_HISTORY_ROLES = new Set(['user', 'assistant']);

const validateClaudeRequest = (body) => {
  const { question, lawIds, conversationHistory } = body ?? {};

  if (typeof question !== 'string' || !question.trim()) {
    return { error: 'Missing question' };
  }
  if (question.length > MAX_QUESTION_CHARS) {
    return { error: `Question is too long (max ${MAX_QUESTION_CHARS} characters)` };
  }

  if (lawIds !== undefined && lawIds !== null) {
    if (!Array.isArray(lawIds) || lawIds.length > MAX_LAW_IDS
      || !lawIds.every((id) => typeof id === 'string' && id.length > 0 && id.length <= MAX_LAW_ID_CHARS)) {
      return { error: `lawIds must be an array of at most ${MAX_LAW_IDS} ids` };
    }
  }

  if (conversationHistory !== undefined && conversationHistory !== null && !Array.isArray(conversationHistory)) {
    return { error: 'conversationHistory must be an array' };
  }

  // Only real user/assistant turns are kept (no client-injected system turns),
  // and long previous answers are truncated instead of rejected so normal chats keep working.
  const history = (conversationHistory ?? [])
    .filter((msg) => msg && ALLOWED_HISTORY_ROLES.has(msg.role) && typeof msg.content === 'string' && msg.content.trim())
    .slice(-MAX_HISTORY_MESSAGES)
    .map((msg) => ({ role: msg.role, content: msg.content.slice(0, MAX_HISTORY_MESSAGE_CHARS) }));

  return {
    value: {
      question: question.trim(),
      lawIds: lawIds ?? [],
      conversationHistory: history,
    },
  };
};

module.exports = { validateClaudeRequest, MAX_QUESTION_CHARS };
