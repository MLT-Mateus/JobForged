import importlib.util,unittest,json,io,sys
from contextlib import redirect_stdout
from types import SimpleNamespace
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).parents[1]/'scripts/security'))
spec=importlib.util.spec_from_file_location('domains',Path(__file__).parents[1]/'scripts/security/reconcile-test-domains.py');module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
class DomainTest(unittest.TestCase):
 def test_exact_ownership_and_target(self):
  row={'hostname':'careers.example.com','verification_token':'a'*64}
  def dns(host,kind):return {'A':[module.TARGET],'AAAA':[],'TXT':['jobforged-verification='+'a'*64]}[kind]
  with patch.object(module,'records',side_effect=dns):self.assertTrue(module.valid_proof(row))
  with patch.object(module,'records',return_value=['203.0.113.1']):self.assertFalse(module.valid_proof(row))
  self.assertFalse(module.valid_proof({'hostname':'jobforged.com','verification_token':'x'}))
 def test_test_routes_keep_api_gateway(self):
  labels=module.labels_for(['careers.example.com'],'jbfd-test-ingress')
  self.assertIn('jbfd-test-security-api@docker',labels.values());self.assertNotIn('jbfd-live',str(labels))
 def test_candidate_requires_https_and_version_guard(self):
  candidate={'company_id':'61000000-0000-4000-8000-000000000011','hostname':'new.example.invalid','verification_token':'a'*64,'version':4,'operational_status':'active'}
  for ready in [False,True]:
   statements=[]
   def query(statement):
    statements.append(statement)
    if statement.startswith('select'):
     if 'from public.company_domains d' in statement:return '[]'
     if 'from app_private.company_domain_requests d' in statement:return json.dumps([candidate])
     return json.dumps([candidate['hostname']])
    return ''
   def command(args,input=None):
    if args[:2]==['docker','inspect']:
     if args[2]==module.NAME:return json.dumps([{'Config':{'Labels':module.labels_for([candidate['hostname']],'jbfd-test-ingress')}}])
     return json.dumps([{'Config':{'Labels':{'traefik.docker.network':'jbfd-test-ingress'},'Image':'ghcr.io/mlt-mateus/jobforged:'+'a'*40}}])
    raise AssertionError('Unexpected route/container mutation')
   with patch.object(module,'sql',side_effect=query),patch.object(module,'run',side_effect=command),patch.object(module.subprocess,'run',return_value=SimpleNamespace(returncode=0)),patch.object(module,'valid_proof',return_value=True),patch.object(module,'tls_ready',return_value=ready),redirect_stdout(io.StringIO()):module.reconcile()
   activation=[s for s in statements if s.startswith('do $$')]
   self.assertEqual(len(activation),int(ready))
   if ready:
    self.assertIn('version=4',activation[0]);self.assertIn('current_v,0)<>r.current_version',activation[0]);self.assertIn('for update',activation[0])
class DomainReportTest(unittest.TestCase):
 def test_report_only_reads_test_state_and_never_emits_proofs(self):
  report_spec=importlib.util.spec_from_file_location('domain_report',Path(__file__).parents[1]/'scripts/security/report-test-domains.py')
  report_module=importlib.util.module_from_spec(report_spec);report_spec.loader.exec_module(report_module)
  proof='a'*64
  row={'hostname':'job.hitori.agency','verification_token':proof,'status':'pending','checked_at':None,'operational_status':'active','is_public':True,'source':'current'}
  def command(args,**kwargs):
   output=''
   if args[:3]==['docker','exec','-i']:
    self.assertIn('supabase-db',args);self.assertNotIn('supabase-live-db',args)
    self.assertTrue(kwargs['input'].startswith('select'));output=json.dumps([row])
   elif args[:2]==['docker','inspect']:output=json.dumps(module.labels_for(['job.koraxhub.com'],'jbfd-test-ingress'))
   elif args[0]=='dig':output={'TXT':'"jobforged-verification='+proof+'"','A':module.TARGET,'AAAA':''}[args[-2]]
   elif args[:2]==['systemctl','list-unit-files']:output='jbfd-test-domains.timer enabled\n'
   elif args[:2]==['systemctl','is-active']:output='inactive'
   else:raise AssertionError('Unexpected command or mutation: '+str(args))
   return SimpleNamespace(returncode=0,stdout=output)
  with patch.object(report_module.subprocess,'run',side_effect=command):result=report_module.report()
  self.assertEqual(result['environment'],'test');self.assertEqual(result['timers'][0]['state'],'inactive')
  self.assertTrue(result['domains'][2]['routePresent']);self.assertFalse(result['domains'][1]['routePresent'])
  binding=result['domains'][1]['bindings'][0]
  self.assertTrue(binding['proofMatches']);self.assertTrue(binding['dnsVerified'])
  self.assertNotIn(proof,json.dumps(result));self.assertNotIn('verification_token',json.dumps(result))

class DomainRecoveryTest(unittest.TestCase):
 def setUp(self):
  recovery_spec=importlib.util.spec_from_file_location('domain_recovery',Path(__file__).parents[1]/'scripts/security/recover-test-domain-bindings.py')
  self.module=importlib.util.module_from_spec(recovery_spec);recovery_spec.loader.exec_module(self.module)
  self.rows=[{'hostname':host,'company_id':'61000000-0000-4000-8000-00000000000'+str(i+1),'version':3,'verification_token':'a'*64,'status':'disabled','operational_status':'active','is_public':True,'has_request':False,'recovery_applied':False} for i,host in enumerate(self.module.HOSTS)]
  self.statements=[];self.reconciled=0
  def sql(statement):
   self.statements.append(statement)
   if 'json_agg(distinct' in statement:return json.dumps([row['hostname'] for row in self.rows if row['recovery_applied']])
   return json.dumps(self.rows) if statement.startswith('select') else '1'
  def reconcile():self.reconciled+=1
  self.worker=SimpleNamespace(sql=sql,valid_proof=lambda row:True,reconcile=reconcile)
 def test_recovery_requeues_only_requested_hosts_after_backup_and_keeps_proofs(self):
  with patch.object(self.module,'recent_backup') as backup:result=self.module.recover(self.worker)
  backup.assert_called_once();self.assertEqual(result['restored'],list(self.module.HOSTS));self.assertEqual(self.reconciled,1)
  updates=self.statements[2:];self.assertEqual(len(updates),2)
  for statement in updates:
   self.assertIn("status='pending',version=d.version+1",statement)
   self.assertIn('for update of d,c',statement);self.assertIn('d.version=3',statement)
   self.assertIn('domain.recovered',statement);self.assertIn('not exists',statement)
   self.assertNotIn('verification_token=',statement);self.assertNotIn('job.koraxhub.com',statement)
   self.assertNotIn('supabase-live',statement)
  self.assertNotIn('a'*64,json.dumps(result))
 def test_future_disconnect_is_never_reactivated(self):
  for row in self.rows:row['recovery_applied']=True
  with patch.object(self.module,'recent_backup') as backup:result=self.module.recover(self.worker)
  backup.assert_not_called();self.assertEqual(result['restored'],[]);self.assertEqual(len(self.statements),1);self.assertEqual(self.reconciled,0)
 def test_wrong_dns_or_new_publication_intent_blocks_before_mutation(self):
  for field,value in [('operational_status','suspended'),('is_public',False),('has_request',True)]:
   original=self.rows[0][field];self.rows[0][field]=value
   with patch.object(self.module,'recent_backup') as backup:
    with self.assertRaises(RuntimeError):self.module.recover(self.worker)
    backup.assert_not_called()
   self.rows[0][field]=original
  self.worker.valid_proof=lambda row:False
  with self.assertRaises(RuntimeError):self.module.recover(self.worker)
  self.assertTrue(all(statement.startswith('select') for statement in self.statements));self.assertEqual(self.reconciled,0)
 def test_backup_failure_blocks_all_updates(self):
  with patch.object(self.module,'recent_backup',side_effect=RuntimeError('backup missing')):
   with self.assertRaises(RuntimeError):self.module.recover(self.worker)
  self.assertEqual(len(self.statements),2);self.assertEqual(self.reconciled,0)
 def test_version_race_stops_without_reconciling(self):
  self.worker.sql=lambda statement:'[]' if 'json_agg(distinct' in statement else json.dumps(self.rows) if statement.startswith('select') else ''
  with patch.object(self.module,'recent_backup'):
   with self.assertRaises(RuntimeError):self.module.recover(self.worker)
  self.assertEqual(self.reconciled,0)
 def test_unapproved_release_stops_before_any_operator_command(self):
  with patch.object(sys,'argv',['recover-test-domain-bindings.py','a'*40]),patch.object(self.module.subprocess,'run') as command:
   with self.assertRaises(RuntimeError):self.module.main()
   command.assert_not_called()

if __name__=='__main__':unittest.main()
