from datetime import date

from sqlalchemy import Date, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from finance.database import Base


class User(Base):

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    email: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    reset_code: Mapped[str | None] = mapped_column(String(20), nullable=True)


    categories: Mapped[list["Category"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan"
    )

    transactions: Mapped[list["Transaction"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan"
    )

    budget_allocations: Mapped[list["BudgetAllocation"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan"
    )


class Category(Base):

    __tablename__ = "categories"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    color: Mapped[str] = mapped_column(String(20), nullable=False)
    kind: Mapped[str] = mapped_column(String(20), nullable=False)

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    user: Mapped[User] = relationship(back_populates="categories")

    subcategories: Mapped[list["Subcategory"]] = relationship(
        back_populates="category",
        cascade="all, delete-orphan"
    )

    transactions: Mapped[list["Transaction"]] = relationship(
        back_populates="category"
    )

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "color": self.color,
            "kind": self.kind,
            "subcategories": [
                subcategory.name
                for subcategory in self.subcategories
            ],
        }


class Subcategory(Base):

    __tablename__ = "subcategories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)

    category_id: Mapped[str] = mapped_column(
        ForeignKey("categories.id"),
        nullable=False
    )

    category: Mapped[Category] = relationship(
        back_populates="subcategories"
    )


class Transaction(Base):


    __tablename__ = "transactions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    kind: Mapped[str] = mapped_column(String(20), nullable=False)

    amount: Mapped[float] = mapped_column(Float, nullable=False)
    transaction_date: Mapped[date] = mapped_column(Date, nullable=False)
    note: Mapped[str] = mapped_column(Text, default="", nullable=False)

    subcategory: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    allocation: Mapped[str | None] = mapped_column(String(30), nullable=True)

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    category_id: Mapped[str] = mapped_column(
        ForeignKey("categories.id"),
        nullable=False
    )

    user: Mapped[User] = relationship(back_populates="transactions")

    category: Mapped[Category] = relationship(
        back_populates="transactions"
    )

    __mapper_args__ = {
        "polymorphic_on": kind,
        "polymorphic_identity": "transaction"
    }

    def signed_amount(self):
        raise NotImplementedError("Potomek musí určit znaménko částky.")


class IncomeTransaction(Transaction):

    __mapper_args__ = {
        "polymorphic_identity": "income"
    }

    def signed_amount(self):
        return self.amount


class ExpenseTransaction(Transaction):

    __mapper_args__ = {
        "polymorphic_identity": "expense"
    }

    def signed_amount(self):
        return -self.amount


class BudgetAllocation(Base):

    __tablename__ = "budget_allocations"

    db_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)

    id: Mapped[str] = mapped_column(String(30), nullable=False)
    label: Mapped[str] = mapped_column(String(50), nullable=False)
    color: Mapped[str] = mapped_column(String(20), nullable=False)
    percent: Mapped[int] = mapped_column(Integer, nullable=False)

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)

    user: Mapped[User] = relationship(back_populates="budget_allocations")
