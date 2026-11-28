import './env.js';
import { createApiApp } from './app.js';
import { startPipelineScheduler } from './pipeline/scheduler.js';

const app = createApiApp();
startPipelineScheduler();
const PORT = Number(process.env.PORT || 4000);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Diulire.AI Server] Listening on http://localhost:${PORT}`);
});
