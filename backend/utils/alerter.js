const logger = require('./logger');

const lastAlertTimestamps = new Map();
const COOLDOWN_MS = 60 * 1000;

async function sendAlert({ severity = 'CRITICAL', title, details = {} }) {
  if (process.env.NODE_ENV === 'test') return;

  const alertKey = `${severity}:${title}`;
  const now = Date.now();
  const lastSent = lastAlertTimestamps.get(alertKey) || 0;

  if (now - lastSent < COOLDOWN_MS) {
    return; // Ochrona przed zalewem powtarzających się alertów
  }
  lastAlertTimestamps.set(alertKey, now);

  logger.error(`[ALERT][${severity}] ${title}`, details);

  const webhookUrl = process.env.ALERT_WEBHOOK_URL;
  if (!webhookUrl) return;

  const content = [
    `**[CatchMe API · ${severity}] ${title}**`,
    `Czas: ${new Date().toISOString()}`,
    '```json',
    JSON.stringify(details, null, 2),
    '```',
  ].join('\n');

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, text: content }),
    });
  } catch (err) {
    logger.warn('Nie udało się wysłać alertu na webhook', { error: err.message });
  }
}

module.exports = { sendAlert };