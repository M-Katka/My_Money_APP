from collections import defaultdict
from datetime import date, datetime
from uuid import uuid4

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from finance.models import (
    BudgetAllocation,
    Category,
    ExpenseTransaction,
    IncomeTransaction,
    Subcategory,
    Transaction,
    User,
)


MONTHS_SHORT = {
    1: "led",
    2: "úno",
    3: "bře",
    4: "dub",
    5: "kvě",
    6: "čvn",
    7: "čvc",
    8: "srp",
    9: "zář",
    10: "říj",
    11: "lis",
    12: "pro",
}


class FinanceManager:

    def __init__(self, session: Session, user: User):
        self.session = session
        self.user = user

    def seed_defaults(self):
        count = self.session.scalar(
            select(func.count(Category.id)).where(Category.user_id == self.user.id)
        )

        if count:
            return

        categories = [
            self._category(
                "income-work",
                "Práce",
                "#10b981",
                "income",
                ["Hlavní mzda", "Prémie"],
            ),
            self._category(
                "income-part-time",
                "Brigáda",
                "#34d399",
                "income",
                ["Jednorázovka", "Pravidelná"],
            ),
            self._category(
                "expense-home",
                "Domácnost",
                "#ef4444",
                "expense",
                ["Nájem", "Energie", "Voda", "Internet"],
            ),
            self._category(
                "expense-food",
                "Jídlo",
                "#f59e0b",
                "expense",
                ["Potraviny", "Restaurace", "Svačiny"],
            ),
            self._category(
                "expense-personal",
                "Osobní výdaje",
                "#f43f5e",
                "expense",
                ["Oblečení", "Zábava", "Léky", "Kosmetika"],
            ),
            self._category(
                "expense-investment",
                "Investice",
                "#8b5cf6",
                "expense",
                ["Spořicí účet", "Akcie", "ETF"],
            ),
            self._category(
                "expense-car",
                "Auto",
                "#3b82f6",
                "expense",
                ["Palivo", "Servis", "Parkování"],
            ),
            self._category(
                "expense-insurance",
                "Pojistka",
                "#6366f1",
                "expense",
                ["Auto", "Bydlení", "Životní"],
            ),
        ]

        self.session.add_all(categories)

        self.session.add_all([
            BudgetAllocation(
                id="need",
                label="Nutnost",
                color="#ef4444",
                percent=70,
                user=self.user,
            ),
            BudgetAllocation(
                id="personal",
                label="Osobní",
                color="#f59e0b",
                percent=20,
                user=self.user,
            ),
            BudgetAllocation(
                id="investment",
                label="Investice",
                color="#8b5cf6",
                percent=10,
                user=self.user,
            ),
        ])

        self.session.add_all([
            ExpenseTransaction(
                id=uuid4().hex,
                kind="expense",
                amount=10000,
                transaction_date=date(2026, 4, 22),
                note="Měsíční nájem",
                subcategory="Nájem",
                allocation="need",
                category=categories[2],
                user=self.user,
            ),
            ExpenseTransaction(
                id=uuid4().hex,
                kind="expense",
                amount=344,
                transaction_date=date(2026, 4, 7),
                note="",
                subcategory="Léky",
                allocation="personal",
                category=categories[4],
                user=self.user,
            ),
            IncomeTransaction(
                id=uuid4().hex,
                kind="income",
                amount=10000,
                transaction_date=date(2026, 4, 22),
                note="",
                subcategory="Hlavní mzda",
                category=categories[0],
                user=self.user,
            ),
            ExpenseTransaction(
                id=uuid4().hex,
                kind="expense",
                amount=538,
                transaction_date=date(2026, 4, 22),
                note="",
                subcategory="Potraviny",
                allocation="need",
                category=categories[3],
                user=self.user,
            ),
        ])

    def _category(self, id, name, color, kind, subcategories):
        return Category(
            id=f"{self.user.id}-{id}",
            name=name,
            color=color,
            kind=kind,
            user=self.user,
            subcategories=[
                Subcategory(name=subcategory)
                for subcategory in subcategories
            ],
        )

    def categories(self):
        return list(
            self.session.scalars(
                select(Category)
                .where(Category.user_id == self.user.id)
                .order_by(Category.kind, Category.name)
            )
        )

    def transactions(self):
        return list(
            self.session.scalars(
                select(Transaction)
                .where(Transaction.user_id == self.user.id)
                .order_by(Transaction.transaction_date.desc())
            )
        )

    def allocations(self):
        allocations = list(
            self.session.scalars(
                select(BudgetAllocation)
                .where(BudgetAllocation.user_id == self.user.id)
            )
        )

        order = {
            "need": 1,
            "personal": 2,
            "investment": 3,
        }

        return sorted(allocations, key=lambda item: order.get(item.id, 99))

    def category_by_id(self, category_id):
        category = self.session.scalar(
            select(Category)
            .where(Category.id == category_id)
            .where(Category.user_id == self.user.id)
        )

        if category is None:
            raise ValueError("Kategorie neexistuje.")

        return category

    def add_transaction(self, data):
        amount = float(data.get("amount", 0))

        if amount <= 0:
            raise ValueError("Částka musí být větší než nula.")

        category = self.category_by_id(data["category_id"])
        kind = data.get("kind", category.kind)

        if kind != category.kind:
            raise ValueError("Vybraná kategorie neodpovídá typu transakce.")

        common_data = {
            "id": uuid4().hex,
            "kind": kind,
            "amount": amount,
            "transaction_date": self._parse_date(data.get("transaction_date")),
            "note": data.get("note", ""),
            "subcategory": data.get("subcategory", ""),
            "category": category,
            "user": self.user,
        }

        if kind == "income":
            transaction = IncomeTransaction(**common_data)
        else:
            transaction = ExpenseTransaction(
                **common_data,
                allocation=data.get("allocation", "need"),
            )

        self.session.add(transaction)

    def delete_transaction(self, transaction_id):
        transaction = self.session.scalar(
            select(Transaction)
            .where(Transaction.id == transaction_id)
            .where(Transaction.user_id == self.user.id)
        )

        if transaction is None:
            raise ValueError("Transakce neexistuje.")

        self.session.delete(transaction)

    def update_transaction(self, transaction_id, data):
        transaction = self.session.scalar(
            select(Transaction)
            .where(Transaction.id == transaction_id)
            .where(Transaction.user_id == self.user.id)
        )

        if transaction is None:
            raise ValueError("Transakce neexistuje.")

        amount = float(data.get("amount", 0))

        if amount <= 0:
            raise ValueError("Částka musí být větší než nula.")

        category = self.category_by_id(data["category_id"])
        kind = data.get("kind", category.kind)

        if kind != transaction.kind:
            self.session.delete(transaction)
            self.add_transaction(data)
            return

        if kind != category.kind:
            raise ValueError("Vybraná kategorie neodpovídá typu transakce.")

        transaction.amount = amount
        transaction.transaction_date = self._parse_date(data.get("transaction_date"))
        transaction.subcategory = data.get("subcategory", "")
        transaction.note = data.get("note", "")
        transaction.category = category

        if transaction.kind == "expense":
            transaction.allocation = data.get("allocation", "need")
        else:
            transaction.allocation = None


    def add_category(self, data):
        name = data.get("name", "").strip()
        kind = data.get("kind", "expense")
        color = data.get("color", "#6366f1")
        subcategories = data.get("subcategories", [])

        if not name:
            raise ValueError("Název kategorie nesmí být prázdný.")

        category = Category(
            id=f"{self.user.id}-{kind}-{uuid4().hex[:8]}",
            name=name,
            color=color,
            kind=kind,
            user=self.user,
            subcategories=[
                Subcategory(name=subcategory.strip())
                for subcategory in subcategories
                if subcategory.strip()
            ],
        )

        self.session.add(category)

    def update_category(self, category_id, data):
        category = self.category_by_id(category_id)

        name = data.get("name", "").strip()
        color = data.get("color", category.color)
        subcategories = data.get("subcategories", [])

        if not name:
            raise ValueError("Název kategorie nesmí být prázdný.")

        category.name = name
        category.color = color
        category.subcategories = [
            Subcategory(name=subcategory.strip())
            for subcategory in subcategories
            if subcategory.strip()
        ]

    def delete_category(self, category_id):
        category = self.category_by_id(category_id)

        if category.transactions:
            raise ValueError(
                "Kategorie obsahuje transakce. Nejdřív smažte její transakce."
            )

        self.session.delete(category)

    def update_budget(self, data):
        need = int(data.get("need", 70))
        personal = int(data.get("personal", 20))
        investment = int(data.get("investment", 10))

        if need + personal + investment != 100:
            raise ValueError("Součet procent musí být přesně 100.")

        for allocation in self.allocations():
            if allocation.id == "need":
                allocation.percent = need

            if allocation.id == "personal":
                allocation.percent = personal

            if allocation.id == "investment":
                allocation.percent = investment

    def totals(self):
        income = 0
        expenses = 0

        for transaction in self.transactions():
            if transaction.kind == "income":
                income += transaction.amount
            else:
                expenses += transaction.amount

        return {
            "income": income,
            "expenses": expenses,
            "balance": income - expenses,
        }

    def transaction_view(self, transaction):
        return {
            "id": transaction.id,
            "kind": transaction.kind,
            "amount": transaction.amount,
            "signed_amount": transaction.signed_amount(),
            "category_id": transaction.category_id,
            "category_name": transaction.category.name,
            "category_color": transaction.category.color,
            "subcategory": transaction.subcategory,
            "allocation": transaction.allocation,
            "transaction_date": transaction.transaction_date.isoformat(),
            "display_date": (
                f"{transaction.transaction_date.day}. "
                f"{MONTHS_SHORT[transaction.transaction_date.month]}"
            ),
        }

    def recent_transactions(self):
        return [
            self.transaction_view(transaction)
            for transaction in self.transactions()[:5]
        ]

    def expenses_by_category(self):
        result = defaultdict(float)

        for transaction in self.transactions():
            if transaction.kind == "expense":
                result[transaction.category_id] += transaction.amount

        total = sum(result.values()) or 1
        output = []

        for category_id, amount in result.items():
            category = self.category_by_id(category_id)

            output.append({
                "name": category.name,
                "value": amount,
                "percent": round(amount / total * 100),
                "color": category.color,
            })

        return output

    def api_state(self):
        return {
            "user": {
                "id": self.user.id,
                "username": self.user.username,
            },
            "totals": self.totals(),
            "categories": [
                category.to_dict()
                for category in self.categories()
            ],
            "transactions": [
                self.transaction_view(transaction)
                for transaction in self.transactions()
            ],
            "recent_transactions": self.recent_transactions(),
            "expenses_by_category": self.expenses_by_category(),
            "budget": [
                {
                    "id": allocation.id,
                    "label": allocation.label,
                    "color": allocation.color,
                    "percent": allocation.percent,
                }
                for allocation in self.allocations()
            ],
        }

    def _parse_date(self, value):
        if not value:
            return date.today()

        return datetime.strptime(value, "%Y-%m-%d").date()
