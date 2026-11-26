# Project: FinModel MVP
A 0-to-1 financial modeling web app where users manipulate business logic (revenue, costs, CapEx, debt) and watch a live 3-statement model update in real time, with formula-preserving Excel (.xlsx) export.

## Stack
- Next.js 16 (App Router) + TypeScript (strict)
- Tailwind CSS + Shadcn UI + Lucide Icons
- State: Zustand
- Validation: Zod
- Export: ExcelJS
- Testing: Vitest

## Non-Negotiable Architecture Rules
1. **Zero Math in UI or AI:** Never perform financial calculations inside React components or LLM prompts. All accounting logic must live as pure functions in `src/engine/`.
2. **Strict Balance Sheet Integrity:** Every state change must satisfy `Total Assets - (Total Liabilities + Equity) === 0` across all 36 months.
3. **No Circularity:** Calculate interest expense on *beginning-of-month* debt balances so TypeScript and Excel formulas never create circular references.
4. **Formula-Preserving Exports:** `src/export/exportToExcel.ts` must write native Excel formulas (`=SUM()`, cross-sheet links) for every calculated line item—never hardcoded values.
5. **Small Modules:** Keep files under 200 lines. Split engines, schedules, and UI components cleanly.

## Verification Protocol
- After modifying anything in `src/engine/` or `src/export/`, run `npx vitest run` and fix all failures before finishing.
