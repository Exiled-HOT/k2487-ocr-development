// Destination levels 21–30. Each row contains bread, wood, stone, iron and base minutes.
const standardBuildings = {
 tc: [
  [27000000, 27000000, 5400000, 1300000, 6419.0, "barracks"],
  [36000000, 36000000, 7200000, 1800000, 9629.0, "range"],
  [44000000, 44000000, 8900000, 2200000, 13480.0, "stable"],
  [60000000, 60000000, 12000000, 3000000, 18873.0, "academy"],
  [81000000, 81000000, 16000000, 4000000, 26422.0, "barracks"],
  [100000000, 100000000, 21000000, 5200000, 30386.0, "range"],
  [140000000, 140000000, 24000000, 7400000, 36463.0, "stable"],
  [190000000, 190000000, 39000000, 9900000, 41932.0, "academy"],
  [240000000, 240000000, 49000000, 12000000, 48222.0, "barracks"],
  [300000000, 300000000, 60000000, 15000000, 57867.0, "range"],
 ],
 embassy: [
  [5400000, 5400000, 1000000, 270000, 4236.0],
  [7200000, 7200000, 1400000, 360000, 6355.0],
  [8900000, 8900000, 1700000, 440000, 8897.0],
  [12000000, 12000000, 2400000, 600000, 12456.0],
  [16000000, 16000000, 3200000, 810000, 17438.0],
  [21000000, 21000000, 4200000, 1000000, 20054.0],
  [29000000, 29000000, 5900000, 1400000, 24065.0],
  [39000000, 39000000, 7900000, 1900000, 27675.0],
  [49000000, 49000000, 9800000, 2400000, 31826.0],
  [60000000, 60000000, 12000000, 3000000, 38192.0],
 ],
 academy: [
  [10000000, 10000000, 2100000, 540000, 962.5],
  [14000000, 14000000, 2800000, 720000, 1444.0],
  [17000000, 17000000, 3500000, 890000, 2022.0],
  [24000000, 24000000, 4800000, 1200000, 2831.0],
  [32000000, 32000000, 6500000, 1600000, 3963.0],
  [42000000, 42000000, 8400000, 2100000, 4557.0],
  [59000000, 59000000, 11000000, 2900000, 5469.0],
  [79000000, 79000000, 15000000, 3900000, 6289.0],
  [98000000, 98000000, 19000000, 4900000, 7233.0],
  [120000000, 120000000, 24000000, 6000000, 8680.0],
 ],
 range: [
  [9500000, 9500000, 1900000, 470000, 962.5],
  [12000000, 12000000, 2500000, 630000, 1444.0],
  [15000000, 15000000, 3100000, 780000, 2022.0],
  [21000000, 21000000, 4200000, 1000000, 2831.0],
  [28000000, 28000000, 5700000, 1400000, 3963.0],
  [36000000, 36000000, 7300000, 1800000, 4557.0],
  [52000000, 52000000, 10000000, 2600000, 5469.0],
  [69000000, 69000000, 13000000, 3400000, 6289.0],
  [86000000, 86000000, 17000000, 4300000, 7233.0],
  [100000000, 100000000, 21000000, 5800000, 8680.0],
 ],
 stable: [
  [9500000, 9500000, 1900000, 470000, 962.5],
  [12000000, 12000000, 2500000, 630000, 1444.0],
  [15000000, 15000000, 3100000, 780000, 2022.0],
  [21000000, 21000000, 4200000, 1000000, 2831.0],
  [28000000, 28000000, 5700000, 1400000, 3963.0],
  [36000000, 36000000, 7300000, 1800000, 4557.0],
  [52000000, 52000000, 10000000, 2600000, 5469.0],
  [69000000, 69000000, 13000000, 3400000, 6289.0],
  [86000000, 86000000, 17000000, 4300000, 7233.0],
  [100000000, 100000000, 21000000, 5800000, 8680.0],
 ],
 barracks: [
  [9500000, 9500000, 1900000, 470000, 962.5],
  [12000000, 12000000, 2500000, 630000, 1444.0],
  [15000000, 15000000, 3100000, 780000, 2022.0],
  [21000000, 21000000, 4200000, 1000000, 2831.0],
  [28000000, 28000000, 5700000, 1400000, 3963.0],
  [36000000, 36000000, 7300000, 1800000, 4557.0],
  [52000000, 52000000, 10000000, 2600000, 5469.0],
  [69000000, 69000000, 13000000, 3400000, 6289.0],
  [86000000, 86000000, 17000000, 4300000, 7233.0],
  [100000000, 100000000, 21000000, 5800000, 8680.0],
 ],
}
/* Per-stage resource amounts are the rounded values published by Kingshot Database.
   Truegold and prerequisite stages are exact for this supported route. */
const townCosts = {
  tc: [[132,67,13,3.3],[158,72,14,3.6],[238,79,15,3.9]],
  embassy: [[33,13,2.7,.67],[39,14,2.9,.72]],
  stable: [[59,23,4.7,1.1]],
  barracks: [[59,23,4.7,1.1],[71,25,5,1.2]],
}
// Published base construction time per stage in minutes.
const townMinutes = {
  tc: [7*1440,9*1440,11*1440],
  embassy: [4*1440+14*60+52,5*1440+22*60+33],
  stable: [1440+60+12],
  barracks: [1440+60+12,1440+8*60+24],
}
const townNames = {tc:'Town Center',embassy:'Embassy',stable:'Stable',barracks:'Barracks',range:'Range',academy:'Academy'}
const costNames = ['Truegold','Bread','Wood','Stone','Iron']
const townLevel = stage => stage<=0?'TC'+(30+stage):stage%5===0?'TG'+stage/5:(stage<5?'30':'TG'+Math.floor(stage/5))+'-'+stage%5

function planTownCenter(start,target,balance,academyReady){
 const route={...start,academy:start.academy??(academyReady?0:null)}, total=[0,0,0,0,0], steps=[]
 let reached=start.tc, blocked=null, affordable=true, affordableCount=0
 function advance(building,to){
  if(!Number.isInteger(route[building])||route[building]<-10){
   throw Error('Enter '+townNames[building]+' at Lv. 20 or higher to estimate this route.')
  }
  while(route[building]<to){
   const next=route[building]+1
   let costs, minutes
   if(next<=0){
    const [bread,wood,stone,iron,baseMinutes,prerequisite]=standardBuildings[building][next+9]
    if(building==='tc'){
     advance('embassy',next-1)
     advance(prerequisite,next-1)
    }
    costs=[0,bread,wood,stone,iron]
    minutes=baseMinutes
   }else{
    const tier=Math.floor(route[building]/5)
    if(building==='tc'){
     advance('embassy',tier*5)
     if(tier===0&&start.tc<=0)advance('academy',0)
     if(tier===1)advance('stable',5)
     if(tier===2)advance('barracks',10)
    }
    const [tg,bulk,stone,iron]=townCosts[building][tier]
    costs=[tg,...[bulk,bulk,stone,iron].map(value=>Math.round(value*1000000))]
    minutes=townMinutes[building][tier]
   }
   costs.forEach((value,i)=>{total[i]+=value})
   route[building]=next
   steps.push({building,stage:next,truegold:costs[0],minutes})
  }
 }
 for(let stage=start.tc+1;stage<=target;stage++){
  const prior={...route}, priorTotal=[...total], priorLength=steps.length
  try{advance('tc',stage)}catch(error){
   Object.assign(route,prior)
   total.splice(0,total.length,...priorTotal)
   steps.length=priorLength
   blocked=error.message
   break
  }
  affordable=affordable&&total.every((cost,i)=>cost<=balance[i])
  if(affordable){reached=stage;affordableCount=steps.length}
 }
 return {reached,blocked,steps,affordableSteps:steps.slice(0,affordableCount),total,short:total.map((value,i)=>Math.max(0,value-balance[i]))}
}
