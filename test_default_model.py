import httpx

print("Testing AI endpoint with 'default' model:\n")

# Test with 'default' model - should now use llama-3.1-8b-instant
resp = httpx.post(
    'http://127.0.0.1:8010/api/v1/ai/generate',
    json={'prompt': 'Explain Python in one sentence', 'model': 'default'},
    timeout=10
)

print(f'Status: {resp.status_code}')
data = resp.json()
if resp.status_code == 200:
    print(f'✅ Success!')
    print(f'Response: {data.get("response", "")}')
else:
    print(f'❌ Error: {data.get("detail", data)}')
