const STORAGE_KEY = "mahjong_state_v1";

function loadState() {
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
  }));

  parsed.handRules = parsed.handRules ?? {
    qixiaodui: false,
    zhanli: false,
    method: null, // "屁" | "夹" | "飘" | null
  };

  return parsed;
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

document.addEventListener("DOMContentLoaded", () => {
  const btnQXD = document.getElementById("btn-qxd");
  const btnZL = document.getElementById("btn-zl");
  const methodPanel = document.getElementById("method-panel");
  const btnBack = document.getElementById("btn-back");
  const btnNext = document.getElementById("btn-next");

  let state = loadState();

  // 没有上一页数据就回首页
  if (!state || !state.players.every((p) => p.locked && p.name.trim())) {
    window.location.href = "./index.html";
    return;
  }

  // 进入 hu.html 时，必须已经有胡牌者
  if (!state.players.some((p) => p.isWinner)) {
    window.location.href = new URL("setup.html", window.location.href).href;
    return;
  }

  function render() {
    const r = state.handRules;

    // 按钮文案
    btnQXD.textContent = r.qixiaodui ? "✅ 七小对" : "七小对";
    btnZL.textContent = r.zhanli ? "✅ 站立" : "站立";

    // 七小对 → 隐藏站立 + 隐藏 method，并且不记录已选method
    if (r.qixiaodui) {
      r.method = null;
      btnZL.style.display = "none";
      methodPanel.style.display = "none";
    } else {
      btnZL.style.display = "";
      methodPanel.style.display = ""; // 永远显示（不再依赖站立）
    }

    // 三选一按钮状态
    const methodBtns = methodPanel.querySelectorAll("button[data-method]");
    methodBtns.forEach((b) => {
      const m = b.dataset.method;
      b.textContent = (r.method === m ? "✅ " : "") + m;
    });

    saveState(state);
  }

  // 七小对：可点可取消
  btnQXD.addEventListener("click", () => {
    const r = state.handRules;
    r.qixiaodui = !r.qixiaodui;
    render();
  });

  // 站立：可点可取消
  btnZL.addEventListener("click", () => {
    const r = state.handRules;
    r.zhanli = !r.zhanli;
    render();
  });

  // 屁/夹/飘（三选一）：只有非七小对时允许选
  methodPanel.addEventListener("click", (e) => {
    const b = e.target?.closest("button[data-method]");
    if (!b) return;

    const r = state.handRules;
    if (r.qixiaodui) return;

    r.method = b.dataset.method; // 只能选一个
    render();
  });

  // 返回上一页
  btnBack.addEventListener("click", () => {
    window.location.href = new URL("setup.html", window.location.href).href;
  });

  // 下一步：跳转到 baopao.html
  btnNext.addEventListener("click", () => {
    saveState(state);
    window.location.href = new URL("baopao.html", window.location.href).href;
  });

  render();
});
