import test from 'node:test';
import assert from 'node:assert/strict';
import {providerConfig,providerStatus,requestProposals,proposalSchema} from '../server/providers.mjs';
test('Ollama is default, needs no key and rejects a remote Ollama URL',()=>{const s=providerConfig({});assert.equal(s.provider,'ollama');assert.equal(s.model,'qwen2.5:1.5b');assert.equal(s.key,undefined);assert.throws(()=>providerConfig({OLLAMA_BASE_URL:'https://remote.example'}),/localhost/);});
test('local health distinguishes stopped server, missing model and installed model',async()=>{
 const s=providerConfig({});assert.equal((await providerStatus(s,async()=>{throw Error();})).connected,false);
 const empty=await providerStatus(s,async()=>Response.json({models:[]}));assert.equal(empty.reachable,true);assert.equal(empty.connected,false);
 assert.equal((await providerStatus(s,async()=>Response.json({models:[{name:s.model}]}))).connected,true);
});
test('native Ollama receives a schema and no credentials; returns real response fields',async()=>{
 const s=providerConfig({}),proposals=[{policyId:'balanced',offset:0,starts:[],reason:'Проверка'}];let request;
 const r=await requestProposals(s,{goal:'Сохранить сроки',snapshot:{}},async(url,init)=>{assert.equal(url,'http://127.0.0.1:11434/api/chat');assert.equal(init.headers.Authorization,undefined);request=JSON.parse(init.body);return Response.json({message:{content:JSON.stringify({proposals})}});});
 assert.deepEqual(request.format,proposalSchema);assert.equal(request.stream,false);assert.equal(request.options.temperature,0);assert.equal(request.options.num_ctx,8192);assert.equal(r.provider,'ollama');assert.deepEqual(r.proposals,proposals);
});
test('missing model and malformed local replies produce explicit errors',async()=>{
 const s=providerConfig({});await assert.rejects(()=>requestProposals(s,{goal:'x',snapshot:{}},async()=>new Response('',{status:404})),/ollama:setup/);
 await assert.rejects(()=>requestProposals(s,{goal:'x',snapshot:{}},async()=>Response.json({message:{content:'oops'}})),/JSON/);
});
