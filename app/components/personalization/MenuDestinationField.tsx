"use client";
import {useId,useState} from 'react';
import {RadioField,SelectField,TextField} from '../ui';
import {useFieldError} from '../ui/FieldFeedback';
import {sectionDestinations,menuDestinationError,type MenuSections} from './menu-destination';
import './menu-destination.css';
type Kind='choose'|'none'|'section'|'external'|'legacy';
/** Keep the explicit draft choice when an external address is cleared. Stored href remains compatible. */
export function MenuDestinationField({name,label,value,onChange,sections,optional=false,allowSections=true,emptyLabel='Sem interação'}:{name:string;label:string;value:string;onChange:(value:string)=>void;sections:MenuSections;optional?:boolean;allowSections?:boolean;emptyLabel?:string}){
 const infer=(href:string):Kind=>!href?(optional?'none':'choose'):href.startsWith('#')?'section':href.startsWith('/')?'legacy':'external';
 const [choice,setChoice]=useState({value,kind:infer(value)}),id=useId(),error=useFieldError(name);
 const mode=choice.value===value?choice.kind:infer(value);
 const change=(next:string,kind=mode)=>{setChoice({value:next,kind});onChange(next)};
 const select=(kind:Kind)=>change(kind==='section'?'#':'',kind);
 return <div className="jf-workspace-stack jf-menu-destination" data-field-name={name} tabIndex={-1}>
  <fieldset className="jf-destination-choices" aria-describedby={id+'-help'}><legend>Destino — {label}</legend>
   <div>{allowSections&&<RadioField name={id} label="Seção da página" checked={mode==='section'} onChange={()=>select('section')}/>}<RadioField name={id} label="Link externo" checked={mode==='external'} onChange={()=>select('external')}/>{optional&&<RadioField name={id} label={emptyLabel} checked={mode==='none'} onChange={()=>select('none')}/>}</div>
  </fieldset>
  <p className="jf-field__help" id={id+'-help'}>{mode==='choose'?'Escolha o que acontece ao clicar neste link.':mode==='none'?`${emptyLabel}. Nenhum destino será aberto.`:mode==='section'?'A página rola até a seção selecionada. O # é gerado automaticamente.':mode==='external'?'O endereço será aberto em uma nova aba.':'Página interna existente. Escolha um tipo acima para substituir o destino.'}</p>
  {mode==='section'?<SelectField label={`Seção — ${label}`} requiredLabel="Obrigatório" value={value} onValueChange={next=>change(next)} options={allowSections?sectionDestinations(sections):[]} error={error||(!allowSections?'Escolha um link externo para este contato.':menuDestinationError(value,sections))}/>:mode==='legacy'?<TextField label={`Página — ${label}`} value={value} readOnly/>:mode==='external'?<TextField name={name} label={`Endereço — ${label}`} type="url" required maxLength={2048} placeholder="Cole o endereço..." value={value} onChange={event=>change(event.target.value)} error={error||(value?menuDestinationError(value,sections):undefined)} helpText="Informe o endereço completo começando com https://."/>:error&&<p className="jf-field__error" role="alert">{error}</p>}
 </div>;
}
