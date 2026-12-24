// 직접 만든 수기 검산 사례 30건. expected는 손으로 계산한 값이다. 제품 품질 검증이 아니다.
// 실행: node tests/engine.test.js
const load=(a,b)=>{try{return require(a)}catch(e){return require(b)}};
const {solve}=load("../app/engine.js","../engine.js");
const P=(id,price,answers)=>({id,name:id,price,answers});
const cases=[
 // 1 빈 입력
 {n:1,in:{products:[]},buy:[],cov:0,price:0},
 // 2 하나만, 개수 제한 없음
 {n:2,in:{products:[P("a",100,["1","2"])]},buy:["a"],cov:2,price:100},
 // 3 maxBuy=0
 {n:3,in:{products:[P("a",100,["1"])],maxBuy:0},buy:[],cov:0,price:0},
 // 4 예산 부족
 {n:4,in:{products:[P("a",100,["1"])],budget:99},buy:[],cov:0,price:0},
 // 5 예산 정확히 일치
 {n:5,in:{products:[P("a",100,["1"])],budget:100},buy:["a"],cov:1,price:100},
 // 6 보유 제품이 전부 포함 → 추가 구매 없음
 {n:6,in:{products:[P("a",100,["1","2"]),P("b",50,["1"])],ownedIds:["a"]},buy:[],cov:2,price:0},
 // 7 보유 후 부족분만 구매
 {n:7,in:{products:[P("a",100,["1"]),P("b",50,["2"])],ownedIds:["a"]},buy:["b"],cov:2,price:50},
 // 8 같은 답변 중복 등장 1회 계산
 {n:8,in:{products:[P("a",100,["1","1","1"])]},buy:["a"],cov:1,price:100},
 // 9 동률이면 싼 쪽
 {n:9,in:{products:[P("a",200,["1"]),P("b",100,["1"])],maxBuy:1},buy:["b"],cov:1,price:100},
 // 10 동률·동가격이면 사전순
 {n:10,in:{products:[P("b",100,["1"]),P("a",100,["1"])],maxBuy:1},buy:["a"],cov:1,price:100},
 // 11 탐욕 실패 사례: 큰 것 하나(3개)보다 작은 둘(4개)
 {n:11,in:{products:[P("big",300,["1","2","3"]),P("s1",150,["1","2"]),P("s2",150,["3","4"])],budget:300},buy:["s1","s2"],cov:4,price:300},
 // 12 겹침 많은 후보 배제
 {n:12,in:{products:[P("a",100,["1","2"]),P("b",100,["1","2"]),P("c",100,["3"])],maxBuy:2},buy:["a","c"],cov:3,price:200},
 // 13 가격 0원 제품
 {n:13,in:{products:[P("a",0,["1"]),P("b",100,["2"])],budget:0},buy:["a"],cov:1,price:0},
 // 14 가격 없는 후보는 예산 모드에서 제외
 {n:14,in:{products:[{id:"a",name:"a",answers:["1"]},P("b",100,["1"])],budget:1000},buy:["b"],cov:1,price:100},
 // 15 가격 없는 후보는 개수 모드에서 포함
 {n:15,in:{products:[{id:"a",name:"a",answers:["1","2"]},P("b",100,["1"])],maxBuy:1},buy:["a"],cov:2,price:0},
 // 16 보유 id가 목록에 없으면 무시
 {n:16,in:{products:[P("a",100,["1"])],ownedIds:["zzz"]},buy:["a"],cov:1,price:100},
 // 17 maxBuy와 budget 동시
 {n:17,in:{products:[P("a",100,["1"]),P("b",100,["2"]),P("c",100,["3"])],maxBuy:2,budget:1000},buy:["a","b"],cov:2,price:200},
 // 18 예산이 개수보다 먼저 묶음
 {n:18,in:{products:[P("a",100,["1"]),P("b",100,["2"]),P("c",100,["3"])],maxBuy:3,budget:150},buy:["a"],cov:1,price:100},
 // 19 답변 없는 제품은 사지 않음
 {n:19,in:{products:[P("a",100,[]),P("b",100,["1"])]},buy:["b"],cov:1,price:100},
 // 20 전부 보유
 {n:20,in:{products:[P("a",100,["1"]),P("b",100,["2"])],ownedIds:["a","b"]},buy:[],cov:2,price:0},
 // 21 부분집합 관계: 상위 제품 하나가 하위 둘 대체
 {n:21,in:{products:[P("top",250,["1","2","3"]),P("x",100,["1"]),P("y",100,["2"])],budget:250},buy:["top"],cov:3,price:250},
 // 22 같은 포함 수면 싼 조합
 {n:22,in:{products:[P("a",300,["1","2"]),P("b",100,["1"]),P("c",100,["2"])]},buy:["b","c"],cov:2,price:200},
 // 23 같은 포함·같은 가격이면 개수 적은 쪽
 {n:23,in:{products:[P("a",200,["1","2"]),P("b",100,["1"]),P("c",100,["2"])]},buy:["a"],cov:2,price:200},
 // 24 보유 제품 가격 미입력이어도 동작
 {n:24,in:{products:[{id:"a",name:"a",answers:["1"]},P("b",100,["2"])],ownedIds:["a"],budget:100},buy:["b"],cov:2,price:100},
 // 25 큰 예산에서도 불필요한 중복 구매 없음
 {n:25,in:{products:[P("a",100,["1","2"]),P("b",100,["1","2"]),P("c",100,["2","3"])],budget:10000},buy:["a","c"],cov:3,price:200},
 // 26 버티컬 마우스형: 하나가 전부 등장
 {n:26,in:{products:[P("lift",69000,["1","2","3","4","5","6"]),P("other",39000,["1","2"])],maxBuy:2},buy:["lift"],cov:6,price:69000},
 // 27 보유로 이미 절반, 남은 답변 1개짜리만 구매
 {n:27,in:{products:[P("own",0,["1","2","3"]),P("a",100,["3","4"]),P("b",300,["4","5"])],ownedIds:["own"],maxBuy:1},buy:["b"],cov:5,price:300},
 // 28 예산 안에서 포함 최대가 비싼 쪽
 {n:28,in:{products:[P("cheap",100,["1"]),P("exp",500,["1","2","3"])],budget:500},buy:["exp"],cov:3,price:500},
 // 29 음수 가격은 0으로 취급
 {n:29,in:{products:[P("a",-50,["1"])],budget:0},buy:["a"],cov:1,price:0},
 // 30 12개 후보 전수: 짝수 답변만 가진 둘로 전부 포함
 {n:30,in:{products:[P("even",100,["2","4","6","8","10","12"]),P("odd",100,["1","3","5","7","9","11"]),
   ...Array.from({length:10},(_,i)=>P("x"+i,90,[String(i+1)]))],maxBuy:2},buy:["even","odd"],cov:12,price:200},
];
let fail=0;
for(const c of cases){
  const r=solve(c.in);
  const ok=JSON.stringify(r.buyIds)===JSON.stringify(c.buy)&&r.coveredCount===c.cov&&r.totalPrice===c.price;
  if(!ok){fail++;console.log(`FAIL ${c.n}: got buy=${r.buyIds} cov=${r.coveredCount} price=${r.totalPrice}, expected buy=${c.buy} cov=${c.cov} price=${c.price}`);}
}
console.log(`${cases.length-fail}/${cases.length} passed`);
process.exit(fail?1:0);
