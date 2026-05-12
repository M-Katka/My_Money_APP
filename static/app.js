let state = null;
let currentPage = "overview";
let transactionKind = "expense";
let isLoggedIn = false;
let selectedTrendYear = new Date().getFullYear();
let selectedTrendMonths = 12;

const authScreen = document.querySelector("#auth-screen");
const mainApp = document.querySelector("#main-app");
const authForm = document.querySelector("#auth-form");

const logoutButton = document.querySelector("#logout-button");

const categoryModal = document.querySelector("#category-modal");
const categoryForm = document.querySelector("#category-form");
const categoryIdInput = document.querySelector("#category-id-input");
const categoryKindInput = document.querySelector("#category-kind-input");
const categoryNameInput = document.querySelector("#category-name-input");
const categoryColorInput = document.querySelector("#category-color-input");
const categorySubcategoriesInput = document.querySelector("#category-subcategories-input");
const closeCategoryFormBtn = document.querySelector("#close-category-form");

const categoryInput = document.querySelector("#category-input");
const subcategoryInput = document.querySelector("#subcategory-input");
const switchButtons = document.querySelectorAll(".switch-button");

const transactionForm = document.querySelector("#transaction-form");
const transactionFormTitle = document.querySelector("#transaction-form-title");
const transactionIdInput = document.querySelector("#transaction-id-input");
const allocationInput = document.querySelector("#allocation-input");
const dateInput = document.querySelector("#date-input");
const amountInput = document.querySelector("#amount-input");

const authUsername = document.querySelector("#auth-username");
const authEmail = document.querySelector("#auth-email");
const authPassword = document.querySelector("#auth-password");
const authError = document.querySelector("#auth-error");
const registerButton = document.querySelector("#register-button");
const forgotPasswordButton = document.querySelector("#forgot-password-button");
const resetBox = document.querySelector("#reset-box");
const resetCodeInput = document.querySelector("#reset-code-input");
const newPasswordInput = document.querySelector("#new-password-input");
const resetPasswordButton = document.querySelector("#reset-password-button");
const loginButton = document.querySelector("#login-button");

async function loadState() {
    try {
        const response = await fetch("/api/state");
        const result = await response.json();

        if (!response.ok) throw new Error();

        state = result;
        isLoggedIn = true;
        authScreen.classList.add("hidden");
        mainApp.classList.remove("hidden");
        renderPage();
    } catch {
        isLoggedIn = false;
        authScreen.classList.remove("hidden");
        mainApp.classList.add("hidden");
    }
}

function updateFormDropdowns() {
    if (!state || !state.categories) return;

    const filteredCategories = state.categories.filter(
        category => category.kind === transactionKind
    );

    categoryInput.innerHTML = filteredCategories.map(category =>
        `<option value="${category.id}">${category.name}</option>`
    ).join("");

    allocationInput.parentElement.style.display =
        transactionKind === "expense" ? "grid" : "none";

    updateSubcategories();
}


function updateSubcategories() {
    if (!state || !state.categories) return;

    
    const selectedCategoryId = categoryInput.value;
    const selectedCategory = state.categories.find(c => c.id === selectedCategoryId);

   
    if (selectedCategory && selectedCategory.subcategories.length > 0) {
        subcategoryInput.innerHTML = selectedCategory.subcategories.map(sub => 
            `<option value="${sub}">${sub}</option>`
        ).join("");
    } else {
        subcategoryInput.innerHTML = `<option value="">-- Žádné --</option>`;
    }
}

function renderPage() {
    if (!isLoggedIn) return;
    if (currentPage === "trends") {
        renderTrends();
        return;
    }

    if (currentPage === "settings") {
        renderSettings();
        return;
    }

    console.log("Rendering page:", currentPage);
    
    const pageContent = document.querySelector("#page-content");
    const pageTitle = document.querySelector("#page-title");
    
   
    if (currentPage === "settings") {
        pageTitle.textContent = "Nastavení kategorií";
        
    
        const incomes = state.categories.filter(c => c.kind === "income");
        const expenses = state.categories.filter(c => c.kind === "expense");

        const renderCat = (cat) => `
            <div class="move">
                <div class="move-icon" style="background: ${cat.color}20; color: ${cat.color};">■</div>
                <div>
                    <div class="move-title">${cat.name}</div>
                    <div class="move-sub">${cat.subcategories.join(", ") || "Bez podkategorií"}</div>
                </div>
                <div style="display: flex; gap: 8px;">
                    <button class="secondary-button" style="padding: 8px 12px; font-size: 14px;" onclick="editCategory('${cat.id}')">✏️</button>
                    <button class="secondary-button" style="padding: 8px 12px; font-size: 14px; color: red;" onclick="deleteCategory('${cat.id}')">🗑️</button>
                </div>
            </div>
        `;

        pageContent.innerHTML = `
            <div class="dashboard">
                <div class="panel">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                        <h3>Výdaje</h3>
                        <button class="primary-button" onclick="openCategoryModal('expense')">+ Přidat výdaj</button>
                    </div>
                    <div class="moves">${expenses.map(renderCat).join("")}</div>
                </div>
                <div class="panel">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                        <h3>Příjmy</h3>
                        <button class="primary-button" onclick="openCategoryModal('income')">+ Přidat příjem</button>
                    </div>
                    <div class="moves">${incomes.map(renderCat).join("")}</div>
                </div>
            </div>
        `;
    }

    if (currentPage === "budget") {
        pageTitle.textContent = "Můj rozpočet";
        
        const totalIncome = state.totals.income;

        const spent = { need: 0, personal: 0, investment: 0 };
        state.transactions.forEach(t => {
            if (t.kind === "expense" && t.allocation) {
                spent[t.allocation] += t.amount;
            }
        });

        let gradientParts = [];
        let currentPercent = 0;
        state.budget.forEach(b => {
            const nextPercent = currentPercent + b.percent;
            gradientParts.push(`${b.color} ${currentPercent}% ${nextPercent}%`);
            currentPercent = nextPercent;
        });
        const donutGradient = gradientParts.join(", ");

        const progressBarsHtml = state.budget.map(b => {
            const allowed = Math.round((b.percent / 100) * totalIncome);
            const actualSpent = spent[b.id] || 0;
            
            let progress = allowed > 0 ? Math.min((actualSpent / allowed) * 100, 100) : (actualSpent > 0 ? 100 : 0);
            
            const isExceeded = actualSpent > allowed;
            const overspentText = isExceeded 
                ? `<span class="red">Přesaženo o ${actualSpent - allowed} Kč!</span>` 
                : `<span style="color: var(--muted)">Zbývá ${allowed - actualSpent} Kč</span>`;

            return `
                <div class="progress-row" style="margin-bottom: 24px;">
                    <div class="progress-label">
                        <span>${b.label} (${b.percent} %)</span>
                        <span>${actualSpent} / ${allowed} Kč</span>
                    </div>
                    <div class="progress-track">
                        <div class="progress-bar" style="width: ${progress}%; background: ${isExceeded ? 'var(--red)' : b.color}; transition: width 0.5s ease;"></div>
                    </div>
                    <div style="font-size: 12px; text-align: right; margin-top: 6px; font-weight: 800;">
                        ${overspentText}
                    </div>
                </div>
            `;
        }).join("");

        const inputsHtml = state.budget.map(b => `
            <label style="font-size: 12px;">
                ${b.label} (%)
                <input type="number" id="budget-${b.id}" value="${b.percent}" min="0" max="100">
            </label>
        `).join("");

        pageContent.innerHTML = `
            <div class="dashboard">
                <div class="panel">
                    <h3>Čerpání rozpočtu</h3>
                    ${totalIncome === 0 ? '<p style="color: var(--muted); font-weight: bold;">Zatím nemáš žádné příjmy, rozpočet se počítá z nuly.</p>' : ''}
                    <div class="progress-list" style="margin-top: 24px;">
                        ${progressBarsHtml}
                    </div>
                </div>

                <div class="panel">
                    <h3 style="text-align: center;">Tvoje rozvržení</h3>
                    <div class="donut" style="background: conic-gradient(${donutGradient});"></div>

                    <form id="budget-form" style="display: grid; gap: 14px; margin-top: 30px;">
                        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px;">
                            ${inputsHtml}
                        </div>
                        <button type="submit" class="secondary-button" style="margin-top: 14px; width: 100%;">
                            Uložit nová procenta
                        </button>
                    </form>
                </div>
            </div>
        `;

        document.querySelector("#budget-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            
            const need = parseInt(document.querySelector("#budget-need").value) || 0;
            const personal = parseInt(document.querySelector("#budget-personal").value) || 0;
            const investment = parseInt(document.querySelector("#budget-investment").value) || 0;

            if (need + personal + investment !== 100) {
                alert("Součet všech kategorií musí dát dohromady přesně 100 %!");
                return;
            }

            try {
                const res = await fetch("/api/budget", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ need, personal, investment })
                });

                const result = await res.json();
                if (!res.ok) throw new Error(result.error);

                state = result; 
                renderPage();   
            } catch (err) {
                alert("Něco se pokazilo: " + err.message);
            }
        });

        return; 
    }

    if (currentPage === "overview") {
        pageTitle.textContent = "Můj peněžní přehled";

        const money = (value) =>
            `${Math.round(value).toLocaleString("cs-CZ")} Kč`;

        pageContent.innerHTML = `
            <section class="cards">
                <article class="card">
                    <div class="card-label">Celkový stav</div>
                    <div class="card-value">${money(state.totals.balance)}</div>
                </article>

                <article class="card">
                    <div class="card-label">Příjmy</div>
                    <div class="card-value green">${money(state.totals.income)}</div>
                </article>

                <article class="card">
                    <div class="card-label">Výdaje</div>
                    <div class="card-value red">${money(state.totals.expenses)}</div>
                </article>
            </section>

            <section class="dashboard">
                <article class="panel">
                    <h3>Rychlý přehled stavu</h3>
                    <div class="donut"></div>
                </article>

                <article class="panel">
                    <h3>Poslední pohyby</h3>
                    <div class="moves">
                        ${state.recent_transactions.map(t => `
                            <div class="move">
                                <div class="move-icon ${t.kind === "income" ? "income" : ""}">
                                    ${t.kind === "income" ? "↑" : "↓"}
                                </div>
                                <div>
                                    <div class="move-title">${t.subcategory}</div>
                                    <div class="move-sub">${t.category_name}</div>
                                </div>
                                <div class="move-amount ${t.kind === "income" ? "green" : ""}">
                                    ${t.signed_amount > 0 ? "+" : "-"} ${money(Math.abs(t.signed_amount))}
                                    <div class="move-date">${t.display_date}</div>
                                </div>
                            </div>
                        `).join("")}
                    </div>
                </article>
            </section>
        `;
        return;
    }

    if (currentPage === "transactions") {
        pageTitle.textContent = "Historie transakcí";

        const money = (value) =>
            `${Math.round(value).toLocaleString("cs-CZ")} Kč`;

        pageContent.innerHTML = `
            <section class="table-panel">
                <table>
                    <thead>
                        <tr>
                            <th>Datum</th>
                            <th>Kategorie</th>
                            <th>Podkategorie</th>
                            <th>Částka</th>
                            <th>Akce</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${state.transactions.map(transaction => `
                            <tr>
                                <td>${transaction.display_date}</td>
                                <td>${transaction.category_name}</td>
                                <td>${transaction.subcategory}</td>
                                <td class="${transaction.kind === "income" ? "green" : ""}">
                                    ${transaction.signed_amount > 0 ? "+" : "-"}
                                    ${money(Math.abs(transaction.signed_amount))}
                                </td>
                                <td>
                                    <button
                                        class="secondary-button"
                                        data-edit-transaction="${transaction.id}"
                                    >
                                        Upravit
                                    </button>

                                    <button
                                        class="secondary-button"
                                        data-delete-transaction="${transaction.id}"
                                    >
                                        Smazat
                                    </button>
                                </td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </section>
        `;

        document.querySelectorAll("[data-edit-transaction]").forEach(button => {
            button.addEventListener("click", () => {
                const transaction = state.transactions.find(
                    item => item.id === button.dataset.editTransaction
                );

                openEditTransactionForm(transaction);
            });
        });

        document.querySelectorAll("[data-delete-transaction]").forEach(button => {
            button.addEventListener("click", () => {
                deleteTransaction(button.dataset.deleteTransaction);
            });
        });

        return;
    }

    if (currentPage === "trends") {
        pageTitle.textContent = "Trendy";

        pageContent.innerHTML = `
            <section class="panel">
                <h3>Přehled vývoje</h3>
                <p class="empty">
                    Tady později doděláme graf podle měsíců.
                </p>
            </section>
        `;
        return;
    }

    pageTitle.textContent = "Stránka: " + currentPage;
    pageContent.innerHTML = `
        <div class="empty">
            Zatím tady nic není. Překlikl jsi na sekci <b>${currentPage}</b>.
            <br><br>
            <i>(Zde se později vyrenderují data ze state.transactions nebo grafy)</i>
        </div>
    `;
}

function renderTrends() {
    const pageTitle = document.querySelector("#page-title");
    const pageSubtitle = document.querySelector("#page-subtitle");
    const pageContent = document.querySelector("#page-content");

    pageTitle.textContent = "Trendy";
    pageSubtitle.textContent = "Vývoj příjmů a výdajů podle uložených transakcí.";

    const currentYear = new Date().getFullYear();

    const years = [];
    for (let year = 2000; year <= currentYear; year++) {
        years.push(year);
    }

    const months = getTrendMonths(selectedTrendYear, selectedTrendMonths);
    const chartData = getTrendData(months);

    pageContent.innerHTML = `
        <section class="panel">
            <div class="trend-header">
                <h3>Přehled vývoje</h3>

                <select id="trend-year">
                    ${years.map(year => `
                        <option value="${year}" ${year === selectedTrendYear ? "selected" : ""}>
                            ${year}
                        </option>
                    `).join("")}
                </select>
            </div>

            <div class="trend-buttons">
                ${[1, 3, 6, 9, 12].map(count => `
                    <button
                        class="period-button ${count === selectedTrendMonths ? "active" : ""}"
                        data-months="${count}"
                    >
                        ${count} ${count === 1 ? "měsíc" : "měsíců"}
                    </button>
                `).join("")}
            </div>

            <div class="trend-legend">
                <span><b class="legend-dot income-dot"></b>Příjmy</span>
                <span><b class="legend-dot expense-dot"></b>Výdaje</span>
                <span><b class="legend-dot balance-dot"></b>Zůstatek</span>
            </div>

            ${renderTrendChart(chartData)}
        </section>
    `;

    document.querySelector("#trend-year").addEventListener("change", event => {
        selectedTrendYear = Number(event.target.value);
        renderTrends();
    });

    document.querySelectorAll(".period-button").forEach(button => {
        button.addEventListener("click", () => {
            selectedTrendMonths = Number(button.dataset.months);
            renderTrends();
        });
    });
}

function getTrendMonths(year, count) {
    const transactionsInYear = state.transactions.filter(transaction => {
        return new Date(transaction.transaction_date).getFullYear() === year;
    });

    let endMonth = 11;

    if (transactionsInYear.length > 0) {
        endMonth = Math.max(
            ...transactionsInYear.map(transaction => {
                return new Date(transaction.transaction_date).getMonth();
            })
        );
    }

    if (year === new Date().getFullYear() && transactionsInYear.length === 0) {
        endMonth = new Date().getMonth();
    }

    const startMonth = Math.max(0, endMonth - count + 1);
    const months = [];

    for (let month = startMonth; month <= endMonth; month++) {
        months.push({ year, month });
    }

    return months;
}

function getTrendData(months) {
    const monthNames = [
        "led", "úno", "bře", "dub", "kvě", "čvn",
        "čvc", "srp", "zář", "říj", "lis", "pro"
    ];

    return months.map(item => {
        const transactions = state.transactions.filter(transaction => {
            const date = new Date(transaction.transaction_date);

            return (
                date.getFullYear() === item.year &&
                date.getMonth() === item.month
            );
        });

        const income = transactions
            .filter(transaction => transaction.kind === "income")
            .reduce((sum, transaction) => sum + transaction.amount, 0);

        const expenses = transactions
            .filter(transaction => transaction.kind === "expense")
            .reduce((sum, transaction) => sum + transaction.amount, 0);

        return {
            label: monthNames[item.month],
            income,
            expenses,
            balance: income - expenses,
        };
    });
}

function renderTrendChart(data) {
    const width = 900;
    const height = 320;
    const padding = 48;

    const values = data.flatMap(item => [
        item.income,
        item.expenses,
        Math.abs(item.balance),
    ]);

    const maxValue = Math.max(...values, 1);

    function point(value, index) {
        const x = padding + index * ((width - padding * 2) / Math.max(data.length - 1, 1));
        const y = height - padding - (value / maxValue) * (height - padding * 2);

        return `${x},${y}`;
    }

    const incomePoints = data.map((item, index) => point(item.income, index)).join(" ");
    const expensePoints = data.map((item, index) => point(item.expenses, index)).join(" ");
    const balancePoints = data.map((item, index) => point(Math.abs(item.balance), index)).join(" ");

    return `
        <div class="chart-wrap">
            <svg viewBox="0 0 ${width} ${height}" class="trend-chart">
                <line x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}" class="axis"></line>
                <line x1="${padding}" y1="${padding}" x2="${padding}" y2="${height - padding}" class="axis"></line>

                <polyline points="${incomePoints}" class="income-line"></polyline>
                <polyline points="${expensePoints}" class="expense-line"></polyline>
                <polyline points="${balancePoints}" class="balance-line"></polyline>

                ${data.map((item, index) => {
                    const x = padding + index * ((width - padding * 2) / Math.max(data.length - 1, 1));

                    return `
                        <text x="${x}" y="${height - 14}" text-anchor="middle" class="chart-label">
                            ${item.label}
                        </text>
                    `;
                }).join("")}
            </svg>
        </div>
    `;
}

function renderSettings() {
    const pageTitle = document.querySelector("#page-title");
    const pageSubtitle = document.querySelector("#page-subtitle");
    const pageContent = document.querySelector("#page-content");

    pageTitle.textContent = "Nastavení kategorií";
    pageSubtitle.textContent = "Tady můžeš přidávat, upravovat a mazat kategorie.";

    const incomes = state.categories.filter(category => category.kind === "income");
    const expenses = state.categories.filter(category => category.kind === "expense");

    pageContent.innerHTML = `
        <section class="dashboard">
            <article class="panel">
                <div class="settings-header">
                    <h3>Příjmové kategorie</h3>
                    <button class="primary-button" onclick="openCategoryModal('income')">
                        + Přidat
                    </button>
                </div>

                ${renderCategorySettingsList(incomes)}
            </article>

            <article class="panel">
                <div class="settings-header">
                    <h3>Výdajové kategorie</h3>
                    <button class="primary-button" onclick="openCategoryModal('expense')">
                        + Přidat
                    </button>
                </div>

                ${renderCategorySettingsList(expenses)}
            </article>
        </section>
    `;
}

function renderCategorySettingsList(categories) {
    if (categories.length === 0) {
        return `<p class="empty">Zatím tu nejsou žádné kategorie.</p>`;
    }

    return `
        <div class="moves">
            ${categories.map(category => `
                <div class="move">
                    <div
                        class="move-icon"
                        style="background: ${category.color}; color: white;"
                    >
                        •
                    </div>

                    <div>
                        <div class="move-title">${category.name}</div>
                        <div class="move-sub">
                            ${category.subcategories.join(", ") || "Bez podkategorií"}
                        </div>
                    </div>

                    <div class="category-actions">
                        <button class="secondary-button" onclick="editCategory('${category.id}')">
                            Upravit
                        </button>

                        <button class="secondary-button" onclick="deleteCategory('${category.id}')">
                            Smazat
                        </button>
                    </div>
                </div>
            `).join("")}
        </div>
    `;
}


function handleAuthSubmit(event) {
    event.preventDefault();
    loginUser(event); 
}

async function loginUser(event) {
    event.preventDefault();
    authError.textContent = "";

    const data = {
        username: authUsername.value,
        password: authPassword.value,
    };

    try {
        const response = await fetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });

        const result = await response.json();
        console.log("LOGIN:", result);

        if (!response.ok) {
            authError.textContent = result.error || "Login failed";
            return;
        }

        state = result;
        isLoggedIn = true;
        authScreen.classList.add("hidden");
        mainApp.classList.remove("hidden");
        renderPage();

    } catch (err) {
        console.error(err);
        authError.textContent = "Server nedostupný";
    }
}

async function registerUser(event) {
    event.preventDefault(); 

    authError.textContent = "";

    const data = {
        username: authUsername.value,
        email: authEmail.value,
        password: authPassword.value,
    };

    try {
        const response = await fetch("/api/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });

        const result = await response.json();
        console.log("REGISTER:", result);

        if (!response.ok) {
            authError.textContent = result.error || "Registrace selhala";
            return;
        }

        state = result;
        isLoggedIn = true;
        authScreen.classList.add("hidden");
        mainApp.classList.remove("hidden");
        renderPage();

    } catch (err) {
        console.error(err);
        authError.textContent = "Server nedostupný";
    }
}

async function forgotPassword() {
    authError.textContent = "";

    const response = await fetch("/api/forgot-password", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ email: authEmail.value }),
    });

    const result = await response.json();

    if (!response.ok) {
        authError.textContent = result.error;
        return;
    }

    resetBox.classList.remove("hidden");

    if (result.demo_reset_code) {
        authError.textContent =
            `${result.message} Demo kód: ${result.demo_reset_code}`;
    } else {
        authError.textContent = result.message;
    }

}

async function resetPassword() {
    authError.textContent = "";

    const response = await fetch("/api/reset-password", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
            email: authEmail.value,
            reset_code: resetCodeInput.value,
            new_password: newPasswordInput.value,
        }),
    });

    const result = await response.json();

    if (!response.ok) {
        authError.textContent = result.error;
        return;
    }

    resetBox.classList.add("hidden");
    authError.textContent = result.message;
}

async function logoutUser() {
    await fetch("/api/logout", {
        method: "POST",
    });

    state = null;
    isLoggedIn = false;

    authUsername.value = "";
    authEmail.value = "";
    authPassword.value = "";
    authError.textContent = "";

    mainApp.classList.add("hidden");
    authScreen.classList.remove("hidden");
}

function setTransactionKind(kind) {
    transactionKind = kind;

    switchButtons.forEach(button => {
        button.classList.toggle("active", button.dataset.kind === kind);
    });

    updateFormDropdowns();
}

function openNewTransactionForm() {
    transactionFormTitle.textContent = "Nový záznam";
    transactionIdInput.value = "";
    amountInput.value = 0;
    dateInput.valueAsDate = new Date();

    setTransactionKind("expense");

    document.querySelector("#transaction-modal").classList.remove("hidden");
}

function openEditTransactionForm(transaction) {
    transactionFormTitle.textContent = "Upravit záznam";
    transactionIdInput.value = transaction.id;
    amountInput.value = transaction.amount;
    dateInput.value = transaction.transaction_date;

    setTransactionKind(transaction.kind);

    categoryInput.value = transaction.category_id;
    updateSubcategories();
    subcategoryInput.value = transaction.subcategory;

    if (transaction.kind === "expense") {
        allocationInput.value = transaction.allocation || "need";
    }

    document.querySelector("#transaction-modal").classList.remove("hidden");
}

async function saveTransaction(event) {
    event.preventDefault();

    const id = transactionIdInput.value;

    const data = {
        kind: transactionKind,
        category_id: categoryInput.value,
        subcategory: subcategoryInput.value,
        allocation: allocationInput.value,
        transaction_date: dateInput.value,
        amount: Number(amountInput.value),
    };

    const url = id ? `/api/transactions/${id}` : "/api/transactions";
    const method = id ? "PUT" : "POST";

    const response = await fetch(url, {
        method: method,
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
    });

    const result = await response.json();

    if (!response.ok) {
        alert(result.error);
        return;
    }

    state = result;
    document.querySelector("#transaction-modal").classList.add("hidden");
    renderPage();
}

async function deleteTransaction(id) {
    if (!confirm("Opravdu chceš smazat tuto transakci?")) {
        return;
    }

    const response = await fetch(`/api/transactions/${id}`, {
        method: "DELETE",
    });

    const result = await response.json();

    if (!response.ok) {
        alert(result.error);
        return;
    }

    state = result;
    renderPage();
}




const menuItems = document.querySelectorAll(".menu-item");
menuItems.forEach(item => {
    item.addEventListener("click", () => {
        menuItems.forEach(btn => btn.classList.remove("active"));
        item.classList.add("active");
        
        currentPage = item.dataset.page;
        renderPage();
    });
});

const openFormBtn = document.querySelector("#open-form");
const closeFormBtn = document.querySelector("#close-form");
const transactionModal = document.querySelector("#transaction-modal");

categoryInput.addEventListener("change", updateSubcategories);

switchButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        switchButtons.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");

        transactionKind = btn.dataset.kind;

        updateFormDropdowns();
    });
});

openFormBtn.addEventListener("click", openNewTransactionForm);
transactionForm.addEventListener("submit", saveTransaction);


closeFormBtn.addEventListener("click", () => {
    transactionModal.classList.add("hidden");
});


authForm.addEventListener("submit", handleAuthSubmit);

loginButton.addEventListener("click", (e) => {
    e.preventDefault();
    loginUser(e);
});

registerButton.addEventListener("click", (e) => {
    e.preventDefault();
    registerUser(e);
});

forgotPasswordButton.addEventListener("click", forgotPassword);
resetPasswordButton.addEventListener("click", resetPassword);
logoutButton.addEventListener("click", logoutUser);



window.openCategoryModal = (kind) => {
    categoryForm.reset(); 
    categoryIdInput.value = ""; 
    categoryKindInput.value = kind;
    categoryModal.classList.remove("hidden");
};

window.editCategory = (id) => {
    const cat = state.categories.find(c => c.id === id);
    if (!cat) return;
    
    categoryIdInput.value = cat.id;
    categoryKindInput.value = cat.kind;
    categoryNameInput.value = cat.name;
    categoryColorInput.value = cat.color;
    categorySubcategoriesInput.value = cat.subcategories.join(", ");
    
    categoryModal.classList.remove("hidden");
};

window.deleteCategory = async (id) => {
    if (!confirm("Opravdu smazat tuto kategorii? Ujisti se, že v ní nejsou žádné transakce.")) return;
    
    try {
        const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
        const result = await res.json();
        if (!res.ok) return alert(result.error);
        
        state = result; 
        renderPage();   
    } catch (err) {
        alert("Chyba při mazání.");
    }
};

closeCategoryFormBtn.addEventListener("click", () => {
    categoryModal.classList.add("hidden");
});

categoryForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    
    const id = categoryIdInput.value;
    const url = id ? `/api/categories/${id}` : "/api/categories";
    const method = id ? "PUT" : "POST";
    
    const subcategories = categorySubcategoriesInput.value
        .split(",")
        .map(s => s.trim())
        .filter(s => s !== "");

    const data = {
        name: categoryNameInput.value,
        color: categoryColorInput.value,
        kind: categoryKindInput.value,
        subcategories: subcategories
    };

    try {
        const res = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data)
        });
        
        const result = await res.json();
        if (!res.ok) return alert(result.error); 
        
        state = result; 
        categoryModal.classList.add("hidden");
        renderPage();
    } catch (err) {
        alert("Server nedostupný.");
    }
});

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/service-worker.js");
}

loadState();

