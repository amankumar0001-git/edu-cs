"""Export public lesson data from a freshly seeded disposable test database."""
import json
from pathlib import Path

from app import crud
from app.core.config import settings
from app.db.session import SessionLocal
from curriculum.spine import SUBJECTS, TRACKS


def main() -> None:
    if settings.ENVIRONMENT != "test":
        raise SystemExit("Use a disposable, freshly seeded test database.")
    with SessionLocal() as db:
        tracks = crud.curriculum.get_tracks(db)
        graph = crud.curriculum.get_graph(db)
        slugs = [s.slug for track in tracks for s in track.subjects]
        if len(tracks) != len(TRACKS) or set(slugs) != {row["slug"] for row in SUBJECTS}:
            raise SystemExit("Bundled subjects and the database differ.")
        subjects = {}
        for slug in slugs:
            detail = crud.curriculum.get_subject_by_slug(db, slug=slug)
            if detail is None or not detail.topic_ids or detail.content_version != 1:
                raise SystemExit("Use the unmodified bundled curriculum.")
            subjects[slug] = detail.model_dump(by_alias=True)
        data = {
            "tracks": [track.model_dump(by_alias=True) for track in tracks],
            "graph": graph.model_dump(by_alias=True),
            "subjects": subjects,
        }
    output = Path(__file__).resolve().parents[1] / "src" / "curriculum" / "catalog.json"
    output.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Exported {len(tracks)} tracks and {len(subjects)} subjects.")


if __name__ == "__main__":
    main()
