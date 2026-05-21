(function () {
  const yen = new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY", maximumFractionDigits: 0 });
  const checklistKey = "tomoHousingLoanChecks";
  const memoKey = "tomoHousingLoanMemo";

  function numberValue(form, name) {
    const value = Number(form.elements[name]?.value || 0);
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  function initChecks() {
    const saved = JSON.parse(localStorage.getItem(checklistKey) || "{}");
    document.querySelectorAll("[data-save-check]").forEach((box, index) => {
      const key = box.closest("fieldset")?.querySelector("legend")?.textContent || box.closest("section")?.id || "check";
      const id = `${key}:${index}:${box.parentElement.textContent.trim()}`;
      box.dataset.checkId = id;
      box.checked = Boolean(saved[id]);
      box.addEventListener("change", () => {
        saved[id] = box.checked;
        localStorage.setItem(checklistKey, JSON.stringify(saved));
      });
    });
  }

  function calcPerson(balance, limit, rate, incomeTax, residentTax) {
    const target = Math.min(balance || 0, limit || balance || 0);
    const theory = Math.floor(target * rate);
    const incomeUsed = Math.min(theory, incomeTax);
    const remaining = Math.max(theory - incomeUsed, 0);
    const residentCap = Math.min(residentTax, 97500);
    const residentUsed = Math.min(remaining, residentCap);
    return { target, theory, incomeUsed, residentUsed, unused: Math.max(theory - incomeUsed - residentUsed, 0) };
  }

  function renderSimulator() {
    const form = document.getElementById("simForm");
    const result = document.getElementById("simResult");
    if (!form || !result) return;

    const balance = numberValue(form, "balance");
    const limit = numberValue(form, "limit") || balance;
    const rate = numberValue(form, "rate") || 0.007;
    const years = numberValue(form, "years");
    const aBalance = numberValue(form, "aBalance") || balance;
    const bBalance = numberValue(form, "bBalance");
    const loanType = form.elements.loanType.value;
    const a = calcPerson(aBalance, limit, rate, numberValue(form, "aIncomeTax"), numberValue(form, "aResidentTax"));
    const b = calcPerson(bBalance, limit, rate, numberValue(form, "bIncomeTax"), numberValue(form, "bResidentTax"));
    const total = calcPerson(balance, limit, rate, numberValue(form, "aIncomeTax") + numberValue(form, "bIncomeTax"), numberValue(form, "aResidentTax") + numberValue(form, "bResidentTax"));

    const warnings = [];
    if (!balance && !aBalance && !bBalance) warnings.push("ローン残高が未入力です。年末残高証明書や年末残高情報を確認してください。");
    if (!limit) warnings.push("借入限度額が未入力です。住宅性能区分と入居年で変わるため公式情報で確認してください。");
    if (rate <= 0 || rate > 0.02) warnings.push("控除率が通常想定から外れている可能性があります。入力値を確認してください。");
    if (years && years > 13) warnings.push("控除期間は住宅区分や入居年で変わります。長すぎる場合は公式情報を確認してください。");
    if (loanType === "ペアローン" && (!aBalance || !bBalance)) warnings.push("ペアローンの場合は夫婦それぞれの残高を分けて入力してください。");
    if (loanType === "連帯債務") warnings.push("連帯債務は持分・負担割合の確認が重要です。金融機関と税務署に確認してください。");

    const pairRows = loanType === "ペアローン" || loanType === "連帯債務"
      ? `<li>ともさん側で使えそうな控除額の目安：${yen.format(a.incomeUsed + a.residentUsed)}（使い切れない可能性：${yen.format(a.unused)}）</li>
         <li>妻側で使えそうな控除額の目安：${yen.format(b.incomeUsed + b.residentUsed)}（使い切れない可能性：${yen.format(b.unused)}）</li>`
      : `<li>入力全体で使えそうな控除額の目安：${yen.format(total.incomeUsed + total.residentUsed)}（使い切れない可能性：${yen.format(total.unused)}）</li>`;

    result.innerHTML = `
      <h3>計算結果の目安</h3>
      <ul>
        <li>控除対象になるローン残高の目安：${yen.format(Math.min(balance || aBalance + bBalance, limit || balance || aBalance + bBalance))}</li>
        <li>理論上の控除額の目安：${yen.format(Math.floor(Math.min(balance || aBalance + bBalance, limit || balance || aBalance + bBalance) * rate))}</li>
        <li>所得税から控除できる目安：${yen.format(total.incomeUsed)}</li>
        <li>住民税から控除できる可能性の目安：${yen.format(total.residentUsed)}</li>
        ${pairRows}
      </ul>
      <h3>追加で確認すべき情報</h3>
      <ul>
        <li>2026年入居の正式な制度内容</li>
        <li>中古マンションの登記床面積、耐震基準、住宅性能区分</li>
        <li>夫婦それぞれの借入額、持分、所得税、住民税</li>
      </ul>
      <h3>税務署に確認すべき質問</h3>
      <ul>
        <li>この物件・入居年・住宅性能で住宅ローン控除の対象になるか</li>
        <li>育休中で所得税が少ない場合、住民税側の扱いはどうなるか</li>
        <li>ペアローンまたは連帯債務の場合、夫婦それぞれどう申告するか</li>
      </ul>
      ${warnings.length ? `<div class="notice"><strong>注意メッセージ</strong><ul>${warnings.map((w) => `<li>${w}</li>`).join("")}</ul></div>` : ""}
    `;
  }

  function initSimulator() {
    const form = document.getElementById("simForm");
    if (!form) return;
    form.addEventListener("input", renderSimulator);
    form.addEventListener("change", renderSimulator);
    renderSimulator();
  }

  function initMemo() {
    const textareas = document.querySelectorAll("[data-memo]");
    const saved = JSON.parse(localStorage.getItem(memoKey) || "{}");
    textareas.forEach((area) => {
      area.value = saved[area.dataset.memo] || "";
      area.addEventListener("input", () => {
        saved[area.dataset.memo] = area.value;
        localStorage.setItem(memoKey, JSON.stringify(saved));
      });
    });

    document.getElementById("exportMemo")?.addEventListener("click", () => {
      const data = {};
      textareas.forEach((area) => { data[area.dataset.memo] = area.value; });
      document.getElementById("exportOutput").textContent = JSON.stringify(data, null, 2);
    });

    document.getElementById("importMemo")?.addEventListener("change", (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(String(reader.result || "{}"));
          textareas.forEach((area) => {
            area.value = data[area.dataset.memo] || "";
            saved[area.dataset.memo] = area.value;
          });
          localStorage.setItem(memoKey, JSON.stringify(saved));
          document.getElementById("exportOutput").textContent = "インポートしました。";
        } catch {
          document.getElementById("exportOutput").textContent = "JSONを読み込めませんでした。形式を確認してください。";
        }
      };
      reader.readAsText(file);
    });
  }

  function initPrintButtons() {
    document.querySelectorAll("[data-print]").forEach((button) => {
      button.addEventListener("click", () => window.print());
    });
  }

  initChecks();
  initSimulator();
  initMemo();
  initPrintButtons();
})();
