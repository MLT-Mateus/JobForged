import ts from 'typescript';
import crypto from 'node:crypto';
import fs from 'node:fs';
export const panelDigest=value=>crypto.createHash('sha256').update(value).digest('hex');
/** One array record per line keeps large, machine-readable ledgers reviewable. */
export function writePanelLedger(file,data){fs.writeFileSync(file,'{\n'+Object.entries(data).map(([key,value])=>'  '+JSON.stringify(key)+': '+(Array.isArray(value)?'[\n'+value.map(item=>'    '+JSON.stringify(item)).join(',\n')+'\n  ]':JSON.stringify(value))).join(',\n')+'\n}\n')}
export function panelSourceSnapshot(){
 const walk=folder=>fs.readdirSync(folder,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(folder+'/'+entry.name):[folder+'/'+entry.name]);
 const files=[...walk('app'),...walk('shared'),...walk('public/brand'),'package.json','package-lock.json'].filter(file=>/\.(?:tsx?|mjs|css|svg|json)$/.test(file)).sort();
 return Object.fromEntries(files.map(file=>[file,panelDigest(fs.readFileSync(file))]));
}
export function panelSourceFingerprint(){return panelDigest(Object.entries(panelSourceSnapshot()).map(([file,digest])=>file+':'+digest).join('\n'))}
/** Shared IDs for source reconciliation and local-only rendered evidence. */
export function panelJsxDefinitions(file,code){
 const source=ts.createSourceFile(file,code,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),ordinals=new Map(),definitions=[];
 function visit(node){if(ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node)){
  const tag=node.tagName.getText(source),attributes=node.attributes.properties.filter(ts.isJsxAttribute),metadata={};
  for(const attribute of attributes)if(['label','title','aria-label','name','kind','variant','size','role','className','type'].includes(attribute.name.text)){const initializer=attribute.initializer;metadata[attribute.name.text]=initializer&&ts.isStringLiteral(initializer)?initializer.text:initializer?'dynamic':true}
  let owner='module';for(let parent=node.parent;parent;parent=parent.parent){if(ts.isFunctionDeclaration(parent)&&parent.name){owner=parent.name.text;break}if(ts.isVariableDeclaration(parent)&&parent.initializer&&(ts.isArrowFunction(parent.initializer)||ts.isFunctionExpression(parent.initializer))){owner=parent.name.getText(source);break}}
  const signature=[file,owner,tag,JSON.stringify(metadata)].join('|'),index=ordinals.get(signature)||0;ordinals.set(signature,index+1);
  definitions.push({id:'I-'+panelDigest(signature+'|'+index).slice(0,14),source:file,owner,element:tag,variant:metadata,line:source.getLineAndCharacterOfPosition(node.getStart(source)).line+1,insert:node.attributes.pos});
 }ts.forEachChild(node,visit)}visit(source);return definitions;
}
