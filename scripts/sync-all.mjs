import { runDailyQuestion } from './papers/daily-question.mjs';
import { syncPapers } from './papers/fetch-sources.mjs';

async function main() {
  const args = process.argv.slice(2);
  let date;
  let force = false;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--date' && args[i + 1]) {
      date = args[i + 1];
      i += 1;
    } else if (args[i] === '--force') {
      force = true;
    }
  }

  console.log('[sync] Step 1/2: Syncing upstream Agent paper interpretations...');
  await syncPapers();

  console.log('[sync] Step 2/2: Generating daily question...');
  await runDailyQuestion({ date, force });

  console.log('[sync] Done.');
}

main().catch((err) => {
  console.error('[sync] failed:', err);
  process.exitCode = 1;
});
