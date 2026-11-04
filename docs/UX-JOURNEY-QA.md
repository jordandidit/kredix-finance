# UX journey QA checklist

Manual checks after the premium UX pass. Mark against a running API.

## Borrower

- [ ] Empty `/loans` → clear empty state + Apply CTA  
- [ ] `PENDING` with missing docs → next action opens documents  
- [ ] `AWAITING_BORROWER_INFORMATION` → warning next action + message  
- [ ] `OFFERED` → Review offer; `/agreement` loads offer only when OFFERED  
- [ ] Accept → `READY_TO_DISBURSE`; copy says money not moved  
- [ ] Active loan → schedule tabular; no Pay button  
- [ ] Apply EN/RW → each step shows “why” helper; draft save labels still work  
- [ ] Timeline on loan detail matches status (offer ≠ payout)

## Staff

- [ ] Applications queue tabs switch status filters  
- [ ] Case hero shows next-step for PENDING / OFFERED / READY_TO_DISBURSE  
- [ ] Credit scoring link only when permitted; RATIOS never on borrower UI  
- [ ] Header search navigates to queue with `?q=` and does not claim global API search  
- [ ] Disbursement confirm still requires intentional confirm + server success  
- [ ] Permission-denied surfaces remain understandable

## Regression

- [ ] `npm test`  
- [ ] `npm run build`  
- [ ] Reduced motion: no long animations  
- [ ] Mobile: apply sticky nav; staff drawer usable
