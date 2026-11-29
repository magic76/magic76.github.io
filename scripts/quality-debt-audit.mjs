import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {isLintSource} from './quality-plan.mjs';
import {stronglyConnected,noInbound} from './debt-graph.mjs';

const root=path.resolve(import.meta.dirname,'..');
const require=createRequire(path.join(root,'tools/quality/package.json'));
const {ESLint}=require('eslint');
const ts=require('typescript');
const tracked=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',maxBuffer:64*1024*1024}).split('\0').filter(Boolean);
const head=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
const paths=tracked.filter(p=>isLintSource(p)&&fs.existsSync(path.join(root,p)));
const engine=new ESLint({cwd:root,overrideConfigFile:path.join(root,'tools/quality/eslint.config.mjs')});
const lint={files:paths.length,errors:0,warnings:0,rules:{},findings:[],unusedCandidates:[]};
for(const file of paths){
 const result=(await engine.lintText(fs.readFileSync(path.join(root,file),'utf8'),{filePath:file}))[0];
 if(!result)throw Error('Missing ESLint result for '+file);
 for(const m of result.messages){
  const rule=m.ruleId||'parse-or-config';
  const item={file,line:m.line,column:m.column,rule,severity:m.severity,message:m.message};
  lint.findings.push(item);lint.rules[rule]=(lint.rules[rule]||0)+1;
  if(m.severity===2)lint.errors++;else lint.warnings++;
  if(rule.endsWith('no-unused-vars'))lint.unusedCandidates.push(item);
 }
}
const src=paths.filter(p=>p.startsWith('web-spa/src/'));
const byAbsolute=new Map(src.map(p=>[path.resolve(root,p),p]));
const graph=new Map(src.map(p=>[p,new Set()]));
const unresolved=[];
const opts={moduleResolution:ts.ModuleResolutionKind.Bundler,module:ts.ModuleKind.ESNext,allowJs:true,jsx:ts.JsxEmit.ReactJSX};
const cache=ts.createModuleResolutionCache(root,p=>p,opts);
for(const file of src){
 const abs=path.join(root,file),source=ts.createSourceFile(abs,fs.readFileSync(abs,'utf8'),ts.ScriptTarget.Latest,true);
 function add(spec){
  if(!spec?.startsWith('.'))return;
  const found=ts.resolveModuleName(spec,abs,opts,ts.sys,cache).resolvedModule;
  if(found){const target=byAbsolute.get(path.resolve(found.resolvedFileName));if(target)graph.get(file).add(target);}
  else if(!/\.(?:css|svg|png|jpe?g|webp|json|mp3|wasm)(?:\?|$)/i.test(spec))unresolved.push({file,spec});
 }
 function walk(node){
  if(ts.isImportDeclaration(node)&&!node.importClause?.isTypeOnly&&ts.isStringLiteral(node.moduleSpecifier)){
   const clause=node.importClause, bindings=clause?.namedBindings;
   const typeOnly=clause&&!clause.name&&bindings&&ts.isNamedImports(bindings)&&bindings.elements.length>0&&bindings.elements.every(e=>e.isTypeOnly);
   if(!typeOnly)add(node.moduleSpecifier.text);
  }else if(ts.isExportDeclaration(node)&&!node.isTypeOnly&&node.moduleSpecifier&&ts.isStringLiteral(node.moduleSpecifier)){
   if(!node.exportClause||!ts.isNamedExports(node.exportClause)||!node.exportClause.elements.every(e=>e.isTypeOnly))add(node.moduleSpecifier.text);
  }else if(ts.isCallExpression(node)&&node.arguments.length===1&&ts.isStringLiteral(node.arguments[0])&&(node.expression.kind===ts.SyntaxKind.ImportKeyword||(ts.isIdentifier(node.expression)&&node.expression.text==='require')))add(node.arguments[0].text);
  ts.forEachChild(node,walk);
 }
 walk(source);
}
const dependency={scope:'literal relative runtime imports in web-spa/src; no type-only imports; candidates only',files:src.length,edges:[...graph.values()].reduce((sum,set)=>sum+set.size,0),cycles:stronglyConnected(graph),noInboundCandidates:noInbound(graph,['web-spa/src/main.tsx','web-spa/src/ssg-entry.tsx']),unresolved};
const output=path.resolve(process.argv[2]||'artifacts/quality-debt/static.json');
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,JSON.stringify({schemaVersion:1,head,generatedAt:new Date().toISOString(),lint,dependency},null,2)+'\n');
console.log(JSON.stringify({head,lintFiles:lint.files,lintErrors:lint.errors,lintWarnings:lint.warnings,unusedCandidates:lint.unusedCandidates.length,cycleComponents:dependency.cycles.length,noInboundCandidates:dependency.noInboundCandidates.length,unresolved:dependency.unresolved.length}));
// Compact diagnostic output allows the next repair batch to prioritize Hook
// correctness without requiring manual download of the full JSON artifact.
console.log('LINT_RULE_COUNTS '+JSON.stringify(lint.rules));
for(const item of lint.findings.filter(item=>item.rule.startsWith('react-hooks/'))){
 console.log('HOOK_DIAGNOSTIC '+JSON.stringify(item));
}
