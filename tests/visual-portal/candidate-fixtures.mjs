const states=new Map();
export async function candidateFixture(req,res){
 const id=req.headers['x-jbfd-fixture'];if(!id){res.statusCode=403;res.end('{}');return}
 const s=states.get(id)||{registered:false,confirmed:false,session:false,resume:null,applications:[],attempts:0,profileVersion:0,uploadAttempts:0};states.set(id,s);
 const path=new URL(req.url,'http://localhost').pathname;let raw='';for await(const c of req)raw+=c;const b=raw&&path!='/api/portal/resume'?JSON.parse(raw):{};
 const send=(data,status=200)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))};
 if(path==='/api/fixture'){if(b.prime){s.registered=true;s.confirmed=true;s.session=true}for(const flag of ['uploadDelay','applyDelay','uploadFailure','optionalResume','ambiguousApply'])if(b[flag]!==undefined)s[flag]=b[flag];if(b.logout)s.session=false;if(b.failAccount)s.failAccount=true;if(b.outage!==undefined)s.outage=b.outage;if(b.alternate!==undefined)s.alternate=b.alternate;return send(s)}
 if(path==='/api/auth/recover'){s.lastRecovery={slug:b.slug,portalOrigin:b.portalOrigin};return send({ok:true,message:'Se houver uma conta, você receberá as instruções.'})}
 if(path==='/api/auth/recovery/password'){
  if(b.tokenHash==='expired-synthetic-token'||(!b.tokenHash&&!s.recoveryBound))return send({code:'invalid_link',message:'Este link de recuperação expirou. Solicite outro.',linkVerified:false},401);
  if(b.tokenHash)s.recoveryBound=true;
  if(!b.otp)return send({requiresMfa:true,linkVerified:true,factors:[{id:'19000000-0000-4000-8000-000000000101',name:'Autenticador'}]},202);
  if(b.otp!=='123456')return send({code:'invalid_code',message:'O código não confere.',linkVerified:true},422);
  s.session=false;s.recoveryBound=false;return send({ok:true});
 }
 if(path==='/api/auth/candidate-sign-up'){s.registered=Boolean(b.acceptedTerms&&b.slug==='example'&&b.confirmPassword===b.password);return send({requiresConfirmation:true,message:'Confira seu e-mail para confirmar o cadastro.'},s.registered?200:400)}
 if(path==='/api/auth/confirmation/session'){s.confirmed=true;return send({ok:true})}
 if(path==='/api/auth/sign-in'){s.session=s.confirmed;return send({ok:s.session},s.session?200:403)}
 if(path==='/api/auth/sign-out'){if(b.expectedUserId&&b.expectedUserId!==('19000000-0000-4000-8000-00000000000'+(s.alternate?'2':'1')))return send({message:'A conta mudou. Confira o acesso atual.'},409);if(s.outage)return send({message:'Saída pendente.'},503);s.session=false;return send({ok:true,scope:'account'})}
 if(path==='/api/auth/session/status')return send({active:s.session},s.outage?503:s.session?200:401);
 if(path==='/api/auth/session')return send({authenticated:s.session,id:'19000000-0000-4000-8000-00000000000'+(s.alternate?'2':'1'),role:'candidate',email:s.alternate?'another@example.invalid':'journey@example.invalid',originSlug:'example'},s.outage?503:s.session?200:401);
 if(!s.session)return send({},401);
 if(path==='/api/account/credentials'&&b.operation==='password'){if(b.password!==b.confirmation)return send({},400);s.session=false;return send({ok:true})}
 if(path==='/api/company/invitations/context')return send({invitation:{company:'Empresa convite sintética',role:'member',status:'pending',expiresAt:new Date(Date.now()+3600000).toISOString()}});
 if(path==='/api/portal/account'){if(s.failAccount){s.failAccount=false;return send({message:'Não foi possível consultar sua conta.'},503)}return send({role:'candidate',fullName:'Pessoa Jornada',items:[],profile:{fullName:'Pessoa Jornada',version:s.profileVersion},resume:s.resume})}
 if(path==='/api/portal/resume'){s.uploadAttempts++;if(s.uploadDelay)await new Promise(r=>setTimeout(r,s.uploadDelay));if(s.uploadFailure){s.uploadFailure=false;return send({message:'Não foi possível enviar o currículo. Tente novamente.'},503)}if(req.headers['x-profile-version']!==String(s.profileVersion))return send({},409);s.profileVersion++;s.resume={name:decodeURIComponent(req.headers['x-file-name']||'curriculo.pdf'),id:'fixture',version:s.profileVersion};return send({ok:true})}
 if(path==='/api/portal/applications'){if(req.method==='POST'){s.attempts++;if(s.applyDelay)await new Promise(r=>setTimeout(r,s.applyDelay));if(!b.accepted||!s.resume&&!s.optionalResume)return send({},400);if(s.attempts===1)return send({message:'Serviço temporariamente ocupado. Tente novamente.'},503);if(s.ambiguousApply)return send([]);s.applications=[{id:'application-fixture',jobId:'fixture-job',title:'Vaga exemplo',company:'Empresa Jornada',stage:'Triagem',createdAt:new Date().toISOString()}]}return send(s.applications)}
 return send({},404);
}
