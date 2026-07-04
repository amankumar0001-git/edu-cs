"""auth hardening: oauth + guest/verified flags on user, refresh_token table

Revision ID: 003
Revises: 002
Create Date: 2024-01-03 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "003"
down_revision: Union[str, None] = "002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # --- user: new auth columns ---
    op.add_column(
        "user",
        sa.Column(
            "is_guest", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
    )
    op.add_column(
        "user",
        sa.Column(
            "is_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
    )
    op.add_column("user", sa.Column("avatar_url", sa.String(), nullable=True))
    op.add_column("user", sa.Column("oauth_provider", sa.String(), nullable=True))
    op.add_column("user", sa.Column("oauth_sub", sa.String(), nullable=True))

    # OAuth users have no local password.
    op.alter_column("user", "hashed_password", existing_type=sa.String(), nullable=True)

    # Existing rows already have values; enforce NOT NULL to match the model.
    op.alter_column(
        "user",
        "is_active",
        existing_type=sa.Boolean(),
        nullable=False,
        server_default=sa.text("true"),
    )
    op.alter_column(
        "user",
        "is_superuser",
        existing_type=sa.Boolean(),
        nullable=False,
        server_default=sa.text("false"),
    )

    op.create_unique_constraint(
        "uq_user_oauth", "user", ["oauth_provider", "oauth_sub"]
    )

    # --- refresh_token table ---
    op.create_table(
        "refresh_token",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("token_hash", sa.String(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "revoked", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["user.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_refresh_token_id"), "refresh_token", ["id"], unique=False
    )
    op.create_index(
        op.f("ix_refresh_token_user_id"), "refresh_token", ["user_id"], unique=False
    )
    op.create_index(
        op.f("ix_refresh_token_token_hash"),
        "refresh_token",
        ["token_hash"],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_refresh_token_token_hash"), table_name="refresh_token")
    op.drop_index(op.f("ix_refresh_token_user_id"), table_name="refresh_token")
    op.drop_index(op.f("ix_refresh_token_id"), table_name="refresh_token")
    op.drop_table("refresh_token")

    op.drop_constraint("uq_user_oauth", "user", type_="unique")
    op.alter_column(
        "user", "is_superuser", existing_type=sa.Boolean(), nullable=True
    )
    op.alter_column("user", "is_active", existing_type=sa.Boolean(), nullable=True)
    op.alter_column(
        "user", "hashed_password", existing_type=sa.String(), nullable=False
    )
    op.drop_column("user", "oauth_sub")
    op.drop_column("user", "oauth_provider")
    op.drop_column("user", "avatar_url")
    op.drop_column("user", "is_verified")
    op.drop_column("user", "is_guest")
