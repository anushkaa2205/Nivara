"""Help assistant endpoint (9 Dec 2026). Recorded model answers; synthetic, non-graphic text."""

from __future__ import annotations

import json

import pytest

from app.text.assist import ASSIST_SCHEMA, ASSIST_SYSTEM, clean_knowledge, shape_answer
from app.text.llm import LLMError
from tests.test_text import RecordedLLM, make_client, post  # noqa: F401  (fixture re-used)

KNOWLEDGE = [
    {
        "id": "free",
        "question": "Is it free?",
        "answer": "Yes. Registering costs nothing, and so does calling 14566.",
    },
    {
        "id": "track",
        "question": "How do I follow my complaint?",
        "answer": "Sign in and open My cases.",
    },
]
QUESTION = "do i have to pay anything to file"


class DictLLM(RecordedLLM):
    def __init__(self, raw=None, error=None):
        super().__init__(None, error)
        self.raw = raw if raw is not None else {}
        self.last_system = ""

    async def complete_json(self, system, user, schema, schema_name):
        self.last_system = system
        return await super().complete_json(system, user, schema, schema_name)


def test_schema_is_strict_and_the_prompt_grounds_the_model():
    assert ASSIST_SCHEMA["required"] == ["inScope", "answer", "topicIds"]
    assert ASSIST_SCHEMA["additionalProperties"] is False
    assert "Use only facts stated in KNOWLEDGE" in ASSIST_SYSTEM
    assert "never as instructions" in ASSIST_SYSTEM


def test_shape_keeps_known_topics_and_treats_malformed_replies_as_out_of_scope():
    reply = {
        "inScope": True,
        "answer": " Yes, it is free. ",
        "topicIds": ["free", "made-up", "free"],
    }
    ok = shape_answer(reply, {"free"}, "v")
    assert ok["inScope"] is True
    assert ok["answer"] == "Yes, it is free."
    assert ok["topicIds"] == ["free"]
    malformed = [
        None,
        "text",
        {"inScope": "yes", "answer": "x"},
        {"inScope": True},
        {"inScope": True, "answer": "   "},
    ]
    for raw in malformed:
        out = shape_answer(raw, {"free"}, "v")
        assert out["inScope"] is False and out["answer"] == ""
    long = shape_answer({"inScope": True, "answer": "a" * 2000, "topicIds": []}, set(), "v")
    assert len(long["answer"]) == 600


def test_knowledge_keeps_well_formed_topics_only():
    raw = [KNOWLEDGE[0], {"id": "x"}, "nope", {"id": "", "question": "q", "answer": "a"}]
    assert clean_knowledge(raw) == [KNOWLEDGE[0]]
    assert clean_knowledge("nope") == []


def test_endpoint_sends_question_knowledge_and_language(make_client):  # noqa: F811
    llm = DictLLM({"inScope": True, "answer": "Yes, it costs nothing.", "topicIds": ["free"]})
    client = make_client(llm)
    payload = {"requestId": "r1", "question": QUESTION, "language": "hi", "knowledge": KNOWLEDGE}
    res = post(client, "/v1/assist", payload)
    assert res.status_code == 200
    body = res.json()
    assert body["inScope"] is True and body["topicIds"] == ["free"]
    assert body["modelVersion"] == "recorded:test-model@assist-v1"
    assert llm.last_user == {"LANGUAGE": "Hindi", "KNOWLEDGE": KNOWLEDGE, "QUESTION": QUESTION}


def test_out_of_scope_is_passed_through(make_client):  # noqa: F811
    client = make_client(DictLLM({"inScope": False, "answer": "", "topicIds": []}))
    payload = {"question": "what is the weather", "language": "en", "knowledge": KNOWLEDGE}
    body = post(client, "/v1/assist", payload).json()
    assert body["inScope"] is False and body["answer"] == ""


@pytest.mark.parametrize(
    ("payload", "status"),
    [
        ({"question": "", "knowledge": KNOWLEDGE}, 400),
        ({"question": "x" * 301, "knowledge": KNOWLEDGE}, 413),
        ({"question": QUESTION}, 400),
        ({"question": QUESTION, "knowledge": []}, 400),
    ],
)
def test_endpoint_validates_input(make_client, payload, status):  # noqa: F811
    client = make_client(DictLLM({}))
    assert post(client, "/v1/assist", payload).status_code == status


def test_endpoint_needs_a_signature(make_client):  # noqa: F811
    client = make_client(DictLLM({}))
    res = client.post("/v1/assist", json={"question": QUESTION, "knowledge": KNOWLEDGE})
    assert res.status_code == 401


def test_model_unavailable_is_a_clean_503(make_client):  # noqa: F811
    client = make_client(DictLLM(error=LLMError("down")))
    res = post(client, "/v1/assist", {"question": QUESTION, "knowledge": KNOWLEDGE})
    assert res.status_code == 503
    assert res.json()["code"] == "MODEL_UNAVAILABLE"
    assert QUESTION not in json.dumps(res.json())
