const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0
});

const moneyCents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2
});

const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 2
});

function num(form, name) {
  const value = Number(form.elements[name]?.value || 0);
  return Number.isFinite(value) ? value : 0;
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function calculateSavings(form) {
  const initial = Math.max(0, num(form, "initial"));
  const monthly = Math.max(0, num(form, "monthly"));
  const apy = Math.max(0, num(form, "rate")) / 100;
  const years = Math.max(1, Math.min(60, Math.round(num(form, "years"))));
  const frequency = Math.max(1, num(form, "frequency"));
  const monthlyRate = Math.pow(1 + apy / frequency, frequency / 12) - 1;

  let balance = initial;
  let deposits = initial;
  const rows = [];

  for (let month = 1; month <= years * 12; month++) {
    balance *= 1 + monthlyRate;
    balance += monthly;
    deposits += monthly;
    if (month % 12 === 0) {
      rows.push({
        year: month / 12,
        deposits,
        interest: balance - deposits,
        balance
      });
    }
  }

  const interest = balance - deposits;
  setText("finalBalance", money.format(balance));
  setText("totalInterest", money.format(interest));
  setText("totalDeposits", money.format(deposits));
  setText("effectiveRate", percent.format(apy));
  setText("monthlyGrowth", money.format(balance / (years * 12)));

  const tbody = document.getElementById("projectionRows");
  if (tbody) {
    tbody.innerHTML = rows.map(row => `
      <tr>
        <td>Year ${row.year}</td>
        <td>${money.format(row.deposits)}</td>
        <td>${money.format(row.interest)}</td>
        <td>${money.format(row.balance)}</td>
      </tr>
    `).join("");
  }

  return `Final balance: ${money.format(balance)}. Total interest: ${money.format(interest)}. Total deposits: ${money.format(deposits)}.`;
}

function initPrimaryCalculator() {
  const form = document.querySelector("[data-calculator='savings']");
  if (!form) return;

  let summary = calculateSavings(form);
  form.addEventListener("input", () => {
    summary = calculateSavings(form);
  });

  const copy = document.getElementById("copySummary");
  copy?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(summary);
      copy.textContent = "Copied";
      window.setTimeout(() => copy.textContent = "Copy summary", 1400);
    } catch {
      copy.textContent = "Copy unavailable";
    }
  });
}

function initMiniCalculators() {
  document.querySelectorAll("[data-mini-calculator]").forEach(form => {
    const type = form.dataset.miniCalculator;
    const update = () => {
      const initial = num(form, "initial");
      const monthly = num(form, "monthly");
      const rate = num(form, "rate") / 100;
      const years = Math.max(1, num(form, "years"));
      const principal = num(form, "principal");
      const balance = num(form, "balance");
      const payment = num(form, "payment");
      const extra = num(form, "extra");
      const inflation = num(form, "inflation") / 100;
      const income = num(form, "income");
      const expenses = num(form, "expenses");
      const frequency = Math.max(1, num(form, "frequency") || 12);

      let a = 0;
      let b = 0;
      let labelA = "Result";
      let labelB = "Secondary result";

      if (type === "apy") {
        const apr = rate;
        a = Math.pow(1 + apr / frequency, frequency) - 1;
        b = (Math.pow(1 + apr / frequency, frequency / 12) - 1) * 100;
        labelA = "APY";
        labelB = "Monthly rate";
        setMini(form, labelA, percent.format(a), labelB, `${b.toFixed(3)}%`);
        return;
      }

      if (type === "compound" || type === "savings-interest" || type === "cd") {
        const periods = years * frequency;
        const periodic = rate / frequency;
        let total = initial * Math.pow(1 + periodic, periods);
        if (type !== "cd") {
          const monthlyRate = Math.pow(1 + rate / frequency, frequency / 12) - 1;
          total = initial;
          for (let i = 0; i < years * 12; i++) {
            total = total * (1 + monthlyRate) + monthly;
          }
        }
        a = total;
        b = total - initial - (type === "cd" ? 0 : monthly * years * 12);
        labelA = type === "cd" ? "Maturity value" : "Future value";
        labelB = "Interest earned";
      }

      if (type === "loan-interest") {
        const monthlyRate = rate / 12;
        const months = years * 12;
        const monthlyPayment = monthlyRate === 0 ? principal / months : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
        a = monthlyPayment;
        b = monthlyPayment * months - principal;
        labelA = "Monthly payment";
        labelB = "Total interest";
      }

      if (type === "loan-payoff" || type === "debt-payoff") {
        const monthlyRate = rate / 12;
        let owed = balance || principal;
        let months = 0;
        let interestPaid = 0;
        const totalPayment = Math.max(1, payment + extra);
        while (owed > 0 && months < 1200) {
          const interest = owed * monthlyRate;
          interestPaid += interest;
          owed = owed + interest - totalPayment;
          months++;
        }
        a = months;
        b = interestPaid;
        labelA = "Months to payoff";
        labelB = "Interest paid";
        setMini(form, labelA, `${Math.ceil(a)} months`, labelB, money.format(b));
        return;
      }

      if (type === "inflation") {
        a = initial * Math.pow(1 + inflation, years);
        b = initial / Math.pow(1 + inflation, years);
        labelA = "Future cost";
        labelB = "Today's buying power";
      }

      if (type === "self-employment-tax") {
        const net = Math.max(0, income - expenses);
        const taxable = net * 0.9235;
        a = taxable * 0.153;
        b = net - a;
        labelA = "Estimated SE tax";
        labelB = "After SE tax";
      }

      setMini(form, labelA, moneyCents.format(a), labelB, moneyCents.format(b));
    };

    form.addEventListener("input", update);
    update();
  });
}

function setMini(form, labelA, valueA, labelB, valueB) {
  form.querySelector("[data-label-a]").textContent = labelA;
  form.querySelector("[data-value-a]").textContent = valueA;
  form.querySelector("[data-label-b]").textContent = labelB;
  form.querySelector("[data-value-b]").textContent = valueB;
}

function initAds() {
  if (!window.adsbygoogle) return;
  document.querySelectorAll(".adsbygoogle").forEach(() => {
    try {
      window.adsbygoogle.push({});
    } catch {
      // AdSense blocks duplicate pushes in local previews.
    }
  });
}

initPrimaryCalculator();
initMiniCalculators();
initAds();
