"""
Base Agent — Abstract base class + all specialized agents.
All agents use the REAL TinyFish goal-based API.
No mock data, no static returns.

TinyFish API: give it a URL + natural language goal → it handles all browser automation.
"""

from abc import ABC, abstractmethod
from typing import Dict, Any, Optional, List, Callable, Awaitable
import asyncio
import re
import json
import logging
from datetime import datetime
from urllib.parse import urlparse

from services.tinyfish_client import TinyFishClient, TinyFishClientError, TinyFishSSEEvent

logger = logging.getLogger(__name__)


class BaseAgent(ABC):
    """
    Abstract base class for Cognisphere agents.

    Every agent must implement:
    - execute(): Main execution logic using TinyFish goal-based API
    - get_capabilities(): Return list of agent capabilities

    _on_status_change is set by AgentManager for real-time WebSocket broadcast.
    """

    def __init__(self, agent_id: str, name: str, agent_type: str):
        self.agent_id = agent_id
        self.name = name
        self.agent_type = agent_type
        self.status = "idle"
        self.current_step = ""
        self.progress = 0
        self.result: Optional[Dict] = None
        self._on_status_change = None  # Set by AgentManager

    @abstractmethod
    async def execute(
        self, task: Dict[str, Any], context: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        """Execute the agent's task."""
        pass

    @abstractmethod
    def get_capabilities(self) -> list:
        """Return list of agent capabilities."""
        pass

    async def update_status(self, status: str, step: str, progress: int, metadata: Dict = None):
        """Update agent state and fire status callback for real-time streaming."""
        self.status = status
        self.current_step = step
        self.progress = progress
        logger.info(f"[{self.name}] {step} ({progress}%)")

        if self._on_status_change:
            try:
                await self._on_status_change(status, step, progress, metadata or {})
            except Exception as e:
                logger.warning(f"Status callback error in {self.name}: {e}")

    def to_dict(self) -> Dict:
        return {
            "agent_id": self.agent_id,
            "name": self.name,
            "agent_type": self.agent_type,
            "status": self.status,
            "current_step": self.current_step,
            "progress": self.progress,
        }

    async def _run_tinyfish_with_progress(
        self,
        url: str,
        goal: str,
        start_progress: int = 10,
        end_progress: int = 90,
        step_label: str = "Executing...",
        schema: Optional[Dict] = None,
        screenshots: Optional[List] = None,
    ) -> Dict[str, Any]:
        """
        Run a TinyFish task with real-time progress callbacks.
        Each SSE event from TinyFish updates agent status.
        Returns the final result dict.
        """
        client = TinyFishClient()
        progress_range = end_progress - start_progress
        event_count = [0]

        async def on_tinyfish_event(event: TinyFishSSEEvent):
            event_count[0] += 1
            event_type = event.type
            data = event.data

            # Compute progress between start and end
            # We don't know total steps, so use soft-increment
            soft_progress = min(
                start_progress + int((event_count[0] / max(event_count[0] + 3, 10)) * progress_range),
                end_progress - 2
            )

            # Build step description from event
            if event_type in ("THINKING", "thinking"):
                step_msg = f"🤔 {data.get('thought', 'Agent thinking...')[:80]}"
            elif event_type in ("ACTION", "ACTING", "action"):
                action_name = data.get("action", data.get("type", "browsing"))
                detail = data.get("detail") or data.get("description") or data.get("url", "")
                step_msg = f"🌐 {action_name}: {str(detail)[:70]}"
            elif event_type in ("COMPLETE", "COMPLETED", "completed"):
                step_msg = f"✅ {step_label} — completed"
                soft_progress = end_progress
            elif event_type in ("ERROR", "error"):
                step_msg = f"⚠️ Error: {data.get('message', 'Unknown error')[:80]}"
            elif event_type in ("PROGRESS", "progress"):
                step_msg = f"⏳ {data.get('message', 'Executing web actions...')[:80]}"
            elif event_type in ("STARTED", "started"):
                step_msg = f"🚀 Agent session started"
            elif event_type in ("STREAMING_URL", "streamingUrl", "streamingurl"):
                step_msg = f"📺 Connected to remote browser session"
            else:
                step_msg = f"↪ {event_type}: {str(data)[:60]}"

            # Capture screenshot if present
            screenshot = data.get("screenshot", "")
            meta = {"screenshot": screenshot} if screenshot else {}

            if screenshot and screenshots is not None:
                screenshots.append({
                    "timestamp": datetime.utcnow().isoformat(),
                    "action": step_msg,
                    "screenshot": screenshot,
                })

            await self.update_status("running", step_msg, soft_progress, meta)

        try:
            result = await client.run_with_stream(
                url=url,
                goal=goal,
                on_event=on_tinyfish_event,
                schema=schema,
            )
            return result
        except TinyFishClientError as e:
            logger.error(f"[{self.name}] TinyFish error: {e}")
            return {"status": "error", "error": str(e), "result": None}
        except Exception as e:
            logger.error(f"[{self.name}] Unexpected error: {e}")
            return {"status": "error", "error": str(e), "result": None}


# ─────────────────────────── Helpers ───────────────────────────


def _extract_urls_from_text(text: str) -> List[str]:
    """Extract URLs from text using regex."""
    url_pattern = re.compile(
        r'https?://[^\s<>"{}|\\^`\[\]\']+',
        re.IGNORECASE
    )
    return list(set(url_pattern.findall(text or "")))


def _is_external_url(url: str) -> bool:
    """Check if a URL is a real external website."""
    try:
        parsed = urlparse(url)
        if not parsed.scheme or not parsed.netloc:
            return False
        skip_domains = [
            "google.com", "googleapis.com", "gstatic.com",
            "youtube.com", "webcache.googleusercontent.com",
            "translate.google.com", "accounts.google.com",
        ]
        return not any(d in parsed.netloc for d in skip_domains)
    except Exception:
        return False


def _parse_json_from_result(result: Any, fallback: Dict = None) -> Dict:
    """Extract a dict from TinyFish result (may be dict, str, or nested)."""
    if isinstance(result, dict):
        return result
    if isinstance(result, str):
        try:
            parsed = json.loads(result)
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass
    return fallback or {}


# ─────────────────────────── Search Agent ───────────────────────────


class SearchAgent(BaseAgent):
    """Searches the web for target information using TinyFish."""

    def __init__(self, agent_id: str):
        super().__init__(agent_id, "Search Agent", "search")

    async def execute(
        self, task: Dict[str, Any], context: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        target = task.get("subject", "")
        if not target:
            await self.update_status("failed", "No search subject provided", 0)
            return {"urls": [], "status": "failed", "error": "No subject"}

        context = context or {}
        intent = context.get("intent", "")

        # Build search-type specific goal
        if "discovery" in intent or "supplier" in intent:
            goal = (
                f"Search Google for 'top suppliers of {target} companies websites'. "
                f"Return a JSON object with 'urls' (list of up to 5 external company URLs) "
                f"and 'snippets' (brief description of each). Only include real company URLs, "
                f"not Google or Wikipedia links."
            )
        elif "compliance" in intent:
            goal = (
                f"Search Google for '{target} regulatory compliance violations penalties license status'. "
                f"Return JSON with 'urls' (list of up to 5 relevant URLs) "
                f"and 'summary' (brief overview of what you found)."
            )
        elif "news" in intent:
            goal = (
                f"Search Google News for '{target} recent news'. "
                f"Return JSON with 'urls' (list of relevant article URLs) "
                f"and 'headlines' (list of article titles)."
            )
        else:
            goal = (
                f"Search Google for '{target} official website'. "
                f"Return a JSON object with 'urls' (list of up to 5 most relevant external URLs "
                f"including the official website) and 'snippets' (brief description of each result). "
                f"Do NOT include google.com, wikipedia.org, or social media links."
            )

        await self.update_status("running", f"🔍 Searching for '{target}'...", 5)

        screenshots = []
        tf_result = await self._run_tinyfish_with_progress(
            url="https://www.google.com",
            goal=goal,
            start_progress=10,
            end_progress=90,
            step_label=f"Search for {target}",
            screenshots=screenshots,
        )

        # Parse result
        raw = tf_result.get("result") or {}
        parsed = _parse_json_from_result(raw, {})

        urls = parsed.get("urls", [])
        if not urls and isinstance(raw, str):
            urls = [u for u in _extract_urls_from_text(raw) if _is_external_url(u)]

        snippets = parsed.get("snippets", parsed.get("headlines", []))
        if isinstance(snippets, str):
            snippets = [snippets]

        top_urls = [u for u in urls if _is_external_url(u)][:5]

        if not top_urls and tf_result.get("status") == "error":
            await self.update_status(
                "failed",
                f"Search failed: {tf_result.get('error', 'TinyFish error')}",
                0,
            )
            return {
                "urls": [],
                "status": "failed",
                "error": tf_result.get("error"),
                "actions": tf_result.get("history", []),
            }

        await self.update_status(
            "completed",
            f"✅ Search completed — found {len(top_urls)} URLs",
            100,
            {"screenshots": screenshots},
        )

        return {
            "urls": top_urls,
            "search_query": goal[:100],
            "snippets": snippets[:5],
            "screenshots": screenshots,
            "status": "success",
        }

    def get_capabilities(self):
        return ["web_search", "url_extraction", "result_ranking", "multi_engine_fallback"]


# ─────────────────────────── Extraction Agent ───────────────────────────


class ExtractionAgent(BaseAgent):
    """Extracts structured company data from real web pages via TinyFish."""

    def __init__(self, agent_id: str):
        super().__init__(agent_id, "Extraction Agent", "extraction")

    async def execute(
        self, task: Dict[str, Any], context: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        context = context or {}
        vendor_url = task.get("url", "")
        if not vendor_url and context.get("urls"):
            vendor_url = context["urls"][0]
        if not vendor_url:
            await self.update_status("failed", "No URL to extract from", 0)
            return {"data": {}, "status": "failed", "error": "No URL provided"}

        await self.update_status("running", f"🌐 Opening {vendor_url[:60]}...", 5)

        goal = (
            f"Visit this website and extract all available company information. "
            f"Return a JSON object with these fields: "
            f"'company_name' (official name), "
            f"'description' (what the company does), "
            f"'emails' (list of contact emails found), "
            f"'phones' (list of phone numbers found), "
            f"'addresses' (list of physical addresses), "
            f"'founded_year' (year founded if available), "
            f"'industry' (business sector), "
            f"'social_links' (list of social media profile URLs), "
            f"'meta_description' (page meta description). "
            f"Extract REAL data from the page, do not make up values. "
            f"If a field is not found, set it to null or empty list."
        )

        screenshots = []
        tf_result = await self._run_tinyfish_with_progress(
            url=vendor_url,
            goal=goal,
            start_progress=10,
            end_progress=90,
            step_label=f"Extract from {vendor_url[:40]}",
            screenshots=screenshots,
        )

        raw = tf_result.get("result") or {}
        parsed = _parse_json_from_result(raw, {})

        # Try to get source URL — use input if result didn't change it
        source_url = parsed.get("source_url", vendor_url)

        company_data = {
            "source_url": source_url,
            "company_name": parsed.get("company_name") or parsed.get("name", ""),
            "description": parsed.get("description", ""),
            "meta_description": parsed.get("meta_description", ""),
            "emails": parsed.get("emails") or [],
            "phones": parsed.get("phones") or [],
            "addresses": parsed.get("addresses") or [],
            "founded_year": parsed.get("founded_year"),
            "industry": parsed.get("industry", ""),
            "social_links": parsed.get("social_links") or [],
            "raw_text_preview": str(raw)[:1000] if raw else "",
            "screenshots": screenshots,
        }

        if tf_result.get("status") == "error":
            await self.update_status(
                "completed",
                f"⚠️ Partial extraction (TinyFish limited): {tf_result.get('error', '')[:60]}",
                100,
                {"screenshots": screenshots},
            )
            return {
                "data": company_data,
                "url": vendor_url,
                "status": "partial",
                "screenshots": screenshots,
            }

        await self.update_status(
            "completed",
            f"✅ Extraction complete for {parsed.get('company_name', vendor_url[:30])}",
            100,
            {"screenshots": screenshots},
        )
        return {
            "data": company_data,
            "url": vendor_url,
            "status": "success",
            "screenshots": screenshots,
        }

    def get_capabilities(self):
        return [
            "page_scraping",
            "data_extraction",
            "content_parsing",
            "email_detection",
            "phone_detection",
            "address_detection",
        ]


# ─────────────────────────── Verification Agent ───────────────────────────


class VerificationAgent(BaseAgent):
    """Verifies company registration against public registries via TinyFish."""

    def __init__(self, agent_id: str):
        super().__init__(agent_id, "Verification Agent", "verification")

    async def execute(
        self, task: Dict[str, Any], context: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        context = context or {}
        company_name = (
            task.get("company_name")
            or context.get("company_name")
            or task.get("subject")
            or ""
        )
        if not company_name:
            await self.update_status("failed", "No company name for verification", 0)
            return {"verified": False, "status": "failed", "error": "No company name"}

        await self.update_status("running", f"🔎 Verifying {company_name}...", 5)

        findings = []

        # ── Check 1: SEC EDGAR ──
        await self.update_status("running", "📋 Checking SEC EDGAR registry...", 15)
        edgar_goal = (
            f"Search SEC EDGAR for the company '{company_name}'. "
            f"Return JSON with: 'found' (true/false), 'cik_number' (SEC CIK if found), "
            f"'company_name_match' (company name as found in EDGAR), "
            f"'filing_count' (number of filings found), "
            f"'details' (brief summary of what you found)."
        )

        edgar_screenshots = []
        edgar_result = await self._run_tinyfish_with_progress(
            url=f"https://www.sec.gov/cgi-bin/browse-edgar?company={company_name.replace(' ', '+')}&CIK=&type=&dateb=&owner=include&count=10&search_text=&action=getcompany",
            goal=edgar_goal,
            start_progress=15,
            end_progress=45,
            step_label="SEC EDGAR verification",
            screenshots=edgar_screenshots,
        )
        edgar_parsed = _parse_json_from_result(edgar_result.get("result"), {})
        findings.append({
            "source": "SEC EDGAR",
            "found": edgar_parsed.get("found", False),
            "details": edgar_parsed.get("details", "") or edgar_parsed.get("summary", ""),
            "cik": edgar_parsed.get("cik_number", ""),
            "screenshots": edgar_screenshots,
        })

        # ── Check 2: OpenCorporates ──
        await self.update_status("running", "🏢 Checking OpenCorporates...", 50)
        oc_goal = (
            f"Search OpenCorporates for the company '{company_name}'. "
            f"Return JSON with: 'found' (true/false), "
            f"'jurisdiction' (country/state where incorporated), "
            f"'company_number' (registration number if found), "
            f"'status' (active/inactive if available), "
            f"'details' (brief summary)."
        )

        oc_screenshots = []
        oc_result = await self._run_tinyfish_with_progress(
            url=f"https://opencorporates.com/companies?q={company_name.replace(' ', '+')}",
            goal=oc_goal,
            start_progress=50,
            end_progress=80,
            step_label="OpenCorporates verification",
            screenshots=oc_screenshots,
        )
        oc_parsed = _parse_json_from_result(oc_result.get("result"), {})
        findings.append({
            "source": "OpenCorporates",
            "found": oc_parsed.get("found", False),
            "jurisdiction": oc_parsed.get("jurisdiction", ""),
            "company_number": oc_parsed.get("company_number", ""),
            "status_text": oc_parsed.get("status", ""),
            "details": oc_parsed.get("details", ""),
            "screenshots": oc_screenshots,
        })

        # ── Compute result ──
        await self.update_status("running", "📊 Computing verification score...", 85)
        found_count = sum(1 for f in findings if f.get("found"))
        total_sources = len(findings)
        verified = found_count > 0
        compliance_score = int((found_count / total_sources) * 100) if total_sources > 0 else 0

        all_screenshots = edgar_screenshots + oc_screenshots

        await self.update_status(
            "completed",
            f"✅ Verification done — {'found' if verified else 'not found'} in {found_count}/{total_sources} sources",
            100,
            {"screenshots": all_screenshots},
        )

        return {
            "verified": verified,
            "compliance_score": compliance_score,
            "sources_checked": [f["source"] for f in findings],
            "findings": findings,
            "screenshots": all_screenshots,
            "status": "success",
        }

    def get_capabilities(self):
        return [
            "data_verification",
            "compliance_check",
            "registration_validation",
            "multi_source_verification",
        ]


# ─────────────────────────── Compliance Agent ──────────────────────────────


class ComplianceAgent(BaseAgent):
    """Checks regulatory compliance and violations using TinyFish."""

    def __init__(self, agent_id: str):
        super().__init__(agent_id, "Compliance Agent", "compliance")

    async def execute(
        self, task: Dict[str, Any], context: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        context = context or {}
        company_name = (
            task.get("company_name")
            or context.get("company_name")
            or task.get("subject")
            or "Unknown Company"
        )

        await self.update_status("running", f"📋 Compliance check for {company_name}...", 10)

        goal = (
            f"Search for regulatory violations, penalties, lawsuits, or compliance issues "
            f"related to '{company_name}'. Look at recent news and government sources. "
            f"Return JSON with: "
            f"'flagged' (true if violations found, false otherwise), "
            f"'violations' (list of specific violations/penalties found, each with 'description' and 'source'), "
            f"'last_violation_date' (date of most recent violation if any), "
            f"'compliance_status' ('clean', 'minor_issues', 'major_violations'), "
            f"'summary' (brief overview)."
        )

        screenshots = []
        tf_result = await self._run_tinyfish_with_progress(
            url=f"https://duckduckgo.com/?q={company_name.replace(' ', '+')}+regulatory+violations+penalties+compliance",
            goal=goal,
            start_progress=15,
            end_progress=85,
            step_label=f"Compliance check for {company_name}",
            screenshots=screenshots,
        )

        parsed = _parse_json_from_result(tf_result.get("result"), {})

        await self.update_status(
            "completed",
            f"✅ Compliance check complete — {parsed.get('compliance_status', 'N/A')}",
            100,
            {"screenshots": screenshots},
        )
        return {
            "status": "success",
            "flagged": parsed.get("flagged", False),
            "violations": parsed.get("violations", []),
            "compliance_status": parsed.get("compliance_status", "unknown"),
            "summary": parsed.get("summary", ""),
            "findings": [{"source": "Web Regulatory Search", "details": parsed.get("summary", ""), "flagged": parsed.get("flagged", False)}],
            "screenshots": screenshots,
        }

    def get_capabilities(self):
        return ["compliance_checking", "violation_detection", "regulatory_analysis"]


# ─────────────────────────── Negotiation Agent ──────────────────────────────


class NegotiationAgent(BaseAgent):
    """Handles complex multi-step web interactions via TinyFish."""

    def __init__(self, agent_id: str):
        super().__init__(agent_id, "Negotiation Agent", "negotiation")

    async def execute(
        self, task: Dict[str, Any], context: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        target_url = task.get("url", "")
        actions = task.get("actions", [])
        goal = task.get("goal", "Navigate and perform requested actions on the page.")

        if not target_url:
            await self.update_status("failed", "No target URL", 0)
            return {"status": "failed", "error": "No URL provided"}

        await self.update_status("running", f"🌐 Navigating to {target_url[:50]}...", 10)

        if actions:
            action_descriptions = "; ".join(
                f"{a.get('type', 'act')} on {a.get('selector', 'element')}"
                for a in actions[:5]
            )
            goal = f"Perform these actions: {action_descriptions}. Then extract the result."

        screenshots = []
        tf_result = await self._run_tinyfish_with_progress(
            url=target_url,
            goal=goal,
            start_progress=15,
            end_progress=90,
            step_label="Multi-step interaction",
            screenshots=screenshots,
        )

        await self.update_status(
            "completed",
            "✅ Interaction completed",
            100,
            {"screenshots": screenshots},
        )
        return {
            "status": "success",
            "result": tf_result.get("result"),
            "screenshots": screenshots,
        }

    def get_capabilities(self):
        return ["login_handling", "form_filling", "multi_step_navigation", "session_management"]


# ─────────────────────────── Risk Scoring Agent ──────────────────────────────


class RiskScoringAgent(BaseAgent):
    """Computes risk score from collected data — pure Python, no TinyFish needed."""

    def __init__(self, agent_id: str):
        super().__init__(agent_id, "Risk Scoring Agent", "risk_scoring")

    async def execute(
        self, task: Dict[str, Any], context: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        await self.update_status("running", "📊 Analyzing business intelligence...", 10)
        context = context or {}

        search_result = context.get("search_result", {})
        extraction_result = context.get("extraction_result", {})
        verification_result = context.get("verification_result", {})
        extracted_data = extraction_result.get("data", {})

        score = 0
        risk_factors = []

        await self.update_status("running", "🔍 Evaluating registry verification status...", 25)

        # 1. Registration (40 pts)
        if verification_result.get("verified"):
            pass
        elif verification_result.get("compliance_score", 0) > 0:
            score += 20
            risk_factors.append("Partial registration verification found")
        else:
            score += 40
            risk_factors.append("No official registration found in public registries")

        await self.update_status("running", "🌐 Analyzing website security...", 50)

        # 2. Website credibility (20 pts)
        source_url = extracted_data.get("source_url", "")
        if not source_url:
            score += 20
            risk_factors.append("No official website found")
        elif not source_url.startswith("https://"):
            score += 10
            risk_factors.append("Website is not served over HTTPS")

        domain = urlparse(source_url).netloc if source_url else ""
        suspicious_tlds = [".xyz", ".biz", ".info", ".top", ".country"]
        if domain and any(domain.endswith(tld) for tld in suspicious_tlds):
            score += 10
            risk_factors.append(f"Suspicious domain TLD ({domain.split('.')[-1]})")

        # 3. Social presence (15 pts)
        social_links = extracted_data.get("social_links", [])
        has_social = bool(social_links)
        if not has_social:
            score += 15
            risk_factors.append("No social media presence found")

        # 4. Contact completeness (10 pts)
        missing_count = sum([
            1 if not extracted_data.get("emails") else 0,
            1 if not extracted_data.get("phones") else 0,
            1 if not extracted_data.get("addresses") else 0,
        ])
        if missing_count >= 2:
            score += 10
            risk_factors.append("Incomplete contact information on website")
        elif missing_count == 1:
            score += 5
            risk_factors.append("Minor lack of contact detail diversity")

        await self.update_status("running", "📝 Generating risk explanation...", 80)

        final_risk_score = min(score, 100)

        explanation = "The risk score is based on automated analysis of the company's digital footprint. "
        if final_risk_score < 20:
            explanation += "This entity appears highly credible with verified registration and strong digital presence."
        elif final_risk_score < 50:
            explanation += "The entity is generally credible but has minor missing information or unverified registry records."
        else:
            explanation += "Significant risk factors detected, primarily due to lack of public registration and limited online history."

        if risk_factors:
            explanation += "\n\nKey Findings:\n- " + "\n- ".join(risk_factors)

        await self.update_status(
            "completed",
            f"✅ Risk score: {final_risk_score}/100",
            100,
        )

        return {
            "risk_score": final_risk_score,
            "explanation": explanation,
            "risk_factors": risk_factors,
            "status": "success",
        }

    def get_capabilities(self):
        return ["risk_assessment", "domain_analysis", "credibility_scoring"]


# ─────────────────────────── Report Agent ──────────────────────────────


class ReportAgent(BaseAgent):
    """Generates structured reports from collected agent data — pure Python."""

    def __init__(self, agent_id: str):
        super().__init__(agent_id, "Report Agent", "report")

    async def execute(
        self, task: Dict[str, Any], context: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        await self.update_status("running", "📄 Collecting data from prior agents...", 10)
        context = context or {}

        search_result = context.get("search_result", {})
        extraction_result = context.get("extraction_result", {})
        verification_result = context.get("verification_result", {})
        risk_scoring_result = context.get("risk_scoring_result", {})
        extracted_data = extraction_result.get("data", {})

        await self.update_status("running", "📊 Computing compliance metrics...", 30)

        score = 0
        score_breakdown: Dict[str, int] = {}

        if verification_result.get("verified"):
            score += 40
            score_breakdown["registry_verification"] = 40
        else:
            score_breakdown["registry_verification"] = 0

        if extracted_data.get("emails"):
            score += 10
            score_breakdown["email_found"] = 10
        else:
            score_breakdown["email_found"] = 0

        if extracted_data.get("phones"):
            score += 10
            score_breakdown["phone_found"] = 10
        else:
            score_breakdown["phone_found"] = 0

        if extracted_data.get("addresses"):
            score += 10
            score_breakdown["address_found"] = 10
        else:
            score_breakdown["address_found"] = 0

        source_url = extracted_data.get("source_url", "")
        if source_url:
            score += 15
            score_breakdown["website_accessible"] = 15
            if source_url.startswith("https://"):
                score += 15
                score_breakdown["https_secure"] = 15
            else:
                score_breakdown["https_secure"] = 0
        else:
            score_breakdown["website_accessible"] = 0
            score_breakdown["https_secure"] = 0

        compliance_score = min(score, 100)
        risk_score = risk_scoring_result.get("risk_score", 100 - compliance_score)

        await self.update_status("running", "🏗️ Structuring report...", 55)

        vendor_name = (
            context.get("company_name")
            or extracted_data.get("company_name")
            or extracted_data.get("page_title")
            or task.get("subject", "Unknown Vendor")
        )

        if verification_result.get("verified"):
            reg_status = "verified"
        elif verification_result.get("compliance_score", 0) > 0:
            reg_status = "partially_verified"
        else:
            reg_status = "not_verified"

        await self.update_status("running", f"✍️ Synthesizing {vendor_name} report...", 80)

        report = {
            "vendor_name": vendor_name,
            "source_url": source_url,
            "registration_status": reg_status,
            "compliance_score": compliance_score,
            "risk_score": risk_score,
            "risk_analysis": {
                "score": risk_score,
                "explanation": risk_scoring_result.get(
                    "explanation", "Standard risk calculation applied."
                ),
                "factors": risk_scoring_result.get("risk_factors", []),
            },
            "score_breakdown": score_breakdown,
            "contact_info": {
                "emails": extracted_data.get("emails", []),
                "phones": extracted_data.get("phones", []),
                "addresses": extracted_data.get("addresses", []),
            },
            "verification_details": {
                "sources_checked": verification_result.get("sources_checked", []),
                "findings": verification_result.get("findings", []),
            },
            "company_info": {
                "name": extracted_data.get("company_name", vendor_name),
                "description": extracted_data.get("description", ""),
                "industry": extracted_data.get("industry", ""),
                "founded_year": extracted_data.get("founded_year"),
                "social_links": extracted_data.get("social_links", []),
            },
            "search_urls": search_result.get("urls", []),
            "raw_text_preview": extracted_data.get("raw_text_preview", ""),
        }

        await self.update_status("completed", "✅ Report generated", 100)
        return {"report": report, "status": "success"}

    def get_capabilities(self):
        return ["data_aggregation", "compliance_scoring", "risk_calculation", "report_generation"]


# ─────────────────────────── Batch Extraction Agent ─────────────────────────


class BatchExtractionAgent(BaseAgent):
    """Extracts structured data from multiple URLs concurrently."""

    def __init__(self, agent_id: str):
        super().__init__(agent_id, "Batch Extraction Agent", "batch_extraction")

    async def execute(
        self, task: Dict[str, Any], context: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        context = context or {}
        urls = task.get("urls", []) or context.get("urls", [])

        if not urls and context.get("search_result", {}).get("urls"):
            urls = context["search_result"]["urls"]

        if not urls:
            await self.update_status("failed", "No URLs to extract from", 0)
            return {"suppliers": [], "status": "failed", "error": "No URLs provided"}

        urls = urls[:3]  # limit batch
        total = len(urls)
        await self.update_status("running", f"🚀 Starting batch extraction on {total} URLs...", 5)

        suppliers = []
        all_screenshots = []

        for i, url in enumerate(urls):
            progress = 10 + int((i / total) * 80)
            await self.update_status("running", f"🌐 Extracting {i+1}/{total}: {url[:50]}", progress)

            goal = (
                f"Extract contact information from this company website. "
                f"Return JSON with: 'name' (company name), 'emails' (list), "
                f"'phones' (list), 'description' (brief company description)."
            )
            screenshots = []
            result = await self._run_tinyfish_with_progress(
                url=url,
                goal=goal,
                start_progress=progress,
                end_progress=progress + int(80 / total),
                step_label=f"Extract {i+1}/{total}",
                screenshots=screenshots,
            )
            all_screenshots.extend(screenshots)
            parsed = _parse_json_from_result(result.get("result"), {})
            suppliers.append({
                "source_url": url,
                "name": parsed.get("name", url),
                "emails": parsed.get("emails", []),
                "phones": parsed.get("phones", []),
                "description": parsed.get("description", ""),
            })

        await self.update_status(
            "completed",
            f"✅ Batch extraction done. Found {len(suppliers)} profiles.",
            100,
            {"screenshots": all_screenshots},
        )
        return {"suppliers": suppliers, "status": "success", "screenshots": all_screenshots}

    def get_capabilities(self):
        return ["batch_scraping", "lead_generation", "contact_extraction"]


# ─────────────────────────── List Report Agent ────────────────────────────


class ListReportAgent(BaseAgent):
    """Compiles extracted suppliers into a structured list report."""

    def __init__(self, agent_id: str):
        super().__init__(agent_id, "List Report Agent", "list_report")

    async def execute(
        self, task: Dict[str, Any], context: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        await self.update_status("running", "📋 Compiling supplier list...", 20)
        context = context or {}

        suppliers = []
        # Look for suppliers in various context keys
        for key, val in context.items():
            if isinstance(val, dict) and "suppliers" in val:
                suppliers = val["suppliers"]
                break
        if not suppliers and "suppliers" in context:
            suppliers = context["suppliers"]

        await self.update_status("running", "📊 Structuring final list report...", 70)

        subject = task.get("subject", "Supplier List") if isinstance(task, dict) else "Supplier List"
        report = {
            "title": subject,
            "total_found": len(suppliers),
            "suppliers": suppliers,
        }

        await self.update_status("completed", "✅ List Report generated", 100)
        return {"report": report, "status": "success"}

    def get_capabilities(self):
        return ["list_compilation", "lead_formatting"]
