import { createDataStore } from '../lib/data-store.js'
import { join } from 'node:path'
const dshHome=process.env.DSH_HOME
if(!dshHome) {console.error('Set DSH_HOME to the intended isolated profile before backing up');process.exit(2)}
const store=createDataStore({dshHome,documentsRoot:process.env.COWORK_DOCUMENTS_ROOT||join(process.cwd(),'workspace'),snapshotVersion:2,filesRoot:process.env.COWORK_FILES_ROOT||join(process.cwd(),'workspace','files'),backupRoot:process.env.COWORK_BACKUP_ROOT||join(dshHome,'cowork-backups'),remote:process.env.COWORK_BACKUP_REMOTE||'gdrive:dsh-cowork-backups/instabox-cl'})
try{console.log(JSON.stringify(await store.backup(),null,2))}catch(e){console.error(e.message);process.exit(1)}
