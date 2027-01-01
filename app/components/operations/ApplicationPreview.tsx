"use client";
import {useState} from 'react';
import {ActionButton} from '../ui';
import {ApplicationDialog} from './ApplicationDialog';
/** The real application UI with local-only, explicitly labelled demo transitions. */
export function ApplicationPreview({jobTitle,resumeRequired=true}:{jobTitle?:string;resumeRequired?:boolean}){
 const [open,setOpen]=useState(false),[resume,setResume]=useState(''),[accepted,setAccepted]=useState(false),[success,setSuccess]=useState(false);
 return <><ActionButton onClick={()=>{setOpen(true);setAccepted(false);setSuccess(false)}}>Candidatar-me</ActionButton><ApplicationDialog demo open={open} onClose={()=>setOpen(false)} candidate jobTitle={jobTitle} resumeName={resume} resumeRequired={resumeRequired} accepted={accepted} onConsent={setAccepted} success={success} onUpload={file=>{if(file){setResume(file.name);setAccepted(false)}}} onSubmit={()=>{if(accepted&&(!resumeRequired||resume))setSuccess(true)}} onRetry={()=>{}} onSignIn={()=>{}} onViewApplications={()=>setOpen(false)}/></>;
}
