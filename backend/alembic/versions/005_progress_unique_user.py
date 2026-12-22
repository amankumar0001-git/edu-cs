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
    # Legacy progress records can diverge. Reconciliation needs an owner's review.
    op.execute(
        """
        DO $$
        BEGIN
          IF EXISTS (SELECT 1 FROM user_progress GROUP BY user_id HAVING count(*) > 1) THEN
            RAISE EXCEPTION 'Duplicate learner progress requires manual reconciliation'
              USING ERRCODE = '23505', CONSTRAINT = 'uq_user_progress_user_id';
          END IF;
        END $$;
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
