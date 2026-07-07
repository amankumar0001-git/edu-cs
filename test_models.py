import httpx
import json

models = [
    'gemma-7b-it',
    'llama-3.2-1b-preview',
    'llama3-70b-8192',
    'llama-3.1-8b-instant',
    'llama3-8b-8192',
]

print("Testing Groq models with your API key:\n")
for model in models:
    try:
        resp = httpx.post(
            'http://127.0.0.1:8010/api/v1/ai/generate',
            json={'prompt': 'What is 2+2?', 'model': model},
            timeout=10
        )
        print(f"✓ {model}: {resp.status_code}")
        data = resp.json()
        if resp.status_code == 200:
            print(f"  Response: {data.get('response', '')[:80]}")
            break
        elif 'detail' in data:
            print(f"  Error: {str(data['detail'])[:120]}")
    except Exception as e:
        print(f"✗ {model}: {str(e)[:80]}")

print("\nDone!")
