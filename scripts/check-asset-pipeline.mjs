import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { usableIcon } from '../src/lib/asset-policy.js';

const conditional = {type:'perk-icon',usageStatus:'noncommercial-fan-content-guidance',usageReferenceIds:['bhvr-terms-of-use-fan-content'],permissionEvidence:[{scope:'test'}],assetReview:{thirdPartyContent:false}};
assert.equal(usableIcon(conditional),true);
assert.equal(usableIcon({...conditional,licensedKiller:true}),true);
assert.equal(usableIcon({...conditional,assetReview:{thirdPartyContent:true}}),false);
assert.equal(usableIcon({...conditional,usageStatus:'unresolved'}),false);
const ownerDirected={type:'perk-icon',usageStatus:'owner-directed-unverified',permissionStatus:'owner-directed-unverified',assetReview:{inclusionAuthority:'explicit-user-instruction',thirdPartyContent:null},rightsReview:{outcome:'user-reported-authorization',directDisplayInstruction:true}};
assert.equal(usableIcon(ownerDirected),true);
assert.equal(usableIcon({...ownerDirected,assetReview:{inclusionAuthority:'automatic-import',thirdPartyContent:null}}),false);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'foglog-asset-test-'));
try {
 fs.mkdirSync(path.join(tmp,'scripts'),{recursive:true});fs.mkdirSync(path.join(tmp,'src/lib'),{recursive:true});fs.mkdirSync(path.join(tmp,'src/data/generated'),{recursive:true});fs.mkdirSync(path.join(tmp,'assets/perks'),{recursive:true});
 fs.copyFileSync('scripts/asset-pipeline.mjs',path.join(tmp,'scripts/asset-pipeline.mjs'));
 fs.copyFileSync('src/lib/asset-policy.js',path.join(tmp,'src/lib/asset-policy.js'));
 fs.writeFileSync(path.join(tmp,'package.json'),'{"type":"module"}');
 const save=(name,value)=>fs.writeFileSync(path.join(tmp,'src/data/generated',name+'.json'),JSON.stringify(value));
 save('game-version',{supportedVersion:'10.3.1'});save('media-assets',[]);save('killers',[]);save('addons',[]);save('powers',[]);save('perks',[{id:'perk.test',name:'Test icon',slug:'test',detailsStatus:'verified'}]);save('functional-icons',{entityIcons:{'perk.test':'aura'}});save('references',[{id:'test-source'},{id:'bhvr-terms-of-use-fan-content'}]);save('asset-sources',{sources:[{id:'test-source',name:'test/source',type:'github-tree',repoUrl:'https://example.com/source',upstreamGameVersion:'10.3.1',permissionStatus:'unresolved'}]});
 const fixture=spawnSync('magick',['-size','128x128','xc:none','-fill','white','-draw','circle 64,64 64,22',path.join(tmp,'assets/perks/TestIcon.png')]);assert.equal(fixture.status,0);
 let result=spawnSync('node',['scripts/asset-pipeline.mjs','discover','--local','assets','--source','test-source'],{cwd:tmp,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
 const cache=JSON.parse(fs.readFileSync(path.join(tmp,'src/data/generated/asset-discovery-cache.json')));assert.equal(cache.candidates.length,1);assert.equal(cache.candidates[0].permissionStatus,'unresolved');
 const item={entityId:'perk.test',sourceId:'test-source',file:'perks/TestIcon.png',originalFilename:'TestIcon.png',variant:'original-illustration',sourceType:'original-illustration',sourceUrl:'https://example.com/test-art',sourceReferenceId:'test-source',creator:'Test fixture',rightsHolder:'Test fixture',attribution:'Test fixture',supportedGameVersion:'10.3.1',usageStatus:'rights-cleared',permissionStatus:'test-fixture-only',assetReview:{thirdPartyContent:false,reviewer:'Automated fixture',reviewedAt:'2026-12-05',note:'Synthetic PNG generated only inside a disposable test project'},permissionEvidence:[{url:'https://example.com/test-art',scope:'Synthetic test fixture only, no production artwork',checkedAt:'2026-12-05'}],usageReferenceIds:['test-source'],usageConditions:['Test only','Temporary','No production import']};
 const input=path.join(tmp,'import.json');const run=assets=>{fs.writeFileSync(input,JSON.stringify({assets}));return spawnSync('node',['scripts/asset-pipeline.mjs','import','--local','assets','--source','test-source','--mapping','import.json'],{cwd:tmp,encoding:'utf8'});};
 result=run([item,{...item,entityId:'perk.missing'}]);assert.notEqual(result.status,0);assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp,'src/data/generated/media-assets.json'))),[]);assert.equal(fs.existsSync(path.join(tmp,'public/assets/icons')),false);
 result=run([{...item,assetReview:{...item.assetReview,reviewedAt:'REPLACE'}}]);assert.notEqual(result.status,0);
 result=run([{...item,usageStatus:'unresolved'}]);assert.notEqual(result.status,0);
 result=run([item]);assert.equal(result.status,0,result.stderr);
 const imported=JSON.parse(fs.readFileSync(path.join(tmp,'src/data/generated/media-assets.json')));assert.equal(imported.length,1);assert.equal(imported[0].transparency,'decoded-alpha-validated');assert.ok(fs.existsSync(path.join(tmp,imported[0].localPath)));
 const report=JSON.parse(fs.readFileSync(path.join(tmp,'reports/asset-coverage.json')));assert.equal(report.icons['original-illustration'],1);assert.equal(report.icons['temporary-functional-fallback'],0);
 console.log('Asset pipeline checks passed: per-image policy, local exact discovery, unresolved candidates, atomic batch validation, placeholder/permission rejection, decoded transparent PNG import and actual coverage.');
} finally {fs.rmSync(tmp,{recursive:true,force:true});}
