// Base Kingdom of Power rates. Day numbers here are zero-based.
const tRates=[3,4,5,8,12,18,25,35,45,60,75]
const prepRules=[
 ['charm','Governor Charm score increase',70,[0,2,3]],
 ['gear','Governor Gear score increase',36,[4]],
 ['tempered','Tempered Truegold spent',30000,[0,1,4]],
 ['dust','Truegold Dust spent',1000,[0,1,4]],
 ['intel','Intel missions completed',6000,[0,2,4]],
 ['roulette','Hero Roulette spins',8000,[1,2]],
 ['rare','Rare hero shards spent',350,[1,2]],
 ['epic','Epic hero shards spent',1220,[1,2]],
 ['mythic','Mythic hero shards spent',3040,[1,2]],
 ['pet','Pet advancement score increase',50,[2,4]],
 ['advanced','Advanced Taming Marks spent',15000,[2,4]],
 ['common','Common Taming Marks spent',1150,[2,4]],
 ['hammers','Forgehammers spent',4000,[3,4]],
 ['widgets','Hero exclusive widgets spent',8000,[3,4]],
 ['mithril','Mithril spent',40000,[3,4]],
 ['emblems','Master Emblems spent (exclude General)',6000,[1,2]],
 ['manuscripts','Master’s Manuscripts spent',60,[1,2]],
 ['master','Master speedup minutes spent',30,[0,1,4]],
 ['buildMinutes','Construction speedup minutes spent',30,[0,1,4]],
 ['researchMinutes','Research speedup minutes spent',30,[0,1,4]],
 ['trainMinutes','Training speedup minutes spent',30,[0,1,4]],
 ['gatherBread','Bread gathered',2,[1,3,4],1000],
 ['gatherWood','Wood gathered',2,[1,3,4],1000],
 ['gatherStone','Stone gathered',2,[1,3,4],200],
 ['gatherIron','Iron gathered',2,[1,3,4],50],
 ...tRates.map((rate,i)=>['troop'+(i+1),'New T'+(i+1)+' troops trained',rate,[3]]),
]
const prepRulesFor=day=>prepRules.filter(rule=>rule[3].includes(day))
function scorePrep(day,counts){
 let total=prepRulesFor(day).reduce((sum,[key,,rate,,unit=1])=>sum+Math.floor((counts[key]??0)/unit)*rate,0)
 if(day===3&&counts.promotionTo>counts.promotionFrom){
  total+=(counts.promotionCount??0)*(tRates[counts.promotionTo-1]-tRates[counts.promotionFrom-1])
 }
 return total
}
