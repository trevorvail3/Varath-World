# Varath World — corrected break-even and capacity worksheet

Advisory only, 2026-12-18. No price or spending authorization. All example inputs are hypothetical ESTIMATES, not forecasts. Fee sources are from the earlier browsing review, not newly fetched.

## Owner inputs

| Input | Value |
|---|---|
| Hosting plan and monthly cost | <owner to fill> |
| Supabase plan and monthly cost | <owner to fill> |
| F — fixed monthly costs | <owner to fill> |
| Jurisdiction/entity | <owner to fill> |
| P — purchase price | UNKNOWN; none chosen |
| r — refund fraction | UNKNOWN |
| h — monthly upkeep hours | UNKNOWN |
| w — owner hourly opportunity cost | Owner-defined |
| H — build hours to recover | UNKNOWN |
| D — one-time nonlabor costs | UNKNOWN |
| m — recovery months | Owner-defined |
| v — variable servicing cost per sale | UNKNOWN |
| d — expected dispute loss per sale | UNKNOWN |

## Formulas

Conservative net contribution n = P(1-r) - (pP+c) - v - d, where p and c are processor percentage and fixed fee. Assumes fees retained on refunds; substitute actual provider treatment. Monthly cash break-even = ceil(F/n). Monthly economic break-even = ceil((F+h*w)/n). Total recovery = ceil((D+H*w+m*(F+h*w))/n). Hours covered = (U*n-F)/w. Require n>0 and w>0 for hours; do not double-count labor in D. Annual fees belong in recurring costs, not one-time fees. Taxes, acquisition costs and variable hosting must be included when known.

## Worked example

P=$12, r=5%, F=$25/month, w=$20/hour, H=300 hours, h=5 hours/month, m=12, D=v=d=0. All ESTIMATES. Stripe domestic fee 2.9%+$0.30 (https://stripe.com/payments/pricing); Paddle 5%+$0.50 (https://www.paddle.com/pricing). Both reported VERIFIED in earlier review on 2026-12-18. Refund fee retention assumed for illustration, not independently confirmed for both providers.

| Metric | Stripe | Paddle |
|---|---:|---:|
| Fee | $0.648 | $1.10 |
| Contribution | $10.752 | $10.30 |
| Monthly cash break-even | 3 | 3 |
| Development labor recovery alone | 559 | 583 |
| Monthly economic cost | $125 | $125 |
| Monthly economic break-even | 12 | 13 |
| Total 12-month recovery cost | $7,500 | $7,500 |
| Total purchases required | 698 | 729 |

## Capacity worksheet

Decimal units: static GB = M*S*B/1000; backend GB = M*a*S*R*K/1,000,000. M=monthly players, S=sessions/player, B=static MB/session, a=online fraction, R=requests/online session, K=KB/response. Example assumptions S=20, B=2, a=0.5, R=100, K=3. All ESTIMATES.

| Players | Estimated online players | Static GB | Backend GB | API calls | Actual plan/cost |
|---:|---:|---:|---:|---:|---|
| 100 | 50 | 4 | 0.3 | 100,000 | <owner to fill> |
| 1,000 | 500 | 40 | 3 | 1,000,000 | <owner to fill> |
| 10,000 | 5,000 | 400 | 30 | 10,000,000 | <owner to fill> |

Supabase Pro auth overage = 0.00325*max(0,A-100000), A=billable authenticated MAU. Free plan is not an automatic paid-overage plan. Source https://supabase.com/pricing, earlier review 2026-12-18. Free uncached egress allowance 5 GB; illustrative 10k player case exceeds it. Excludes headers, WebSockets, retries, backups, refreshes and shared-app usage. Measure real workload before selecting a plan. Free option A has no sales break-even; it requires funding or zero incremental cash cost. Owner time remains an economic cost.
