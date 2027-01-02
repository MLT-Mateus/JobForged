import fs from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {meetingIcons} from '../app/components/ui/MeetingIcons.ts';
const css=fs.readFileSync(new URL('../app/components/ui/ui.css',import.meta.url),'utf8');
const tokens=Object.fromEntries(['control-radius','control-height','radius-card','danger','surface','space-2','space-3','space-4'].map(name=>{const value=css.match(new RegExp('--jf-ui-'+name+':\\s*([^;]+);'))?.[1];if(!value)throw Error('Missing shared token '+name);return [name,value]}));
fs.writeFileSync(new URL('../app/components/ui/meeting-tokens.json',import.meta.url),JSON.stringify(tokens,null,2)+'\n');
const icons=Object.fromEntries(Object.entries(meetingIcons).map(([name,Icon])=>[name,renderToStaticMarkup(createElement(Icon,{size:24,strokeWidth:2})).replace(/\saria-hidden="true"/g,'')]));
fs.writeFileSync(new URL('../app/components/ui/meeting-icons.json',import.meta.url),JSON.stringify(icons,null,2)+'\n');
const font=fs.readFileSync(new URL('../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',import.meta.url)).toString('base64');
const nativeCss=`/* Generated from the JobForged Design System and the existing Inter package. */
@font-face{font-family:JobForgedMeeting;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900;font-display:swap}
html,body,#react,button,input,select,textarea{font-family:JobForgedMeeting,system-ui,sans-serif!important}
.jitsi-icon svg.lucide,.jitsi-icon svg.lucide *{fill:none!important}
.watermark.leftwatermark,.watermark.leftwatermark.no-margin{left:max(${tokens['space-4']},env(safe-area-inset-left));top:max(${tokens['space-4']},env(safe-area-inset-top));width:calc(2 * ${tokens['control-height']});max-width:calc(2 * ${tokens['control-height']});height:${tokens['control-height']};max-height:${tokens['control-height']};padding:${tokens['space-2']};box-sizing:border-box;background-color:${tokens.surface};background-origin:content-box;background-position:center;background-size:contain;border-radius:${tokens['control-radius']}}
.watermark.leftwatermark .watermark.leftwatermark{position:static;inset:auto;width:100%;max-width:100%;height:100%;max-height:100%;padding:0;background-color:transparent;border-radius:0}
#notifications-container{box-sizing:border-box;left:max(${tokens['space-4']},env(safe-area-inset-left));max-width:calc(100% - max(${tokens['space-4']},env(safe-area-inset-left)) - max(${tokens['space-4']},env(safe-area-inset-right)))}
button,input,textarea,select{border-radius:${tokens['control-radius']}}
#new-toolbox{box-sizing:border-box;padding-bottom:max(${tokens['space-3']},env(safe-area-inset-bottom));padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}
`;
fs.writeFileSync(new URL('../public/brand/meeting-native.css',import.meta.url),nativeCss);
fs.copyFileSync(new URL('../node_modules/@fontsource-variable/inter/LICENSE',import.meta.url),new URL('../public/brand/meeting-font-OFL.txt',import.meta.url));
fs.copyFileSync(new URL('../node_modules/lucide-react/LICENSE',import.meta.url),new URL('../public/brand/meeting-icons-ISC.txt',import.meta.url));
