// Planning notes are independent of the robot and its recorded programs.
export const MOVEMENTS={x:'Bend forward',y:'Turn',z:'Bend sideways'};
export const PLAN_QUESTIONS=['How far should your arm reach?','How will you divide that reach?','How should each joint move?'];
export const MAX_PLAN_LINKS=500;
export function createPlan(){return {step:0,reach:null,links:[{length:null,axis:null}]};}
export function normalizePlan(raw){
 const p=createPlan();if(!raw||typeof raw!=='object')return p;
 const valid=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?Math.round(v*10)/10:null;
 p.step=Number.isInteger(raw.step)&&raw.step>=0&&raw.step<=2?raw.step:0;
 p.reach=valid(raw.reach,10,110000);
 if(Array.isArray(raw.links)&&raw.links.length)p.links=raw.links.slice(0,MAX_PLAN_LINKS).map(l=>({length:valid(l?.length,10,220),axis:typeof l?.axis==='string'&&Object.hasOwn(MOVEMENTS,l.axis)?l.axis:null}));
 return p;
}
export function planTotal(p){return Math.round(p.links.reduce((sum,l)=>sum+(l.length??0),0)*10)/10;}
export function linkPlanText(p,index){const l=p.links[index];return l?`${l.length===null?'Length undecided':`${l.length} cm`} · ${MOVEMENTS[l.axis]||'Movement undecided'}`:'No answer for this link yet';}
export function linkPlanMarkup(p,index){return `<div class="link-plan"><span>Your plan · Link ${index+1}</span><strong>${linkPlanText(p,index)}</strong></div>`;}
export function planSummary(p){const n=p.links.filter(l=>l.length!==null).length;return `Planned total: ${planTotal(p)} cm${n<p.links.length?` · ${p.links.length-n} length${p.links.length-n===1?'':'s'} undecided`:''}${p.reach!==null?` · Reach estimate: ${p.reach} cm`:''}`;}
export function planMarkup(p,index=0){
 index=Math.max(0,Math.min(index,p.links.length-1));const l=p.links[index],step=p.step;
 const pager=`<div class="plan-link-nav"><button data-plan-prev aria-label="Previous planned link" ${index===0?'disabled':''}>Previous</button><strong>Link ${index+1} of ${p.links.length}</strong><button data-plan-next aria-label="Next planned link" ${index===p.links.length-1?'disabled':''}>Next</button></div>`;
 let body='';
 if(step===0)body=`<p>Compare the three task drawings. Your first joint is <b>32 cm above the floor</b>. How far must the arm reach from there?</p><label for="planReach">My reach estimate (cm)</label><input id="planReach" type="number" inputmode="decimal" min="10" max="110000" step="0.1" value="${p.reach??''}" placeholder="Your estimate" aria-describedby="planError"><p class="plan-note">Your base can move closer. Allow room to bend and lift.</p>`;
 if(step===1)body=`<p>Measure each link between joint centres.</p>${pager}<div class="plan-length-field"><label for="planLength">Link ${index+1} length (cm)</label><input id="planLength" type="number" inputmode="decimal" min="10" max="220" step="0.1" value="${l.length??''}" placeholder="10–220" aria-describedby="planError"></div><div class="plan-link-actions"><button data-plan-add ${p.links.length>=MAX_PLAN_LINKS?'disabled':''}>Add planned link</button><button data-plan-remove ${p.links.length===1?'disabled':''}>Remove this link</button></div><p class="plan-total" data-plan-total>${planSummary(p)}</p><p class="plan-note">Bent links reach less. Test your lengths in the builder.</p>`;
 if(step===2)body=`<p>Choose one movement for each joint. It moves the links after it.</p>${pager}<div class="plan-movements" role="group" aria-label="Planned joint movement">${Object.entries(MOVEMENTS).map(([axis,name])=>`<button data-plan-axis="${axis}" aria-pressed="${l.axis===axis}">${name}</button>`).join('')}</div><p class="plan-current">Link ${index+1}: ${l.length===null?'length undecided':`${l.length} cm`} · ${MOVEMENTS[l.axis]||'choose a movement'}</p><p class="plan-note">Try each joint in the builder. Keep the pot upright and turn the bin upright.</p>`;
 return `<section class="plan-sheet" data-question="${step}" aria-label="Robot planning worksheet"><div class="plan-heading"><span>Question ${step+1} of 3</span><h2 tabindex="-1">${PLAN_QUESTIONS[step]}</h2></div>${body}<p class="plan-error" id="planError" role="status"></p></section>`;
}
export function planInputValid(container){const input=container.querySelector('.plan-sheet input');return !input||input.reportValidity();}
export function bindPlan(container,p,{index=0,onIndex=()=>{},onChange=()=>{},redraw=()=>{}}={}){
 index=Math.max(0,Math.min(index,p.links.length-1));const input=container.querySelector('.plan-sheet input');
 if(input)input.oninput=()=>{
  const error=container.querySelector('.plan-error');const bad=input.validity.badInput||!input.validity.valid;
  error.textContent=bad?`Use a number from ${input.min} to ${Number(input.max).toLocaleString()} cm, in steps of 0.1.`:'';
  input.setAttribute('aria-invalid',String(bad));
  if(bad)return;
  const value=input.value===''?null:Number(input.value);
  if(p.step===0)p.reach=value;else p.links[index].length=value;
  const total=container.querySelector('[data-plan-total]');if(total)total.textContent=planSummary(p);onChange();
 };
 const changeIndex=n=>{if(!planInputValid(container))return;onIndex(n);redraw();};
 container.querySelector('[data-plan-prev]')?.addEventListener('click',()=>changeIndex(index-1));
 container.querySelector('[data-plan-next]')?.addEventListener('click',()=>changeIndex(index+1));
 container.querySelector('[data-plan-add]')?.addEventListener('click',()=>{if(!planInputValid(container)||p.links.length>=MAX_PLAN_LINKS)return;p.links.push({length:null,axis:null});onIndex(p.links.length-1);onChange();redraw();});
 container.querySelector('[data-plan-remove]')?.addEventListener('click',()=>{if(p.links.length===1)return;p.links.splice(index,1);onIndex(Math.min(index,p.links.length-1));onChange();redraw();});
 container.querySelectorAll('[data-plan-axis]').forEach(b=>b.onclick=()=>{p.links[index].axis=b.dataset.planAxis;onChange();redraw();container.querySelector(`[data-plan-axis="${b.dataset.planAxis}"]`)?.focus();});
}
