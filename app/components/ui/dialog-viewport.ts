type Bounds={top:number;left:number;width:number;height:number};
function frameOf(view:Window){try{return view.frameElement as HTMLElement|null}catch{return null}}
export function dialogViewportViews(view:Window){const views=[view];let frame=frameOf(view);while(frame){const parent=frame.ownerDocument.defaultView;if(!parent||views.includes(parent))break;views.push(parent);frame=frameOf(parent)}return views}
/** Map the visible part of a same-origin, possibly scaled iframe to its CSS pixels. */
export function dialogViewportBounds(view:Window):Bounds{
 const viewport=view.visualViewport,own={top:viewport?.offsetTop??0,left:viewport?.offsetLeft??0,width:viewport?.width??view.innerWidth,height:viewport?.height??view.innerHeight};
 const frame=frameOf(view),parent=frame?.ownerDocument.defaultView;if(!frame||!parent||parent===view)return own;
 const outer=dialogViewportBounds(parent),rect=frame.getBoundingClientRect(),sx=rect.width/frame.offsetWidth,sy=rect.height/frame.offsetHeight;if(!(sx>0&&sy>0))return own;
 const originLeft=rect.left+frame.clientLeft*sx,originTop=rect.top+frame.clientTop*sy;
 let left=Math.max(outer.left,originLeft),top=Math.max(outer.top,originTop),right=Math.min(outer.left+outer.width,originLeft+frame.clientWidth*sx),bottom=Math.min(outer.top+outer.height,originTop+frame.clientHeight*sy);
 // Include clipping scroll containers, without changing the preview's breakpoints.
 let ancestor=frame.parentElement;while(ancestor&&ancestor!==frame.ownerDocument.documentElement){const style=parent.getComputedStyle(ancestor),box=ancestor.getBoundingClientRect();if(/auto|scroll|hidden|clip/.test(style.overflowX)){left=Math.max(left,box.left);right=Math.min(right,box.right)}if(/auto|scroll|hidden|clip/.test(style.overflowY)){top=Math.max(top,box.top);bottom=Math.min(bottom,box.bottom)}ancestor=ancestor.parentElement}
 if(right<=left||bottom<=top)return own;
 left=Math.max(own.left,(left-originLeft)/sx);top=Math.max(own.top,(top-originTop)/sy);right=Math.min(own.left+own.width,(right-originLeft)/sx);bottom=Math.min(own.top+own.height,(bottom-originTop)/sy);
 return right>left&&bottom>top?{left,top,width:right-left,height:bottom-top}:own;
}
