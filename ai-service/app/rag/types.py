from typing import NamedTuple


class Source(NamedTuple):
    doc_id: str
    title: str
    section: str
    text: str
    score: float = 0.0
