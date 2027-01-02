import customIcons from '../ui/meeting-icons.json';
import tokens from '../ui/meeting-tokens.json';
import {blendColor,readableColor} from '../ui/color-contrast';
import {paletteFor,safeBrandingLink} from '../personalization/branding-model';
import {portalWordmark} from '../personalization/portal-chrome';
import type {Customization} from '../personalization/personalization-types';
/** Only published, validated organizer data reaches the official native branding API. */
export function meetingBranding(data:Customization,origin:string,home:string){
 const p=paletteFor(data,'dark'),action=readableColor(p.button,['#FFFFFF']),hover=blendColor(action,'#000000',.12),text=readableColor(p.text,[p.surface,p.background]),muted=readableColor(blendColor(text,p.surface,.2),[p.surface,p.background]);
 const mark=portalWordmark(data,'dark');
 const logo=mark&&/^\/api\/portals\/[a-z0-9-]+\/assets\/[a-f0-9-]+$/i.test(mark)?new URL(mark,origin).href:safeBrandingLink(mark??'');
 return {backgroundColor:p.background,logoImageUrl:logo??origin+'/brand/jobforged-symbol.svg',logoClickUrl:new URL(home,origin).href,customIcons,
  customTheme:{palette:{uiBackground:p.background,ui01:p.surface,ui02:p.background,surface01:p.background,surface02:p.surface,surface03:p.background,text01:text,text02:muted,textColor01:text,textColor02:muted,icon01:text,icon02:muted,action01:action,action01Hover:hover,action01Active:hover,focus01:p.link,link01:readableColor(p.link,[p.surface,p.background]),actionDanger:tokens.danger,actionDangerHover:readableColor(tokens.danger,['#FFFFFF'])},shape:{borderRadius:parseInt(tokens['control-radius'])}}
 };
}
