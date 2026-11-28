import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
const page=await browser.newPage();await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.__ready);
const results=await page.evaluate(async()=>{
 const s=window.__studio.studio;
 s.clearScene();s.addObject('box');s.ground.visible=false;
 s.settings.outline=false;s.settings.grid=false;
 const records=[];const masks=[];
 for(const pass of ['beauty','depth','normal','shadow']){
  const c=s.renderExport(320,180,pass);
  const camera=s.cameraRig.exportCamera(320/180);
  records.push({pass,width:c.width,height:c.height,projection:camera.projectionMatrix.elements.slice(),view:camera.matrixWorldInverse.elements.slice()});
  const copy=document.createElement('canvas');copy.width=c.width;copy.height=c.height;const ctx=copy.getContext('2d');ctx.drawImage(c,0,0);const p=ctx.getImageData(0,0,c.width,c.height).data;
  const mask=[];for(let i=0;i<p.length;i+=4)mask.push(Math.abs(p[i]-p[0])+Math.abs(p[i+1]-p[1])+Math.abs(p[i+2]-p[2])>8);
  masks.push(mask);
 }
 const reference=masks[1];
 return {records,counts:masks.map(m=>m.filter(Boolean).length),mismatch:masks.map(m=>m.reduce((n,v,i)=>n+Number(v!==reference[i]),0))};
});
for(const record of results.records){assert.equal(record.width,320);assert.equal(record.height,180);assert.deepEqual(record.projection,results.records[0].projection);assert.deepEqual(record.view,results.records[0].view);}
assert.ok(results.counts.every(n=>n>0),'nonempty cube masks');
assert.ok(results.mismatch.every(n=>n===0),JSON.stringify(results));
console.log('PASS four channels: identical 320x180 size, projection and view matrices');console.log('PASS isolated cube silhouettes: zero pixel mismatch across all four channels');
}finally{await browser.close();}
