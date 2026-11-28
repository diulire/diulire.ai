import { getGeminiApiKey } from './gemini.js';
import { getLocalDateIso, isPipelineRunning, runIngestionPipeline } from './runner.js';

const SCHEDULE_HOURS = [8, 20];
let started = false;
let lastTriggeredSlot = '';

export function isAutoPipelineEnabled(): boolean {
  const raw = (process.env.PIPELINE_AUTO_ENABLED ?? 'true').trim().toLowerCase();
  return raw !== 'false' && raw !== '0';
}

export function startPipelineScheduler(): void {
  if (started) return;
  started = true;

  setInterval(() => {
    if (!isAutoPipelineEnabled() || !getGeminiApiKey() || isPipelineRunning()) {
      return;
    }
    const now = new Date();
    const hour = now.getHours();
    const minute = now.getMinutes();
    if (!SCHEDULE_HOURS.includes(hour) || minute > 5) {
      return;
    }

    const slot = `${getLocalDateIso(now)}-${hour}`;
    if (lastTriggeredSlot === slot) {
      return;
    }
    lastTriggeredSlot = slot;

    console.log(`[Diulire.AI Scheduler] Auto-running ingestion pipeline for slot ${slot} (draft mode)...`);
    runIngestionPipeline({ triggerType: 'scheduled', publishMode: 'draft' }).catch((err) => {
      console.error('[Diulire.AI Scheduler] Scheduled run error:', (err as Error).message);
    });
  }, 60_000).unref();
}
