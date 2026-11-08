"""Full-text search: tsvector column + GIN index on subject (M7)

Revision ID: 012
Revises: 011
Create Date: 2026-08-18 00:00:00.000000

Adds a pre-computed `fts` TSVECTOR column to the `subject` table and a GIN index
over it so that full-text queries using plainto_tsquery are sub-millisecond on the
current dataset.

The vector is populated from three field-weighted sources:
  A (weight 1.0) — code, title
  B (weight 0.4) — description
  C (weight 0.2) — concepts (JSON array → text)

An AFTER INSERT OR UPDATE trigger keeps `fts` current automatically so the
application never needs to call a manual refresh step.

Rollback drops the trigger, function, index, and column in the correct order.
"""
from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "012"
down_revision: Union[str, None] = "011"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add the tsvector column (nullable initially so we can backfill).
    op.add_column(
        "subject",
        sa.Column("fts", postgresql.TSVECTOR(), nullable=True),
    )

    # 2. Backfill existing rows.  We cast to TSVECTOR via the expression so
    #    Alembic's cross-dialect text() receives plain SQL.
    op.execute(
        """
        UPDATE subject
        SET fts = (
            setweight(to_tsvector('english', COALESCE(code, '')), 'A') ||
            setweight(to_tsvector('english', COALESCE(title, '')), 'A') ||
            setweight(to_tsvector('english', COALESCE(description, '')), 'B') ||
            setweight(
                to_tsvector(
                    'english',
                    COALESCE(
                        (SELECT string_agg(value, ' ')
                         FROM jsonb_array_elements_text(
                             CASE
                                 WHEN concepts IS NOT NULL AND concepts::jsonb != 'null'::jsonb
                                 THEN concepts::jsonb
                                 ELSE '[]'::jsonb
                             END
                         )),
                        ''
                    )
                ),
                'C'
            )
        )
        """
    )

    # 3. Make the column NOT NULL now that all rows are populated.
    op.alter_column("subject", "fts", nullable=False)

    # 4. Create the GIN index for fast tsvector queries.
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_subject_fts ON subject USING GIN (fts)"
    )

    # 5. Trigger function — keeps fts in sync on every INSERT / UPDATE.
    op.execute(
        """
        CREATE OR REPLACE FUNCTION subject_fts_update() RETURNS trigger AS $$
        BEGIN
            NEW.fts := (
                setweight(to_tsvector('english', COALESCE(NEW.code, '')), 'A') ||
                setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
                setweight(to_tsvector('english', COALESCE(NEW.description, '')), 'B') ||
                setweight(
                    to_tsvector(
                        'english',
                        COALESCE(
                            (SELECT string_agg(value, ' ')
                             FROM jsonb_array_elements_text(
                                 CASE
                                     WHEN NEW.concepts IS NOT NULL AND NEW.concepts::jsonb != 'null'::jsonb
                                     THEN NEW.concepts::jsonb
                                     ELSE '[]'::jsonb
                                 END
                             )),
                            ''
                        )
                    ),
                    'C'
                )
            );
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        """
    )

    op.execute(
        """
        CREATE TRIGGER subject_fts_trigger
        BEFORE INSERT OR UPDATE ON subject
        FOR EACH ROW EXECUTE FUNCTION subject_fts_update();
        """
    )


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS subject_fts_trigger ON subject")
    op.execute("DROP FUNCTION IF EXISTS subject_fts_update()")
    op.execute("DROP INDEX IF EXISTS ix_subject_fts")
    op.drop_column("subject", "fts")

