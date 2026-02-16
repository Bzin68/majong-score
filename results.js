const STORAGE_KEY = "mahjong_state_v1";

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.players) || parsed.players.length !== 4) return null;

    parsed.players = parsed.players.map((p) => ({
      name: typeof p?.name === "string" ? p.name : "",
      locked: !!p?.locked,
      isDealer: !!p?.isDealer,
      isWinner: !!p?.isWinner,
      eggs: Number.isFinite(Number(p?.eggs)) ? Number(p.eggs) : 0,
      score: Number.isFinite(Number(p?.score)) ? Number(p.score) : 0,
    }));

    parsed.handRules = parsed.handRules ?? {
      qixiaodui: false,
      zhanli: false,
      method: null, // "屁"|"夹"|"飘"|null
    };

    parsed.baopao = parsed.baopao ?? {
      mode: null, // "摸宝"|"对宝"|"点炮"|null
      paoerIndex: null, // number|null
      bao: null, // "包"|"不包"|null
    };

    return parsed;
  } catch {
    return null;
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function moneyClass(v) {
  if (v > 0) return "amount-pos";
  if (v < 0) return "amount-neg";
  return "amount-zero";
}

function formatSigned(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n === 0) return "0";
  return (n > 0 ? "+" : "") + String(n);
}

function buildRuleSummary(state) {
  const parts = [];

  const hr = state.handRules ?? {};
  const huParts = [];
  if (hr.qixiaodui) huParts.push("七小对");
  if (hr.zhanli) huParts.push("站立");
  if (hr.method) huParts.push(hr.method);
  parts.push(`胡法：${huParts.length ? huParts.join(" · ") : "无"}`);

  const bp = state.baopao ?? {};
  let bpText = bp.mode ?? "未选";
  if (bp.mode === "点炮") {
    const paoerName =
      Number.isInteger(bp.paoerIndex) && state.players[bp.paoerIndex]
        ? state.players[bp.paoerIndex].name
        : "未选";
    const baoText = bp.bao ?? "未选";
    bpText = `点炮（点炮者：${paoerName}，${baoText}）`;
  }
  parts.push(`宝/炮：${bpText}`);

  return parts;
}

/**
 * 按规则计算本局输赢（整数分）
 * delta[i]：正=赢，负=输
 */
function calculateSettlement(state) {
  const players = state.players;

  const dealerIndex = players.findIndex((p) => p.isDealer);
  const winnerIndex = players.findIndex((p) => p.isWinner);

  if (dealerIndex < 0 || winnerIndex < 0) {
    return { delta: [0, 0, 0, 0], debug: { error: "missing dealer/winner" } };
  }

  const losers = [0, 1, 2, 3].filter((i) => i !== winnerIndex);

  // 1) 累加倍率（所有输家共同的基础倍率）
  let mult = 1;

  if (state.handRules?.qixiaodui) mult *= 16;
  if (state.handRules?.zhanli) mult *= 2;

  const method = state.handRules?.method;
  if (method === "夹") mult *= 2;
  else if (method === "飘") mult *= 4;

  const mode = state.baopao?.mode;
  if (mode === "摸宝") mult *= 4;
  else if (mode === "对宝") mult *= 8;
  // 点炮：倍率先不变（后面单独处理包/不包的特殊规则）

  // 2) 先算每个输家的 baseLoss（含庄家输×2、胡牌者是庄家则输家再×2）
  const baseLoss = {};
  losers.forEach((i) => {
    let v = 1 * mult;

    // 输家是庄家：×2
    if (i === dealerIndex) v *= 2;

    // 胡牌者是庄家：所有输家再×2
    if (winnerIndex === dealerIndex) v *= 2;

    baseLoss[i] = v;
  });

  // 3) 应用点炮规则：包 / 不包
  const finalLoss = {};
  losers.forEach((i) => (finalLoss[i] = baseLoss[i]));

  if (mode === "点炮") {
    const paoer = state.baopao?.paoerIndex;
    const baoFlag = state.baopao?.bao; // "包" | "不包" | null

    // 点炮者必须是输家之一
    if (Number.isInteger(paoer) && losers.includes(paoer)) {
      if (baoFlag === "包") {
        // 包：点炮者输三家钱，其他两位输家变0
        const total = losers.reduce((sum, i) => sum + baseLoss[i], 0);
        losers.forEach((i) => (finalLoss[i] = 0));
        finalLoss[paoer] = total;
      } else {
        // 不包：点炮者输分×2，其他输家不变
        finalLoss[paoer] = (baseLoss[paoer] || 0) * 2;
      }
    }
  }

  // 4) 汇总胡牌输赢（赢家赢=三家输之和）
  const delta = [0, 0, 0, 0];
  let winGain = 0;

  losers.forEach((i) => {
    const loss = finalLoss[i] || 0;
    delta[i] -= loss;
    winGain += loss;
  });
  delta[winnerIndex] += winGain;

  // 5) 蛋规则：每个蛋从每个其他玩家各获得同等分数（纯转账，守恒）
  for (let i = 0; i < 4; i++) {
    const e = Number.isFinite(players[i].eggs) ? players[i].eggs : 0;
    if (e === 0) continue;

    for (let j = 0; j < 4; j++) {
      if (j === i) continue;
      delta[i] += e;
      delta[j] -= e;
    }
  }

  return {
    delta,
    debug: {
      dealerIndex,
      winnerIndex,
      mult,
      baseLoss,
      finalLoss,
      mode,
      method,
    },
  };
}

document.addEventListener("DOMContentLoaded", () => {
  const elResults = document.getElementById("results");
  const btnBack = document.getElementById("btn-back");
  const btnRestart = document.getElementById("btn-restart");

  const state = loadState();
  if (!state) {
    window.location.href = new URL("index.html", window.location.href).href;
    return;
  }

  if (!state.players.every((p) => p.locked && p.name.trim())) {
    window.location.href = new URL("index.html", window.location.href).href;
    return;
  }

  if (!state.players.some((p) => p.isDealer) || !state.players.some((p) => p.isWinner)) {
    window.location.href = new URL("setup.html", window.location.href).href;
    return;
  }

  const { delta } = calculateSettlement(state);

  // 写回每人本局得失分
  state.players.forEach((p, i) => {
    p.score = delta[i];
  });
  saveState(state);

  const ruleSummary = buildRuleSummary(state);

  if (elResults) {
    elResults.innerHTML = "";

    state.players.forEach((p, i) => {
      const tags = [];
      if (p.isDealer) tags.push(`<span class="tag dealer">庄家</span>`);
      if (p.isWinner) tags.push(`<span class="tag winner">胡牌</span>`);
      if (Number(p.eggs) > 0) tags.push(`<span class="tag">蛋×${Number(p.eggs)}</span>`);

      const amountText = formatSigned(delta[i]);

      const extra =
        p.isWinner
          ? `<div class="small-note">${ruleSummary.map(escapeHtml).join("<br/>")}</div>`
          : "";

      const card = document.createElement("section");
      card.className = "result-item";
      card.innerHTML = `
        <div class="result-top">
          <div class="result-name">${escapeHtml(p.name || `玩家${i + 1}`)}</div>
          <div class="result-tags">${tags.join("")}</div>
        </div>
        <div class="result-amount ${moneyClass(delta[i])}">${amountText}</div>
        ${extra}
      `;
      elResults.appendChild(card);
    });
  }

  if (btnBack) {
    btnBack.addEventListener("click", () => {
      window.location.href = new URL("baopao.html", window.location.href).href;
    });
  }

  if (btnRestart) {
    btnRestart.addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY);
      window.location.href = new URL("index.html", window.location.href).href;
    });
  }
});
