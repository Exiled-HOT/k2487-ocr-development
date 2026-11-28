"use strict";
let queueOwner;

function queueToken(){
 if(queueOwner)return queueOwner;
 const storageKey='k2487-ocr-dev-request-key';
 queueOwner=localStorage.getItem(storageKey);
 if(!/^[0-9a-f]{64}$/.test(queueOwner??'')){
  queueOwner=Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');
  localStorage.setItem(storageKey,queueOwner);
 }
 return queueOwner;
}
// Isolated development stub. Never contacts a backend.
async function queueFetch(action){
 if(action)throw Error('Appointments are disabled in this OCR development sandbox.');
 return {requests:[]};
}
function requestSharedMarkup(){
 return '<section class="panel"><h2>Request a title</h2><p class="hint">Choose a time or join standby for an opening. Standby does not reserve a slot. Coordinate the in-game handoff with kingdom staff.</p><div id="shared-queue" role="status">Loading the shared schedule…</div></section>';
}
const compactPoints=new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2});
function constructionProjection(day,allocation){
 return allocation.tg*truegoldRate(day)+scorePrep(day,{
  buildMinutes:Math.round((speedHours(allocation,'Construction')+speedHours(allocation,'General'))*60),
 });
}
function queueRow(row){
 const target=row.role==='Construction'&&Number.isInteger(row.targetStage)
  ?' · '+esc(townLevel(row.targetStage))+' affordable':'';
 const points=Number.isSafeInteger(row.projectedPoints)&&row.projectedPoints>=0
  ?' · <strong>'+esc(compactPoints.format(row.projectedPoints))+' projected personal KvK points</strong>':' · Projection not submitted';
 const standby=row.slot==='standby';
 const timing=standby?'Standby · Any available time':slotLabel(row)+' · '+row.status;
 const move=row.mine&&!standby?'<button data-queue-action="standby" data-request="'+esc(row.id)+'">Move to standby</button>':'';
 const update=row.mine&&row.role==='Construction'?'<button data-queue-action="projection" data-request="'+esc(row.id)+'" data-member="'+esc(row.member)+'" data-alliance="'+esc(row.alliance)+'" data-slot="'+esc(row.slot)+'" data-day-index="'+row.day+'">Update Projection</button>':'';
 const actions=row.mine?'<button data-queue-action="cancel" data-request="'+esc(row.id)+'">Cancel</button>':'';
 return '<div class="row"><div><strong>'+esc(row.member)+' · '+esc(row.alliance)+'</strong><br><small>'+esc(row.role)+' · '+esc(timing)+target+points+'</small></div><div class="actions">'+update+move+actions+'</div></div>';
}
function renderQueueList(rows){
 const list=$('shared-queue-list');

 const stages=Array.from({length:11},(_,index)=>index-10).concat(5,10,15);
  list.innerHTML='<label>Town Center target<select id="shared-target-filter">'+
   '<option value="all">All appointments</option>'+
   stages.map(stage=>'<option value="'+stage+'">'+esc(townLevel(stage))+'</option>').join('')+
   '<option value="none">No target listed</option></select></label>';
 list.insertAdjacentHTML('beforeend','<div id="shared-queue-rows"></div>');
 const filter=$('shared-target-filter');
 const update=()=>{
  const value=filter?.value??'all';
  const matches=rows.filter(row=>value==='all'||(value==='none'
   ?!Number.isInteger(row.targetStage)
   :row.targetStage===Number(value)));
  $('shared-queue-rows').innerHTML=matches.map(queueRow).join('')||
   (rows.length?'<p>No appointments match this filter.</p>':'<p>No slots posted for this day.</p>');
 };
 filter?.addEventListener('change',update);
 update();
}
const sharedTitles=[['Construction'],['Research'],[],['Training'],['Construction','Research','Training']];
async function loadSharedQueue(){
 const panel=$('shared-queue'), index=day;
 if(!panel)return;
 try{
  const data=await queueFetch();
  if($('shared-queue')!==panel||index!==day)return;
  const rows=data.requests.filter(row=>row.day===index);
  const profile=state.profile, roles=sharedTitles[index], taken=rows.filter(row=>row.slot!=='standby');
  for(const record of state.requests){
   if(record.shared)record.status=data.requests.some(row=>row.id===record.id&&row.mine)?'Reserved':'Cancelled';
  }
  panel.innerHTML=(profile.member&&profile.alliance?
   '<form id="shared-request"><p>'+esc(profile.member)+' · '+esc(profile.alliance)+'</p><div class="grid"><label>Requested title<select name="role">'+opts(roles)+'</select></label><label>Preferred time<select name="slot" required></select></label></div><p id="shared-target" class="tag"></p><p id="shared-slot-message" class="tag" role="alert" hidden></p><button class="primary" type="submit">Post slot</button></form>':
   '<p class="tag" role="alert">Save your in-game name and alliance in Backpack to choose a time.</p><button data-view="0">Open Backpack</button>')+
   '<h3 class="speed-heading">Shared queue</h3><div id="shared-queue-list"></div>';
  renderQueueList(rows);
  const form=$('shared-request');
  if(!form)return;
  const updateSubmitLabel=()=>{
   form.querySelector('button').textContent=form.elements.slot.value==='standby'?'Join standby':'Post slot';
  };
  form.elements.slot.addEventListener('change',updateSubmitLabel);
  const refresh=()=>{
   const role=form.elements.role.value;
   const options=['<option value="">Choose a 30-minute slot</option>','<option value="standby">Any available time (standby)</option>'];
   for(let minutes=0;minutes<1440;minutes+=30){
    const time=[Math.floor(minutes/60),minutes%60].map(value=>String(value).padStart(2,'0')).join(':');
    if(taken.some(row=>{
     const start=Number(row.slot.slice(0,2))*60+Number(row.slot.slice(3));
     return (row.role===role||row.mine)&&start<minutes+30&&start+(row.duration??10)>minutes;
    }))continue;
    options.push('<option value="'+time+'">'+esc(slotLabel({slot:time,day:index}))+'</option>');
   }
   const select=form.elements.slot;
   select.innerHTML=options.join('');
   updateSubmitLabel();
   const allocated=appointmentSpend(profile,role);
   const target=appointmentTarget(allocated);
   $('shared-target').textContent=target&&appointmentReady(allocated)
    ?target+' · Your target and projected personal KvK points will appear in the shared queue.'
    :target;
   let reason='';
   if(!roles.length)reason='No title appointments are needed on Pet Day.';
   else if(rows.some(row=>row.mine&&row.role===role))reason='You already have a request for this title. Manage it in the shared queue.';
   else if(allocated.allocationError)reason=allocated.allocationError;
   else if(!appointmentReady(allocated)){
    const target=allocated.upgrade?.targetTC;
    reason=appointmentReady({...allocated,buildTime:undefined})
     ?'Your plan needs '+minutesLabel(Math.ceil(allocated.buildTime.short))+' more of Construction or General speedups. Update your Backpack.'
     :'Your saved resources or Truegold do not cover '+target+'. Update your Backpack or choose a lower target.';
   }
   const message=$('shared-slot-message');
   message.hidden=!reason;
   message.textContent=reason;
   select.disabled=Boolean(reason);
   form.querySelector('button').disabled=Boolean(reason);
  };
  form.elements.role.addEventListener('change',refresh);
  refresh();
 }catch(error){if($('shared-queue')===panel)panel.textContent=error.message;}
}
document.addEventListener('submit',async event=>{
 const form=event.target;
 if(form.id!=='shared-request')return;
 event.preventDefault();
 const button=form.querySelector('button');
 button.disabled=true;
 try{
  const fields=new FormData(form), role=fields.get('role'), time=fields.get('slot');
  const profile={...state.profile}, index=day, allocation=appointmentSpend(profile,role);
  if(!appointmentReady(allocation))throw Error(appointmentTarget(allocation));
  const targetStage=role==='Construction'?allocation.upgrade?.targetStage:undefined;
  const projectedPoints=Number.isInteger(targetStage)?constructionProjection(index,allocation):undefined;
  const {id}=await queueFetch({action:'request',...profile,day:index,role,slot:time,targetStage,projectedPoints});
  state.requests.push({...allocation,...profile,id,day:index,role,slot:time,status:'Reserved',shared:true,created:Date.now(),windows:[]});
  save(time==='standby'?'Joined the standby list.':'Slot posted in the shared queue.');
 }catch(error){
  const message=$('shared-slot-message');
  if(form===$('shared-request')&&message){
   message.hidden=false;
   message.textContent=error.message;
  }
  button.disabled=false;
 }
});
document.addEventListener('click',async event=>{
 const button=event.target.closest('button');
 if(!button)return;
 if('queueRefresh' in button.dataset){await loadSharedQueue();return}
 const action=button.dataset.queueAction;
 if(!action)return;
 button.disabled=true;
 try{
  if(action==='projection'){
   const id=button.dataset.request,index=Number(button.dataset.dayIndex),profile={member:button.dataset.member,alliance:button.dataset.alliance};
   if(playerKey(profile)!==playerKey(state.profile))throw Error('Open the original player Backpack before updating this projection.');
   const backpack=state.backpacks[playerKey(profile)];
   if(!backpack||!Number.isInteger(backpack.upgrade?.levels?.tc))throw Error('Save Backpack and your current building levels in Construction first.');
   const old=state.requests.find(row=>row.id===id);
   const allocation=appointmentSpend(profile,'Construction',old??{id});
   if(allocation.allocationError)throw Error(allocation.allocationError);
   const targetStage=allocation.upgrade?.targetStage;
   if(!Number.isInteger(targetStage)||!appointmentReady(allocation))throw Error('Save an affordable construction plan before updating your projection.');
   const projectedPoints=constructionProjection(index,allocation);
   await queueFetch({action,id,targetStage,projectedPoints});
   if(old)Object.assign(old,allocation);
   else state.requests.push({...allocation,...profile,id,day:index,role:'Construction',slot:button.dataset.slot,status:'Reserved',shared:true,created:Date.now(),windows:[]});
   save('Projection updated. Your appointment time is unchanged.');
   return;
  }
  await queueFetch({action,id:button.dataset.request});
  const record=state.requests.find(row=>row.id===button.dataset.request);
  if(action==='cancel'){
   if(record)record.status='Cancelled';
   save('Request cancelled.');
  }else if(action==='standby'){
   if(record)record.slot='standby';
   save('Moved to standby. Your previous time is available.');
  }
 }catch(error){$('notice').textContent=error.message;button.disabled=false;}
});
