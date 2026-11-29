import { buildSeed } from './seed';
import { setDb } from './db/store';
import { config } from './config';

(async () => {
  const db = buildSeed();
  await setDb(db);
  const target = config.dbDriver === 'redis' ? 'Redis' : config.dbFile;
  console.log(`Seeded ${db.societies.length} societies, ${db.users.length} users, ${db.complaints.length} complaints, ${db.notifications.length} notifications -> ${target}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
