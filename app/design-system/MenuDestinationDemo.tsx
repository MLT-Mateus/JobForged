"use client";
import {useState} from 'react';
import {MenuDestinationField} from '../components/personalization/MenuDestinationField';
import {CheckboxField} from '../components/ui';
export function MenuDestinationDemo(){const [value,setValue]=useState('#vagas'),[culture,setCulture]=useState(true),[contact,setContact]=useState(true);return <section className="jf-workspace-stack"><h3>Destinos dos menus empresariais</h3><p>O cabeçalho e o rodapé compartilham este editor. Cada link precisa de um destino antes de salvar. A seleção de seção gera a âncora e leva o visitante até a área escolhida por scroll.</p><MenuDestinationField name="demo.menu.href" label="link de exemplo" value={value} onChange={setValue} sections={{culture,contact}}/><CheckboxField label="Seção Cultura disponível" checked={culture} onChange={event=>setCulture(event.target.checked)}/><CheckboxField label="Rodapé de contato disponível" checked={contact} onChange={event=>setContact(event.target.checked)}/></section>}
