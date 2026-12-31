import importlib.util,unittest,json,io
from contextlib import redirect_stdout
from types import SimpleNamespace
from pathlib import Path
from unittest.mock import patch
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

if __name__=='__main__':unittest.main()
