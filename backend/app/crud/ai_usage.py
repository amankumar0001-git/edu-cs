from datetime import date
from typing import Tuple

from sqlalchemy import and_, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.models.ai_usage import AiUsage


class CRUDAiUsage:
    def totals_for_day(
        self, db: Session, *, user_id: int, day: date
    ) -> Tuple[int, int, int]:
        """(requests, tokens_in, tokens_out) for the user on the given day; zeros
        when there's no row yet."""
        row = db.execute(
            select(AiUsage.requests, AiUsage.tokens_in, AiUsage.tokens_out).where(
                AiUsage.user_id == user_id, AiUsage.day == day
            )
        ).first()
        if row is None:
            return (0, 0, 0)
        return (row[0], row[1], row[2])

    def reserve(
        self, db: Session, *, user_id: int, day: date, tokens_in: int, tokens_out: int,
        request_cap: int, token_cap: int,
    ) -> bool:
        """Check and debit both budgets in the same PostgreSQL statement.

        The initial insert needs an explicit guard because the conflict WHERE
        clause only applies to subsequent calls. Never hold a lock over HTTP.
        """
        if request_cap < 1 or tokens_in + tokens_out > token_cap:
            return False
        stmt = pg_insert(AiUsage).values(
            user_id=user_id,
            day=day,
            requests=1,
            tokens_in=tokens_in,
            tokens_out=tokens_out,
        )
        reservation = stmt.on_conflict_do_update(
            constraint="pk_ai_usage",
            set_={
                "requests": AiUsage.requests + 1,
                "tokens_in": AiUsage.tokens_in + tokens_in,
                "tokens_out": AiUsage.tokens_out + tokens_out,
            },
            where=and_(
                AiUsage.requests < request_cap,
                AiUsage.tokens_in + AiUsage.tokens_out + tokens_in + tokens_out <= token_cap,
            ),
        ).returning(AiUsage.requests)
        allowed = db.scalar(reservation) is not None
        db.commit()
        return allowed

    def reconcile(
        self, db: Session, *, user_id: int, day: date, delta_in: int, delta_out: int
    ) -> None:
        """Apply only the difference for this completed call, preserving other debits."""
        db.execute(
            update(AiUsage)
            .where(AiUsage.user_id == user_id, AiUsage.day == day)
            .values(tokens_in=AiUsage.tokens_in + delta_in, tokens_out=AiUsage.tokens_out + delta_out)
        )
        db.commit()


ai_usage = CRUDAiUsage()
