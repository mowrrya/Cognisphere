import asyncio
import json
import logging
from agents.base_agent import RiskScoringAgent, ReportAgent

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

async def test_risk_scoring_logic():
    print("\n--- Testing RiskScoringAgent Logic ---")
    agent = RiskScoringAgent("test-risk-agent")
    
    # Mock context with risky data
    context = {
        "search_result": {"urls": ["http://risky-vendor.biz"]},
        "extraction_result": {
            "status": "success",
            "data": {
                "source_url": "http://risky-vendor.biz",
                "page_title": "Risky Vendor Inc",
                "emails": [],
                "phones": ["1234567"],
                "addresses": [],
                "raw_text_preview": "Copyright 2026 Risky Vendor Inc. All rights reserved."
            },
            "outbound_links": ["http://some-other-link.com"] # No social links
        },
        "verification_result": {
            "verified": False,
            "compliance_score": 0,
            "findings": []
        }
    }
    
    result = await agent.execute({"subject": "Risky Vendor"}, context=context)
    
    print(f"Risk Score: {result.get('risk_score')}")
    print(f"Explanation: {result.get('explanation')}")
    print(f"Risk Factors: {result.get('risk_factors')}")
    
    assert result["risk_score"] > 70, "Risk score should be high for this mock data"
    assert "No official registration" in result["explanation"]
    assert "social media presence" in str(result["risk_factors"])

async def test_report_integration():
    print("\n--- Testing ReportAgent Integration ---")
    agent = ReportAgent("test-report-agent")
    
    # Mock context including risk scoring result
    context = {
        "company_name": "Risky Vendor",
        "extraction_result": {
            "data": {
                "source_url": "http://risky-vendor.biz",
                "emails": [],
                "phones": [],
                "addresses": []
            }
        },
        "verification_result": {"verified": False},
        "risk_scoring_result": {
            "risk_score": 85,
            "explanation": "High risk detected due to various factors.",
            "risk_factors": ["No registration", "Suspicious TLD"]
        }
    }
    
    result = await agent.execute({"subject": "Risky Vendor"}, context=context)
    report = result.get("report", {})
    
    print(f"Report Risk Score: {report.get('risk_score')}")
    print(f"Report Risk Analysis: {json.dumps(report.get('risk_analysis'), indent=2)}")
    
    assert report["risk_score"] == 85
    assert "risk_analysis" in report
    assert report["risk_analysis"]["score"] == 85

if __name__ == "__main__":
    asyncio.run(test_risk_scoring_logic())
    asyncio.run(test_report_integration())
