"""single-use oauth exchange codes + refresh-token rotation families

Revision ID: 006
Revises: 005
Create Date: 2026-07-06 00:00:00.000000

Adds:
- oauth_exchange_code: records the jti of each OAuth handoff code so /auth/exchange
  can enforce single use (deleted on consume).
- refresh_token.family_id: rotation-chain id used to detect reuse of an
  already-rotated token and revoke the whole family (breach response).
"""
from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "006"
down_revision: Union[str, None] = "005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "oauth_exchange_code",
        sa.Column("jti", sa.String(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["user.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("jti"),
    )
    op.create_index(
        op.f("ix_oauth_exchange_code_user_id"),
        "oauth_exchange_code",
        ["user_id"],
        unique=False,
    )

    op.add_column(
        "refresh_token",
        sa.Column("family_id", sa.Integer(), nullable=True),
    )
    op.create_index(
        op.f("ix_refresh_token_family_id"),
        "refresh_token",
        ["family_id"],
        unique=False,
    )
    # Backfill: existing tokens become their own family (family_id = id).
    op.execute("UPDATE refresh_token SET family_id = id WHERE family_id IS NULL")


def downgrade() -> None:
    op.drop_index(op.f("ix_refresh_token_family_id"), table_name="refresh_token")
    op.drop_column("refresh_token", "family_id")
    op.drop_index(
        op.f("ix_oauth_exchange_code_user_id"), table_name="oauth_exchange_code"
    )
    op.drop_table("oauth_exchange_code")
