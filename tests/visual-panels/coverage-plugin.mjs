import path from 'node:path';
import {panelJsxDefinitions} from '../../scripts/panel-ui-model.mjs';
/** Adds only inert data attributes to the isolated development build. */
export function panelCoverage(root){return{name:'local-panel-source-evidence',enforce:'pre',transform(code,id){const file=path.relative(root,id.split('?')[0]).replaceAll('\\','/');if(!file.startsWith('app/')||!file.endsWith('.tsx'))return null;const definitions=panelJsxDefinitions(file,code).filter(d=>!/(?:^|\.)(?:Fragment|Provider|Consumer|Suspense)$/.test(d.element));for(const d of definitions.sort((a,b)=>b.insert-a.insert)){const attribute=/^[a-z]/.test(d.element)?'data-jf-review':'data-jf-review-call';code=code.slice(0,d.insert)+` ${attribute}="${d.id}"`+code.slice(d.insert)}return{code,map:null}}}}
