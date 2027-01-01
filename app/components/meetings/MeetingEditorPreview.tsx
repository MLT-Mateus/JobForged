"use client";
import {useState} from 'react';
import {ActionButton,InlineNotice} from '../ui';
import {MeetingEditorDialog} from './MeetingEditorDialog';
export function MeetingEditorPreview(){const [open,setOpen]=useState(false),[saved,setSaved]=useState(false);return <><ActionButton onClick={()=>setOpen(true)}>Testar criação de videochamada</ActionButton>{saved&&<InlineNotice>Formulário validado apenas neste exemplo. Nenhuma sala, convite ou agendamento foi criado.</InlineNotice>}<MeetingEditorDialog demo open={open} onClose={()=>setOpen(false)} onSave={()=>{setSaved(true);setOpen(false)}}/></>}
