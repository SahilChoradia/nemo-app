const { query } = require('./pool');

async function listConversations(userId) {
  const { rows } = await query(
    `SELECT id, title, created_at
     FROM conversations
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId]
  );
  return rows;
}

async function createConversation(userId, title) {
  const { rows } = await query(
    `INSERT INTO conversations (user_id, title)
     VALUES ($1, $2)
     RETURNING id, title, created_at`,
    [userId, title || 'New conversation']
  );
  return rows[0];
}

async function isConversationOwnedBy(userId, conversationId) {
  const { rowCount } = await query(
    `SELECT 1 FROM conversations WHERE id = $1 AND user_id = $2`,
    [conversationId, userId]
  );
  return rowCount > 0;
}

async function getMessages(userId, conversationId, limit = 100) {
  const { rows } = await query(
    `SELECT m.id, m.role, m.content, m.created_at
     FROM messages m
     JOIN conversations c ON c.id = m.conversation_id
     WHERE c.id = $1 AND c.user_id = $2
     ORDER BY m.id ASC
     LIMIT $3`,
    [conversationId, userId, limit]
  );
  return rows;
}

async function getRecentMessages(userId, conversationId, limit = 10) {
  const { rows } = await query(
    `SELECT m.role, m.content
     FROM messages m
     JOIN conversations c ON c.id = m.conversation_id
     WHERE c.id = $1 AND c.user_id = $2
     ORDER BY m.id DESC
     LIMIT $3`,
    [conversationId, userId, limit]
  );
  return rows.reverse();
}

async function addExchange(conversationId, userMessage, assistantMessage) {
  await query(
    `INSERT INTO messages (conversation_id, role, content)
     VALUES ($1, 'user', $2), ($1, 'assistant', $3)`,
    [conversationId, userMessage, assistantMessage]
  );
}

async function deleteConversation(userId, conversationId) {
  const { rowCount } = await query(
    `DELETE FROM conversations WHERE id = $1 AND user_id = $2`,
    [conversationId, userId]
  );
  return rowCount > 0;
}

async function deleteAllConversations(userId) {
  const { rowCount } = await query(
    `DELETE FROM conversations WHERE user_id = $1`,
    [userId]
  );
  return rowCount;
}

module.exports = {
  listConversations,
  createConversation,
  isConversationOwnedBy,
  getMessages,
  getRecentMessages,
  addExchange,
  deleteConversation,
  deleteAllConversations,
};
