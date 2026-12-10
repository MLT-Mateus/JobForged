import {useState, type PointerEvent} from "react";
import {ArrowRight, FileText, Sparkles, SquareKanban, UsersRound} from "lucide-react";
import {BrandAsset} from "./BrandAsset";

const fineMotion = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

function moveSpotlight(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== "mouse" || !matchMedia(fineMotion).matches) return;
  const block = event.currentTarget;
  const bounds = block.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width;
  const y = (event.clientY - bounds.top) / bounds.height;
  block.style.setProperty("--spot-x", x * 100 + "%");
  block.style.setProperty("--spot-y", y * 100 + "%");
  block.style.setProperty("--photo-x", (x - .5) * 14 + "px");
  block.style.setProperty("--photo-y", (y - .5) * 14 + "px");
  block.dataset.nearProfile = String(x > .5 && y > .36);
}

function resetSpotlight(event: PointerEvent<HTMLDivElement>) {
  const block = event.currentTarget;
  for (const property of ["--spot-x", "--spot-y", "--photo-x", "--photo-y"]) block.style.removeProperty(property);
  delete block.dataset.nearProfile;
}

export const spotlightEvents = { onPointerMove: moveSpotlight, onPointerLeave: resetSpotlight, onPointerCancel: resetSpotlight };

export function PeopleHero() {
  return <div className="people-photo people-photo--hero" {...spotlightEvents}>
    <BrandAsset src="/landing-pessoas/equipe.webp" alt="Colegas conversam à mesa em um escritório brasileiro"
      width={1440} height={960} fetchPriority="high" />
    <div className="people-hero-context" aria-hidden="true">
      <span className="people-profile"><strong>Ana · Atendimento</strong><small>Experiência com clientes</small></span>
      <span className="people-profile-connection" />
      <span className="people-profile people-profile--next"><strong>Próxima etapa</strong><small>Conversa com o RH</small></span>
    </div>
  </div>;
}

export function DemoLink({ href, final = false }: { href: string; final?: boolean }) {
  function magnetize(event: PointerEvent<HTMLAnchorElement>) {
    if (event.pointerType !== "mouse" || !matchMedia(fineMotion).matches) return;
    const anchor = event.currentTarget;
    const rect = anchor.getBoundingClientRect();
    anchor.style.setProperty("--magnet-x", ((event.clientX - rect.left) / rect.width - .5) * 8 + "px");
    anchor.style.setProperty("--magnet-y", ((event.clientY - rect.top) / rect.height - .5) * 6 + "px");
  }

  function reset(event: PointerEvent<HTMLAnchorElement>) {
    event.currentTarget.style.removeProperty("--magnet-x");
    event.currentTarget.style.removeProperty("--magnet-y");
  }

  return <a className={final ? "people-demo jf-action jf-action--on-dark" : "people-demo button button--primary jf-action jf-action--primary"}
    href={href} target="_blank" rel="noreferrer" onPointerMove={magnetize} onPointerLeave={reset} onPointerCancel={reset}>
    <span>Solicitar demonstração <ArrowRight aria-hidden="true" size={19} /></span>
  </a>;
}

const resourceExamples = [
  { label: "Kanban", icon: SquareKanban, title: "Entrevista em preparação", detail: "Ana, atendimento · RH revisa os pontos para a conversa." },
  { label: "Candidaturas", icon: UsersRound, title: "Histórico de candidatura", detail: "Lucas, operações · Retorno combinado para quinta-feira." },
  { label: "Currículo", icon: FileText, title: "Experiência e objetivos", detail: "Marina, atendimento · Busca crescer em relacionamento com clientes." },
  { label: "Triagem assistida", icon: Sparkles, title: "Perfil alinhado aos critérios da vaga", detail: "Experiência em atendimento identificada. A decisão segue com o RH." },
];

export function PeopleResourcePreview() {
  const [selected, setSelected] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const example = resourceExamples[hovered ?? selected];
  const Icon = example.icon;

  return <div className="people-resources">
    <div className="people-resource-options" role="group" aria-label="Exemplos de recursos" onPointerLeave={() => setHovered(null)}>
      {resourceExamples.map(({label}, index) => <button key={label} type="button" className="jf-action jf-action--secondary"
        aria-pressed={selected === index} aria-controls="people-resource-example"
        onFocus={() => setHovered(null)}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(index); }}
        onClick={() => { setHovered(null); setSelected(index); }}>{label}</button>)}
    </div>
    <div className="people-resource-example" id="people-resource-example" aria-live={hovered === null ? "polite" : "off"}>
      <div key={example.label} className="people-resource-copy">
        <Icon aria-hidden="true" />
        <div><small>Exemplo ilustrativo</small><strong>{example.title}</strong><p>{example.detail}</p></div>
      </div>
    </div>
  </div>;
}
