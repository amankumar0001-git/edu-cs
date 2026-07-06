"""subject.content_version for admin content edits

Revision ID: 010
Revises: 009
Create Date: 2026-07-06 00:00:00.000000

Adds subject.content_version (H11/M14): bumped when a subject's content is edited
via the admin API, so clients can surface "curriculum updated" and progress can be
tied to a content version. Existing rows default to 1.
"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "010"
down_revision: Union[str, None] = "009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "subject",
        sa.Column("content_version", sa.Integer(), nullable=False, server_default="1"),
    )


def downgrade() -> None:
    op.drop_column("subject", "content_version")
