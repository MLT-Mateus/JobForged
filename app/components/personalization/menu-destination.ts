import {publicNavigationHref} from '../ui/public-navigation.ts';
export type MenuSections={culture:boolean;contact:boolean;highlights?:boolean;banners?:boolean;invitation?:boolean};
export function menuSections(data:{portal:{presentation?:{showCulture?:boolean;showHighlights?:boolean;showInvitation?:boolean}};structure:{showFooter:boolean;showBanners?:boolean};banners?:{status:string;placement:string;image:string;id:string}[]}):MenuSections{return {culture:data.portal.presentation?.showCulture!==false,contact:data.structure.showFooter,highlights:data.portal.presentation?.showHighlights!==false,invitation:data.portal.presentation?.showInvitation!==false,banners:data.structure.showBanners!==false&&Boolean(data.banners?.some(b=>b.status==='Ativo'&&b.placement!=='Home'&&(b.image||b.id==='default-culture')))}}
export function sectionDestinations(sections:MenuSections){return [{value:'#inicio',label:'Início — apresentação'},{value:'#vagas',label:'Vagas — oportunidades'},...(sections.highlights?[{value:'#destaques',label:'Destaques — forma de trabalhar'}]:[]),...(sections.banners?[{value:'#banners',label:'Banners — comunicados'}]:[]),...(sections.culture?[{value:'#cultura',label:'Cultura — sobre a empresa'}]:[]),...(sections.invitation?[{value:'#convite',label:'Convite final'}]:[]),...(sections.contact?[{value:'#contato',label:'Contato — rodapé'}]:[])]}
export function menuDestinationError(value:unknown,sections:MenuSections):string|undefined{
 if(typeof value!=='string'||!value.trim()||value==='#')return 'Escolha uma seção ou informe um destino público HTTPS.';
 if(value.startsWith('#'))return sectionDestinations(sections).some(option=>option.value===value)?undefined:'Escolha uma seção disponível. Ative a seção antes de usá-la no menu.';
 if(value.length>2048||value!==value.trim()||/\s/.test(value)||!publicNavigationHref(value))return 'Use um destino público HTTPS válido ou selecione uma seção da página.';
 return undefined;
}
