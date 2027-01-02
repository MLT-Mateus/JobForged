import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import ts from 'typescript';
const context={exports:{}};vm.createContext(context);vm.runInContext(ts.transpileModule(fs.readFileSync(new URL('../app/components/auth/session-scope.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,context);
const {sessionScopeChanged}=context.exports;
test('session refresh preserves the mounted scope until tenant or authorization changes',()=>{const before={id:'person-a',company:{id:'company-a'},role:'owner',platformAdmin:false};assert.equal(sessionScopeChanged(null,before),false);assert.equal(sessionScopeChanged(before,{...before,company:{id:'company-a'}}),false);assert.equal(sessionScopeChanged(before,{...before,company:{id:'company-b'}}),true);assert.equal(sessionScopeChanged(before,{...before,company:null}),true);assert.equal(sessionScopeChanged(before,{...before,role:'member'}),true);assert.equal(sessionScopeChanged(before,{...before,platformAdmin:true}),true);assert.equal(sessionScopeChanged(before,{...before,id:'person-b'}),true)});
