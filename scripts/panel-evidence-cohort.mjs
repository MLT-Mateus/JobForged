import fs from 'node:fs';
import {panelDigest,panelSourceSnapshot,panelSourceFingerprint} from './panel-ui-model.mjs';
/** Reuse only evidence whose complete consumer closure was not changed. */
export function panelEvidenceCohort(folder,inventory){
 const file=folder+'/cohort-transition.json';if(!fs.existsSync(file))return null;
 const transition=JSON.parse(fs.readFileSync(file,'utf8')),baseline=JSON.parse(fs.readFileSync(folder+'/cohort-baseline.json','utf8')),current=panelSourceSnapshot();
 const original=panelDigest(Object.entries(baseline.files).map(([file,digest])=>file+':'+digest).join('\n'));
 if(original!==baseline.sourceFingerprint||original!==transition.fromFingerprint||panelSourceFingerprint()!==transition.toFingerprint)throw Error('Invalid cohort source fingerprints');
 const changed=[...new Set([...Object.keys(current),...Object.keys(baseline.files)])].filter(file=>current[file]!==baseline.files[file]).sort();
 if(JSON.stringify(changed)!==JSON.stringify([...transition.changedFiles].sort()))throw Error('Unexpected product changes invalidate the evidence cohort');
 // CSS, non-JSX logic and asset changes conservatively reopen every route.
 const all=changed.some(file=>!file.endsWith('.tsx'));
 const affected=inventory.routes.filter(route=>all||changed.some(file=>route.dependencies.includes(file))).map(route=>route.id).sort();
 if(JSON.stringify(affected)!==JSON.stringify([...transition.affectedRoutes].sort()))throw Error('Consumer closure changed; recompute the cohort');
 return {...transition,changedFiles:changed,affectedRoutes:affected};
}
