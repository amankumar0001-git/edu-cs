"""Full-text search endpoint (M7).

Uses Postgres TSVECTOR / TSQUERY for efficient, ranked, full-text search across
subjects, topics, and their tags. A GIN index on the pre-computed tsvector column
makes queries sub-millisecond on the current dataset size.

The tsvector is maintained by a DB trigger (see the migration that creates the
gin_fts index) so indexing is always current without an explicit refresh step.
"""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import text
from sqlalchemy.orm import Session

from app import schemas
from app.core.config import settings
from app.core.limiter import limiter
from app.db.session import get_db

router = APIRouter()

# Maximum number of search results to return in a single call.
_MAX_RESULTS = 25


@router.get("/", response_model=schemas.SearchResultsOut)
@limiter.limit(settings.RATE_LIMIT_SEARCH)
async def search(
    request: Request,
    q: str = Query(..., min_length=1, max_length=200, description="Search query"),
    track: Optional[str] = Query(default=None, max_length=100, description="Filter by track slug"),
    limit: int = Query(default=10, ge=1, le=_MAX_RESULTS),
    db: Session = Depends(get_db),
) -> schemas.SearchResultsOut:
    """Full-text search across subjects, topics, and tags.

    Uses Postgres plainto_tsquery (automatically handles OR / AND / phrase
    variants) so partial words like "sort" match "sorting", "mergesort", etc.
    Results are ranked by ts_rank_cd with field weights so title matches
    outrank description matches.

    Returns up to *limit* results (default 10, max 25) with subject slug, title,
    track slug, match rank, and a short highlighted excerpt.
    """
    # Core query: join subjects with their full-text vector column. The query
    # text only ever enters via the bound parameter :q, and plainto_tsquery
    # sanitizes it into a safe tsquery ("data structures" → 'data' & 'structures').
    # The tsvector column (fts) is added by migration 012 and kept up-to-date
    # by a BEFORE INSERT/UPDATE trigger.
    stmt = text(
        """
        SELECT
            s.slug,
            s.title,
            t.slug   AS track_slug,
            ts_rank_cd(
                s.fts,
                plainto_tsquery('english', :q),
                32            -- cover density normalisation
            ) AS rank,
            ts_headline(
                'english',
                COALESCE(s.description, s.title),
                plainto_tsquery('english', :q),
                'StartSel=<mark>, StopSel=</mark>, MaxWords=20, MinWords=8, ShortWord=3'
            ) AS excerpt
        FROM subject s
        JOIN track t ON t.id = s.track_id
        WHERE
            s.fts @@ plainto_tsquery('english', :q)
            AND (:track IS NULL OR t.slug = :track)
        ORDER BY rank DESC
        LIMIT :limit
        """
    )

    rows = db.execute(stmt, {"q": q, "track": track, "limit": limit}).fetchall()

    results = [
        schemas.SearchHit(
            slug=row.slug,
            title=row.title,
            track_slug=row.track_slug,
            rank=float(row.rank),
            excerpt=row.excerpt or "",
        )
        for row in rows
    ]

    return schemas.SearchResultsOut(query=q, total=len(results), results=results)
