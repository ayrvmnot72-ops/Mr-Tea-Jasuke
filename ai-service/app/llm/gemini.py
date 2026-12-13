import os

from app.llm.base import LLMError

_TIMEOUT_MS = 20_000


class GeminiProvider:
    name = "GEMINI"

    def __init__(self):
        self._client = None

    @property
    def model(self) -> str:
        return os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")

    def _get_client(self):
        if self._client is None:
            from google import genai

            key = os.environ.get("GEMINI_API_KEY")
            if not key:
                raise LLMError("GEMINI_API_KEY belum diset")
            self._client = genai.Client(
                api_key=key, http_options=genai.types.HttpOptions(api_version="v1beta", timeout=_TIMEOUT_MS)
            )
        return self._client

    def generate(self, system: str, history: list[dict], message: str) -> str:
        from google.genai import types

        model = self.model
        client = self._get_client()

        turns = [*history, {"role": "user", "content": message}]
        contents = [
            types.Content(
                role="model" if t["role"] == "assistant" else "user",
                parts=[types.Part(text=t["content"])],
            )
            for t in turns
        ]
        try:
            resp = client.models.generate_content(
                model=model,
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=system, temperature=0.2, max_output_tokens=600
                ),
            )
            text = resp.text
        except Exception as e:
            raise LLMError(f"Gemini gagal: {type(e).__name__}") from e
        if not text:
            raise LLMError("Gemini mengembalikan jawaban kosong")
        return text.strip()
