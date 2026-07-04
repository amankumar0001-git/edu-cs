"""enforce one progress row per user (unique user_id) + cascade delete

Revision ID: 005
Revises: 004
Create Date: 2024-01-05 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op


revision: str = "005"
down_revision: Union[str, None] = "004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # De-duplicate any existing rows before adding the constraint (keep lowest id).
    op.execute(
        """
        DELETE FROM user_progress a
        USING user_progress b
        WHERE a.user_id = b.user_id AND a.id > b.id
        """
    )
    op.create_unique_constraint(
        "uq_user_progress_user_id", "user_progress", ["user_id"]
    )
    # Recreate the FK with ON DELETE CASCADE (drop the old unnamed one first).
    op.drop_constraint(
        "user_progress_user_id_fkey", "user_progress", type_="foreignkey"
    )
    op.create_foreign_key(
        "user_progress_user_id_fkey",
        "user_progress",
        "user",
        ["user_id"],
        ["id"],
        ondelete="CASCADE",
    )


def downgrade() -> None:
    op.drop_constraint(
        "user_progress_user_id_fkey", "user_progress", type_="foreignkey"
    )
    op.create_foreign_key(
        "user_progress_user_id_fkey", "user_progress", "user", ["user_id"], ["id"]
    )
    op.drop_constraint(
        "uq_user_progress_user_id", "user_progress", type_="unique"
    )
