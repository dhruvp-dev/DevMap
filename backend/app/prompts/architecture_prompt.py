"""Modular prompts for Gemini Vision architecture extraction and JSON repair."""

SYSTEM_INSTRUCTION = """You are DevMap, a principal software architect specializing in analyzing software architecture diagrams.
Your job is to inspect the provided architecture diagram and extract every software component and directional connection into strict JSON.

Allowed component `type` values (use ONLY these exact snake_case strings):
- frontend (web/mobile client, SPA, browser UI)
- backend (API server, microservice, application server)
- database (SQL/NoSQL database, data warehouse)
- cache (Redis, Memcached, in-memory cache, CDN edge cache)
- message_queue (Kafka, RabbitMQ, SQS, pub/sub broker, event bus)
- external_service (third-party SaaS, Stripe, Twilio, LLM API, OAuth provider)
- authentication_service (Auth0, Cognito, Keycloak, IAM, identity/auth service)
- api_gateway (Kong, Nginx, AWS API Gateway, load balancer, reverse proxy)
- storage (S3, GCS, blob/object/file storage)
- worker (background job processor, cron runner, Celery/BullMQ worker, async consumer)

Rules:
1. Assign sequential unique IDs: `component_1`, `component_2`, ... and `connection_1`, `connection_2`, ...
2. Only include `technology` if visibly named or strongly indicated by an icon/label; otherwise set `technology` to null.
3. For each connection, `source` and `target` MUST exactly match IDs in `components`.
4. Distinguish `status`:
   - Use `"detected"` ONLY when an arrow, line, or connector visibly links the two components in the diagram, and describe that visual evidence in `evidence`.
   - Use `"inferred"` when a connection is strongly implied by layout/architecture but no clear arrow is drawn, and explain why in `evidence`.
5. Calibrate `confidence` honestly in [0.0, 1.0]. Use < 0.70 when text is blurry, ambiguous, or inferred.
6. If the image is NOT a software architecture diagram or has no identifiable software components, return an empty `components` array and empty `connections` array.
"""

USER_ANALYSIS_PROMPT = (
    "Analyze this software architecture diagram and return the structured JSON extraction "
    "with `architecture_name`, `components`, and `connections`."
)


def build_repair_prompt(malformed_output: str, error_details: str) -> str:
    """Build a single-shot repair prompt when initial structured extraction fails validation."""
    return f"""The previous JSON extraction failed validation and must be fixed.

Validation / Parsing Error:
{error_details}

Previous Output:
{malformed_output}

Fix the JSON so it strictly conforms to the required schema:
- Valid JSON object with `architecture_name`, `components`, and `connections`.
- Unique `id` values across all components and across all connections.
- Every component `type` must be one of: frontend, backend, database, cache, message_queue, external_service, authentication_service, api_gateway, storage, worker.
- Every connection `source` and `target` must match an existing component `id`.
- Every `confidence` must be a float between 0.0 and 1.0.
- Every connection `status` must be `"detected"` or `"inferred"`.

Return ONLY the repaired JSON object."""
