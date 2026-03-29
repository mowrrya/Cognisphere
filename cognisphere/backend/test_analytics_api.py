import requests
import json

def test_analytics_endpoints():
    base_url = "http://localhost:8000/analytics"
    
    # 1. Test Summary
    print("Testing /analytics/summary...")
    try:
        res = requests.get(f"{base_url}/summary")
        res.raise_for_status()
        data = res.json()
        print(f"✅ Summary: {json.dumps(data, indent=2)}")
        assert "total_workflows" in data
        assert "success_rate" in data
    except Exception as e:
        print(f"❌ Summary Failed: {e}")

    # 2. Test Agents
    print("\nTesting /analytics/agents...")
    try:
        res = requests.get(f"{base_url}/agents")
        res.raise_for_status()
        data = res.json()
        print(f"✅ Agents Array Length: {len(data)}")
        if len(data) > 0:
            print(f"✅ Sample Agent: {json.dumps(data[0], indent=2)}")
    except Exception as e:
        print(f"❌ Agents Failed: {e}")

    # 3. Test Websites
    print("\nTesting /analytics/websites...")
    try:
        res = requests.get(f"{base_url}/websites")
        res.raise_for_status()
        data = res.json()
        print(f"✅ Websites Array Length: {len(data)}")
        if len(data) > 0:
            print(f"✅ Sample Website: {json.dumps(data[0], indent=2)}")
    except Exception as e:
        print(f"❌ Websites Failed: {e}")

if __name__ == "__main__":
    test_analytics_endpoints()
