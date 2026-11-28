import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page = await browser.newPage({viewport:{width:1600,height:1000}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try {
 await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.__ready);
 const result=await page.evaluate(async()=>{
  const api=window.__studio,s=api.studio;
  const original=s.toProject();
  const before=await api.still('shadow',320,180);
  s.studioLights[1].intensity=400;s.studioLights[2].position.x+=5;
  const after=await api.still('shadow',320,180);
  s.studioLights[0].position.x=-8;
  const key=await api.still('shadow',320,180);
  const restored=s.studioLights.every(l=>l.visible)&&s.scene.overrideMaterial===null;
  const saved=s.toProject();s.studioLights[0].intensity=0;s.loadProject(saved);
  const roundtrip=JSON.stringify(s.toProject().lighting)===JSON.stringify(saved.lighting);
  s.loadProject(original);
  return {isolated:before===after,keyChanges:before!==key,restored,roundtrip,spot:s.studioLights.every(l=>l.isSpotLight),onlyKey:s.studioLights.filter(l=>l.castShadow).length===1};
 });
 for(const [name,value] of Object.entries(result)){assert.ok(value,name);console.log('PASS',name);}
 await page.getByText('刷新四通道预览',{exact:true}).click();
 await page.waitForFunction(()=>document.querySelectorAll('.pass-grid img').length===4);
 assert.equal(await page.locator('.pass-grid img').count(),4);console.log('PASS four previews');
 // Place a light inside the viewport and exercise real pointer capture and cancellation.
 await page.evaluate(() => { const s=window.__studio.studio; const c=s.activeCamera; c.updateMatrixWorld(); const v=c.getWorldDirection(s.studioLights[0].position.clone()).multiplyScalar(5).add(c.position); s.studioLights[0].position.copy(v); });
 await page.waitForTimeout(100);
 const point=await page.evaluate(()=>{
   const s=window.__studio.studio, marker=s.scene.getObjectByName('__lightingHelpers').children[0];
   const v=marker.position.clone().project(s.activeCamera), r=s.renderer.domElement.getBoundingClientRect();
   return {x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2,before:s.studioLights[0].position.toArray()};
 });
 await page.waitForTimeout(250);
 await page.mouse.move(point.x,point.y); await page.mouse.down();
 assert.equal(await page.evaluate(()=>window.__studio.studio.orbit.enabled),false);console.log('PASS drag disables orbit');
 await page.mouse.move(point.x+30,point.y+20,{steps:5});
 assert.notDeepEqual(await page.evaluate(()=>window.__studio.studio.studioLights[0].position.toArray()),point.before);
 await page.mouse.up();
 assert.equal(await page.evaluate(()=>window.__studio.studio.orbit.enabled),true);console.log('PASS drag moves light and restores orbit');
 await page.waitForTimeout(100);
 assert.equal(Number(await page.getByLabel('Key 高度',{exact:true}).inputValue()), await page.evaluate(()=>Math.round(window.__studio.studio.studioLights[0].position.y*10)/10));console.log('PASS panel follows drag');
 await page.getByLabel('Key 色温 K',{exact:true}).fill('3200');
 assert.equal(await page.evaluate(()=>window.__studio.studio.toProject().lighting[0].temperature),3200);console.log('PASS temperature persists');
 for(const width of [900,1600]){
   await page.setViewportSize({width,height:1000});
   assert.ok(await page.evaluate(()=>{const a=document.querySelector('#viewport').getBoundingClientRect(),b=document.querySelector('.four-pass-preview').getBoundingClientRect();return a.bottom<=b.top&&document.documentElement.scrollWidth<=innerWidth;}));
 }
 console.log('PASS preview does not cover viewport at 900 and 1600 pixels');
 await page.screenshot({path:process.env.SCREENSHOT??'../../outputs/member-d-preview.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('PASS no browser errors');
}finally{await browser.close();}
