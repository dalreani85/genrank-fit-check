// 다 사야 할까? — 조합 계산 엔진
// 입력: products[{id,name,price,answers:[answerId...]}], ownedIds, budget, maxBuy
// answerId는 "질문slug|모델|주차" 형태를 권장한다. 같은 제품이 한 답변에 중복 등장해도 1회로 센다.
// 최적화 순서: ①포함 답변 수 최대 ②총 구매비 최소 ③구매 개수 최소 ④id 사전순(결정적 결과)
// 후보가 24개를 넘으면 기여도 상위 24개로 줄인 뒤 전수 탐색한다(화면에 축소 사실 표기 필요).
(function (root) {
  "use strict";
  function uniq(a){return [...new Set(a)];}
  function normalize(products){
    return products.map(p=>({id:String(p.id),name:p.name||String(p.id),
      price:p.price==null||p.price===""||!Number.isFinite(+p.price)?null:Math.max(0,+p.price),
      answers:uniq(p.answers||[])}));
  }
  function coverage(products, ids){
    const byId=new Map(products.map(p=>[p.id,p])); const set=new Set();
    ids.forEach(id=>{const p=byId.get(id); if(p) p.answers.forEach(a=>set.add(a));});
    return set;
  }
  function better(a,b){
    if(!b) return true;
    if(a.coveredCount!==b.coveredCount) return a.coveredCount>b.coveredCount;
    if(a.totalPrice!==b.totalPrice) return a.totalPrice<b.totalPrice;
    if(a.buyIds.length!==b.buyIds.length) return a.buyIds.length<b.buyIds.length;
    return a.buyIds.join(",")<b.buyIds.join(",");
  }
  function solve(input){
    const products=normalize(input.products||[]);
    const ownedIds=uniq((input.ownedIds||[]).map(String)).filter(id=>products.some(p=>p.id===id));
    const budget=input.budget==null?Infinity:Math.max(0,+input.budget);
    const maxBuy=input.maxBuy==null?Infinity:Math.max(0,Math.floor(+input.maxBuy));
    const ownedSet=coverage(products,ownedIds);
    let candidates=products.filter(p=>!ownedIds.includes(p.id));
    const unpriced=candidates.filter(p=>p.price===null).map(p=>p.id);
    // 가격이 없는 후보는 예산 모드에서는 제외, 개수 모드(budget=Infinity)에서는 포함 가능
    if(Number.isFinite(budget)) candidates=candidates.filter(p=>p.price!==null);
    candidates=candidates.map(p=>({...p,price:p.price??0,
      marginal:p.answers.filter(a=>!ownedSet.has(a)).length}));
    let truncated=false;
    if(candidates.length>24){
      truncated=true;
      candidates=[...candidates].sort((a,b)=>b.marginal-a.marginal||a.price-b.price||a.id.localeCompare(b.id)).slice(0,24);
    }
    candidates.sort((a,b)=>a.id.localeCompare(b.id));
    let best=null;
    const n=candidates.length;
    // 전수 탐색 (n<=24). 가지치기: 남은 후보 전부 사도 best를 못 넘으면 중단.
    const suffixUnion=[]; let acc=new Set();
    for(let i=n-1;i>=0;i--){acc=new Set([...acc,...candidates[i].answers]);suffixUnion[i]=acc;}
    function dfs(i,buyIds,price,covered){
      const cur={buyIds:[...buyIds],totalPrice:price,coveredCount:covered.size};
      if(better(cur,best)) best=cur;
      if(i>=n||buyIds.length>=maxBuy) return;
      if(best){
        const optimistic=new Set([...covered,...(suffixUnion[i]||[])]);
        if(optimistic.size<best.coveredCount) return;
        if(optimistic.size===best.coveredCount&&price>best.totalPrice) return;
      }
      const p=candidates[i];
      if(price+p.price<=budget){
        const next=new Set(covered); p.answers.forEach(a=>next.add(a));
        buyIds.push(p.id); dfs(i+1,buyIds,price+p.price,next); buyIds.pop();
      }
      dfs(i+1,buyIds,price,covered);
    }
    dfs(0,[],0,new Set(ownedSet));
    const allAnswers=coverage(products,products.map(p=>p.id));
    const coveredSet=coverage(products,[...ownedIds,...best.buyIds]);
    const newly=[...coveredSet].filter(a=>!ownedSet.has(a)).sort();
    const uncovered=[...allAnswers].filter(a=>!coveredSet.has(a)).sort();
    // 각 구매 제품의 단독 기여(그 제품만 뺐을 때 잃는 답변)
    const contributions=best.buyIds.map(id=>{
      const without=coverage(products,[...ownedIds,...best.buyIds.filter(x=>x!==id)]);
      return {id,lostIfRemoved:[...coveredSet].filter(a=>!without.has(a)).sort()};
    });
    // 사지 않은 후보의 추가 기여(다음 구매 후보 안내)
    const nextCandidates=candidates.filter(p=>!best.buyIds.includes(p.id))
      .map(p=>({id:p.id,price:p.price,adds:p.answers.filter(a=>!coveredSet.has(a)).sort()}))
      .filter(p=>p.adds.length>0)
      .sort((a,b)=>b.adds.length-a.adds.length||a.price-b.price||a.id.localeCompare(b.id));
    return {ownedIds,buyIds:best.buyIds,totalPrice:best.totalPrice,
      ownedCovered:[...ownedSet].sort(),newlyCovered:newly,
      coveredCount:coveredSet.size,totalAnswers:allAnswers.size,uncovered,
      contributions,nextCandidates,unpriced,truncated,
      budget:Number.isFinite(budget)?budget:null,maxBuy:Number.isFinite(maxBuy)?maxBuy:null};
  }
  // 일반 구매자 모드: 예산 안에서 AI 답변에 가장 많이 등장한 제품 1개.
  // 가격은 GenRank에 없으므로 사용자가 입력한 가격만 쓴다. 가격 없는 제품은
  // 예산 판정에서 제외하고 unpriced로 돌려준다(없는 가격을 지어내지 않는다).
  // 동률이면 싼 쪽. 더 쓰면 등장 수가 늘어나는 가장 싼 대안(spendMore)과
  // 가격대별 최선(bands)을 함께 줘서 "얼마까지 쓸 가치가 있는지"를 보여준다.
  function pickOne(input){
    const products=normalize(input.products||[]);
    const budget=input.budget==null?Infinity:Math.max(0,+input.budget);
    const priced=products.filter(p=>p.price!==null&&p.answers.length>0);
    const unpriced=products.filter(p=>p.price===null).map(p=>p.id);
    const rank=(a,b)=>b.answers.length-a.answers.length||a.price-b.price||a.id.localeCompare(b.id);
    const within=priced.filter(p=>p.price<=budget).sort(rank);
    const best=within[0]||null;
    const leader=[...products].filter(p=>p.answers.length>0)
      .sort((a,b)=>b.answers.length-a.answers.length||a.id.localeCompare(b.id))[0]||null;
    const spendMore=best?priced.filter(p=>p.answers.length>best.answers.length).sort(rank)[0]||null:null;
    const bands=(input.bands||[]).map(limit=>{
      const b=priced.filter(p=>p.price<=limit).sort(rank)[0]||null;
      return {limit,id:b?b.id:null,mentions:b?b.answers.length:0,price:b?b.price:null};
    });
    return {bestId:best?best.id:null,bestMentions:best?best.answers.length:0,
      bestPrice:best?best.price:null,
      alternatives:within.slice(1,4).map(p=>({id:p.id,mentions:p.answers.length,price:p.price})),
      leaderId:leader?leader.id:null,leaderMentions:leader?leader.answers.length:0,
      spendMore:spendMore?{id:spendMore.id,mentions:spendMore.answers.length,
        price:spendMore.price,extra:spendMore.price-best.price,
        gain:spendMore.answers.length-best.answers.length}:null,
      bands,unpriced,pricedCount:priced.length,
      budget:Number.isFinite(budget)?budget:null};
  }
  // ---- 조건 적합성 판정 (2026-12-22 아스트라 점검 반영) ----
  // specs 값이 null이면 공식 사양 미확인 = 판단 보류. true/false만 판정에 쓴다.
  function assess(product, required){
    const met=[],unmet=[],unknown=[];
    for(const key of required||[]){
      const v=product.specs?product.specs[key]:null;
      if(v===true)met.push(key); else if(v===false)unmet.push(key); else unknown.push(key);
    }
    return {product,met,unmet,unknown,
      status:unmet.length?"unmet":(unknown.length?"unknown":"met")};
  }
  // 구매/유지/보류 판정. 가격은 선택 입력이며, 가격 비교는 최대 2개만 받는다.
  // GenRank 등장 기록은 후보군과 의견 차이를 보여주는 입력이다. 등장 횟수만으로
  // 구매를 확정하지 않고, 공식 사양으로 확인한 조건이 판정을 뒤집는 지점을 함께 돌려준다.
  function judge(input){
    const products=input.products||[], required=input.required||[];
    const unknownConditions=(input.unknownConditions||[]).filter(k=>!required.includes(k));
    const ownedId=input.ownedId||null;
    const ownedState=input.ownedState||(ownedId?"listed":"none");
    const budget=Number.isFinite(input.budget)&&input.budget>0?input.budget:null;
    const prices={};
    for(const [id,p] of Object.entries(input.prices||{}).slice(0,2))
      if(Number.isFinite(p)&&p>0)prices[id]=p;
    const assessed=products.map(p=>assess(p,required));
    const owned=ownedId?assessed.find(a=>a.product.id===ownedId)||null:null;
    const isUnverified=a=>a.product.officialSource===null;
    const heldProducts=assessed.filter(a=>a.product.id!==ownedId&&isUnverified(a));
    const eligible=assessed.filter(a=>a.product.id!==ownedId&&!isUnverified(a));
    let verdict,reason;
    if(!required.length){verdict="hold";reason=unknownConditions.length?"unknown-conditions":"no-conditions";}
    else if(ownedState==="unlisted"){verdict="hold";reason="owned-unlisted";}
    else if(owned&&owned.status==="met"){verdict="keep";reason="owned-meets";}
    else if(owned&&(owned.status==="unknown"||isUnverified(owned))){verdict="hold";reason="owned-unknown";}
    else{
      const fit=eligible.filter(a=>a.status==="met");
      if(fit.length&&unknownConditions.length){
        // "모르겠어요"는 "상관없음"이 아니다. 모르는 조건이 하나라도 있으면
        // 그 조건에서 탈락할 수 있으므로 구매를 확정하지 않고 보류한다.
        verdict="hold";reason="unknown-blocks-buy";}
      else if(fit.length&&budget){
        const pricedFit=fit.filter(a=>prices[a.product.id]);
        const withinFit=pricedFit.filter(a=>prices[a.product.id]<=budget);
        const unpricedFit=fit.filter(a=>!prices[a.product.id]);
        if(withinFit.length){verdict="buy";reason=owned?"owned-unmet":"candidate-meets";}
        else if(pricedFit.length&&!unpricedFit.length){
          // 가격을 확인한 조건 충족 후보가 전부 예산 초과 = 전부 탈락
          verdict="hold";reason="over-budget";}
        else{
          // 예산을 넣었는데 가격을 확인하지 않은 충족 후보만 남으면
          // 예산 안인지 알 수 없어 구매를 확정하지 않는다.
          verdict="hold";reason="budget-price-unknown";}
      }
      else if(fit.length){verdict="buy";reason=owned?"owned-unmet":"candidate-meets";}
      else if(eligible.some(a=>a.status==="unknown")||heldProducts.length){
        verdict="hold";reason="candidate-unknown";}
      else{verdict="hold";reason="no-candidate";}
    }
    // 후보 최대 3개: 공식 사양 미확인 제품은 구매 후보에서 제외한다.
    const candidates=eligible
      .sort((a,b)=>b.met.length-a.met.length||a.unknown.length-b.unknown.length
        ||(b.product.mentions||0)-(a.product.mentions||0)
        ||String(a.product.id).localeCompare(String(b.product.id)))
      .slice(0,3)
      .map(a=>({...a,price:prices[a.product.id]||null,
        withinBudget:budget&&prices[a.product.id]?prices[a.product.id]<=budget:null}));
    // GenRank 데이터가 판정에 미치는 영향: 최다 등장 제품이 조건에서 탈락하는지,
    // 의견이 갈리는지(최다 등장 횟수와 전체 답변 수), 추천 이유가 무엇인지 드러낸다.
    const totalAnswers=input.totalAnswers||Math.max(0,...products.map(p=>(p.models||[]).length));
    const maxMentions=Math.max(0,...products.map(p=>p.mentions||0));
    const leaders=assessed.filter(a=>(a.product.mentions||0)===maxMentions&&maxMentions>0);
    const topFit=candidates.find(a=>a.status==="met")||null;
    const leaderFit=leaders.some(a=>a.status==="met"&&!isUnverified(a));
    const impact={
      totalAnswers,maxMentions,
      leaderIds:leaders.map(a=>a.product.id),
      leaderNames:leaders.map(a=>a.product.name),
      leaderMentions:maxMentions,
      leaderModels:[...new Set(leaders.flatMap(a=>a.product.models||[]))],
      leaderReasons:leaders.map(a=>a.product.recommendationReason||null),
      leaderStatus:leaders.map(a=>isUnverified(a)?"unverified":a.status),
      disagreement:totalAnswers>0&&maxMentions<totalAnswers,
      unanimous:totalAnswers>0&&maxMentions===totalAnswers,
      // 횟수 규칙: 등장 횟수는 품질 순위가 아니라 조건 충족 후보 사이의
      // 동점 해소에만 쓴다. 최다 등장 동점(tie)이거나 최다 등장이 전체의
      // 절반 이하로 흩어진 경우(scattered)에도 횟수만으로 구매/보류를
      // 정하지 않는다. 구매는 조건 충족, 보류는 조건 미충족·모르는 조건·
      // 예산 미확인으로만 정한다.
      tie:leaders.length>1,
      scattered:totalAnswers>0&&maxMentions*2<=totalAnswers,
      consensus:totalAnswers===0?"none"
        :(maxMentions===totalAnswers?"unanimous"
        :(leaders.length>1?"tie"
        :(maxMentions*2<=totalAnswers?"scattered":"majority"))),
      topFitTied:!!(topFit&&eligible.filter(a=>a.status==="met"
        &&(a.product.mentions||0)===(topFit.product.mentions||0)).length>1),
      topFitId:topFit?topFit.product.id:null,
      topFitName:topFit?topFit.product.name:null,
      topFitMentions:topFit?topFit.product.mentions||0:null,
      topFitReason:topFit?topFit.product.recommendationReason||null:null,
      // 등장 횟수만 봤다면 골랐을 제품이 조건 때문에 바뀌었는가
      changedByConditions:!!(required.length&&topFit&&!leaders.some(a=>a.product.id===topFit.product.id)),
      leaderBlockedByConditions:!!(required.length&&leaders.length&&!leaderFit),
    };
    const nextActions={
      "no-conditions":["꼭 필요한 조건을 하나 이상 고르세요."],
      "unknown-conditions":["모르겠다고 한 조건은 상관없음과 다릅니다. 사용 장면을 떠올려 꼭 필요한지, 상관없는지 정한 뒤 다시 보세요."],
      "unknown-blocks-buy":["모르겠다고 한 조건이 있어 구매를 확정하지 않았습니다. 그 조건을 꼭 필요/상관없음 중 하나로 정하면 판정이 확정됩니다."],
      "over-budget":["가격을 확인한 조건 충족 후보가 모두 예산을 넘었습니다. 예산을 올리거나 조건을 하나 줄여 다시 보세요."],
      "budget-price-unknown":["예산을 넣었지만 조건 충족 후보의 가격을 확인하지 못해 구매를 확정하지 않았습니다. 후보 카드에 본 가격을 넣어 주세요."],
      "owned-unlisted":["가진 제품의 모델명을 제조사 공식 사양에서 확인해 고른 조건과 대조하세요. 확인 전에는 유지 여부를 확정하지 않습니다."],
      "owned-unknown":["가진 제품의 제조사 공식 사양을 확인하세요. 확인 전에는 새로 사지 마세요."],
      "candidate-unknown":["공식 사양 미확인 제품은 구매 후보에서 제외했습니다. 제조사 사양을 확인하거나 조건을 줄여 다시 보세요."],
      "no-candidate":["조건을 하나 줄이거나 다른 품목을 보세요. 조건을 모두 채우는 검증 제품이 없습니다."],
    }[reason]||[];
    return {verdict,reason,owned,ownedState,unknownConditions,candidates,heldProducts,impact,nextActions,budget,prices};
  }
  // 두 후보 가격 비교: 더 비싼 쪽이 추가로 충족하는 조건과 차액만 표시한다.
  function comparePair(a,b,priceA,priceB,conditions){
    if(!Number.isFinite(priceA)||!Number.isFinite(priceB)||priceA<=0||priceB<=0)return null;
    const [cheap,exp,cheapPrice,expPrice]=priceA<=priceB?[a,b,priceA,priceB]:[b,a,priceB,priceA];
    const extra=[],missing=[],unknown=[];
    for(const c of conditions||[]){
      const cv=cheap.specs?cheap.specs[c.key]:null, ev=exp.specs?exp.specs[c.key]:null;
      if(ev===true&&cv===false)extra.push(c.key);
      else if(ev===false&&cv===true)missing.push(c.key);
      else if(ev===null||cv===null)unknown.push(c.key);
    }
    return {cheapId:cheap.id,expensiveId:exp.id,diff:expPrice-cheapPrice,extra,missing,unknown};
  }
  const api={solve,pickOne,assess,judge,comparePair,coverage:(p,ids)=>[...coverage(normalize(p),ids)].sort()};
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  root.BuyAllEngine=api;
})(typeof window!=="undefined"?window:globalThis);
