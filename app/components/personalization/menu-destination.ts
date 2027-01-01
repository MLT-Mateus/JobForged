import {publicNavigationHref} from '../ui/public-navigation.ts';
export type MenuSections={culture:boolean;contact:boolean};
export function menuSections(data:{portal:{presentation?:{showCulture?:boolean}};structure:{showFooter:boolean}}):MenuSections{return {culture:data.portal.presentation?.showCulture!==false,contact:data.structure.showFooter}}
export function sectionDestinations(sections:MenuSections){return [{value:'#vagas',label:'Vagas — oportunidades'},...(sections.culture?[{value:'#cultura',label:'Cultura — sobre a empresa'}]:[]),...(sections.contact?[{value:'#contato',label:'Contato — rodapé'}]:[])]}
export function menuDestinationError(value:unknown,sections:MenuSections):string|undefined{
 if(typeof value!=='string'||!value.trim()||value==='#')return 'Escolha uma seção ou informe um destino público HTTPS.';
 if(value.startsWith('#'))return sectionDestinations(sections).some(option=>option.value===value)?undefined:'Escolha uma seção disponível. Ative a seção antes de usá-la no menu.';
 if(value.length>2048||value!==value.trim()||/\s/.test(value)||!publicNavigationHref(value))return 'Use um destino público HTTPS válido ou selecione uma seção da página.';
 return undefined;
}
