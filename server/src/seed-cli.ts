import { buildSeed } from './seed';
import { setDb } from './db/store';
import { config } from './config';

const db = buildSeed();
setDb(db);
console.log(
  `Seeded ${db.societies.length} societies, ${db.users.length} users, ${db.complaints.length} complaints, ${db.notifications.length} notifications -> ${config.dbFile}`,
);
