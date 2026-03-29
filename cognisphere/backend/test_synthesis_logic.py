import asyncio
import sys
import os

# Add parent directory to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from agents.base_agent import ReportAgent

async def test_synthesis_logic():
    agent = ReportAgent("test-report-agent")
    
    # Mock context with data from 5 sources
    context = {
        "company_name": "Google LLC",
        "search_result": {
            "urls": ["https://www.google.com", "https://en.wikipedia.org/wiki/Google"]
        },
        "extraction_result": {
            "data": {
                "linkedin_profile_summary": "Google is a multi-national technology company specializing in Internet-related services and products.",
                "emails": ["support@google.com"],
                "phones": ["+1-650-253-0000"],
                "addresses": ["1600 Amphitheatre Parkway, Mountain View, CA"],
                "source_url": "https://www.google.com",
                "page_title": "Google LLC - Official Site"
            }
        },
        "verification_result": {
            "verified": True,
            "sources_checked": ["SEC EDGAR", "OpenCorporates", "Google Search"],
            "findings": [
                {"source": "SEC EDGAR", "found": True, "details": "Active CIK found"},
                {"source": "OpenCorporates", "found": True, "details": "Active California entity"}
            ]
        },
        "news_result": {
            "news_content": "Google announces new AI breakthroughs at I/O conference. Market share remains dominant.",
            "sentiment": "positive",
            "p_count": 15,
            "n_count": 2
        },
        "risk_scoring_result": {
            "risk_score": 5,
            "explanation": "High credibility, verified registry presence, and positive news sentiment.",
            "risk_factors": ["Verified Registration", "Secure Website", "Positive News Sentiment"]
        }
    }
    
    task = {"subject": "Google LLC"}
    
    print("Testing ReportAgent synthesis...")
    result = await agent.execute(task, context)
    report = result.get("report", {})
    
    # Verification
    print(f"Vendor Name: {report.get('vendor_name')}")
    print(f"Compliance Score: {report.get('compliance_score')}")
    print(f"Risk Score: {report.get('risk_score')}")
    
    ui = report.get("unified_intelligence", {})
    print(f"News Summary: {ui.get('news_summary')}")
    print(f"Sentiment: {ui.get('sentiment')}")
    print(f"LinkedIn Snippet: {ui.get('linkedin_snippet')}")
    
    if ui.get('news_summary') and ui.get('linkedin_snippet'):
        print("✅ Multi-source synthesis verified in report output")
    else:
        print("❌ Summary fields are missing")

if __name__ == "__main__":
    asyncio.run(test_synthesis_logic())
