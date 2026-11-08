"""email tokens (password reset + verification) and user soft-delete

Revision ID: 008
Revises: 007
Create Date: 2026-07-06 00:00:00.000000

Adds:
- email_token: single-use, hashed tokens for password reset (C3) and email
  verification (H12). Only the hash is stored; `purpose` scopes each token to one
  flow; `used_at` enforces single use.
- user.deleted_at: soft-delete marker for account deletion (C4). NULL = active.
"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "008"
down_revision: Union[str, None] = "007"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "email_token",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("token_hash", sa.String(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("purpose", sa.String(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["user.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_email_token_id"), "email_token", ["id"], unique=False)
    op.create_index(
        op.f("ix_email_token_token_hash"), "email_token", ["token_hash"], unique=True
    )
    op.create_index(
        op.f("ix_email_token_user_id"), "email_token", ["user_id"], unique=False
    )

    op.add_column(
        "user", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("user", "deleted_at")
    op.drop_index(op.f("ix_email_token_user_id"), table_name="email_token")
    op.drop_index(op.f("ix_email_token_token_hash"), table_name="email_token")
    op.drop_index(op.f("ix_email_token_id"), table_name="email_token")
    op.drop_table("email_token")
