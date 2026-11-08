"""progress lifecycle fields: topic_status, sr_meta, projects, version

Revision ID: 007
Revises: 006
Create Date: 2026-07-06 00:00:00.000000

Adds the JSON columns that back the topic-status lifecycle, spaced-repetition
scheduling, and project tracking, plus an optimistic-concurrency version counter.
All have server_defaults so existing rows backfill and old clients keep working.
"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "007"
down_revision: Union[str, None] = "006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "user_progress",
        sa.Column("topic_status", sa.JSON(), nullable=False, server_default="{}"),
    )
    op.add_column(
        "user_progress",
        sa.Column("sr_meta", sa.JSON(), nullable=False, server_default="{}"),
    )
    op.add_column(
        "user_progress",
        sa.Column("projects", sa.JSON(), nullable=False, server_default="{}"),
    )
    op.add_column(
        "user_progress",
        sa.Column("version", sa.Integer(), nullable=False, server_default="0"),
    )


def downgrade() -> None:
    op.drop_column("user_progress", "version")
    op.drop_column("user_progress", "projects")
    op.drop_column("user_progress", "sr_meta")
    op.drop_column("user_progress", "topic_status")
