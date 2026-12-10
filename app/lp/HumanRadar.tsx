"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowDownRight, Check, ChevronRight, CircleCheck, Layers3, MessageCircle, Sparkles, Workflow } from "lucide-react";
import { BrandAsset } from "../components/BrandAsset";

const profiles = [
  {
    id: "marina", name: "Marina", role: "Produto e estratégia",
    alt: "Marina, mulher negra de cabelo curto crespo, olha de frente com um sorriso discreto",
    story: "Transforma problemas complexos em caminhos simples.",
    strengths: ["Estratégia", "Liderança", "Visão de negócio"],
    connection: "Visão → Clareza → Execução", icon: Workflow,
  },
  {
    id: "rafael", name: "Rafael", role: "Engenharia de software",
    alt: "Rafael, homem nipo-brasileiro de cabelo escuro curto, com expressão tranquila",
    story: "Gosta de construir soluções que continuam funcionando depois do lançamento.",
    strengths: ["Colaboração", "Confiabilidade", "Aprendizado"],
    connection: "Da ideia à solução entregue", icon: CircleCheck,
  },
  {
    id: "camila", name: "Camila", role: "Relacionamento com clientes",
    alt: "Camila, mulher branca de cabelo castanho, sorri naturalmente",
    story: "Escuta primeiro. Resolve melhor depois.",
    strengths: ["Empatia", "Comunicação", "Confiança"],
    connection: "Uma escuta que abre a conversa", icon: MessageCircle,
  },
  {
    id: "joao", name: "João", role: "Operações",
    alt: "João, homem negro de barba curta, com postura serena",
    story: "Faz o processo acontecer no ritmo certo.",
    strengths: ["Organização", "Consistência", "Responsabilidade"],
    connection: "Pessoas e tarefas no ritmo certo", icon: Layers3,
  },
  {
    id: "luiza", name: "Luiza", role: "Primeira oportunidade",
    alt: "Luiza, jovem mulher parda de cabelo escuro ondulado, com expressão curiosa",
    story: "Tem repertório para crescer e vontade de construir junto.",
    strengths: ["Potencial", "Curiosidade", "Desenvolvimento"],
    connection: "Um ponto de partida para crescer", icon: Sparkles,
  },
];

const narrative = [
  "Conheça quem está por trás do currículo.",
  "Entenda o que cada pessoa pode construir.",
  "Conecte talento, contexto e oportunidade.",
  "Tome decisões melhores para o seu time.",
];

type Profile = (typeof profiles)[number];
type ProfileId = Profile["id"];

const fineMotion = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

export default function HumanRadar() {
  const [hovered, setHovered] = useState<ProfileId | null>(null);
  const [focused, setFocused] = useState<ProfileId | null>(null);
  const [selected, setSelected] = useState<ProfileId | null>(null);
  const [visited, setVisited] = useState<ProfileId[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const frame = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });
  const active = hovered ?? focused ?? selected;

  useEffect(() => {
    if (!hovered) return;
    const timer = window.setTimeout(() => markVisited(hovered), 160);
    return () => window.clearTimeout(timer);
  }, [hovered]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function markVisited(id: ProfileId) {
    setVisited((current) => current.includes(id) ? current : [...current, id]);
  }

  function aim(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || document.hidden || !matchMedia(fineMotion).matches) return;
    const stage = event.currentTarget;
    pointer.current = { x: event.clientX, y: event.clientY };
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const rect = stage.getBoundingClientRect();
      const x = (pointer.current.x - rect.left) / rect.width;
      const y = (pointer.current.y - rect.top) / rect.height;
      stage.style.setProperty("--lens-x", x * 100 + "%");
      stage.style.setProperty("--lens-y", y * 100 + "%");
      stage.style.setProperty("--depth-x", (x - .5) * 9 + "px");
      stage.style.setProperty("--depth-y", (y - .5) * 9 + "px");
    });
  }

  function leave() {
    setHovered(null);
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  }

  function choose(profile: Profile) {
    const next = selected === profile.id ? null : profile.id;
    setSelected(next);
    setHovered(null);
    if (next) {
      markVisited(next);
      setAnnouncement(`${profile.name}, ${profile.role}. ${profile.story} ${profile.strengths.join(", ")}.`);
    } else {
      setAnnouncement("Seleção removida.");
    }
  }

  return (
    <div className="human-radar" id="radar-humano" role="region" aria-labelledby="radar-title" tabIndex={-1} data-active={active ?? undefined}
      onPointerMove={aim} onPointerLeave={leave} onPointerCancel={leave}>
      <div className="radar-atmosphere" aria-hidden="true" />
      <header className="radar-heading">
        <div>
          <h2 id="radar-title">Radar Humano</h2>
          <p><span className="radar-hover-guide">Passe o cursor ou selecione</span><span className="radar-touch-guide">Selecione</span> um perfil para conhecê-lo.</p>
        </div>
        <span className="radar-fiction">Perfis ilustrativos</span>
      </header>

      <div className="radar-gallery" role="group" aria-label="Cinco perfis profissionais">
        {profiles.map((profile) => (
          <button key={profile.id} type="button" className="radar-person" data-profile={profile.id} data-current={active === profile.id}
            aria-label={`${profile.name}, ${profile.role}`} aria-pressed={selected === profile.id} aria-controls="radar-context"
            aria-describedby={`radar-story-${profile.id}`}
            onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(profile.id); }}
            onPointerLeave={() => setHovered(null)}
            onFocus={(event) => {
              if (event.currentTarget.matches(":focus-visible")) {
                setFocused(profile.id);
                setHovered(null);
                markVisited(profile.id);
              }
            }}
            onBlur={() => setFocused(null)}
            onClick={() => choose(profile)}>
            <BrandAsset src={`/landing-pessoas/radar-${profile.id}.webp`} alt={profile.alt} width={416} height={416}
              loading="eager" decoding="async" fetchPriority={profile.id === "marina" ? "high" : "auto"} />
            <span className="radar-person-label" aria-hidden="true"><strong>{profile.name}</strong><ChevronRight size={15} /></span>
            <span className="radar-selected" aria-hidden="true"><Check size={14} /></span>
          </button>
        ))}
      </div>

      <div className="radar-context" id="radar-context" onPointerEnter={() => setHovered(null)}>
        <div className="radar-detail radar-detail--intro" data-current={!active} aria-hidden={!!active}>
          <div className="radar-detail-copy">
            <ArrowDownRight aria-hidden="true" size={23} />
            <strong>Toda contratação começa com uma pessoa.</strong>
            <p>Descubra o que cada perfil pode trazer para uma oportunidade.</p>
          </div>
        </div>
        {profiles.map(({ id, name, role, story, strengths, connection, icon: Icon }) => (
          <div key={id} className="radar-detail" data-profile={id} data-current={active === id} aria-hidden={active !== id}>
            <div className="radar-detail-copy">
              <strong>{name} <span>·</span> {role}</strong>
              <p id={`radar-story-${id}`}>{story}</p>
              <ul className="radar-strengths">{strengths.map((strength) => <li key={strength}>{strength}</li>)}</ul>
            </div>
            <div className="radar-connection">
              <span className="radar-motif" aria-hidden="true"><Icon size={19} /></span>
              <span>{connection}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="radar-narrative">
        <div className="radar-progress" aria-hidden="true">
          {profiles.map(({id}) => <span key={id} data-visited={visited.includes(id)} />)}
        </div>
        <p>{narrative[Math.min(visited.length, narrative.length - 1)]}</p>
        <p className="radar-invitation" data-unlocked={visited.length >= 3} aria-hidden={visited.length < 3}>
          Você não está procurando apenas um currículo. Está encontrando uma possibilidade.
        </p>
      </div>
      <span className="jf-sr-only" role="status">{announcement}</span>
    </div>
  );
}
