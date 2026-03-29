"""
Test script — validates that agents perform real web interactions.
Requires TINYFISH_API_KEY to be set in environment or .env file.
"""

import asyncio
import logging
import sys

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(name)s] %(levelname)s: %(message)s")

# Add parent dir so imports work when run from backend/
sys.path.insert(0, ".")

from agents.base_agent import SearchAgent, ExtractionAgent, VerificationAgent, ReportAgent


async def test_search_agent():
    """Test SearchAgent with a real vendor name."""
    print("\n" + "=" * 60)
    print("TEST: SearchAgent — Real Google Search")
    print("=" * 60)
    agent = SearchAgent("test-search-001")
    result = await agent.execute({"subject": "Infosys Limited"})
    print(f"Status: {result.get('status')}")
    print(f"URLs found: {result.get('urls', [])}")
    print(f"Search query: {result.get('search_query')}")
    print(f"Snippets preview: {result.get('snippets_preview', '')[:200]}")
    assert result["status"] == "success", "SearchAgent should succeed"
    assert len(result["urls"]) > 0, "Should find at least one URL"
    print("✓ SearchAgent passed")
    return result


async def test_extraction_agent(search_result: dict):
    """Test ExtractionAgent on the first URL from search."""
    print("\n" + "=" * 60)
    print("TEST: ExtractionAgent — Real Page Scraping")
    print("=" * 60)
    urls = search_result.get("urls", [])
    if not urls:
        print("⚠ No URLs from search, using fallback URL")
        urls = ["https://www.infosys.com"]

    agent = ExtractionAgent("test-extract-001")
    result = await agent.execute(
        {"url": urls[0]},
        context={"urls": urls},
    )
    print(f"Status: {result.get('status')}")
    data = result.get("data", {})
    print(f"Page title: {data.get('page_title')}")
    print(f"Emails found: {data.get('emails', [])}")
    print(f"Phones found: {data.get('phones', [])}")
    print(f"Addresses found: {data.get('addresses', [])}")
    print(f"Raw text preview: {data.get('raw_text_preview', '')[:200]}")
    assert result["status"] == "success", "ExtractionAgent should succeed"
    print("✓ ExtractionAgent passed")
    return result


async def test_verification_agent():
    """Test VerificationAgent against real public registries."""
    print("\n" + "=" * 60)
    print("TEST: VerificationAgent — Real Registry Check")
    print("=" * 60)
    agent = VerificationAgent("test-verify-001")
    result = await agent.execute(
        {"company_name": "Infosys Limited"},
        context={"company_name": "Infosys Limited"},
    )
    print(f"Status: {result.get('status')}")
    print(f"Verified: {result.get('verified')}")
    print(f"Compliance score: {result.get('compliance_score')}")
    print(f"Sources checked: {result.get('sources_checked', [])}")
    for finding in result.get("findings", []):
        print(f"  - {finding['source']}: found={finding['found']}")
    assert result["status"] == "success", "VerificationAgent should succeed"
    print("✓ VerificationAgent passed")
    return result


async def test_report_agent(search_result, extraction_result, verification_result):
    """Test ReportAgent with aggregated real data."""
    print("\n" + "=" * 60)
    print("TEST: ReportAgent — Real Data Aggregation")
    print("=" * 60)
    agent = ReportAgent("test-report-001")
    result = await agent.execute(
        {"subject": "Infosys Limited"},
        context={
            "company_name": "Infosys Limited",
            "search_result": search_result,
            "extraction_result": extraction_result,
            "verification_result": verification_result,
        },
    )
    print(f"Status: {result.get('status')}")
    report = result.get("report", {})
    print(f"Vendor: {report.get('vendor_name')}")
    print(f"Compliance score: {report.get('compliance_score')}")
    print(f"Risk score: {report.get('risk_score')}")
    print(f"Registration status: {report.get('registration_status')}")
    print(f"Score breakdown: {report.get('score_breakdown', {})}")
    assert result["status"] == "success", "ReportAgent should succeed"
    print("✓ ReportAgent passed")
    return result


async def run_all_tests():
    """Run the full agent pipeline test."""
    print("\n🚀 Cognisphere Agent Test Suite — REAL WEB INTERACTIONS")
    print("=" * 60)

    try:
        search_result = await test_search_agent()
        extraction_result = await test_extraction_agent(search_result)
        verification_result = await test_verification_agent()
        report_result = await test_report_agent(
            search_result, extraction_result, verification_result
        )

        print("\n" + "=" * 60)
        print("✅ ALL TESTS PASSED — Real web interactions verified!")
        print("=" * 60)
    except Exception as e:
        print(f"\n❌ TEST FAILED: {e}")
        import traceback
        traceback.print_exc()


if __name__ == "__main__":
    asyncio.run(run_all_tests())
