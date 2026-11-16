import { restoreSnapshot } from '../lib/data-store.js'
const [snapshot,destination]=process.argv.slice(2)
if(!snapshot||!destination) {console.error('Usage: node scripts/restore-backup.mjs SNAPSHOT_DIRECTORY NEW_DESTINATION');process.exit(2)}
try {console.log(JSON.stringify(await restoreSnapshot(snapshot,destination),null,2))} catch(e) {console.error(e.message);process.exit(1)}
