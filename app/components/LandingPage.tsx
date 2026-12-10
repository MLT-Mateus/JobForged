"use client";

import {WindowControls} from './ui/WindowControls';
import { PhoneFrame } from "./ui/PhoneFrame";
import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import {SiteFooter} from "./SiteFooter";
import { BrandAsset } from "@/app/components/BrandAsset";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, BarChart3, Bot, BrainCircuit, BriefcaseBusiness, Check, ChevronDown, CircleCheck, Clock3, FileText, LayoutTemplate, LogIn, Menu, MessageCircle, Paintbrush, PanelTop, ShieldCheck, SquareKanban, Sparkles, UsersRound, X } from "lucide-react";
import { ViewportMotion } from "./ViewportMotion";
import { ThemeSelector, useThemePreference } from "@/app/components/ui";
import { plansById } from "@/app/data/plans";
import { DemoLink, PeopleResourcePreview, spotlightEvents } from "./LandingPeopleInteractions";
import "./landing-people.css";

const WHATSAPP_URL =
  "https://api.whatsapp.com/send/?phone=5561991630130&text=Ol%C3%A1%2C+quero+conhecer+a+JobForged.&type=phone_number&app_absent=0";

const navItems = [
  { label: "Diferenciais", href: "#diferenciais" },
  { label: "Como funciona", href: "#como-funciona" },
  { label: "Planos", href: "#planos" },
  { label: "FAQ", href: "#faq" },
];

const capabilityTags = [
  { icon: Paintbrush, label: "ATS white label" },
  { icon: MessageCircle, label: "Entrevistas no WhatsApp" },
  { icon: Sparkles, label: "Triagens por IA" },
  { icon: BrainCircuit, label: "Automações estratégicas" },
  { icon: BarChart3, label: "Painéis de análises" },
  { icon: SquareKanban, label: "Metodologias ágeis" },
  { icon: BriefcaseBusiness, label: "Contratos assertivos" },
  { icon: ShieldCheck, label: "Decisões mais seguras" },
];

const faqs = [
  {
    question: "O que é um ATS e para quem é a JobForged?",
    answer: "ATS é um sistema de acompanhamento de candidatos e processos seletivos. A JobForged, também chamada Job Forged, é uma plataforma de recrutamento e seleção voltada a empresas que querem organizar essa experiência com a sua própria marca.",
  },
  {
    question: "O que significa um ATS white label?",
    answer:
      "É uma plataforma de recrutamento e seleção que funciona com a identidade da sua empresa. A JobForged permite personalizar marca, cores, conteúdo, página de carreiras e domínio para criar uma experiência própria para candidatos e gestores.",
  },
  {
    question: "A JobForged substitui planilhas e controles separados?",
    answer:
      "Sim. A JobForged concentra vagas, candidatos, currículos, etapas, comunicações e indicadores em um fluxo simples, reduzindo retrabalho e informações dispersas.",
  },
  {
    question: "Como a triagem por IA ajuda a contratar melhor?",
    answer:
      "A IA compara as informações dos currículos com os critérios definidos para a vaga e ajuda a priorizar os perfis mais aderentes. A decisão continua com o RH, apoiada por dados mais organizados.",
  },
  {
    question: "É possível entrevistar candidatos pelo WhatsApp?",
    answer:
      "Sim. A JobForged envia perguntas de triagem, confirmações e comunicações pelo WhatsApp e registra as respostas no processo seletivo para o RH acompanhar tudo em um só lugar.",
  },
  {
    question: "As etapas do processo seletivo podem ser personalizadas?",
    answer:
      "Sim. Cada empresa pode estruturar o pipeline conforme sua realidade, com etapas e critérios adaptados aos diferentes tipos de vaga.",
  },
  {
    question: "A plataforma pode funcionar no domínio da minha empresa?",
    answer:
      "Sim. A JobForged foi pensada para operar como uma solução da sua própria marca, incluindo domínio personalizado e página de carreiras integrada à experiência do candidato.",
  },
];

function Reveal({
  children,
  className,
  delay = 0,
  pointerEvents,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  pointerEvents?: typeof spotlightEvents;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      element.classList.add('is-revealed');
      observer.disconnect();
    }, { rootMargin: '100px 0px', threshold: 0 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} {...pointerEvents} className={`lp-reveal ${className ?? ''}`} style={{'--reveal-delay': `${delay}s`} as CSSProperties}>{children}</div>;
}

function SectionIntro({
  eyebrow,
  title,
  text,
  align = "left",
}: {
  eyebrow: string;
  title: ReactNode;
  text: string;
  align?: "left" | "center";
}) {
  return (
    <Reveal className={`section-intro section-intro--${align}`}>
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      <p>{text}</p>
    </Reveal>
  );
}

function BrandPair({ blue, teal, light = false }: { blue: string; teal: string; light?: boolean }) {
  return (
    <span className={`highlight-pair${light ? " highlight-pair--light" : ""}`}>
      <span className="highlight-blue">{blue}</span>{" "}
      <span className="highlight-teal">{teal}</span>
    </span>
  );
}

function ProductMockup() {
  const reduceMotion = useReducedMotion();
  const columns = [
    {
      title: "Novos",
      count: 24,
      color: "blue",
      candidates: ["Beatriz Souza", "Gabriel Lima", "Camila Duarte"],
    },
    {
      title: "Triagem",
      count: 12,
      color: "teal",
      candidates: ["André Martins", "Juliana Costa", "Pedro Azevedo"],
    },
    {
      title: "Entrevista",
      count: 6,
      color: "green",
      candidates: ["Larissa Rocha", "Rafael Nunes"],
    },
  ];

  return (
    <motion.div
      className="product-scene"
      initial={false}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.9, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="scene-glow" />
      <div className="product-window">
        <div className="window-bar">
          <WindowControls/>
          <span className="window-address">carreiras.suaempresa.com.br</span>
          <ShieldCheck size={16} aria-hidden="true" />
        </div>
        <div className="app-shell">
          <aside className="app-sidebar" aria-label="Representação do menu da plataforma">
            {/* The icon is served directly because this Worker does not use Next's image optimizer. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="app-sidebar__mark" src="/favicon.svg" alt="" width={46} height={46} />
            <span className="side-item side-item--active"><PanelTop size={17} /></span>
            <span className="side-item"><BriefcaseBusiness size={17} /></span>
            <span className="side-item"><UsersRound size={17} /></span>
            <span className="side-item"><BarChart3 size={17} /></span>
          </aside>
          <div className="app-content">
            <div className="app-heading">
              <div>
                <span>Processo seletivo</span>
                <strong>Analista de Customer Success</strong>
              </div>
              <button type="button" tabIndex={-1}>+ Candidato</button>
            </div>
            <div className="pipeline">
              {columns.map((column, index) => (
                <div className="pipeline-column" key={column.title}>
                  <div className="pipeline-title">
                    <span className={`status-dot status-dot--${column.color}`} />
                    <strong>{column.title}</strong>
                    <em>{column.count}</em>
                  </div>
                  {column.candidates.map((candidate, candidateIndex) => (
                    <ViewportMotion
                      className="candidate-card"
                      key={candidate}
                      animate={reduceMotion ? undefined : { y: [0, -3, 0, 2, 0] }}
                      transition={{
                        duration: 7.5 + candidateIndex * 0.65,
                        repeat: Infinity,
                        delay: index * 0.45 + candidateIndex * 0.35,
                        ease: "easeInOut",
                      }}
                    >
                      <span className={`candidate-avatar avatar-${index}-${candidateIndex}`} />
                      <span>
                        <strong>{candidate}</strong>
                        <small>{index === 0 ? "Currículo recebido" : index === 1 ? "92% de aderência" : "WhatsApp enviado"}</small>
                      </span>
                    </ViewportMotion>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <ViewportMotion
        className="floating-card floating-card--whatsapp"
        animate={reduceMotion ? undefined : { x: [0, 14, -7, 18, 0], y: [0, -19, 7, -11, 0] }}
        transition={{ duration: 7.8, repeat: Infinity, ease: "easeInOut" }}
      >
        <span className="floating-icon"><MessageCircle size={20} /></span>
        <span><small>Entrevista enviada</small><strong>WhatsApp conectado</strong></span>
      </ViewportMotion>

      <ViewportMotion
        className="floating-card floating-card--match"
        animate={reduceMotion ? undefined : { x: [0, -16, 8, -12, 0], y: [0, 15, -9, 10, 0] }}
        transition={{ duration: 8.6, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
      >
        <span className="match-value" role="img" aria-label="92% de aderência"><span aria-hidden="true">92%</span></span>
        <span><small>Aderência à vaga</small><strong>Perfil recomendado</strong></span>
      </ViewportMotion>
    </motion.div>
  );
}

const FaqList = memo(function FaqList({ multiple = false }: { multiple?: boolean }) {
  const [openFaqs, setOpenFaqs] = useState([0]);
  return (
          <div className="faq-list">
            {faqs.map((faq, index) => {
              const isOpen = openFaqs.includes(index);
              return (
                <div className={`faq-item ${isOpen ? "faq-item--open" : ""}`} key={faq.question}>
                  <button type="button" aria-expanded={isOpen} aria-controls={`faq-answer-${index}`} onClick={() => setOpenFaqs((current) => isOpen ? current.filter((item) => item !== index) : multiple ? [...current, index] : [index])}>
                    <span>{faq.question}</span><ChevronDown />
                  </button>
                  <div id={`faq-answer-${index}`} className={`faq-answer ${isOpen ? "is-open" : ""}`} aria-hidden={!isOpen}>
                    <div><p>{faq.answer}</p></div>
                  </div>
                </div>
              );
            })}
          </div>
  );
});

export default function LandingPage({ people = false, peopleHero }: { people?: boolean; peopleHero?: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const [annualBilling, setAnnualBilling] = useState(true);
  const { theme, changeTheme } = useThemePreference();
  useEffect(() => {
    if (window.location.hash.startsWith("#error=") && window.location.hash.includes("error_code=otp_expired")) {
      window.location.replace("/confirmar-email");
    }
  }, []);
  useEffect(() => {
    const carousel = document.querySelector<HTMLElement>(".landing-page .capability-carousel");
    if (!carousel || !("IntersectionObserver" in window)) return;
    let inView = false;
    const update = () => { carousel.dataset.paused = String(!inView || document.hidden); };
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; update(); }, {rootMargin:"80px"});
    observer.observe(carousel);
    document.addEventListener("visibilitychange", update);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", update); };
  }, []);

  const pageRef = useRef<HTMLElement>(null);
  const [activeSection, setActiveSection] = useState("");
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const page = pageRef.current;
    if (!people || !page) return;
    const sections = Array.from(page.querySelectorAll<HTMLElement>("section[id]"));
    const steps = Array.from(page.querySelectorAll(".step-card"));
    let frame = 0;
    function update() {
      frame = 0;
      const line = window.innerHeight * .48;
      const section = sections.find((element) => {
        const rect = element.getBoundingClientRect();
        return rect.top <= line && rect.bottom > line;
      });
      setActiveSection(section ? "#" + section.id : "");
      const positions = steps.map((step) => step.getBoundingClientRect().top);
      const activationLine = window.innerHeight * .72;
      const sharedRow = positions.length > 1 && Math.abs(positions[0] - positions[1]) < 2;
      setActiveStep(positions.filter((top, index) => top <= activationLine - (sharedRow ? index * window.innerHeight * .14 : 0)).length);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const resize = new ResizeObserver(schedule);
    resize.observe(page);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [people]);

  const closeMenu = () => setMenuOpen(false);
  return (
    <main ref={pageRef} className={people ? "landing-page landing-people" : "landing-page"}>
      <header className="site-header">
        <div className="container nav-wrap">
          <a className="brand" href="#inicio" aria-label="JobForged — início">
            { }
            <BrandAsset src="/brand/jobforged-logo-primary.svg" alt="JobForged" width={636} height={184} fetchPriority="high" />
          </a>
          <nav className="desktop-nav" aria-label="Navegação principal">
            {navItems.map((item) => <a key={item.href} href={item.href} aria-current={activeSection === item.href ? "location" : undefined}>{item.label}</a>)}
          </nav>
          <ThemeSelector theme={theme} onChange={changeTheme} />
          <Link className="header-login jf-action jf-action--secondary" href="/login"><LogIn aria-hidden="true" />Entrar</Link>
          <button
            className="menu-button"
            type="button"
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((value) => !value)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
        {menuOpen && (
          <motion.nav
            className="mobile-nav"
            aria-label="Navegação para dispositivos móveis"
            initial={people && reduceMotion ? false : { opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {navItems.map((item) => <a key={item.href} href={item.href} aria-current={activeSection === item.href ? "location" : undefined} onClick={closeMenu}>{item.label}</a>)}
            <Link className="button button--ghost jf-action jf-action--secondary" href="/login" onClick={closeMenu}>Entrar</Link>
          </motion.nav>
        )}
      </header>

      {!people && <a
        className="floating-whatsapp-cta"
        href={WHATSAPP_URL}
        target="_blank"
        rel="noreferrer"
        aria-label="Solicitar demonstração pelo WhatsApp"
      >
        <span><MessageCircle aria-hidden="true" /></span>
        <strong>Solicitar demonstração</strong>
      </a>}

      <section className="hero" id="inicio">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-orb hero-orb--two" aria-hidden="true" />
        <div className="container hero-layout">
          <motion.div
            className="hero-copy"
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          >
            {people && <span className="eyebrow radar-hero-eyebrow">Recrutamento com contexto humano</span>}
            <h1>{people ? <>Recrutar é conhecer <em>pessoas.</em></> : <>Recrute com a <BrandPair blue="sua" teal="marca." /><br />Contrate com inteligência.</>}</h1>
            <p className="hero-lead">
              {people ? "A JobForged organiza o processo seletivo para você enxergar o que realmente importa em cada pessoa." : "Conheça a JobForged, plataforma ATS de recrutamento e seleção para PMEs que buscam processos mais organizados e uma experiência com a sua marca."}
            </p>
            <div className="hero-actions">
              {people ? <DemoLink href={WHATSAPP_URL} /> : <a className="button button--primary jf-action jf-action--primary" href={WHATSAPP_URL} target="_blank" rel="noreferrer">Quero uma demonstração <ArrowRight size={19} /></a>}
              {people ? <a className="button button--ghost jf-action jf-action--secondary" href="#radar-humano">Explorar a experiência <ArrowRight aria-hidden="true" size={17} /></a> : <a className="button button--ghost jf-action jf-action--secondary" href="#como-funciona"><span className="play-dot">▶</span> Ver como funciona</a>}
            </div>
          </motion.div>
          {people ? peopleHero : <ProductMockup />}
        </div>
        {!people && <div className="container capability-carousel" role="region" aria-label="Capacidades da JobForged">
          <div className="capability-track">
            {[false, true].map((duplicate) => (
              <div className="capability-set" aria-hidden={duplicate || undefined} key={String(duplicate)}>
                {capabilityTags.map(({ icon: Icon, label }) => (
                  <span className="capability-tag" key={label}>
                    <Icon aria-hidden="true" />
                    {label}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>}
      </section>

      <section className="problem-section" id="produto">
        <div className="container problem-layout">
          <Reveal className="problem-copy">
            <span className="eyebrow">Menos ruído. Mais qualidade.</span>
            <h2>{people ? "O currículo abre a conversa. O contexto melhora a decisão." : <>Menos ferramentas. <BrandPair blue="Mais" teal="controle." /> Uma contratação melhor.</>}</h2>
            <p>{people ? "Acompanhe vagas, candidaturas e entrevistas em um só lugar. Sua equipe sabe o que já descobriu sobre cada pessoa e o que precisa perguntar na próxima conversa." : "Vagas, currículos, conversas e decisões ficam no mesmo fluxo. Seu RH trabalha com clareza e reduz o retrabalho."}</p>
          </Reveal>
          <Reveal className="solution-card" delay={0.12}>
            <div className="solution-card__top">
              <span className="solution-icon"><Sparkles /></span>
              <span>Um processo conectado</span>
            </div>
            <h3>Do currículo à decisão, tudo avança no mesmo lugar.</h3>
            <p>{people ? "Organize a avaliação, acompanhe as entrevistas e registre as decisões da equipe." : "O agente organiza os perfis. O WhatsApp conduz a conversa. Seu RH mantém a decisão."}</p>
            <div className="solution-flow" aria-label="Fluxo de recrutamento JobForged">
              <span><BriefcaseBusiness /><small>Receba</small><strong>Vagas e currículos</strong></span>
              <span><Bot /><small>{people ? "Avalie" : "Priorize"}</small><strong>{people ? "Perfis e critérios" : "Triagem por IA"}</strong></span>
              <span><MessageCircle /><small>Avance</small><strong>{people ? "Entrevistas e decisões" : "Pelo WhatsApp"}</strong></span>
            </div>
          </Reveal>
        </div>
      </section>

      {people ? <section className="people-story" aria-labelledby="pessoas-candidatas">
        <div className="container people-story-layout">
          <div className="people-photo" {...spotlightEvents}><BrandAsset src="/landing-pessoas/entrevista.webp" alt="Recrutadora escuta um candidato durante uma entrevista presencial" width={1200} height={800}/></div>
          <div className="people-story-copy">
            <p className="eyebrow">Experiência da pessoa candidata</p>
            <h2 id="pessoas-candidatas">Cada candidatura começa com uma expectativa.</h2>
            <p>Uma vaga bem descrita ajuda a pessoa a decidir se vale dar o próximo passo. Com a página de carreiras da sua empresa, ela encontra as oportunidades e se candidata no mesmo lugar.</p>
            <a className="jf-action jf-action--secondary" href="#white-label">Conheça a página de carreiras <ArrowRight aria-hidden="true"/></a>
          </div>
        </div>
      </section> : <section className="whatsapp-section">
        <div className="container whatsapp-layout">
          <Reveal className="phone-area">
            <div className="phone-glow" />
            <PhoneFrame className="phone" label="Prévia da entrevista pelo WhatsApp">
              <div className="chat-head">
                <span className="chat-avatar"><MessageCircle /></span>
                <span><strong>Sua Empresa Jobs</strong><small>online</small></span>
              </div>
              <div className="chat-body">
                <div className="chat-date">Hoje</div>
                <div className="chat-bubble chat-bubble--bot">Olá, Marina! 👋 Para concluir sua candidatura, pode enviar seu currículo em PDF?</div>
                <div className="chat-file"><span><FileText /></span><div><strong>Curriculo_Marina.pdf</strong><small>Documento enviado</small></div><CircleCheck /></div>
                <div className="chat-bubble chat-bubble--bot">Currículo recebido! Você foi aprovada para a próxima fase. Podemos agendar sua entrevista para 28/08 às 14h?</div>
                <div className="chat-bubble chat-bubble--user">Sim, confirmado! 😊</div>
                <div className="chat-options"><span>Ver agendamento</span><span>Adicionar à agenda</span></div>
              </div>
            </PhoneFrame>
            <ViewportMotion
              className="phone-status"
              animate={reduceMotion ? undefined : { x: [0, 9, -5, 7, 0], y: [0, -12, 5, -8, 0] }}
              transition={{ repeat: Infinity, duration: 7.4, ease: "easeInOut" }}
            >
              <CircleCheck /><span><strong>Resposta registrada</strong><small>Perfil atualizado no ATS</small></span>
            </ViewportMotion>
            <ViewportMotion
              className="phone-quality"
              animate={reduceMotion ? undefined : { x: [0, -10, 6, -7, 0], y: [0, 9, -6, 11, 0] }}
              transition={{ repeat: Infinity, duration: 8.2, ease: "easeInOut", delay: 0.6 }}
            >
              <Bot /><span><strong>Agente de triagem</strong><small>Currículo analisado no WhatsApp</small></span>
            </ViewportMotion>
          </Reveal>
          <Reveal className="whatsapp-copy" delay={0.1}>
            <span className="eyebrow eyebrow--light">Agente de triagem no WhatsApp</span>
            <h2><BrandPair blue="Triamos" teal="e organizamos" light /> cada candidato.<br />Seu RH decide.</h2>
            <p>Nosso agente recebe o currículo, coleta respostas e organiza a aderência do perfil. Tudo chega ao ATS pronto para o RH avaliar.</p>
            <div className="whatsapp-benefits">
              <span><FileText /> Currículo recebido no WhatsApp</span>
              <span><Bot /> Aderência organizada pela IA</span>
              <span><SquareKanban /> Próxima etapa registrada no ATS</span>
            </div>
          </Reveal>
        </div>
      </section>}

      <section className="steps-section" id="como-funciona">
        <div className="container">
          <SectionIntro
            eyebrow="Da configuração à contratação"
            title={people ? "Da primeira candidatura à decisão em equipe." : <>Sua operação pronta em <BrandPair blue="3" teal="passos" /> claros.</>}
            text={people ? "Publique a vaga, acompanhe as conversas e registre os motivos da decisão." : "Nós configuramos a base. Seu RH publica, acompanha e decide."}
            align="center"
          />
          <div className="steps-grid" data-step={people ? activeStep : undefined}>
            <Reveal className="step-card">
              <span className="step-number">01</span><Paintbrush />
              <span className="step-outcome">Marca própria</span>
              <h3>Personalize sua operação</h3>
              <p>Aplicamos sua marca, domínio e etapas ao processo.</p>
              {people && <details className="people-step"><summary>O que configurar</summary><p>Comece pelo nome, pelas cores e pelas informações que a pessoa candidata verá na página de carreiras.</p></details>}
            </Reveal>
            <Reveal className="step-card" delay={0.1}>
              <span className="step-number">02</span><Bot />
              <span className="step-outcome">Triagem assistida</span>
              <h3>{people ? "Organize as candidaturas" : "Ative o agente de IA"}</h3>
              <p>{people ? "Acompanhe os perfis por etapa e reúna as informações antes da conversa." : "A IA organiza currículos e o WhatsApp coleta respostas."}</p>
              {people && <details className="people-step"><summary>O que acompanhar</summary><p>Consulte as candidaturas da vaga e registre o que a equipe ainda precisa esclarecer na entrevista.</p></details>}
            </Reveal>
            <Reveal className="step-card" delay={0.2}>
              <span className="step-number">03</span><BarChart3 />
              <span className="step-outcome">Decisão com contexto</span>
              <h3>Acompanhe e decida</h3>
              <p>Kanban, histórico e indicadores mantêm o RH no controle.</p>
              {people && <details className="people-step"><summary>O que registrar</summary><p>Reúna as observações da equipe e indique a próxima etapa da seleção no histórico da candidatura.</p></details>}
            </Reveal>
          </div>
        </div>
      </section>

      <section className="white-label-section" id="white-label">
        <div className="container white-label-layout">
          <Reveal className="white-label-copy">
            <span className="eyebrow">White label para sua empresa</span>
            <h2 className="brand-promise"><span className="brand-promise__sua">Sua</span> <span className="brand-promise__marca">marca,</span><br />com a <span className="brand-promise__nossa">nossa</span> <span className="brand-promise__tecnologia">tecnologia.</span></h2>
            <p>Uma experiência de recrutamento com a identidade da sua empresa.</p>
            <div className="check-grid">
              <span><Check /> Logo, cores e página de carreiras</span>
              <span><Check /> Domínio e comunicação próprios</span>
              <span><Check /> Jornada adaptada ao seu processo</span>
            </div>
            <a className="button button--blue jf-action jf-action--accent" href={WHATSAPP_URL} target="_blank" rel="noreferrer">Ver com minha marca <ArrowRight /></a>
          </Reveal>
          <Reveal className="personalization-scene" delay={0.12}>
            <ViewportMotion className="brand-studio-badge brand-studio-badge--white-label" aria-hidden="true"
              animate={reduceMotion ? undefined : { x: [0, -16, 8, -12, 0], y: [0, 15, -9, 10, 0] }}
              transition={{ duration: 8.6, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}>
              <span className="brand-studio-badge__icon"><LayoutTemplate /></span>
              <span><strong>White Label</strong><small>Exiba a sua marca</small></span>
            </ViewportMotion>
            <div className="product-window personalization-window brand-studio-window">
              <div className="window-bar">
                <WindowControls/>
                <span className="window-address">carreiras.suaempresa.com.br</span>
                <ShieldCheck size={16} aria-hidden="true" />
              </div>
              <div className="brand-studio">
                <aside className="brand-studio__sidebar" aria-label="Menu do portal">
                  <span className="brand-studio__sidebar-mark">S</span>
                  <i><PanelTop /></i>
                  <i><BriefcaseBusiness /></i>
                  <i className="is-active"><Paintbrush /></i>
                  <i><BarChart3 /></i>
                </aside>
                <div className="brand-studio__panel">
                  <span className="brand-studio__eyebrow"><Paintbrush /> Identidade da sua marca</span>
                  <div className="brand-studio__company"><b>S</b><span><strong>Sua empresa</strong></span></div>
                  <small className="brand-studio__palette-label">Sua paleta de cores</small>
                  <div className="brand-studio__swatches" aria-label="Cores da marca"><i /><i /><i /></div>
                  <span className="brand-studio__domain">jobs.suaempresa | jobforged.suaempresa</span>
                </div>
                <div className="brand-studio__preview">
                  <div className="brand-studio__nav"><span><b>S</b> Sua empresa</span><small>Vagas&nbsp;&nbsp; Cultura</small></div>
                  <div className="brand-studio__hero"><span>TRABALHE CONOSCO</span><strong>Um time com espaço para você crescer.</strong><button type="button" tabIndex={-1}>Ver vagas <ArrowRight /></button></div>
                  <div className="brand-studio__cards"><span>Produto</span><span>Comercial</span><span>Operações</span></div>
                </div>
              </div>
            </div>
            <ViewportMotion className="brand-studio-badge brand-studio-badge--on-demand" aria-hidden="true"
              animate={reduceMotion ? undefined : { x: [0, 14, -7, 18, 0], y: [0, -19, 7, -11, 0] }}
              transition={{ duration: 7.8, repeat: Infinity, ease: "easeInOut" }}>
              <span className="brand-studio-badge__icon"><Sparkles /></span>
              <span><strong>Sob demanda</strong><small>Flexível para seu RS.</small></span>
            </ViewportMotion>
          </Reveal>
        </div>
      </section>

      {people && <section className="people-story people-story--team" aria-labelledby="pessoas-equipe">
        <div className="container people-story-layout">
          <div className="people-story-copy">
            <p className="eyebrow">Decisão em equipe</p>
            <h2 id="pessoas-equipe">Uma boa decisão começa antes da entrevista.</h2>
            <p>Alinhe os critérios com quem vai trabalhar com a pessoa contratada. Use o histórico e as anotações da candidatura para comparar o que foi observado e registrar o próximo passo.</p>
          </div>
          <div className="people-photo" {...spotlightEvents}><BrandAsset src="/landing-pessoas/decisao.webp" alt="Profissionais de diferentes idades discutem anotações reunidos à mesa" width={1200} height={800}/></div>
        </div>
      </section>}

      <section className="difference-section" id="diferenciais">
        <div className="container">
          <SectionIntro
            eyebrow="Três diferenciais. Um só processo."
            title={people ? "Veja onde a JobForged entra na rotina do RH." : <>Uma experiência mais <BrandPair blue="próxima" teal="e inteligente." /></>}
            text={people ? "Explore exemplos do produto e veja como o contexto acompanha a candidatura de uma etapa à outra." : "Identidade própria, conversas pelo WhatsApp e triagem assistida trabalhando de forma integrada."}
            align="center"
          />
          {people && <PeopleResourcePreview />}
          <div className="difference-grid">
            <Reveal className="difference-card difference-card--brand">
              <span className="difference-number">01</span>
              <Paintbrush />
              <h3>Sua marca em toda a jornada.</h3>
              <p>Logo, cores, domínio e portal de carreiras criam uma experiência realmente própria.</p>
              <div className="difference-visual difference-mini-brand">
                <span className="difference-visual__label"><ShieldCheck /> White label ativo</span>
                <div className="difference-brand-row"><i>S</i><span><strong>Sua Empresa</strong><small>Portal de carreiras personalizado</small></span></div>
                <em>carreiras.suaempresa.com.br</em>
              </div>
            </Reveal>
            <Reveal className="difference-card difference-card--whatsapp" delay={0.08}>
              <span className="difference-number">02</span>
              <MessageCircle />
              <h3>WhatsApp conectado ao processo.</h3>
              <p>Currículos, respostas e confirmações chegam pelo canal que o candidato já utiliza.</p>
              <div className="difference-visual difference-mini-chat">
                <span className="difference-visual__label"><MessageCircle /> Conversa integrada</span>
                <div className="difference-chat-bubble">Olá, Júlia! Envie seu currículo.</div>
                <div className="difference-chat-bubble difference-chat-bubble--reply">Currículo enviado <i>✓✓</i></div>
                <small className="difference-visual__status"><CircleCheck /> Resposta salva no ATS</small>
              </div>
            </Reveal>
            <Reveal className="difference-card difference-card--ai" delay={0.16}>
              <span className="difference-number">03</span>
              <Bot />
              <h3>Triagem por IA com contexto.</h3>
              <p>{people ? "Organize as evidências do currículo a partir dos critérios da vaga. Seu time conduz a avaliação." : "O agente lê cada perfil, organiza a aderência e destaca quem merece atenção primeiro."}</p>
              <div className="difference-visual difference-mini-score">
                <span className="difference-visual__label"><Sparkles /> Agente de triagem</span>
                {people ? <div className="difference-score-row"><CircleCheck aria-hidden="true" /><span><b>Experiência em atendimento</b><small>Critério a explorar na entrevista</small></span></div> : <div className="difference-score-row"><strong>92%</strong><span><b>Alta aderência</b><small>Perfil recomendado</small></span></div>}
                {!people && <i><b /></i>}
                <small className="difference-visual__status"><FileText /> Currículo e respostas analisados</small>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="pricing-section" id="planos">
        <div className="container">
          <SectionIntro
            eyebrow="Planos para cada momento"
            title={<>Escolha o <BrandPair blue="plano" teal="ideal" /> para sua operação</>}
            text="Comece gratuitamente e evolua conforme sua necessidade de vagas, usuários e automações."
            align="center"
          />
          <div className="billing-toggle" role="group" aria-label="Período de cobrança">
            <button type="button" className={!annualBilling ? "is-active" : ""} aria-pressed={!annualBilling} onClick={() => setAnnualBilling(false)}>Mensal</button>
            <button type="button" className={annualBilling ? "is-active" : ""} aria-pressed={annualBilling} onClick={() => setAnnualBilling(true)}>Anual <span>2 meses grátis</span></button>
          </div>
          <div className="pricing-grid">
            <Reveal className="price-card price-card--free">
              <div className="plan-head"><span>Gratuito</span><small>Para conhecer a plataforma</small></div>
              <div className="plan-price"><strong>R$ 0</strong><span>para começar</span></div>
              <p>Uma base organizada para operações menores iniciarem com clareza.</p>
              <Link className="button button--ghost jf-action jf-action--secondary" href="/cadastro">Começar grátis <ArrowRight /></Link>
              <ul>
                <li><Check /> Até 2 vagas simultâneas</li>
                <li><Check /> 1 usuário recrutador</li>
                <li><Check /> Página básica de carreiras</li>
                <li><Check /> Kanban e histórico de candidatos</li>
                <li><Check /> Até 500 candidatos armazenados</li>
                <li><Check /> Portal geral JobForged</li>
              </ul>
            </Reveal>
            <Reveal className="price-card price-card--featured" delay={0.08}>
              <span className="plan-badge"><Clock3 /> Em breve</span>
              <div className="plan-head"><span>Básico</span><small>Para PMEs que querem mais controle</small></div>
              <div className="plan-price" key={people ? String(annualBilling) : undefined}><strong>R$ {plansById[annualBilling ? "basico-anual" : "basico-mensal"].price}</strong><span>{plansById[annualBilling ? "basico-anual" : "basico-mensal"].suffix}</span></div>
              {(annualBilling || people) && <small className="plan-equivalent" aria-hidden={people && !annualBilling ? true : undefined}>Economize R$ 40,00 por mês — R$ 480,00 por ano</small>}
              <p>{people ? "Recomendado para PMEs que querem organizar a avaliação e agilizar a triagem." : "O plano principal para organizar o recrutamento e acelerar a triagem."}</p>
              <button className="button button--primary jf-action jf-action--primary" type="button" disabled aria-label="Plano Básico indisponível: contratação em breve">Contratação em breve</button>
              <ul>
                <li><Check /> Até 5 vagas simultâneas</li>
                <li><Check /> 3 usuários</li>
                <li><Check /> Triagem por IA</li>
                <li><Check /> WhatsApp integrado</li>
                <li><Check /> Tudo do plano Gratuito</li>
              </ul>
            </Reveal>
            <Reveal className="price-card price-card--professional" delay={0.16}>
              <span className="plan-badge"><Clock3 /> Em breve</span>
              <div className="plan-head"><span>Profissional</span><small>Para operações estruturadas</small></div>
              <div className="plan-price" key={people ? String(annualBilling) : undefined}><strong>R$ {plansById[annualBilling ? "profissional-anual" : "profissional-mensal"].price}</strong><span>{plansById[annualBilling ? "profissional-anual" : "profissional-mensal"].suffix}</span></div>
              {(annualBilling || people) && <small className="plan-equivalent" aria-hidden={people && !annualBilling ? true : undefined}>Economize R$ 47,00 por mês — R$ 564,00 por ano</small>}
              <p>Mais vagas e usuários para equipes com maior volume de contratações.</p>
              <button className="button button--blue jf-action jf-action--accent" type="button" disabled aria-label="Plano Profissional indisponível: contratação em breve">Contratação em breve</button>
              <ul>
                <li><Check /> Até 15 vagas simultâneas</li>
                <li><Check /> 10 usuários</li>
                <li><Check /> Automações avançadas</li>
                <li><Check /> Experiência white label</li>
                <li><Check /> Tudo do plano Básico</li>
              </ul>
            </Reveal>
          </div>
          <p className="pricing-note"><ShieldCheck /> Básico e Profissional terão contratação e pagamento direto em breve. {people ? <a href="#contato">Agende uma demonstração para conhecer os planos.</a> : "Se quiser conversar antes, use o botão lateral de WhatsApp."}</p>
        </div>
      </section>

      <section className="faq-section" id="faq">
        <div className="container faq-layout">
          <Reveal className="faq-copy">
            <span className="eyebrow">Perguntas frequentes</span>
            <h2>O que você precisa saber antes de transformar o <BrandPair blue="seu" teal="recrutamento." /></h2>
            <p>Respostas diretas sobre personalização, triagem por IA, WhatsApp e operação da plataforma.</p>
          </Reveal>
          <FaqList multiple={people} />
        </div>
      </section>

      <section className="cta-section" id="contato">
        <div className="container">
          <Reveal className="cta-box" pointerEvents={people ? spotlightEvents : undefined}>
            <div className="cta-orb" aria-hidden="true" />
            {people && <div className="people-cta-spotlight" aria-hidden="true" />}
            <div className="cta-copy">
              <span className="eyebrow eyebrow--light">Pronto para contratar de um jeito melhor?</span>
              <h2>{people ? "Conheça a JobForged funcionando na sua operação." : <>Veja como a JobForged <BrandPair blue="simplifica" teal="processos" light /> sem simplificar a decisão.</>}</h2>
              <p>{people ? "Traga uma vaga ou um desafio do seu time. Na demonstração, você vê como organizar o processo e chegar à entrevista com mais contexto." : "Conheça o ATS white label que combina automações, critérios de seleção e suporte especializado para contratar com mais qualidade."}</p>
            </div>
            <div className="cta-actions">
              {people ? <DemoLink href={WHATSAPP_URL} final /> : <a className="jf-action jf-action--on-dark" href={WHATSAPP_URL} target="_blank" rel="noreferrer">Solicitar demonstração <ArrowRight /></a>}
              <span><ShieldCheck /> Demonstração personalizada e sem compromisso.</span>
            </div>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
