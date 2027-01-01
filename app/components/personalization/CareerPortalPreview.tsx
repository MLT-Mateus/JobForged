"use client";
import {PortalAction} from "./PortalAction";
import {portalActions,portalDestinationHref} from "./portal-actions";
import {NavigationLink} from '../ui/NavigationLink';
import {followPortalAnchor} from './portal-anchor';
import {isPublicDestination} from '../../../shared/public-link.mjs';

/* eslint-disable @next/next/no-img-element */
import {PortalAccountSlot,PortalAccessLayout,PortalAccessRegion} from './PortalAccountChrome';
import {CandidateBrandProvider,useCandidateBrand} from './CandidateBrand';
import {AdaptiveNavigation} from '../ui/AdaptiveNavigation';
import {CommunicationBanner} from '../ui/CommunicationBanner';
import {ProportionalImage} from '../ui/ProportionalImage';
import {careerCopy} from './career-copy';
import {SiteFooter} from '../SiteFooter';
import {richTextPlain} from '../ui/rich-content';
import {RichContent} from '../ui/RichContent';
import {useState,type CSSProperties,type ReactNode} from 'react';
import {ArrowRight,BriefcaseBusiness,HeartHandshake,Lightbulb,MapPin,Sparkles,UsersRound} from 'lucide-react';
import {EmptyState,TextField,SelectField,StatusBadge} from '../ui';
import {portalMenu,portalFooter,portalWordmark} from './portal-chrome';
import {portalPresentation} from './portal-presentation';
import {careerDefaults,careerPhotoMasks,demoCareerJobs} from './career-defaults';
import {careerBrandColors} from './career-brand';
import type {Customization} from './personalization-types';
import './personalization.css';
import './career-portal.css';
export function CareerPortalPreview({data,theme,jobTitles,children,opportunities,onThemeChange,account,mode='preview'}:{opportunities?:ReactNode;account?:ReactNode;onThemeChange?:(theme:'light'|'dark')=>void;mode?:'preview'|'public';data:Customization;theme:'light'|'dark';jobTitles?:string[];children?:ReactNode}){
 const actions=portalActions(data);
 const presentation=portalPresentation(data.portal),wordmark=portalWordmark(data,theme);
 const inheritedBrand=useCandidateBrand();
 const footer=portalFooter(data),safeFooter={...footer,links:footer.links.filter(l=>isPublicDestination(l.href)),phoneUrl:footer.phoneUrl&&isPublicDestination(footer.phoneUrl)?footer.phoneUrl:''};
 const brandImage=wordmark||(theme==='dark'?'/brand/jobforged-logo-primary-dark.svg':'/brand/jobforged-logo-primary.svg');
 const [query,setQuery]=useState(''),[area,setArea]=useState('all'),[city,setCity]=useState('all');
 const jobs=mode==='public'?[]:jobTitles===undefined?demoCareerJobs:jobTitles.map(title=>({title,area:'Oportunidades',location:'Consulte a descrição',level:'',description:'Vaga demonstrativa da organização. As informações completas estarão disponíveis no cadastro de vagas.'}));
 const shown=jobs.filter(j=>(!data.portal.showDepartments||area==='all'||area===j.area)&&(!data.portal.showLocations||city==='all'||city===j.location)&&(!data.structure.showSearch||`${j.title} ${j.area} ${j.location}`.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR').includes(query.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR'))));
 const brand=careerBrandColors(data),wide=data.portal.layout==='panorama';
 const cover=data.backgrounds.coverImage,panorama=data.portal.coverImage;
 const hero=wide?(panorama||careerDefaults.banner):(cover||careerDefaults.image);
 const compact=wide?(cover||careerDefaults.image):undefined;
 const heroMasks=brand.custom&&!(wide?panorama:cover)?careerPhotoMasks(hero):undefined;
 const compactMasks=brand.custom&&compact&&!cover?careerPhotoMasks(compact):undefined;
 const bannerSlides=data.banners.filter(b=>b.status==='Ativo'&&b.placement!=='Home'&&(b.image||b.id==='default-culture')).slice().sort((a,b)=>a.order-b.order).map(b=>({id:b.id,title:richTextPlain(b.title)||'Destaque da empresa',description:'',image:b.image||careerDefaults.cultureBanner,masks:brand.custom&&!b.image?careerPhotoMasks(careerDefaults.cultureBanner):undefined,link:portalDestinationHref(data,b.link),actionLabel:richTextPlain(b.buttonText)||'Saiba mais',duration_seconds:8}));
 const copy=(key:string,fallback:string)=><RichContent value={data.portal.content?.[key]??fallback}/>;
 const headline=data.portal.headline;
 const intro=data.portal.introduction;
 const availableLink=(href:string)=>portalDestinationHref(data,href)||'';
 const menuLinks=portalMenu(data).map((link,i)=><NavigationLink key={i} href={availableLink(link.href)}>{link.label}</NavigationLink>);
 safeFooter.links=safeFooter.links.map(link=>({...link,href:availableLink(link.href)}));
 return <CandidateBrandProvider value={{data,theme,home:inheritedBrand?.home??'#inicio',slug:inheritedBrand?.slug,changeTheme:onThemeChange}}><PortalAccessLayout><div onClick={followPortalAnchor} className="mock-portal jf-career-portal" data-photo-brand={brand.custom?"custom":undefined} style={{"--jf-photo-primary":brand.primary,"--jf-photo-secondary":brand.secondary,backgroundImage:data.backgrounds.portalImage?`url(${data.backgrounds.portalImage})`:undefined} as CSSProperties} data-layout={data.portal.layout||'classico'} data-image={presentation.showImage?'visible':'hidden'} data-jobs-layout={presentation.jobsLayout}>
 {data.structure.showHeader?<header data-position={data.portal.headerPosition??"floating"}><div className="jf-public-header-inner"><div className="jf-career-brand" data-logo-support={theme==='dark'&&!!wordmark&&!data.assets.logoDark?.url?'light':undefined}><img src={brandImage} alt={wordmark?data.shortName:'JobForged'}/></div><AdaptiveNavigation label="Navegação da página de carreiras">{menuLinks}</AdaptiveNavigation><div className="jf-career-header-actions"><PortalAccountSlot>{account}</PortalAccountSlot></div></div></header>:<div className="jf-career-theme-float"><PortalAccountSlot>{account}</PortalAccountSlot></div>}
 <PortalAccessRegion/>

 <main><section id="inicio" className="mock-hero jf-career-hero"><div className="mock-hero__copy"><span className="jf-career-eyebrow"><Sparkles size={15}/>{copy("eyebrow",careerCopy.eyebrow)}</span><h1><RichContent value={headline}/></h1><p><RichContent value={intro}/></p><div className="jf-career-hero-actions"><PortalAction className="jf-action jf-action--primary" href={portalDestinationHref(data,actions.primary)}><RichContent value={data.portal.buttonText||'Explorar oportunidades'}/><ArrowRight size={16}/></PortalAction><PortalAction className="jf-action jf-action--secondary jf-career-culture-link" href={portalDestinationHref(data,actions.culture)}><UsersRound size={16}/>{copy("cultureLink",careerCopy.cultureLink)}</PortalAction></div><div className="jf-career-hero-note"><UsersRound size={16}/><span>{copy("heroNote",careerCopy.heroNote)}</span></div></div>{presentation.showImage&&<div className="mock-hero__visual"><ProportionalImage src={hero} compactSrc={compact} masks={heroMasks} compactMasks={compactMasks} alt={presentation.imageAlt} position={data.backgrounds.position}/>{presentation.showPhotoNotes&&<><span className="jf-career-photo-note"><HeartHandshake size={20}/><span>{copy("photoTitle",careerCopy.photoTitle)}<strong>{copy("photoSubtitle",careerCopy.photoSubtitle)}</strong></span></span><span className="jf-career-photo-chip"><Sparkles size={18}/>{copy("photoChip",careerCopy.photoChip)}</span></>}</div>}</section>
 {presentation.showHighlights&&<section id="destaques" className="jf-career-highlights" aria-label="Nossa forma de trabalhar">{[[UsersRound,"Pessoas","no centro das decisões"],[Lightbulb,"Boas ideias","ganham espaço para crescer"],[HeartHandshake,"Conexões","com respeito e confiança"],[BriefcaseBusiness,"Novos caminhos","para diferentes trajetórias"]].map(([Icon,title,text],index)=>{const HighlightIcon=Icon as typeof UsersRound;return <div key={String(title)}><HighlightIcon size={22}/><span><strong>{copy(`highlight${index}Title`,String(title))}</strong><small>{copy(`highlight${index}Text`,String(text))}</small></span></div>})}</section>}
 {data.structure.showBanners&&bannerSlides.length>0&&<div id="banners" className="jf-career-banner-region"><CommunicationBanner format="company" label="Destaques da empresa" items={bannerSlides}/></div>}

 <section className="jf-career-opportunities" id={'vagas'}><div className="jf-career-section-head"><div><span className="jf-career-eyebrow">{copy("opportunitiesEyebrow",careerCopy.opportunitiesEyebrow)}</span><h2>{copy("opportunitiesTitle","Oportunidades para fazer parte.")}</h2></div><p>{copy("opportunitiesDescription",careerCopy.opportunitiesDescription)}</p></div>{mode==='preview'&&<p className="jf-career-demo-notice">Vagas de exemplo. A prévia não recebe candidaturas.</p>}
 {opportunities}{!opportunities&&jobs.length>0&&<div className="jf-career-search">{data.structure.showSearch&&<TextField label="Buscar oportunidade" type="search" placeholder="Cargo, área ou palavra-chave" value={query} onChange={e=>setQuery(e.target.value)}/>}{data.portal.showDepartments&&<SelectField label="Área de atuação" value={area} onValueChange={setArea} options={[{value:'all',label:'Todas as áreas'},...Array.from(new Set(jobs.map(j=>j.area))).map(value=>({value,label:value}))]}/>} {data.portal.showLocations&&<SelectField label="Cidade" value={city} onValueChange={setCity} options={[{value:'all',label:'Todas as cidades'},...Array.from(new Set(jobs.map(j=>j.location))).map(value=>({value,label:value}))]}/>}</div>}
 {mode==='preview'&&<div className="jf-career-results" role="status">{shown.length} {shown.length===1?'oportunidade encontrada':'oportunidades encontradas'} <StatusBadge>Exemplo</StatusBadge></div>}
 {!opportunities&&(shown.length?<div className="jf-career-jobs">{shown.map((job,i)=><article key={`${job.title}-${i}`}><div className="jf-career-job-meta"><BriefcaseBusiness size={22}/><span>{data.portal.showDepartments?job.area:'Oportunidade'}</span><StatusBadge>Exemplo</StatusBadge></div><h3>{job.title}</h3><p className="jf-career-job-description">{job.description}</p><div className="jf-career-job-location">{data.portal.showLocations&&<span><MapPin size={14}/>{job.location}</span>}{job.level&&<span><BriefcaseBusiness size={14}/>CLT · {job.level}</span>}</div><details><summary className="jf-action jf-action--secondary">Conhecer oportunidade<ArrowRight size={14}/></summary><p>{job.description}</p><p>Exemplo de vaga. Publique uma vaga para receber candidaturas.</p></details></article>)}</div>:<EmptyState icon={BriefcaseBusiness} variant="compact" title={jobs.length?'Nenhuma oportunidade encontrada':<RichContent value={data.portal.emptyStateTitle}/>} description={jobs.length?'Tente outro termo ou escolha uma área diferente.':<RichContent value={data.portal.emptyStateDescription}/>}/>)}
 </section> {presentation.showCulture&&<section className="jf-career-culture" id={'cultura'}><div><span className="jf-career-eyebrow">{copy("cultureEyebrow",careerCopy.cultureEyebrow)}</span><h2>{copy("cultureTitle","Gente boa constrói junto.")}</h2><p><RichContent value={data.portal.about||careerDefaults.about}/></p></div><div className="jf-career-values">{[[HeartHandshake,'Respeito em cada encontro','Escuta, confiança e espaço para ser você.'],[Lightbulb,'Ideias que encontram espaço','Curiosidade para aprender e liberdade para contribuir.'],[UsersRound,'Crescimento compartilhado','Desafios reais, troca de conhecimento e parceria.']].map(([Icon,title,text],index)=>{const ValueIcon=Icon as typeof UsersRound;return <article key={String(title)}><ValueIcon aria-hidden="true"/><h3>{copy(`value${index}Title`,String(title))}</h3><p>{copy(`value${index}Text`,String(text))}</p></article>})}</div></section>}
{children}{presentation.showInvitation&&<section id="convite" className="jf-career-invitation"><h2>{copy("invitationTitle","Seu jeito de pensar pode somar ao nosso.")}</h2><p>{copy("invitationDescription","Cada trajetória traz uma perspectiva nova. Explore as oportunidades e encontre o próximo capítulo da sua história.")}</p><PortalAction className="jf-action jf-action--secondary" href={portalDestinationHref(data,actions.invitation)}>{copy("invitationButton",careerCopy.invitationButton)}<ArrowRight size={16}/></PortalAction></section>}</main>
 {data.structure.showFooter&&<SiteFooter publicLinksOnly id={'contato'} name={wordmark?data.shortName:'JobForged'} brandLabel={!wordmark&&data.shortName!=='JobForged'?data.shortName:undefined} poweredBy={data.structure.showPoweredBy} themedLogo={false} theme={theme} style={{'--footer-background':'var(--cp-footer-bg)','--footer-text':'var(--cp-footer-text)','--footer-muted':'var(--cp-footer-text)','--footer-link':'var(--cp-footer-link-hover)','--jf-nav-link-interaction':'var(--cp-footer-link-hover)','--jf-nav-link-hover-bg':'var(--cp-footer-link-hover-bg)'} as import('react').CSSProperties} socialLinks={[...(data.portal.socialLinkedin&&isPublicDestination(data.portal.socialLinkedin)?[{label:'LinkedIn',href:data.portal.socialLinkedin}]:[]),...(data.portal.socialInstagram&&isPublicDestination(data.portal.socialInstagram)?[{label:'Instagram',href:data.portal.socialInstagram}]:[])]} logo={brandImage} logoSupport={theme==='dark'&&!!wordmark&&!data.assets.logoDark?.url} data={safeFooter}/>}
 </div></PortalAccessLayout></CandidateBrandProvider>;
}
