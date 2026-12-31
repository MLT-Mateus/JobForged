"use client";
import {useState} from 'react';
import {NavigationLink} from '../components/ui/NavigationLink';
import {AdaptiveNavigation} from '../components/ui/AdaptiveNavigation';
import {TextField} from '../components/ui';
export function AdaptiveNavigationDemo(){
 const [label,setLabel]=useState('Conheça nossas oportunidades e trajetórias');
 return <section className="ds-modern-stack"><h3>Navegação adaptativa</h3><p>Os links viram um menu quando o conteúdo deixa de caber. O mesmo NavigationLink atende cabeçalho e rodapé. Hover, foco e toque usam os tokens da marca; itens sem destino mantêm a geometria e ficam indisponíveis. O menu permite rolagem, quebra rótulos longos e fecha com Escape, ao escolher um link, sair pelo teclado ou clicar fora.</p><TextField label="Rótulo de demonstração" value={label} onChange={event=>setLabel(event.target.value)} placeholder="Escreva o rótulo..."/><div style={{display:'flex',maxWidth:600,gap:'var(--jf-ui-space-4)'}}><AdaptiveNavigation label="Navegação de demonstração"><NavigationLink href="#vagas">{label}</NavigationLink><NavigationLink href="https://example.com">Agência</NavigationLink><NavigationLink href="">Suporte sem destino</NavigationLink></AdaptiveNavigation></div></section>;
}
