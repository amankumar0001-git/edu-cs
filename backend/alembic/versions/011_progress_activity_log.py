"""progress activity_log for study streak + heatmap

Revision ID: 011
Revises: 010
Create Date: 2026-07-07 00:00:00.000000

Adds the JSON column backing the daily study-activity tally (YYYY-MM-DD -> count).
server_default '{}' so existing rows backfill and old clients keep working.
"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "011"
down_revision: Union[str, None] = "010"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "user_progress",
        sa.Column("activity_log", sa.JSON(), nullable=False, server_default="{}"),
    )


def downgrade() -> None:
    op.drop_column("user_progress", "activity_log")
