import type {Metadata} from 'next';
import HomeClient from '@/app/home/HomeClient';
import {activeOrganizationId,getHomeContext} from '@/app/home/service';
import '@/app/home/home.css';
export const metadata:Metadata={title:'JobForged | Home',description:'Visão geral da organização no painel JobForged.'};
export default async function HomePage(){return <HomeClient initialContext={await getHomeContext(activeOrganizationId)}/>}
