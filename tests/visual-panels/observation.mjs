/** Read-only evidence: intersect the viewport and scroll clips, including same-origin previews. */
export function panelObservation(){
 const observed=new Set(),frames=[],visited=new Set();
 const intersect=(a,b)=>({left:Math.max(a.left,b.left),right:Math.min(a.right,b.right),top:Math.max(a.top,b.top),bottom:Math.min(a.bottom,b.bottom)});
 function scan(doc,allowed){
  if(visited.has(doc)||!doc.defaultView)return;visited.add(doc);const view=doc.defaultView,viewport=intersect({left:0,top:0,right:view.innerWidth,bottom:view.innerHeight},allowed),modal=doc.activeElement?.closest('dialog:modal');
  function clip(element){const rect=element.getBoundingClientRect(),style=view.getComputedStyle(element);if(rect.width<=1||rect.height<=1||style.visibility==='hidden'||style.display==='none'||element.closest('[hidden],[inert]')||modal&&!modal.contains(element))return null;let area=intersect(rect,viewport);const layer=element.closest(':popover-open,dialog:modal');
   // Root/body overflow propagates to the viewport. Fixed shells can leave their
   // layout boxes at zero height, which must not clip the visible fixed content.
   for(let parent=element.parentElement;parent&&element!==layer;parent=parent.parentElement){if(parent===doc.body||parent===doc.documentElement)continue;const s=view.getComputedStyle(parent),r=parent.getBoundingClientRect();if(s.overflowX!=='visible')area={...area,left:Math.max(area.left,r.left),right:Math.min(area.right,r.right)};if(s.overflowY!=='visible')area={...area,top:Math.max(area.top,r.top),bottom:Math.min(area.bottom,r.bottom)};if(parent===layer)break}
   return area.right>area.left&&area.bottom>area.top?area:null;
  }
  for(const element of doc.querySelectorAll('[data-jf-review],[data-jf-review-call]'))if(clip(element))for(const key of ['data-jf-review','data-jf-review-call']){const id=element.getAttribute(key);if(id)observed.add(id)}
  for(const frame of doc.querySelectorAll('iframe')){const area=clip(frame);if(!area)continue;try{const child=frame.contentDocument,rect=frame.getBoundingClientRect();if(!child||!frame.contentWindow)continue;const sx=rect.width/frame.contentWindow.innerWidth,sy=rect.height/frame.contentWindow.innerHeight;frames.push({width:frame.contentWindow.innerWidth,height:frame.contentWindow.innerHeight});scan(child,{left:(area.left-rect.left)/sx,right:(area.right-rect.left)/sx,top:(area.top-rect.top)/sy,bottom:(area.bottom-rect.top)/sy})}catch{/* Cross-origin content is not inspected. */}}
 }
 scan(document,{left:0,top:0,right:innerWidth,bottom:innerHeight});return{observed:[...observed],observationVisibility:'viewport-and-scroll-clips-v3-root-viewport',previewFrames:frames};
}
