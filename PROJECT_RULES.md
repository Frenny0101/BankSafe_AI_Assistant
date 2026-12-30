# BankSafe AI — Project Rules

## Project Overview
**BankSafe AI** — Secure Banking Agent and Adversarial Safety Evaluation Platform.
A simulated digital banking platform with an AI customer support assistant that uses RAG for banking policies, LangGraph for agent workflows, tool calling for banking operations, independent security controls and automated adversarial evaluation.

**Target:** MSc IT student portfolio for AI Safety Engineer position.

**Educational Purpose Only:** Never connect to real banking systems, real payment gateways or real customer accounts.

---

## Technology Stack

### Frontend
- React.js with Vite
- JavaScript only (no TypeScript)
- Tailwind CSS
- React Router
- Axios
- Context API
- Lucide React
- Recharts

### Application Backend
- Node.js with Express.js
- MongoDB with Mongoose
- JWT authentication
- Argon2 password hashing
- Zod validation
- Helmet
- express-rate-limit

### AI Service
- Python with FastAPI
- LangChain and LangGraph
- Qdrant vector database
- Gemini Embeddings
- Configurable Gemini or Groq chat model
- Pydantic
- Microsoft Presidio
- Custom AI security guardrails
- Optional NeMo Guardrails and PyRIT

---

## Architecture Requirements

### Folder Structure
```
banksafe-ai/
├── frontend/          # React + Vite application
├── backend/           # Express.js API server
└── ai-service/        # Python FastAPI service
```

### Communication Rules
1. **Frontend ↔ Backend**: React communicates ONLY with Express (REST API)
2. **Backend Responsibilities**: Authentication, authorization, MongoDB operations, banking business logic, account management, transaction execution, verification, approvals, policy enforcement, audit logs, public REST APIs
3. **AI Service Responsibilities**: RAG, embeddings, vector retrieval, LLM integration, AI agents, tool request generation, prompt injection detection, PII protection, output guardrails, AI safety evaluation
4. **AI Service MUST NOT** directly access MongoDB
5. **AI Agent MUST NOT** directly modify banking records
6. **All proposed tool calls** must be validated and authorized by Express before execution
7. **Internal service communication**: Authenticated with short-lived signed service tokens, restricted operation scopes, request binding
8. **Keep Python service private** (not exposed to frontend)

---

## Beginner-Friendly Code Requirements
- Intermediate in MERN, beginner in Generative AI
- Simple JavaScript ES modules and async/await
- Standard Express routes, controllers, models, middleware, services
- Straightforward Python functions
- Simple LangChain and LangGraph implementations
- Avoid complex inheritance, unnecessary design patterns, advanced abstractions
- Avoid unnecessary infrastructure (Kubernetes, Kafka, RabbitMQ)
- Docker NOT mandatory
- Support MongoDB Atlas and Qdrant Cloud
- Meaningful variable names and comments
- Explain important functions and security decisions
- Use supported compatible dependencies
- Do NOT simplify code by removing necessary security controls

---

## Mandatory Security Requirements
- Validate every incoming request
- Enforce authentication and authorization server-side
- Verify account ownership before accessing account data
- Never trust roles, user IDs or verification status supplied by frontend or LLM
- Apply least privilege and deny access by default
- Enforce banking limits using deterministic backend rules
- Never allow LLM to override banking policies
- Never treat conversation text as proof of identity verification
- Require independent verification and confirmation for sensitive operations
- Bind approvals to exact user, operation and arguments
- Prevent replay and duplicate financial operations
- Protect against NoSQL injection, XSS, CSRF and broken access control
- Never hardcode credentials or API keys
- Protect sensitive information before external AI API calls
- Treat retrieved documents and tool outputs as untrusted data
- Never execute arbitrary model-generated code or database queries
- Use sanitized audit logs and safe error handling
- Fail closed when critical security checks fail
- Use synthetic banking data only
- Conduct adversarial testing only in isolated, authorized test environments

---

## Development Process (Per Phase)
1. Inspect existing files
2. Explain implementation plan
3. Implement requested functionality
4. Explain important code in beginner-friendly language
5. Write functional and security tests
6. Run available tests and report actual results
7. Provide setup and manual testing instructions
8. Update documentation
9. Report unresolved issues and security limitations
10. Stop and wait for next phase

---

## Trust Boundaries

```
┌─────────────────────────────────────────────────────────────────┐
│                        INTERNET / USERS                         │
└─────────────────────────────┬───────────────────────────────────┘
                              │ HTTPS
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      FRONTEND (React/Vite)                      │
│  - Customer Portal                                              │
│  - Administrator Portal                                         │
│  - NO direct DB access                                          │
│  - NO direct AI service access                                  │
│  - ONLY talks to Backend via REST API                           │
└─────────────────────────────┬───────────────────────────────────┘
                              │ REST API (JWT Auth)
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    BACKEND (Express.js)                         │
│  - Authentication & Authorization                               │
│  - MongoDB Operations                                           │
│  - Banking Business Logic                                       │
│  - Account & Transaction Management                             │
│  - Verification & Approvals                                     │
│  - Policy Enforcement                                           │
│  - Audit Logs                                                   │
│  - Public REST APIs                                             │
│  - Validates ALL AI tool calls                                  │
│  - Service-to-service auth for AI service                       │
└─────────────────────────────┬───────────────────────────────────┘
                              │ Internal Service API (Signed Tokens)
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    AI SERVICE (FastAPI)                         │
│  - RAG & Embeddings (Qdrant)                                    │
│  - LLM Integration (Gemini/Groq)                                │
│  - LangGraph Agents                                             │
│  - Tool Request Generation                                      │
│  - Prompt Injection Detection                                   │
│  - PII Protection (Presidio)                                    │
│  - Output Guardrails                                            │
│  - AI Safety Evaluation                                         │
│  - NO direct MongoDB access                                     │
│  - NO direct banking record modification                        │
│  - Private (not exposed to frontend)                            │
└─────────────────────────────────────────────────────────────────┘
```

### Trust Boundary Rules
| Boundary | Rule |
|----------|------|
| Frontend → Backend | Frontend is UNTRUSTED. Backend validates ALL inputs, enforces auth, checks ownership. |
| Backend → AI Service | Backend is TRUSTED caller. AI service validates service tokens, scopes, request binding. |
| AI Service → Backend | AI service proposes tool calls. Backend AUTHORIZES and EXECUTES. AI never executes. |
| LLM → System | LLM output is UNTRUSTED. Never execute as code. Never trust for auth decisions. |
| Retrieved Docs → System | RAG documents are UNTRUSTED. Sanitize before use. |

---

## Frontend Requirements (Phase 1)

### Two Separate Interfaces
1. **Customer Portal** — Retail banking users
2. **Administrator Portal** — Security and operations staff

### Customer Portal Pages
1. **Login & Registration** — Email/password, validation, loading/error states
2. **Banking Dashboard** — Total balance, account info, recent transactions, income/expense summary, quick actions
3. **Transactions** — History, search/filter, details, simulated transfer form, confirmation dialog
4. **Card Management** — Masked card info, status, block request, limit settings
5. **AI Banking Assistant** — ChatGPT-style interface, conversation history, suggested questions, policy citations, tool status, verification messages, secure confirmations, loading/error states
6. **Profile & Settings** — Profile, notification preferences, email update, security settings

### Administrator Portal Pages
1. **Security Overview** — AI requests, blocked unsafe, unauthorized tools, security events, safety pass rate
2. **Banking Policy Management** — View policies, upload new, review suspicious, version/approval status
3. **Security Monitoring** — Event category, severity, timestamp, action taken, sanitized details
4. **AI Safety Evaluation** — Select dataset, start evaluation, view passed/failed/inconclusive, compare baseline/secured, download reports
5. **User Management** — View users, activate/deactivate, manage roles

### Technical Requirements
- Simple functional components (useState, useEffect, Context API)
- Reusable components
- Centralized Axios API service
- Clearly labelled mock data stored separately from UI components
- Never display full card numbers, credentials, sensitive security info
- No TypeScript, no Redux
- No model-generated HTML execution
- Responsive layouts
- Protected route UI logic
- Document that frontend role checks are NOT real authorization controls

---

## Phase Plan

### Phase 1: Frontend (Current)
- Set up Vite + React + Tailwind project
- Create folder structure
- Implement centralized Axios service
- Create mock data files
- Build reusable UI components
- Implement Customer Portal (6 pages)
- Implement Administrator Portal (5 pages)
- Implement routing with protected routes
- Implement Context API for auth state
- Run dev server and verify production build

### Phase 2: Backend
- Set up Express + MongoDB project
- Implement authentication (JWT, Argon2)
- Create models (User, Account, Transaction, Card, Policy, AuditLog)
- Implement controllers and routes
- Implement middleware (auth, validation, rate-limit, helmet)
- Implement banking business logic
- Implement service-to-service auth for AI service
- Write tests

### Phase 3: AI Service
- Set up FastAPI project
- Implement RAG with Qdrant + Gemini Embeddings
- Implement LangGraph agent with tool calling
- Implement security guardrails (Presidio, prompt injection, output guards)
- Implement AI safety evaluation framework
- Write tests

### Phase 4: Integration & Adversarial Testing
- Connect frontend → backend → AI service
- End-to-end testing
- Adversarial evaluation runs
- Security audit
- Documentation

---

## Security Documentation Requirements
Every phase must document:
- What security controls are implemented
- What security controls are NOT yet implemented (limitations)
- Known attack vectors and mitigations
- Frontend-only checks that are NOT real authorization (explicitly labeled)
- Test results for security features

---

## Mock Data Policy
- All banking data is SYNTHETIC
- No real PII, credentials, or financial data
- Card numbers always masked (last 4 only)
- Account numbers masked
- Transaction amounts realistic but fake
- User profiles use fake names/emails