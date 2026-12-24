// pickOne 수기 검산 — 일반 구매자 모드 (예산 안 1개 추천)
const load=(a,b)=>{try{return require(a)}catch(e){return require(b)}};
const {pickOne}=load("../app/engine.js","../engine.js");
const P=(id,price,n)=>({id,name:id,price,answers:Array.from({length:n},(_,i)=>String(i+1))});
const cases=[
 {n:1,in:{products:[P("a",30000,5),P("b",50000,6)],budget:40000},best:"a",m:5},
 {n:2,in:{products:[P("a",30000,5),P("b",50000,6)],budget:60000},best:"b",m:6},
 {n:3,in:{products:[P("a",50000,5),P("b",30000,5)],budget:60000},best:"b",m:5}, // 동률이면 싼 쪽
 {n:4,in:{products:[{id:"a",name:"a",answers:["1","2"]},P("b",30000,1)],budget:60000},best:"b",m:1}, // 가격 없음 제외
 {n:5,in:{products:[P("a",90000,6)],budget:50000},best:null,m:0},
 {n:6,in:{products:[P("a",30000,0),P("b",30000,2)],budget:50000},best:"b",m:2},
];
let fail=0;
for(const c of cases){
  const r=pickOne(c.in);
  if(r.bestId!==c.best||r.bestMentions!==c.m){fail++;console.log(`FAIL ${c.n}: got ${r.bestId}/${r.bestMentions} expected ${c.best}/${c.m}`);}
}
// spendMore: 더 쓰면 등장 +1, 추가 비용 계산
let r=pickOne({products:[P("a",30000,5),P("b",80000,6)],budget:40000});
if(!r.spendMore||r.spendMore.id!=="b"||r.spendMore.extra!==50000||r.spendMore.gain!==1){fail++;console.log("FAIL spendMore",r.spendMore);}
// bands: 가격대별 최선
r=pickOne({products:[P("a",30000,3),P("b",70000,5),P("c",150000,6)],budget:200000,bands:[50000,100000,200000]});
if(JSON.stringify(r.bands.map(b=>b.id))!==JSON.stringify(["a","b","c"])){fail++;console.log("FAIL bands",r.bands);}
// leader는 가격 무관 최다 등장
r=pickOne({products:[{id:"x",name:"x",answers:["1","2","3"]},P("b",30000,1)],budget:60000});
if(r.leaderId!=="x"||r.leaderMentions!==3){fail++;console.log("FAIL leader",r.leaderId);}
console.log(`${9-fail}/9 passed`);
process.exit(fail?1:0);
