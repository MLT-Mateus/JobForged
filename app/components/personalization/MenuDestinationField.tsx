"use client";
import {SelectField,TextField} from '../ui';
import {useFieldError} from '../ui/FieldFeedback';
import {sectionDestinations,menuDestinationError,type MenuSections} from './menu-destination';
/** Stored href stays compatible; hashes are generated only from the section selector. */
export function MenuDestinationField({name,label,value,onChange,sections,optional=false,allowSections=true,emptyLabel='Sem interação'}:{name:string;label:string;value:string;onChange:(value:string)=>void;sections:MenuSections;optional?:boolean;allowSections?:boolean;emptyLabel?:string}){
 const mode=optional&&!value?'none':value.startsWith('#')?'section':value.startsWith('/')?'legacy':'external',error=useFieldError(name);
 return <div className="jf-workspace-stack" data-field-name={name} tabIndex={-1}>
  <SelectField label={`Tipo de destino — ${label}`} value={mode} onValueChange={kind=>onChange(kind==='section'?'#':kind==='none'?'':optional?'https://':'')} options={[...(optional?[{value:'none',label:emptyLabel}]:[]),{value:'external',label:'Link externo'},...(allowSections?[{value:'section',label:'Scroll para uma seção'}]:[]),...(mode==='legacy'?[{value:'legacy',label:'Página interna existente'}]:[])]}/>
  {mode==='none'?<p className="jf-field__help">{emptyLabel}. Nenhum destino será aberto.</p>:mode==='section'?<SelectField label={`Seção — ${label}`} requiredLabel="Obrigatório" value={value} onValueChange={onChange} options={allowSections?sectionDestinations(sections):[]} error={error||(!allowSections?'Escolha um link externo para este contato.':menuDestinationError(value,sections))} helpText="Ao clicar, a página rola até a seção escolhida. Ex.: #vagas leva às oportunidades. O # é gerado automaticamente; não precisa digitar."/>:mode==='legacy'?<TextField label={`Página — ${label}`} value={value} readOnly helpText="Destino interno preservado. Para substituí-lo, escolha um novo tipo de destino."/>:<TextField name={name} label={`Endereço — ${label}`} type="url" required maxLength={2048} placeholder="Cole o endereço HTTPS..." value={value} onChange={event=>onChange(event.target.value)} error={error||(value?menuDestinationError(value,sections):undefined)} helpText={allowSections?'Informe o endereço completo começando com https://. Para rolar nesta página, escolha Scroll para uma seção.':'Informe o endereço completo começando com https://.'}/>}
 </div>;
}
