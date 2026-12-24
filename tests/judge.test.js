// 조건 적합성 판정 검산 — node tests/judge.test.js
const load=(a,b)=>{try{return require(a)}catch(e){return require(b)}};
const E = load("../app/engine.js","../engine.js");
const D = load("../app/data.verified.js","../data.verified.js");
let pass = 0, fail = 0;
function eq(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; } else { fail++; console.log("FAIL", name, "got", g, "want", w); }
}
const mouse = D.CATEGORIES[0], power = D.CATEGORIES[1], kb = D.CATEGORIES[2];
const byName = (c, n) => c.products.find(p => p.name.includes(n));

// 데이터 상한
eq("품목 3개", D.CATEGORIES.length, 3);
eq("제품 18개 이하", D.totalProducts <= 18, true);
eq("제품 총수", D.totalProducts, 18);

// 보유 제품이 조건 충족 → 유지
let r = E.judge({ products: mouse.products, required: ["leftHand", "smallHand"], ownedId: byName(mouse, "Lift").id });
eq("보유 충족=유지", r.verdict, "keep");
// 보유 제품 조건 미달(충전식 요구, Lift는 건전지) + 후보 있음 → 구매
r = E.judge({ products: mouse.products, required: ["rechargeable"], ownedId: byName(mouse, "Lift").id });
eq("보유 미달+후보=구매", r.verdict, "buy");
eq("구매 후보 1순위 MX Vertical", r.candidates[0].product.name, "로지텍 MX Vertical");
// 보유 제품 사양 미확인 → 보류
r = E.judge({ products: mouse.products, required: ["bluetooth"], ownedId: byName(mouse, "로이체 RX-800V").id });
eq("보유 미확인=보류", [r.verdict, r.reason], ["hold", "owned-unknown"]);
// 가격 없이 조건 체험 가능
r = E.judge({ products: power.products, required: ["qi2_25"] });
eq("가격 없이 구매 판정", r.verdict, "buy");
eq("후보 최대 3개", r.candidates.length <= 3, true);
eq("25W 후보 전부 met", r.candidates.every(c => c.status === "met"), true);
// 아무도 충족 못 하고 미확인도 없음 → 보류(후보 없음)
r = E.judge({ products: kb.products, required: ["mechanicalSilent", "bluetooth"] });
eq("충족 없음=보류", r.verdict, "hold");
// 가격 비교는 2개만 받는다 (3개째 무시)
const ids = power.products.slice(0, 3).map(p => p.id);
r = E.judge({ products: power.products, required: [], prices: { [ids[0]]: 50000, [ids[1]]: 70000, [ids[2]]: 90000 } });
eq("가격 입력 2개 상한", Object.keys(r.prices).length, 2);
// 더 비싼 제품이 추가로 충족하는 조건 + 차액
const bpd008 = byName(power, "BPD008"), pro = byName(power, "2 Pro");
let cmp = E.comparePair(bpd008, pro, 59000, 89000, power.conditions);
eq("차액", cmp.diff, 30000);
eq("추가 충족 조건", cmp.extra.sort(), ["qi2_25", "wired30"].sort());
eq("가격 없으면 비교 없음", E.comparePair(bpd008, pro, null, 89000, power.conditions), null);
// 예산 판정
r = E.judge({ products: power.products, required: ["qi2_15"], budget: 60000,
  prices: { [bpd008.id]: 59000 } });
eq("예산 안 표시", r.candidates.find(c => c.product.id === bpd008.id).withinBudget, true);
// 미확인 사양은 충족으로 세지 않는다
eq("미확인=unknown", E.assess(byName(mouse, "로이체 RX-800V"), ["bluetooth"]).status, "unknown");
// 등장 수는 동률 해소용일 뿐, 조건 충족이 우선
r = E.judge({ products: mouse.products, required: ["rechargeable"] });
eq("충족 우선 정렬", r.candidates[0].status, "met");


// 클로드 검사 반영 (2026-12-24)
// GenRank 최다 등장 제품이 조건에서 탈락하면 판정이 바뀌었음을 드러낸다
r = E.judge({ products: mouse.products, required: ["rechargeable"], totalAnswers: mouse.totalAnswers });
eq("GenRank 영향: Lift 탈락", [r.impact.leaderNames[0], r.impact.leaderMentions, r.impact.changedByConditions], ["로지텍 Lift", 6, true]);
eq("GenRank 영향: 의견 일치", r.impact.unanimous, true);
// 의견이 갈리는 품목은 disagreement 표시
r = E.judge({ products: kb.products, required: ["numpad"], totalAnswers: kb.totalAnswers });
eq("GenRank 영향: 의견 갈림", r.impact.disagreement, true);
// 공식 사양 미확인 2개는 구매 후보 제외, heldProducts로 분리
eq("미확인 2개 후보 제외", r.candidates.some(c => c.product.officialSource === null), false);
eq("미확인 2개 보류 표시", r.heldProducts.map(c => c.product.name).sort(),
  ["아이리버 Silent MWK601", "앱코 MK108"].sort());
// 모름 입력만 있으면 보류 + 다음 행동
r = E.judge({ products: mouse.products, required: [], unknownConditions: ["bluetooth"], totalAnswers: 6 });
eq("모름 입력=보류", [r.verdict, r.reason], ["hold", "unknown-conditions"]);
eq("모름 입력 다음 행동", r.nextActions.length > 0, true);
// 보유 제품 없음/목록에 없음 구분
r = E.judge({ products: mouse.products, required: ["bluetooth"], ownedState: "unlisted", totalAnswers: 6 });
eq("목록에 없음=보류", [r.verdict, r.reason], ["hold", "owned-unlisted"]);
r = E.judge({ products: mouse.products, required: ["bluetooth"], ownedState: "none", totalAnswers: 6 });
eq("보유 없음=구매 가능", r.verdict, "buy");
// 보류 시 다음 행동 안내
r = E.judge({ products: kb.products, required: ["mechanicalSilent", "bluetooth"], totalAnswers: 6 });
eq("보류 다음 행동", r.nextActions.length > 0, true);

// ---- 클로드 재검 반영 (2026-12-24): 직접 돌려볼 네 가지 + 규칙 ----
// 1) 모든 조건 모르겠어요 → 보류 (상관없음처럼 처리해 구매 확정 금지)
r = E.judge({ products: mouse.products, required: [],
  unknownConditions: mouse.conditions.map(c=>c.key), totalAnswers: 6 });
eq("네가지1 모든 조건 모르겠어요=보류", [r.verdict, r.reason], ["hold","unknown-conditions"]);
// 꼭 필요한 조건 + 모르겠어요 섞임 → 후보가 있어도 구매 확정 금지
r = E.judge({ products: mouse.products, required: ["rechargeable"],
  unknownConditions: ["bluetooth"], totalAnswers: 6 });
eq("모르겠어요 섞이면 구매 확정 금지", [r.verdict, r.reason], ["hold","unknown-blocks-buy"]);
// 2) 모든 후보 탈락 예산: 가격 확인한 충족 후보(MX Vertical·RX-800V)가 모두 예산 초과 → 보류
const mxv = byName(mouse,"MX Vertical"), rx800 = byName(mouse,"로이체 RX-800V");
r = E.judge({ products: mouse.products, required: ["rechargeable"], budget: 10000,
  prices: { [mxv.id]: 90000, [rx800.id]: 50000 }, totalAnswers: 6 });
eq("네가지2 모든 후보 예산 탈락=보류", [r.verdict, r.reason], ["hold","over-budget"]);
// 예산만 넣고 가격 미확인 → 예산 안인지 몰라 구매 확정 금지
r = E.judge({ products: mouse.products, required: ["rechargeable"], budget: 100000, totalAnswers: 6 });
eq("예산+가격 미확인=보류", [r.verdict, r.reason], ["hold","budget-price-unknown"]);
// 예산 안 후보 가격 확인되면 구매
r = E.judge({ products: mouse.products, required: ["rechargeable"], budget: 100000,
  prices: { [mxv.id]: 90000 }, totalAnswers: 6 });
eq("예산 안 가격 확인=구매", r.verdict, "buy");
// 3) 보유 없음 → 조건 충족 후보 있으면 구매 (모르는 조건 없을 때)
r = E.judge({ products: mouse.products, required: ["bluetooth"], ownedState: "none", totalAnswers: 6 });
eq("네가지3 보유 없음=구매 가능", r.verdict, "buy");
// 4) 보유 목록에 없음 → 보류
r = E.judge({ products: mouse.products, required: ["bluetooth"], ownedState: "unlisted", totalAnswers: 6 });
eq("네가지4 보유 목록에 없음=보류", [r.verdict, r.reason], ["hold","owned-unlisted"]);
// 동점·흩어짐 규칙: 횟수만으로 보류하지 않고 조건 충족으로 구매 판정
r = E.judge({ products: kb.products, required: ["numpad"], totalAnswers: kb.totalAnswers });
eq("동점 표시", [r.impact.tie, r.impact.consensus], [true,"tie"]);
eq("흩어짐 표시(3/6=절반 이하)", r.impact.scattered, true);
eq("동점·흩어짐이어도 조건 충족=구매", r.verdict, "buy");
r = E.judge({ products: power.products, required: ["qi2_25"], totalAnswers: power.totalAnswers });
eq("보조배터리 최다 2/6 흩어짐", [r.impact.scattered, r.verdict], [true,"buy"]);
// 만장일치여도 조건 탈락 (Lift 6/6, 충전 조건)
r = E.judge({ products: mouse.products, required: ["rechargeable"], totalAnswers: 6 });
eq("만장일치 제품 조건 탈락", [r.impact.consensus, r.impact.leaderBlockedByConditions, r.impact.changedByConditions],
  ["unanimous", true, true]);

console.log(`judge 검산(직접 만든 사례): ${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
