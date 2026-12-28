const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname,'..',p),'utf8');

function fixture(search='') {
 const listeners = {};
 function element(value='') {
   return {value,textContent:'',className:'',hidden:true,attrs:{},handlers:{},
     setAttribute(k,v){this.attrs[k]=v}, removeAttribute(k){delete this.attrs[k]},
     addEventListener(k,v){this.handlers[k]=v}, focus(){this.focused=true}};
 }
 const fields = Object.fromEntries(['landingBmiForm','lHeight','lWeight','lBmiResult','lBmiCategory','bmiError'].map(id=>[id,element()]));
 const document = { addEventListener(k,v){(listeners[k]??=[]).push(v)}, getElementById(id){return fields[id]}, querySelectorAll(){return []} };
 const location = {protocol:'https:',hostname:'example.test',port:'',search};
 const ctx = vm.createContext({ document, window:{location}, location, URLSearchParams, console, Number, Math, fetch: async()=>({ok:true,json:async()=>({plans:{}})}) });
 vm.runInContext(read('frontend/js/script.js'),ctx);
 vm.runInContext(read('frontend/js/landing.js'),ctx);
 // Test landing listener in isolation; shared initialization requires actual DOM.
 listeners.DOMContentLoaded.at(-1)();
 return {fields,ctx};
}
test('valid BMI computes 27.8 and does not navigate',()=>{
 const {fields}=fixture();
 fields.lHeight.value='180'; fields.lWeight.value='90';
 let prevented=false;
 fields.landingBmiForm.handlers.submit({preventDefault(){prevented=true}});
 assert.equal(fields.lBmiResult.textContent,'27.8');
 assert.equal(fields.bmiError.hidden,true);
 assert.equal(prevented,true);
});
test('invalid or negative input clears stale result and shows error',()=>{
 for(const [h,w] of [['0','70'],['180','-2'],['','90'],['NaN','90'],['301','70']]){
   const {fields}=fixture(); fields.lHeight.value=h; fields.lWeight.value=w;
   fields.landingBmiForm.handlers.submit({preventDefault(){}});
   assert.equal(fields.lBmiResult.textContent,'—');
   assert.equal(fields.bmiError.hidden,false);
 }
});
test('plan handoff allowlists plan names and preserves selection',()=>{
 const {ctx}=fixture('?plan=Premium');
 assert.equal(vm.runInContext("planDestination('dashboard.html')",ctx),'dashboard.html?plan=Premium');
 const bad=fixture('?plan=unrecognized');
 assert.equal(vm.runInContext("planDestination('dashboard.html')",bad.ctx),'dashboard.html');
});
test('rendered prices and links match server catalog',()=>{
 const {PLAN_CATALOG}=require('../backend/config/planCatalog');
 const html=read('frontend/index.html');
 for(const [name,plan] of Object.entries(PLAN_CATALOG)){
   assert.ok(html.includes('data-plan-price="'+name+'">'+plan.monthlyPrice.toLocaleString('en-IN')));
   assert.ok(html.includes('register.html?plan='+name));
 }
 assert.ok(!html.includes('onsubmit="calculateLandingBmi'));
 assert.ok(html.includes('id="lBmiResult" aria-live="polite">—'));
});
test('checkout display does not promise discounts absent from backend',()=>{
 const js=read('frontend/js/dashboard.js'), html=read('frontend/dashboard.html');
 assert.ok(js.includes('const total = base * months;'));
 assert.ok(!html.includes('Save 10%')&&!html.includes('Save 20%'));
});
test('email recovery and contact do not claim unsent messages',()=>{
 assert.ok(!read('frontend/js/login.js').includes('reset link has been sent'));
 assert.ok(!read('frontend/js/script.js').includes('Sent!'));
});
