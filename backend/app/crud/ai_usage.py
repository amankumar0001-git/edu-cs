from datetime import date
from typing import Tuple

from sqlalchemy import select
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

    def add_usage(
        self, db: Session, *, user_id: int, day: date, tokens_in: int, tokens_out: int
    ) -> None:
        """Atomically add one request + the token counts to today's row (insert or
        accumulate). Concurrency-safe via INSERT ... ON CONFLICT DO UPDATE."""
        stmt = pg_insert(AiUsage).values(
            user_id=user_id,
            day=day,
            requests=1,
            tokens_in=tokens_in,
            tokens_out=tokens_out,
        )
        stmt = stmt.on_conflict_do_update(
            constraint="pk_ai_usage",
            set_={
                "requests": AiUsage.requests + 1,
                "tokens_in": AiUsage.tokens_in + tokens_in,
                "tokens_out": AiUsage.tokens_out + tokens_out,
            },
        )
        db.execute(stmt)
        db.commit()


ai_usage = CRUDAiUsage()
