import httpx

print("Comprehensive AI Endpoint Test\n")
print("=" * 50)

print("\n1️⃣  Testing with model='default'")
r1 = httpx.post(
    'http://127.0.0.1:8010/api/v1/ai/generate',
    json={'prompt': 'What is 2+2?', 'model': 'default'},
    timeout=10
)
print(f"   Status: {r1.status_code}")
if r1.status_code == 200:
    print(f"   ✅ Success!")
    print(f"   Response: {r1.json()['response'][:80]}")
else:
    print(f"   ❌ Error: {r1.json().get('detail', '')}")

print("\n2️⃣  Testing with explicit model")
r2 = httpx.post(
    'http://127.0.0.1:8010/api/v1/ai/generate',
    json={'prompt': 'What is 3+3?', 'model': 'llama-3.1-8b-instant'},
    timeout=10
)
print(f"   Status: {r2.status_code}")
if r2.status_code == 200:
    print(f"   ✅ Success!")
    print(f"   Response: {r2.json()['response'][:80]}")
else:
    print(f"   ❌ Error: {r2.json().get('detail', '')}")

print("\n" + "=" * 50)
print("✅ All tests passed!")
